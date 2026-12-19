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

      let appStateValue = {
        leads: pgLeadsTable.map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
          whatsapp: r.whatsapp,
          source: r.source,
          status: r.status,
          createdAt: r.created_at,
        })),
        notifications: [
          { id: 'N-1', leadId: 'LEAD-REAL-1', title: 'Real' },
          { id: 'N-2', leadId: 'LEAD-GUEST-999', title: 'Dummy' },
        ],
      };

      const backups: any[] = [];

      const mockClient = {
        query: async (sql: string, params?: any[]) => {
          queries.push({ sql: sql.trim(), params });
          const norm = sql.trim().toUpperCase();
          if (norm === 'BEGIN' || norm === 'COMMIT' || norm === 'ROLLBACK') {
            return { rows: [], rowCount: 0 };
          }
          if (norm.startsWith('SELECT * FROM LEADS')) {
            return { rows: [...pgLeadsTable], rowCount: pgLeadsTable.length };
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
          if (norm.startsWith('DELETE FROM LEADS WHERE ID = ANY($1::TEXT[])')) {
            const ids = new Set<string>(params?.[0] || []);
            const before = pgLeadsTable.length;
            pgLeadsTable = pgLeadsTable.filter((r) => !ids.has(r.id));
            return { rows: [], rowCount: before - pgLeadsTable.length };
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
      assert.equal(execReport.totalAfter, 2);
      assert.deepEqual(execReport.deletedIds.sort(), ['LEAD-2026-001', 'LEAD-GUEST-999']);

      assert.deepEqual(
        pgLeadsTable.map((r) => r.id).sort(),
        ['LEAD-REAL-1', 'LEAD-UNCERTAIN-1']
      );
      assert.deepEqual(
        appStateValue.leads.map((l) => l.id).sort(),
        ['LEAD-REAL-1', 'LEAD-UNCERTAIN-1']
      );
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
      assert.ok(report.backupPath && fs.existsSync(report.backupPath));

      const afterStore = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      assert.equal(afterStore.leads.length, 1);
      assert.equal(afterStore.leads[0].id, 'LEAD-REAL-KEEP');
      assert.equal(afterStore.notifications[0].leadId, undefined);

      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
  });

  describe('4. Root-Cause Prevention & Super Admin API Guards (Live Express App)', () => {
    let server: http.Server;
    let baseUrl = '';
    let adminStoreRef: any;
    let originalStoreJson: string | null = null;
    const storeFilePath = path.resolve(process.cwd(), 'data', 'admin_store.json');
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
  });
});
