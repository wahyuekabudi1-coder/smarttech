import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import {
  auditCrmLeads,
  classifyLeadForCleanup,
  runLocalJsonLeadCleanup,
  runPostgresLeadCleanup,
} from '../src/server/crmLeadCleanup.ts';
import {
  SAMPLE_CONTOH_DESCRIPTION,
  SAMPLE_CONTOH_LABEL,
  SAMPLE_CONTOH_LEAD_ID,
  SAMPLE_CONTOH_STATUS,
  createCanonicalContohLead,
} from '../src/lib/crmSampleLead.ts';

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'owner@smarttech.id';
process.env.ADMIN_PASSWORD = 'TestSuperAdminPassword!2026';
process.env.SESSION_SECRET = 'test-session-secret-crm-cleanup-2026';
process.env.DEMO_SESSION_SECRET = 'test-demo-session-secret-crm-cleanup-2026';

function extractCookies(res: Response): Record<string, string> {
  const jar: Record<string, string> = {};
  const setCookies =
    typeof (res.headers as any).getSetCookie === 'function'
      ? ((res.headers as any).getSetCookie() as string[])
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')!]
        : [];
  for (const raw of setCookies) {
    const first = raw.split(';')[0];
    const eqIdx = first.indexOf('=');
    if (eqIdx > 0) {
      jar[first.slice(0, eqIdx).trim()] = first.slice(eqIdx + 1).trim();
    }
  }
  return jar;
}

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

describe('CRM Leads Safe Cleanup — Classification, PostgreSQL Transaction & Root-Cause Prevention', () => {
  describe('1. Deterministic Classification Rules (IF UNCERTAIN, KEEP)', () => {
    it('keeps real customer leads even with Pending / Not Granted status or unusual names', () => {
      const realPending = classifyLeadForCleanup({
        id: 'LEAD-REAL-001',
        name: 'Tumpang Go',
        email: 'tumpanggo@gmail.com',
        whatsapp: '08524539855',
        company: 'wewe',
        source: 'Website Demo Registration',
        status: 'Pending',
        accessStatus: 'Not Granted',
      });
      assert.equal(realPending.classification, 'REAL_CUSTOMER');

      const unusualName = classifyLeadForCleanup({
        id: 'LEAD-REAL-002',
        name: 'X12',
        email: 'owner@toko-jaya-abadi.id',
        whatsapp: '0811999888',
        source: 'Website',
        status: 'New Demo Request',
        accessStatus: 'Not Granted',
      });
      assert.equal(unusualName.classification, 'REAL_CUSTOMER');
    });

    it('keeps uncertain leads rather than deleting them', () => {
      const uncertain = classifyLeadForCleanup({
        id: 'LEAD-UNCERTAIN-001',
        name: 'Pak Budi',
        email: '',
        whatsapp: '',
        source: '',
        status: 'Baru',
      });
      assert.equal(uncertain.classification, 'UNCERTAIN');
    });

    it('marks ONLY provably system-generated seed, test, and synthetic Quick Demo leads for deletion', () => {
      const seed1 = classifyLeadForCleanup({
        id: 'LEAD-2026-001',
        name: 'Ahmad Fauzi',
        email: 'ahmad.fauzi@megasolusi.com',
        source: 'Website',
      });
      assert.equal(seed1.classification, 'PROVEN_DUMMY_TEST');

      const seed2 = classifyLeadForCleanup({
        id: 'LEAD-2026-002',
        name: 'Dewi Lestari',
        email: 'dewi@kreasiboutique.id',
        source: 'Website',
      });
      assert.equal(seed2.classification, 'PROVEN_DUMMY_TEST');

      const testSmoke = classifyLeadForCleanup({
        id: 'LEAD-TEST-1',
        name: 'Smoke Test Client',
        email: 'smoke@test.id',
        source: 'Website',
      });
      assert.equal(testSmoke.classification, 'PROVEN_DUMMY_TEST');

      const syntheticGuest = classifyLeadForCleanup({
        id: 'LEAD-GUEST-1',
        name: 'Tamu Meeting (DEMOSDI482)',
        email: 'guest-demosdi482@demo.smarttechindo.com',
        source: 'Website Demo Registration',
      });
      assert.equal(syntheticGuest.classification, 'PROVEN_DUMMY_TEST');

      const syntheticProspect = classifyLeadForCleanup({
        id: 'LEAD-PROSPECT-1',
        name: 'Prospek DEMOSDI125',
        email: 'prospect-demosdi125@demo.smarttechindo.com',
        source: 'Sales Direct Demo',
      });
      assert.equal(syntheticProspect.classification, 'PROVEN_DUMMY_TEST');
    });

    it('classifies canonical CONTOH lead as SAMPLE_CONTOH and deduplicates extra CONTOH records', () => {
      const canonical = createCanonicalContohLead();
      const res = classifyLeadForCleanup(canonical);
      assert.equal(res.classification, 'SAMPLE_CONTOH');

      const audit = auditCrmLeads([
        canonical,
        {
          ...canonical,
          id: 'LEAD-SAMPLE-DUPLICATE-2',
          name: 'CONTOH',
          isSample: true,
          status: 'Contoh',
        },
      ]);
      assert.equal(audit.sampleContohCount, 1);
      assert.equal(audit.provenDummyCount, 1);
      assert.equal(audit.sampleContohLeads[0].id, SAMPLE_CONTOH_LEAD_ID);
      assert.equal(audit.provenDummyLeads[0].id, 'LEAD-SAMPLE-DUPLICATE-2');
    });
  });

  describe('2. Transactional PostgreSQL Cleanup Engine (Snapshot + Parameterized Exact IDs)', () => {
    it('runs dry-run without mutations, then executes transactional snapshot + exact ID deletion + app_state sync', async () => {
      const queries: Array<{ sql: string; params?: any[] }> = [];
      let pgLeadsTable = [
        {
          id: 'LEAD-REAL-1',
          name: 'Tumpang Go',
          email: 'tumpanggo@gmail.com',
          whatsapp: '08524539855',
          source: 'Website Demo Registration',
          status: 'Demo Access Granted',
          access_status: 'Awaiting Redemption',
          created_at: '2026-12-13T04:02:12.368Z',
        },
        {
          id: 'LEAD-UNCERTAIN-1',
          name: 'Anon Visitor',
          email: '',
          whatsapp: '',
          source: '',
          status: 'Baru',
          access_status: '',
          created_at: '2026-12-14T04:02:12.368Z',
        },
        {
          id: 'LEAD-2026-001',
          name: 'Ahmad Fauzi',
          email: 'ahmad.fauzi@megasolusi.com',
          whatsapp: '+6281234567890',
          source: 'Website',
          status: 'Belum Dihubungi',
          access_status: '',
          created_at: '2026-10-14T08:20:00.000Z',
        },
        {
          id: 'LEAD-GUEST-999',
          name: 'Tamu Meeting (DEMOSDI722)',
          email: 'guest-demosdi722@demo.smarttechindo.com',
          whatsapp: '-',
          source: 'Website Demo Registration',
          status: 'Demo Viewed',
          access_status: 'Active',
          created_at: '2026-12-18T10:00:00.000Z',
        },
      ];

      let pgDemoRequests = [
        {
          id: 'DREQ-REAL-1',
          lead_id: 'LEAD-REAL-1',
          full_name: 'Tumpang Go',
          email: 'tumpanggo@gmail.com',
          whatsapp: '08524539855',
        },
        {
          id: 'DREQ-DUMMY-1',
          lead_id: 'LEAD-GUEST-999',
          full_name: 'Tamu Meeting (DEMOSDI722)',
          email: 'guest-demosdi722@demo.smarttechindo.com',
          whatsapp: '-',
        },
      ];

      let pgDemoSessions = [
        {
          id: 'DSESS-DUMMY-1',
          request_id: 'DREQ-DUMMY-1',
          lead_id: 'LEAD-GUEST-999',
          demo_slug: 'hotel-resort',
        },
      ];

      let pgOwnerCodes = [
        {
          id: 'ODC-DUMMY-1',
          code: 'DEMOSDI722',
          prospect_email: 'guest-demosdi722@demo.smarttechindo.com',
          prospect_name: 'Tamu Meeting (DEMOSDI722)',
          request_id: 'DREQ-DUMMY-1',
          lead_id: 'LEAD-GUEST-999',
        },
      ];

      let appStateValue: any = {
        leads: pgLeadsTable.map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
          whatsapp: r.whatsapp,
          source: r.source,
          status: r.status,
          createdAt: r.created_at,
        })),
        demoRegistrations: [
          { id: 'DREQ-REAL-1', leadId: 'LEAD-REAL-1', fullName: 'Tumpang Go', email: 'tumpanggo@gmail.com' },
          { id: 'DREQ-DUMMY-1', leadId: 'LEAD-GUEST-999', fullName: 'Tamu Meeting (DEMOSDI722)', email: 'guest-demosdi722@demo.smarttechindo.com' },
        ],
        demoAccessSessions: [
          { id: 'DSESS-DUMMY-1', registrationId: 'DREQ-DUMMY-1', leadId: 'LEAD-GUEST-999', demoSlug: 'hotel-resort' },
        ],
        ownerDemoCodes: [
          { id: 'ODC-DUMMY-1', code: 'DEMOSDI722', prospectEmail: 'guest-demosdi722@demo.smarttechindo.com', leadId: 'LEAD-GUEST-999', requestId: 'DREQ-DUMMY-1' },
        ],
        notifications: [
          { id: 'N-1', leadId: 'LEAD-REAL-1', title: 'Real' },
          { id: 'N-2', leadId: 'LEAD-GUEST-999', title: 'Dummy' },
        ],
      };

      const backups: any[] = [];

      const mockClient = {
        query: async (sql: string, params?: any[]) => {
          queries.push({ sql: sql.trim(), params });
          const norm = sql.trim().toUpperCase().replace(/\s+/g, ' ');
          if (norm === 'BEGIN' || norm === 'COMMIT' || norm === 'ROLLBACK') {
            return { rows: [], rowCount: 0 };
          }
          if (norm.startsWith('SELECT * FROM LEADS')) {
            return { rows: [...pgLeadsTable], rowCount: pgLeadsTable.length };
          }
          if (norm.startsWith('SELECT * FROM DEMO_ACCESS_REQUESTS')) {
            return { rows: [...pgDemoRequests], rowCount: pgDemoRequests.length };
          }
          if (norm.startsWith('SELECT * FROM DEMO_ACCESS_SESSIONS')) {
            return { rows: [...pgDemoSessions], rowCount: pgDemoSessions.length };
          }
          if (norm.startsWith('SELECT * FROM DEMO_ACCESS_CODES')) {
            return { rows: [], rowCount: 0 };
          }
          if (norm.startsWith('SELECT * FROM OWNER_DEMO_CODES')) {
            return { rows: [...pgOwnerCodes], rowCount: pgOwnerCodes.length };
          }
          if (norm.startsWith('SELECT VALUE FROM APP_STATE')) {
            return { rows: [{ value: JSON.parse(JSON.stringify(appStateValue)) }], rowCount: 1 };
          }
          if (norm.startsWith('CREATE TABLE IF NOT EXISTS CRM_LEAD_CLEANUP_BACKUPS')) {
            return { rows: [], rowCount: 0 };
          }
          if (norm.startsWith('INSERT INTO CRM_LEAD_CLEANUP_BACKUPS')) {
            backups.push({ id: params?.[0], deletedIds: JSON.parse(params?.[5] || '[]') });
            return { rows: [], rowCount: 1 };
          }
          if (norm.startsWith('UPDATE ADMIN_NOTIFICATIONS SET LEAD_ID = NULL')) {
            return { rows: [], rowCount: 1 };
          }
          if (norm.startsWith('DELETE FROM DEMO_ACCESS_SESSIONS WHERE ID = ANY($1::TEXT[])')) {
            const ids = new Set<string>(params?.[0] || []);
            const before = pgDemoSessions.length;
            pgDemoSessions = pgDemoSessions.filter((r) => !ids.has(r.id));
            return { rows: [], rowCount: before - pgDemoSessions.length };
          }
          if (norm.startsWith('DELETE FROM DEMO_ACCESS_REQUESTS WHERE ID = ANY($1::TEXT[])')) {
            const ids = new Set<string>(params?.[0] || []);
            const before = pgDemoRequests.length;
            pgDemoRequests = pgDemoRequests.filter((r) => !ids.has(r.id));
            return { rows: [], rowCount: before - pgDemoRequests.length };
          }
          if (norm.startsWith('DELETE FROM OWNER_DEMO_CODES WHERE ID = ANY($1::TEXT[])')) {
            const ids = new Set<string>(params?.[0] || []);
            const before = pgOwnerCodes.length;
            pgOwnerCodes = pgOwnerCodes.filter((r) => !ids.has(r.id));
            return { rows: [], rowCount: before - pgOwnerCodes.length };
          }
          if (norm.startsWith('DELETE FROM LEADS WHERE ID = ANY($1::TEXT[])')) {
            const ids = new Set<string>(params?.[0] || []);
            const before = pgLeadsTable.length;
            pgLeadsTable = pgLeadsTable.filter((r) => !ids.has(r.id));
            return { rows: [], rowCount: before - pgLeadsTable.length };
          }
          if (norm.startsWith('INSERT INTO LEADS')) {
            const sampleId = params?.[0];
            pgLeadsTable = pgLeadsTable.filter((r) => r.id !== sampleId);
            pgLeadsTable.push({
              id: sampleId,
              name: params?.[1],
              email: params?.[7] || '',
              whatsapp: params?.[8] || '',
              source: params?.[11] || 'SAMPLE DATA',
              status: params?.[14] || 'Contoh',
              access_status: '',
              created_at: params?.[22] || new Date().toISOString(),
            });
            return { rows: [], rowCount: 1 };
          }
          if (norm.startsWith('UPDATE APP_STATE SET VALUE = $1::JSONB')) {
            appStateValue = JSON.parse(params?.[0] || '{}');
            return { rows: [], rowCount: 1 };
          }
          if (norm.startsWith('SELECT COUNT(*)::INT AS CNT FROM LEADS WHERE ID = ANY($1::TEXT[])')) {
            const ids = new Set<string>(params?.[0] || []);
            const cnt = pgLeadsTable.filter((r) => ids.has(r.id)).length;
            return { rows: [{ cnt }], rowCount: 1 };
          }
          return { rows: [], rowCount: 0 };
        },
        release: () => {},
      };

      const mockPool = {
        connect: async () => mockClient,
      } as any;

      // Step A: Dry-Run
      const dryReport = await runPostgresLeadCleanup(mockPool, { dryRun: true, actor: 'owner@smarttech.id' });
      assert.equal(dryReport.executed, false);
      assert.equal(dryReport.totalBefore, 4);
      assert.equal(dryReport.realCustomerKept, 1);
      assert.equal(dryReport.uncertainKept, 1);
      assert.equal(dryReport.audit.provenDummyCount, 2);
      assert.equal(dryReport.audit.demoDataAudit.dummyDemoRegistrationsCount, 1);
      assert.equal(dryReport.audit.demoDataAudit.dummyDemoSessionIds.length, 1);
      assert.equal(dryReport.audit.demoDataAudit.dummyOwnerDemoCodeIds.length, 1);
      assert.equal(pgLeadsTable.length, 4, 'Dry-run must not mutate leads');
      assert.equal(backups.length, 0, 'Dry-run must not write backup');

      // Step B: Execute
      const execReport = await runPostgresLeadCleanup(mockPool, { dryRun: false, actor: 'owner@smarttech.id' });
      assert.equal(execReport.executed, true);
      assert.ok(execReport.backupId);
      assert.equal(execReport.totalBefore, 4);
      assert.equal(execReport.realCustomerKept, 1);
      assert.equal(execReport.uncertainKept, 1);
      assert.equal(execReport.provenDummyDeleted, 2);
      assert.equal(execReport.sampleContohAfter, 1);
      assert.equal(execReport.sampleLeadId, SAMPLE_CONTOH_LEAD_ID);
      assert.equal(execReport.totalAfter, 3); // 1 real + 1 uncertain + 1 canonical CONTOH
      assert.deepEqual(execReport.deletedIds.sort(), ['LEAD-2026-001', 'LEAD-GUEST-999']);
      assert.equal(execReport.deletedDemoRegistrationIds.length, 1);
      assert.equal(execReport.deletedDemoSessionIds.length, 1);
      assert.equal(execReport.deletedOwnerDemoCodeIds.length, 1);

      assert.deepEqual(
        pgLeadsTable.map((r) => r.id).sort(),
        ['LEAD-REAL-1', SAMPLE_CONTOH_LEAD_ID, 'LEAD-UNCERTAIN-1']
      );
      assert.deepEqual(
        appStateValue.leads.map((l: any) => l.id).sort(),
        ['LEAD-REAL-1', SAMPLE_CONTOH_LEAD_ID, 'LEAD-UNCERTAIN-1']
      );
      assert.deepEqual(pgDemoRequests.map((r) => r.id), ['DREQ-REAL-1']);
      assert.equal(pgDemoSessions.length, 0);
      assert.equal(pgOwnerCodes.length, 0);
      assert.equal(appStateValue.notifications[0].leadId, 'LEAD-REAL-1');
      assert.equal(appStateValue.notifications[1].leadId, undefined);
      assert.equal(backups.length, 1);

      assert.equal(
        queries.some((q) => /\bLIKE\b/i.test(q.sql)),
        false,
        'Must NEVER execute broad LIKE delete queries'
      );
    });
  });

  describe('3. Local JSON Cleanup with Backup Snapshot', () => {
    it('creates backup file before deleting only proven dummy leads', () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-cleanup-test-'));
      const storePath = path.join(tmpDir, 'admin_store.json');
      const backupDir = path.join(tmpDir, 'backups');

      fs.writeFileSync(
        storePath,
        JSON.stringify({
          leads: [
            {
              id: 'LEAD-REAL-KEEP',
              name: 'PT Pelanggan Asli',
              email: 'direktur@pelangganasli.co.id',
              whatsapp: '081299988877',
              source: 'Website Demo Registration',
              status: 'Pending',
            },
            {
              id: 'LEAD-DUMMY-DEL',
              name: 'Smoke Test Client',
              email: 'smoke@test.id',
              whatsapp: '081234567890',
              source: 'Website',
              status: 'Baru',
            },
          ],
          demoRegistrations: [
            {
              id: 'DREQ-REAL-KEEP',
              leadId: 'LEAD-REAL-KEEP',
              fullName: 'PT Pelanggan Asli',
              email: 'direktur@pelangganasli.co.id',
            },
            {
              id: 'DREQ-DUMMY-DEL',
              leadId: 'LEAD-DUMMY-DEL',
              fullName: 'Smoke Test Client',
              email: 'smoke@test.id',
            },
          ],
          demoAccessSessions: [
            { id: 'DSESS-DUMMY-DEL', registrationId: 'DREQ-DUMMY-DEL', leadId: 'LEAD-DUMMY-DEL', demoSlug: 'hotel-resort' },
          ],
          ownerDemoCodes: [
            { id: 'ODC-DUMMY-DEL', code: 'DEMOSDI999', usedByEmail: 'guest-demosdi999@demo.smarttechindo.com' },
          ],
          notifications: [{ id: 'N1', leadId: 'LEAD-DUMMY-DEL' }],
        }),
        'utf8'
      );

      const report = runLocalJsonLeadCleanup({
        storeFilePath: storePath,
        backupDirPath: backupDir,
        dryRun: false,
        actor: 'test-runner',
      });

      assert.equal(report.executed, true);
      assert.equal(report.provenDummyDeleted, 1);
      assert.equal(report.realCustomerKept, 1);
      assert.equal(report.sampleContohAfter, 1);
      assert.equal(report.deletedDemoRegistrationIds.length, 1);
      assert.equal(report.deletedDemoSessionIds.length, 1);
      assert.equal(report.deletedOwnerDemoCodeIds.length, 1);
      assert.ok(report.backupPath && fs.existsSync(report.backupPath));

      const afterStore = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      assert.equal(afterStore.leads.length, 2); // 1 real + 1 canonical CONTOH
      assert.deepEqual(
        afterStore.leads.map((l: any) => l.id).sort(),
        ['LEAD-REAL-KEEP', SAMPLE_CONTOH_LEAD_ID]
      );
      const sample = afterStore.leads.find((l: any) => l.id === SAMPLE_CONTOH_LEAD_ID);
      assert.equal(sample.name, 'CONTOH');
      assert.equal(sample.sampleLabel, SAMPLE_CONTOH_LABEL);
      assert.equal(sample.status, SAMPLE_CONTOH_STATUS);
      assert.equal(sample.description, SAMPLE_CONTOH_DESCRIPTION);
      assert.equal(sample.email, '');
      assert.equal(sample.whatsapp, '-');
      assert.deepEqual(afterStore.demoRegistrations.map((r: any) => r.id), ['DREQ-REAL-KEEP']);
      assert.equal(afterStore.demoAccessSessions.length, 0);
      assert.equal(afterStore.ownerDemoCodes.length, 0);
      assert.equal(afterStore.notifications[0].leadId, undefined);

      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
  });

  describe('4. Root-Cause Prevention & Super Admin API Guards (Live Express App)', () => {
    let server: http.Server;
    let baseUrl = '';
    let adminStoreRef: any;
    let originalStoreJson: string | null = null;
    const storeFilePath = path.join(
      process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.resolve(process.cwd(), 'data'),
      'admin_store.json'
    );
    const adminJar: Record<string, string> = {};

    before(async () => {
      if (fs.existsSync(storeFilePath)) {
        originalStoreJson = fs.readFileSync(storeFilePath, 'utf8');
      }
      const mod = await import('../server.ts');
      const storeMod = await import('../src/server/adminStore.ts');
      adminStoreRef = storeMod.adminStore;
      await new Promise<void>((resolve) => {
        server = mod.app.listen(0, () => {
          const addr = server.address() as AddressInfo;
          baseUrl = `http://127.0.0.1:${addr.port}`;
          resolve();
        });
      });

      const verifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechTest',
        },
        body: JSON.stringify({
          email: 'owner@smarttech.id',
          password: 'TestSuperAdminPassword!2026',
        }),
      });
      assert.equal(verifyRes.status, 200, 'Super Admin login must succeed in test suite');
      Object.assign(adminJar, extractCookies(verifyRes));
    });

    after(async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (originalStoreJson !== null) {
        fs.writeFileSync(storeFilePath, originalStoreJson, 'utf8');
        adminStoreRef.reloadFromLocalDisk();
      }
    });

    it('Admin Quick Demo Code generate + multi-category redeem creates ZERO synthetic CRM leads', async () => {
      const leadsBefore = adminStoreRef.getAllLeads().length;

      const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechTest',
          Cookie: cookieHeader(adminJar),
        },
        body: JSON.stringify({}),
      });
      const genData: any = await genRes.json();
      assert.equal(genRes.status, 201, `Generate failed: ${JSON.stringify(genData)}`);
      const code = genData.data.code;
      assert.match(code, /^DEMOSDI\d{3}$/);
      assert.equal(adminStoreRef.getAllLeads().length, leadsBefore, 'Generating code must NOT add CRM lead');

      const redeem1 = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
        body: JSON.stringify({ code, slug: 'hotel-resort' }),
      });
      assert.equal(redeem1.status, 200);
      assert.equal(adminStoreRef.getAllLeads().length, leadsBefore, 'Redeeming Hotel must NOT add synthetic CRM lead');

      const redeem2 = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
        body: JSON.stringify({ code, slug: 'travel-agency' }),
      });
      assert.equal(redeem2.status, 200);
      assert.equal(adminStoreRef.getAllLeads().length, leadsBefore, 'Redeeming Travel must NOT add synthetic CRM lead');
    });

    it('Real visitor Request Demo submission DOES still create a real CRM lead', async () => {
      const leadsBefore = adminStoreRef.getAllLeads().length;
      const reqRes = await fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
        body: JSON.stringify({
          slug: 'hotel-resort',
          fullName: 'Ibu Ratna Kusumaningrum',
          email: 'ratna@hotelbintanglima.co.id',
          whatsapp: '081234509876',
          businessName: 'Hotel Bintang Lima Bali',
          businessCategory: 'Hotel & Resort',
          selectedService: 'Website Development',
          consent: true,
        }),
      });
      const reqData: any = await reqRes.json();
      assert.equal(reqRes.status, 201, `Request Demo failed: ${JSON.stringify(reqData)}`);
      assert.equal(adminStoreRef.getAllLeads().length, leadsBefore + 1, 'Real Request Demo MUST create CRM lead');
      const audit = auditCrmLeads(adminStoreRef.getAllLeads());
      const created = audit.realCustomerLeads.find((l) => l.email === 'ratna@hotelbintanglima.co.id');
      assert.ok(created, 'Real visitor lead must be classified as REAL_CUSTOMER (never dummy)');
    });

    it('enforces auth + explicit confirm on cleanup-audit and cleanup-execute endpoints', async () => {
      // Unauthenticated -> 401
      const r1 = await fetch(`${baseUrl}/api/admin/leads/cleanup-audit`);
      assert.equal(r1.status, 401);

      const r2 = await fetch(`${baseUrl}/api/admin/leads/cleanup-execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechTest' },
        body: JSON.stringify({ confirm: true }),
      });
      assert.equal(r2.status, 401);

      // Authenticated Super Admin audit -> 200
      const auditRes = await fetch(`${baseUrl}/api/admin/leads/cleanup-audit`, {
        headers: { Cookie: cookieHeader(adminJar) },
      });
      assert.equal(auditRes.status, 200);
      const auditJson: any = await auditRes.json();
      assert.equal(auditJson.success, true);
      assert.equal(auditJson.data.dryRun, true);
      assert.equal(auditJson.data.audit.provenDummyCount, 0);

      // Authenticated Super Admin execute without confirm: true -> 400
      const noConfirmRes = await fetch(`${baseUrl}/api/admin/leads/cleanup-execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechTest',
          Cookie: cookieHeader(adminJar),
        },
        body: JSON.stringify({}),
      });
      assert.equal(noConfirmRes.status, 400);
    });

    it('excludes canonical CONTOH sample lead from CRM KPIs, analytics, API totals, and CSV export', async () => {
      // Ensure strictly 1 canonical CONTOH exists alongside real leads
      const execRes = await fetch(`${baseUrl}/api/admin/leads/cleanup-execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechTest',
          Cookie: cookieHeader(adminJar),
        },
        body: JSON.stringify({ confirm: true }),
      });
      assert.equal(execRes.status, 200);
      const execJson: any = await execRes.json();
      assert.equal(execJson.data.sampleContohAfter, 1);

      // 1. GET /api/admin/leads shows CONTOH in list, but excludes it from `total`
      const leadsRes = await fetch(`${baseUrl}/api/admin/leads`, {
        headers: { Cookie: cookieHeader(adminJar) },
      });
      assert.equal(leadsRes.status, 200);
      const leadsJson: any = await leadsRes.json();
      const sampleRows = leadsJson.data.filter((l: any) => l.id === SAMPLE_CONTOH_LEAD_ID);
      assert.equal(sampleRows.length, 1, 'Exactly one canonical CONTOH lead must appear in leads list');
      assert.equal(leadsJson.sampleCount, 1);
      assert.equal(leadsJson.total, leadsJson.data.length - 1, 'total must exclude CONTOH sample lead');

      // 2. GET /api/admin/dashboard KPI totalLeads excludes CONTOH
      const dashRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
        headers: { Cookie: cookieHeader(adminJar) },
      });
      assert.equal(dashRes.status, 200);
      const dashJson: any = await dashRes.json();
      assert.equal(dashJson.data.kpi.totalLeads, leadsJson.total, 'Dashboard KPI totalLeads must exclude CONTOH');

      // 3. GET /api/admin/leads/analytics excludes CONTOH
      const analyticsRes = await fetch(`${baseUrl}/api/admin/leads/analytics`, {
        headers: { Cookie: cookieHeader(adminJar) },
      });
      assert.equal(analyticsRes.status, 200);
      const analyticsJson: any = await analyticsRes.json();
      assert.equal(analyticsJson.data.totals.totalLeads, leadsJson.total, 'Analytics totalLeads must exclude CONTOH');

      // 4. GET /api/admin/leads/export excludes CONTOH from CSV
      const csvRes = await fetch(`${baseUrl}/api/admin/leads/export`, {
        headers: { Cookie: cookieHeader(adminJar) },
      });
      assert.equal(csvRes.status, 200);
      const csvText = await csvRes.text();
      assert.equal(csvText.includes(SAMPLE_CONTOH_LEAD_ID), false, 'CSV export must NOT include LEAD-SAMPLE-CONTOH');
      assert.equal(csvText.includes('SAMPLE DATA'), false, 'CSV export must NOT include SAMPLE DATA row');
    });
  });
});
