import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'audit-remediation-test-session-secret-key-at-least-32-chars!!';
process.env.ADMIN_EMAIL = 'owner@smarttech.id';
process.env.ADMIN_PASSWORD = 'StrongOwnerPassword#2026!';

const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smarttech-remediation-'));
const repoStorePath = path.join(process.cwd(), 'data', 'admin_store.json');
if (fs.existsSync(repoStorePath)) {
  fs.copyFileSync(repoStorePath, path.join(tmpDataDir, 'admin_store.json'));
}
process.env.SMARTTECH_DATA_DIR = tmpDataDir;

function getSetCookies(res: Response): string[] {
  const anyHeaders = res.headers as any;
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie() as string[];
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function findSetCookie(res: Response, name: string): string {
  return getSetCookies(res).find((c) => c.startsWith(`${name}=`)) || '';
}

function extractCookiePair(setCookie: string): string {
  return setCookie.split(';')[0] || '';
}

function createSimulatedPostgresPool() {
  const ownerDemoCodes = new Map<string, any>();
  const demoRequests = new Map<string, any>();
  const portalSessions = new Map<string, any>();
  const adminSessions = new Map<string, any>();
  const executedSql: string[] = [];
  let injectNextDemoReq23505 = false;

  const toSnakeOwnerRow = (row: any) => ({ ...row });

  const normalizeKey = (s: any) => String(s || '').trim().toUpperCase();

  const pool = {
    async query(sqlRaw: string, params: any[] = []) {
      const sql = sqlRaw.replace(/\s+/g, ' ').trim();
      executedSql.push(sql);

      if (/^SELECT to_regclass\('public\.owner_demo_codes'\)/i.test(sql)) {
        return { rows: [{ exists: 'owner_demo_codes' }], rowCount: 1 };
      }
      if (/^SELECT column_name FROM information_schema\.columns WHERE table_schema = 'public' AND table_name = 'owner_demo_codes'/i.test(sql)) {
        return {
          rows: [
            'id', 'code', 'status', 'created_by_email', 'created_by_name', 'created_at', 'expires_at',
            'demo_category', 'demo_category_label', 'customer_name', 'customer_email', 'customer_whatsapp',
            'customer_business', 'lead_id', 'demo_request_id', 'revoked_at', 'revoked_by', 'revoked_reason',
            'used_at', 'used_by_name', 'used_by_email', 'used_by_whatsapp', 'used_by_business',
            'used_demo_id', 'used_demo_slug', 'used_demo_name', 'used_request_id', 'used_lead_id',
            'used_session_id', 'demo_access_status', 'source_type', 'notes', 'marketing_id',
            'referral_code', 'is_multi_use', 'usage_count', 'last_used_at', 'updated_at',
          ].map((column_name) => ({ column_name })),
          rowCount: 38,
        };
      }
      if (/has_customer_notes/i.test(sql)) {
        return {
          rows: [{
            demo_req_tbl: 'demo_access_requests',
            demo_codes_tbl: 'demo_access_codes',
            demo_sess_tbl: 'demo_access_sessions',
            leads_tbl: 'leads',
            has_customer_notes: true,
          }],
          rowCount: 1,
        };
      }
      if (/CREATE TABLE IF NOT EXISTS portal_sessions/i.test(sql) || /CREATE INDEX IF NOT EXISTS idx_portal_sessions_/i.test(sql)) {
        return { rows: [], rowCount: 0 };
      }
      if (/CREATE UNIQUE INDEX IF NOT EXISTS idx_demo_requests_unique_pending/i.test(sql)) {
        return { rows: [], rowCount: 0 };
      }
      if (/^(SAVEPOINT|RELEASE SAVEPOINT|ROLLBACK TO SAVEPOINT|ALTER TABLE|CREATE INDEX|SELECT pg_advisory)/i.test(sql)) {
        return { rows: [], rowCount: 0 };
      }

      // owner_demo_codes INSERT
      if (/^INSERT INTO owner_demo_codes/i.test(sql)) {
        const canonical = normalizeKey(params[1]);
        const isUpsert = /ON CONFLICT\s*\(code\)\s*DO UPDATE/i.test(sql);
        if (ownerDemoCodes.has(canonical) && !isUpsert) {
          const err: any = new Error('duplicate key value violates unique constraint');
          err.code = '23505';
          throw err;
        }
        if (ownerDemoCodes.has(canonical) && isUpsert) {
          const existing = ownerDemoCodes.get(canonical);
          return { rows: [toSnakeOwnerRow(existing)], rowCount: 1 };
        }
        const row = {
          id: params[0],
          code: canonical,
          status: 'ACTIVE',
          created_by_email: params[2],
          created_by_name: params[3],
          created_at: params[4],
          expires_at: params[5],
          demo_category: params[6],
          demo_category_label: params[7],
          customer_name: params[8],
          customer_email: params[9],
          customer_whatsapp: params[10],
          customer_business: params[11],
          lead_id: params[12],
          demo_request_id: params[13],
          revoked_at: null,
          revoked_by: null,
          revoked_reason: null,
          used_at: null,
          used_by_name: null,
          used_by_email: null,
          used_by_whatsapp: null,
          used_by_business: null,
          used_demo_id: null,
          used_demo_slug: null,
          used_demo_name: null,
          used_request_id: null,
          used_lead_id: null,
          used_session_id: null,
          demo_access_status: null,
          source_type: params[14],
          notes: params[15],
          marketing_id: params[16],
          referral_code: params[17],
          is_multi_use: Boolean(params[18]),
          usage_count: Number(params[19] || 0),
          last_used_at: params[20],
          updated_at: new Date().toISOString(),
        };
        ownerDemoCodes.set(canonical, row);
        return { rows: [toSnakeOwnerRow(row)], rowCount: 1 };
      }

      // owner_demo_codes SELECT single by code
      if (/FROM owner_demo_codes WHERE/i.test(sql) && params.length >= 1 && !/LIMIT 500/i.test(sql)) {
        const canonical = normalizeKey(params[0]);
        const row = ownerDemoCodes.get(canonical);
        return { rows: row ? [toSnakeOwnerRow(row)] : [], rowCount: row ? 1 : 0 };
      }

      // owner_demo_codes SELECT list
      if (/FROM owner_demo_codes/i.test(sql) && /^SELECT/i.test(sql)) {
        const rows = Array.from(ownerDemoCodes.values()).map(toSnakeOwnerRow);
        return { rows, rowCount: rows.length };
      }

      // owner_demo_codes claim UPDATE
      if (/^UPDATE owner_demo_codes SET used_at = COALESCE/i.test(sql)) {
        const canonical = normalizeKey(params[0]);
        const row = ownerDemoCodes.get(canonical);
        if (!row) return { rows: [], rowCount: 0 };
        if (row.status !== 'ACTIVE') return { rows: [], rowCount: 0 };
        if (row.expires_at && Date.parse(row.expires_at) <= Date.parse(params[1])) {
          return { rows: [], rowCount: 0 };
        }
        row.used_at = row.used_at || params[1];
        row.used_by_name = params[2];
        row.used_by_email = params[3];
        row.used_by_whatsapp = params[4];
        row.used_by_business = params[5];
        row.used_demo_id = params[6];
        row.used_demo_slug = params[7];
        row.used_demo_name = params[8];
        row.used_request_id = params[9];
        row.used_lead_id = params[10];
        row.used_session_id = params[11];
        row.demo_access_status = params[12];
        row.usage_count = Number(row.usage_count || 0) + 1;
        row.last_used_at = params[1];
        row.updated_at = new Date().toISOString();
        return { rows: [toSnakeOwnerRow(row)], rowCount: 1 };
      }

      // demo_access_requests INSERT/UPSERT
      if (/^INSERT INTO demo_access_requests/i.test(sql)) {
        const id = params[0];
        const leadId = params[1];
        const demoSlug = String(params[12] || '').trim().toLowerCase();
        const approvalStatus = params[14];
        const isPending = approvalStatus === 'Pending Approval' || approvalStatus === 'Under Review';

        if (injectNextDemoReq23505) {
          injectNextDemoReq23505 = false;
          const err: any = new Error('duplicate key value violates unique constraint "idx_demo_requests_unique_pending"');
          err.code = '23505';
          throw err;
        }

        if (isPending && !demoRequests.has(id)) {
          for (const existing of demoRequests.values()) {
            if (
              existing.lead_id === leadId &&
              String(existing.demo_slug || '').trim().toLowerCase() === demoSlug &&
              (existing.approval_status === 'Pending Approval' || existing.approval_status === 'Under Review')
            ) {
              const err: any = new Error('duplicate key value violates unique constraint "idx_demo_requests_unique_pending"');
              err.code = '23505';
              throw err;
            }
          }
        }

        const prev = demoRequests.get(id);
        const row = {
          id,
          lead_id: leadId,
          full_name: params[2],
          email: params[3],
          whatsapp: params[4],
          business_name: params[5],
          business_category: params[6],
          business_website: params[7],
          selected_service: params[8],
          customer_notes: params[9] ?? prev?.customer_notes ?? null,
          demo_id: params[10],
          demo_name: params[11],
          demo_slug: params[12],
          demo_url: params[13],
          approval_status: approvalStatus,
          access_status: params[15],
          pipeline_status: params[16],
          sales_pic: params[17],
          access_grant_token_hash: params[18],
          registered_at: params[19],
          reviewed_at: params[20],
          reviewed_by: params[21],
          approved_at: params[22],
          approved_by: params[23],
          rejected_at: params[24],
          rejected_by: params[25],
          rejection_reason: params[26],
          granted_at: params[27],
          expires_at: params[28],
          revoked_at: params[29],
          revoked_by: params[30],
          revoke_reason: params[31],
          first_accessed_at: params[32],
          last_accessed_at: params[33],
          total_access_count: params[34],
          admin_notes: JSON.parse(params[35] || '[]'),
          approval_history: JSON.parse(params[36] || '[]'),
          extensions: JSON.parse(params[37] || '[]'),
          customer_notification: JSON.parse(params[38] || '{}'),
          code_status: params[39],
          active_code_id: params[40],
          code_issued_at: params[41],
          code_expires_at: params[42],
          code_redeemed_at: params[43],
          demo_access_started_at: params[44],
          demo_duration_hours: params[45],
          active_session_id: params[46],
          updated_at: new Date().toISOString(),
        };
        demoRequests.set(id, row);
        return { rows: [row], rowCount: 1 };
      }

      // demo_access_requests SELECT pending by (lead_id, demo_slug)
      if (/FROM demo_access_requests WHERE lead_id = \$1 AND LOWER\(demo_slug\) = LOWER\(\$2\)/i.test(sql)) {
        const leadId = params[0];
        const demoSlug = String(params[1] || '').trim().toLowerCase();
        const found = Array.from(demoRequests.values()).find(
          (r) =>
            r.lead_id === leadId &&
            String(r.demo_slug || '').trim().toLowerCase() === demoSlug &&
            (r.approval_status === 'Pending Approval' || r.approval_status === 'Under Review')
        );
        return { rows: found ? [found] : [], rowCount: found ? 1 : 0 };
      }

      // demo_access_requests SELECT by id
      if (/FROM demo_access_requests WHERE id = \$1/i.test(sql)) {
        const found = demoRequests.get(params[0]);
        return { rows: found ? [found] : [], rowCount: found ? 1 : 0 };
      }

      // demo_access_requests SELECT list
      if (/FROM demo_access_requests/i.test(sql) && /^SELECT/i.test(sql)) {
        const rows = Array.from(demoRequests.values());
        return { rows, rowCount: rows.length };
      }

      // portal_sessions INSERT
      if (/^INSERT INTO portal_sessions/i.test(sql)) {
        const row = {
          id: params[0],
          client_id: params[1],
          token_hash: params[2],
          auth_method: params[3],
          ip_address: params[4],
          user_agent: params[5],
          created_at: params[6],
          expires_at: params[7],
          last_activity_at: params[8],
          revoked_at: null,
          revoke_reason: null,
        };
        portalSessions.set(row.token_hash, row);
        return { rows: [row], rowCount: 1 };
      }

      // portal_sessions SELECT by token_hash
      if (/FROM portal_sessions WHERE token_hash = \$1/i.test(sql)) {
        const found = portalSessions.get(params[0]);
        return { rows: found ? [found] : [], rowCount: found ? 1 : 0 };
      }

      // portal_sessions UPDATE revoke
      if (/^UPDATE portal_sessions SET revoked_at = NOW\(\)/i.test(sql)) {
        const found = portalSessions.get(params[1]);
        if (found && !found.revoked_at) {
          found.revoked_at = new Date().toISOString();
          found.revoke_reason = params[0];
          return { rows: [found], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }

      // portal_sessions UPDATE last_activity_at
      if (/^UPDATE portal_sessions SET last_activity_at = \$1 WHERE id = \$2/i.test(sql)) {
        for (const s of portalSessions.values()) {
          if (s.id === params[1]) s.last_activity_at = params[0];
        }
        return { rows: [], rowCount: 1 };
      }

      // admin_sessions support for real /api/admin/auth/login against simulated PG
      if (/CREATE TABLE IF NOT EXISTS admin_sessions/i.test(sql) || /CREATE INDEX IF NOT EXISTS idx_admin_sessions_/i.test(sql)) {
        return { rows: [], rowCount: 0 };
      }
      if (/^INSERT INTO admin_sessions/i.test(sql)) {
        const isOnConflict = /ON CONFLICT/i.test(sql);
        const row = {
          id: params[0],
          user_id: params[1],
          admin_email: params[2],
          admin_name: params[3],
          role: params[4],
          permissions: JSON.parse(params[5] || '[]'),
          token_hash: params[6],
          credential_version: params[7],
          expires_at: isOnConflict ? params[9] : params[11],
          last_activity_at: isOnConflict ? params[10] : params[12],
          revoked_at: null,
        };
        if (!isOnConflict || !adminSessions.has(row.token_hash)) {
          adminSessions.set(row.token_hash, row);
        }
        return { rows: [row], rowCount: 1 };
      }
      if (/FROM admin_sessions WHERE token_hash = \$1/i.test(sql)) {
        const found = adminSessions.get(params[0]);
        return { rows: found ? [found] : [], rowCount: found ? 1 : 0 };
      }

      // Default safe empty response for unrelated queries
      return { rows: [], rowCount: 0 };
    },
    async connect() {
      return {
        query: (sql: string, params?: any[]) => pool.query(sql, params),
        release: () => undefined,
      };
    },
  };

  return {
    pool,
    ownerDemoCodes,
    demoRequests,
    portalSessions,
    executedSql,
    triggerNextDemoReq23505() {
      injectNextDemoReq23505 = true;
    },
  };
}

async function run() {
  const { app, resolveCompanyWhatsAppConfig } = await import('../server.ts');
  const db = await import('../src/server/db.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');

  const simPg = createSimulatedPostgresPool();
  db.__setTestPoolOverride(simPg.pool as any);

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  const adminBootLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL!, password: process.env.ADMIN_PASSWORD! }),
  });
  const adminBootLoginJson = await adminBootLoginRes.json();
  const adminBootCookie = extractCookiePair(findSetCookie(adminBootLoginRes, 'st_admin_session'));
  const adminToken = adminBootLoginJson.token || issueAdminToken({
    email: process.env.ADMIN_EMAIL!,
    name: 'Super Admin QA',
    role: 'SUPER_ADMIN',
  });
  const adminHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(adminBootCookie ? { Cookie: adminBootCookie } : {}),
    Authorization: `Bearer ${adminToken}`,
  };

  try {
    console.log('1) Testing Priority 1 — owner_demo_codes 7 fields PG persistence, restart & redeem...');
    const manualRes = await adminStore.generateOwnerDemoCode({
      ownerEmail: 'owner@smarttech.id',
      ownerName: 'Owner QA',
      demoCategory: 'fashion-boutique',
      demoCategoryLabel: 'Boutique & Fashion',
      customerName: 'Siti Rahma',
      customerEmail: 'siti@rahma.id',
      customerWhatsapp: '081288889999',
      customerBusiness: 'Rahma Couture',
      notes: 'Manual admin 7-day code for VIP client',
      marketingId: 'MKT-TEST-01',
      referralCode: 'REFVIP01',
      isManualAdminDemo: true,
    });
    assert.equal(manualRes.success, true, `generateOwnerDemoCode failed: ${manualRes.error}`);
    const manualGen = manualRes.record!;
    assert.equal(manualGen.sourceType, 'manual_admin');
    assert.equal(manualGen.isMultiUse, true);
    assert.equal(manualGen.notes, 'Manual admin 7-day code for VIP client');
    assert.equal(manualGen.marketingId, 'MKT-TEST-01');
    assert.equal(manualGen.referralCode, 'REFVIP01');
    assert.equal(manualGen.usageCount, 0);
    const createdMs = Date.parse(manualGen.createdAt);
    const expiresMs = Date.parse(manualGen.expiresAt!);
    assert.equal(expiresMs - createdMs, 7 * 24 * 60 * 60 * 1000, 'Manual admin code must expire in 7 days');

    // Verify PG row written directly by generateOwnerDemoCode contains all 7 fields
    const storedPgRow = simPg.ownerDemoCodes.get(manualGen.code.toUpperCase());
    assert.ok(storedPgRow, 'generateOwnerDemoCode must persist row to PostgreSQL');
    assert.equal(storedPgRow.source_type, 'manual_admin');
    assert.equal(storedPgRow.notes, 'Manual admin 7-day code for VIP client');
    assert.equal(storedPgRow.marketing_id, 'MKT-TEST-01');
    assert.equal(storedPgRow.referral_code, 'REFVIP01');
    assert.equal(storedPgRow.is_multi_use, true);
    assert.equal(storedPgRow.usage_count, 0);

    // Simulate cold start: wipe in-memory ownerDemoCodes and reconcile from PG
    (adminStore as any).data.ownerDemoCodes = [];
    await (adminStore as any).reconcileDemoAccessTablesFromPostgres();
    const afterRestartCode = ((adminStore as any).data.ownerDemoCodes || []).find(
      (c: any) => String(c.code || '').toUpperCase() === manualGen.code.toUpperCase()
    );
    assert.ok(afterRestartCode, 'Manual code must survive simulated cold-start');
    assert.equal(afterRestartCode.sourceType, 'manual_admin', 'Must NOT degrade to quick_meeting');
    assert.equal(afterRestartCode.expiresAt, manualGen.expiresAt, '7-day expiry must remain intact');
    assert.equal(afterRestartCode.notes, 'Manual admin 7-day code for VIP client');
    assert.equal(afterRestartCode.marketingId, 'MKT-TEST-01');
    assert.equal(afterRestartCode.referralCode, 'REFVIP01');
    assert.equal(afterRestartCode.isMultiUse, true);

    // Redeem in PG -> usage_count increments, last_used_at set, status remains ACTIVE, sourceType unchanged
    const claimTs = new Date(Date.now() + 5000).toISOString();
    const claimRes = await db.claimOwnerDemoCodeInPostgres({
      code: manualGen.code,
      usedAt: claimTs,
      usedByName: 'Siti Rahma',
      usedByEmail: 'siti@rahma.id',
      usedByWhatsapp: '081288889999',
      usedByBusiness: 'Rahma Couture',
      usedDemoId: 'demo-fashion',
      usedDemoSlug: 'fashion-boutique',
      usedDemoName: 'Boutique & Fashion',
      usedRequestId: 'DREQ-CLAIM-1',
      usedLeadId: 'LD-CLAIM-1',
      usedSessionId: 'SESS-CLAIM-1',
      demoAccessStatus: 'Active',
    });
    assert.equal(claimRes.outcome, 'claimed');
    assert.equal(claimRes.record?.status, 'ACTIVE');
    assert.equal(claimRes.record?.sourceType, 'manual_admin');
    assert.equal(claimRes.record?.usageCount, 1);
    assert.equal(claimRes.record?.lastUsedAt, claimTs);
    assert.equal(claimRes.record?.expiresAt, manualGen.expiresAt);
    assert.equal(claimRes.record?.marketingId, 'MKT-TEST-01');

    // Second redeem (multi-use while active) increments usageCount to 2
    const claimTs2 = new Date(Date.now() + 10000).toISOString();
    const claimRes2 = await db.claimOwnerDemoCodeInPostgres({
      code: manualGen.code,
      usedAt: claimTs2,
      usedByName: 'Siti Rahma',
      usedByEmail: 'siti@rahma.id',
      usedByWhatsapp: '081288889999',
      usedByBusiness: 'Rahma Couture',
      usedDemoId: 'demo-restoran',
      usedDemoSlug: 'restoran',
      usedDemoName: 'Restoran',
      usedRequestId: 'DREQ-CLAIM-2',
      usedLeadId: 'LD-CLAIM-1',
      usedSessionId: 'SESS-CLAIM-2',
      demoAccessStatus: 'Active',
    });
    assert.equal(claimRes2.outcome, 'claimed');
    assert.equal(claimRes2.record?.usageCount, 2);
    assert.equal(claimRes2.record?.lastUsedAt, claimTs2);

    console.log('2) Testing Priority 2 — demo_access_requests.customer_notes PG persistence & CRM read...');
    const regNotesRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Dewi Lestari',
        email: 'dewi@lestariboutique.id',
        whatsapp: '081377770001',
        businessName: 'Lestari Boutique',
        businessCategory: 'Fashion & Retail',
        selectedService: 'E-Commerce Website',
        notes: 'Kami butuh integrasi ongkir JNE & payment QRIS.',
        consent: true,
      }),
    });
    assert.equal(regNotesRes.status, 201);
    const regNotesJson = await regNotesRes.json();
    const notesReqId = regNotesJson.data.registrationId;
    assert.ok(simPg.demoRequests.has(notesReqId), 'Demo request must be inserted into PG');
    assert.equal(
      simPg.demoRequests.get(notesReqId).customer_notes,
      'Kami butuh integrasi ongkir JNE & payment QRIS.'
    );

    // Simulate restart: wipe in-memory demoRegistrations and fetch through CRM Admin endpoint
    (adminStore as any).data.demoRegistrations = [];
    const crmRes = await fetch(`${baseUrl}/api/admin/demo-approvals`, {
      headers: adminHeaders,
    });
    assert.equal(crmRes.status, 200);
    const crmJson = await crmRes.json();
    const foundCrmReq = crmJson.data.registrations.find((r: any) => r.id === notesReqId);
    assert.ok(foundCrmReq, 'CRM Admin must return reconciled demo request');
    assert.equal(
      foundCrmReq.customerNotes,
      'Kami butuh integrasi ongkir JNE & payment QRIS.',
      'customerNotes must survive simulated cold-start and be returned in CRM Admin'
    );

    console.log('3) Testing Priority 5 — Duplicate pending demo request prevention (seq, concurrent, PG 23505)...');
    const dupRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Dewi Lestari',
        email: 'dewi@lestariboutique.id',
        whatsapp: '081377770001',
        businessName: 'Lestari Boutique',
        businessCategory: 'Fashion & Retail',
        selectedService: 'E-Commerce Website',
        notes: 'Permintaan ganda kedua',
        consent: true,
      }),
    });
    assert.equal(dupRes.status, 200, 'Duplicate pending request should return 200');
    const dupJson = await dupRes.json();
    assert.equal(dupJson.isDuplicatePending, true);
    assert.equal(dupJson.data.registrationId, notesReqId, 'Must return the existing pending registrationId');

    // Concurrent duplicate registrations
    const concurrentPayload = {
      slug: 'hotel-resort',
      fullName: 'Andi Pratama',
      email: 'andi@pratamahotel.id',
      whatsapp: '081377770002',
      businessName: 'Pratama Hotel',
      businessCategory: 'Hotel & Hospitality',
      selectedService: 'Website Development',
      consent: true,
    };
    const [c1, c2, c3] = await Promise.all([
      fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(concurrentPayload),
      }),
      fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(concurrentPayload),
      }),
      fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(concurrentPayload),
      }),
    ]);
    const [cj1, cj2, cj3] = await Promise.all([c1.json(), c2.json(), c3.json()]);
    assert.equal(cj1.data.registrationId, cj2.data.registrationId);
    assert.equal(cj2.data.registrationId, cj3.data.registrationId);
    const createdStatuses = [c1.status, c2.status, c3.status];
    assert.equal(createdStatuses.filter((s) => s === 201).length, 1, 'Exactly one concurrent request should create (201)');
    assert.equal(createdStatuses.filter((s) => s === 200).length, 2, 'Other concurrent requests should deduplicate (200)');

    // Different category for same lead IS allowed
    const diffCatRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...concurrentPayload,
        slug: 'restoran',
      }),
    });
    assert.equal(diffCatRes.status, 201, 'Different demo category for same lead must be allowed');
    const diffCatJson = await diffCatRes.json();
    assert.notEqual(diffCatJson.data.registrationId, cj1.data.registrationId);

    // After previous request is Rejected/Approved, a new request for same category IS allowed
    const rejectRes = adminStore.rejectDemoRequest(
      notesReqId,
      'Admin QA',
      'Selesai ditinjau untuk pengujian pengajuan ulang.'
    );
    assert.equal(rejectRes.success, true);
    await db.upsertDemoRequestInPostgresWithStatus(rejectRes.registration);

    const afterDoneRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Dewi Lestari',
        email: 'dewi@lestariboutique.id',
        whatsapp: '081377770001',
        businessName: 'Lestari Boutique',
        businessCategory: 'Fashion & Retail',
        selectedService: 'E-Commerce Website',
        consent: true,
      }),
    });
    assert.equal(afterDoneRes.status, 201, 'New request after prior request resolved must be allowed');
    const afterDoneJson = await afterDoneRes.json();
    assert.notEqual(afterDoneJson.data.registrationId, notesReqId);

    // Simulated PG 23505 race recovery returns existing pending request
    simPg.triggerNextDemoReq23505();
    const raceRecover = await db.upsertDemoRequestInPostgresWithStatus({
      id: 'DREQ-RACE-NEW',
      leadId: regNotesJson.data.leadId,
      fullName: 'Dewi Lestari',
      email: 'dewi@lestariboutique.id',
      whatsapp: '081377770001',
      businessName: 'Lestari Boutique',
      demoSlug: 'fashion-boutique',
      approvalStatus: 'Pending Approval',
    });
    assert.equal(raceRecover.ok, true);
    assert.equal(raceRecover.duplicatePending, true);
    assert.equal(raceRecover.existingRequest?.id, afterDoneJson.data.registrationId);

    console.log('4) Testing Priority 4 — Client Portal HttpOnly cookie auth, CSRF, logout & non-regression...');
    const clientA = adminStore.createClient({
      name: 'Client Alpha',
      email: 'alpha@remediation.test',
      phone: '081200000011',
      company: 'Alpha Corp',
    });
    const clientB = adminStore.createClient({
      name: 'Client Beta',
      email: 'beta@remediation.test',
      phone: '081200000022',
      company: 'Beta Corp',
    });
    const projA = adminStore.createProject({
      clientId: clientA.id,
      clientName: clientA.name,
      clientEmail: clientA.email,
      title: 'Alpha Project',
      service: 'Website Development',
      category: 'Company Profile',
      status: 'In Progress',
      progress: 40,
      budget: 15000000,
    });
    const projB = adminStore.createProject({
      clientId: clientB.id,
      clientName: clientB.name,
      clientEmail: clientB.email,
      title: 'Beta Project',
      service: 'Website Development',
      category: 'E-Commerce',
      status: 'In Progress',
      progress: 60,
      budget: 25000000,
    });

    // HTTPS proxy header check for Secure; SameSite=None; Partitioned
    const loginRes = await fetch(`${baseUrl}/api/portal/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
      },
      body: JSON.stringify({ code: clientA.portalAccessCode }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.accessCode, undefined, 'Login JSON must NOT return portalAccessCode');
    const setCookieHeader = findSetCookie(loginRes, 'st_portal_session');
    assert.ok(setCookieHeader, 'Must set st_portal_session cookie');
    assert.ok(/HttpOnly/i.test(setCookieHeader), 'Cookie must be HttpOnly');
    assert.ok(/Secure/i.test(setCookieHeader), 'Cookie must be Secure on HTTPS');
    assert.ok(/SameSite=None/i.test(setCookieHeader), 'Cookie must use SameSite=None on HTTPS');
    assert.ok(/Partitioned/i.test(setCookieHeader), 'Cookie must be Partitioned on HTTPS');
    const cookieA = extractCookiePair(setCookieHeader);
    assert.equal(simPg.portalSessions.size, 1, 'Portal session hash must be stored in PostgreSQL');

    // Refresh via /api/portal/session
    const sessRes = await fetch(`${baseUrl}/api/portal/session`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(sessRes.status, 200);
    const sessJson = await sessRes.json();
    assert.equal(sessJson.authenticated, true);
    assert.equal(sessJson.accessCode, undefined, 'Session JSON must NOT return portalAccessCode');
    assert.equal(sessJson.client.id, clientA.id);

    // Dashboard project read succeeds with cookie
    const dashProjRes = await fetch(`${baseUrl}/api/portal/project/${encodeURIComponent(projA.id)}`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(dashProjRes.status, 200);

    // ?code= and x-portal-code disabled
    assert.equal(
      (await fetch(`${baseUrl}/api/portal/project/${encodeURIComponent(projA.id)}?code=${encodeURIComponent(clientA.portalAccessCode)}`)).status,
      401
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/portal/project/${encodeURIComponent(projA.id)}`, {
        headers: { 'x-portal-code': clientA.portalAccessCode },
      })).status,
      401
    );

    // Cross-site CSRF mutation rejected (403)
    const csrfBlocked = await fetch(`${baseUrl}/api/portal/support/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieA,
        Origin: 'https://evil.example',
        'Sec-Fetch-Site': 'cross-site',
      },
      body: JSON.stringify({
        subject: 'CSRF Test',
        description: 'Should be blocked by CSRF protection.',
      }),
    });
    assert.equal(csrfBlocked.status, 403, 'Cross-site CSRF mutation must be blocked with 403');

    console.log('5) Testing Priority 3 — Support ticket project ownership validation...');
    const portalMutationHeaders = {
      'Content-Type': 'application/json',
      Cookie: cookieA,
      Origin: baseUrl,
      'X-Requested-With': 'SmartTechPortalClient',
    };

    // (a) Own project -> 201, spoofed clientId ignored
    const ownTicketRes = await fetch(`${baseUrl}/api/portal/support/tickets`, {
      method: 'POST',
      headers: portalMutationHeaders,
      body: JSON.stringify({
        clientId: clientB.id, // spoofed!
        projectId: projA.id,
        category: 'Technical Support',
        subject: 'Own project ticket',
        description: 'Kendala pada halaman utama proyek milik saya.',
      }),
    });
    assert.equal(ownTicketRes.status, 201);
    const ownTicketJson = await ownTicketRes.json();
    assert.equal(ownTicketJson.data.clientId, clientA.id, 'Must bind ticket to authenticated clientId, ignoring spoofed clientId');
    assert.equal(ownTicketJson.data.projectId, projA.id);

    // (b) Other client's project -> 403
    const otherProjRes = await fetch(`${baseUrl}/api/portal/support/tickets`, {
      method: 'POST',
      headers: portalMutationHeaders,
      body: JSON.stringify({
        projectId: projB.id,
        category: 'Technical Support',
        subject: 'Cross-tenant attempt',
        description: 'Mencoba akses proyek klien lain.',
      }),
    });
    assert.equal(otherProjRes.status, 403, 'Must reject other client projectId with 403');

    // (c) Non-existent projectId -> 404
    const missingProjRes = await fetch(`${baseUrl}/api/portal/support/tickets`, {
      method: 'POST',
      headers: portalMutationHeaders,
      body: JSON.stringify({
        projectId: 'PRJ-DOES-NOT-EXIST-999',
        category: 'Technical Support',
        subject: 'Invalid project',
        description: 'Mencoba projectId yang tidak valid.',
      }),
    });
    assert.equal(missingProjRes.status, 404, 'Must reject non-existent projectId with 404');

    // (d) Ticket without projectId -> 201
    const noProjRes = await fetch(`${baseUrl}/api/portal/support/tickets`, {
      method: 'POST',
      headers: portalMutationHeaders,
      body: JSON.stringify({
        category: 'General',
        subject: 'General inquiry without project',
        description: 'Pertanyaan umum tanpa projectId.',
      }),
    });
    assert.equal(noProjRes.status, 201, 'Ticket without projectId must remain allowed');
    const noProjJson = await noProjRes.json();
    assert.equal(noProjJson.data.clientId, clientA.id);

    // Logout revokes session & clears cookie; subsequent access rejected
    const logoutRes = await fetch(`${baseUrl}/api/portal/logout`, {
      method: 'POST',
      headers: portalMutationHeaders,
    });
    assert.equal(logoutRes.status, 200);
    const clearedCookie = findSetCookie(logoutRes, 'st_portal_session');
    assert.ok(/Max-Age=0/i.test(clearedCookie), 'Logout must clear st_portal_session cookie');
    const afterLogoutSess = await (await fetch(`${baseUrl}/api/portal/session`, {
      headers: { Cookie: cookieA },
    })).json();
    assert.equal(afterLogoutSess.authenticated, false, 'Revoked session cookie must fail after logout');
    assert.equal(
      (await fetch(`${baseUrl}/api/portal/project/${encodeURIComponent(projA.id)}`, {
        headers: { Cookie: cookieA },
      })).status,
      401
    );

    // Admin & Marketing logins still work (non-regression)
    const adminLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
    });
    assert.equal(adminLoginRes.status, 200, 'Admin login must continue working');

    console.log('6) Testing Priority 6 — WhatsApp company number validation & placeholder removal...');
    const repoRawStore = JSON.parse(fs.readFileSync(repoStorePath, 'utf8'));
    assert.notEqual(
      repoRawStore?.settings?.studioPhone,
      '+62 812-3456-7890',
      'data/admin_store.json must NOT contain placeholder studioPhone'
    );
    const origNodeEnv = process.env.NODE_ENV;
    const origVercelEnv = process.env.VERCEL_ENV;
    const origCompanyWa = process.env.COMPANY_WHATSAPP_NUMBER;
    try {
      process.env.NODE_ENV = 'production';
      process.env.VERCEL_ENV = 'production';
      delete process.env.COMPANY_WHATSAPP_NUMBER;
      const missingProd = resolveCompanyWhatsAppConfig();
      assert.equal(missingProd.configured, false);
      assert.equal(missingProd.officialCompanyPhone, null);
      assert.ok(missingProd.error?.includes('COMPANY_WHATSAPP_NUMBER'));

      const cfgRes = await (await fetch(`${baseUrl}/api/admin/marketing-demo/config`, {
        headers: adminHeaders,
      })).json();
      assert.equal(cfgRes.data.companyWhatsAppConfigured, false);
      assert.equal(cfgRes.data.officialCompanyPhone, null);

      for (const bad of ['+62 812-3456-7890', '081234567890', '6281234567890', '123']) {
        process.env.COMPANY_WHATSAPP_NUMBER = bad;
        const badRes = resolveCompanyWhatsAppConfig();
        assert.equal(badRes.configured, false, `Must reject invalid/placeholder number: ${bad}`);
        assert.equal(badRes.officialCompanyPhone, null);
      }

      process.env.COMPANY_WHATSAPP_NUMBER = '+62 851-7999-4321';
      const validRes = resolveCompanyWhatsAppConfig();
      assert.equal(validRes.configured, true);
      assert.equal(validRes.officialCompanyPhone, '+62 851-7999-4321');
      assert.equal(validRes.normalizedDigits, '6285179994321');
    } finally {
      process.env.NODE_ENV = origNodeEnv;
      if (origVercelEnv === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = origVercelEnv;
      if (origCompanyWa === undefined) delete process.env.COMPANY_WHATSAPP_NUMBER;
      else process.env.COMPANY_WHATSAPP_NUMBER = origCompanyWa;
    }

    console.log('✅ All 6 priority remediation tests passed!');
  } finally {
    db.__setTestPoolOverride(null);
    server.close();
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('❌ Remediation test suite failed:', err);
  process.exit(1);
});
