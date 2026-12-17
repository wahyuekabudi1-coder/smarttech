import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

/**
 * END-TO-END REGRESSION TEST — GENERATED DEMO CODE PERSISTENCE & REDEMPTION CONSISTENCY
 *
 * Verifies:
 * 1. PostgreSQL URL parsing accepts IPv6 hosts, passwords with brackets, and quoted env strings,
 *    while still rejecting placeholders.
 * 2. Non-secret DB identity diagnostics never leak credentials/PINs/tokens.
 * 3. Full E2E Generate -> DB Save -> Redeem -> Verify Access -> Second-use Rejection.
 * 4. WhatsApp copy-paste resilience (invisible Unicode LRM/RLM/zero-width marks, lowercase,
 *    leading/trailing spaces) while strictly rejecting internal spaces/hyphens.
 * 5. Multi-instance serverless simulation backed by simulated PostgreSQL `owner_demo_codes`:
 *    Instance A generates -> Instance B (wiped RAM!) redeems -> Instance C (wiped RAM!) rejected as USED.
 * 6. Self-healing schema migration retry on PostgreSQL `42703` (missing column on legacy Production DB).
 * 7. Hard serverless guard: refuses silent RAM-only fallback when `VERCEL=1` and `pool === null` (returns 503).
 * 8. DB connection outage (`ECONNREFUSED`) returns 503 server_error, NEVER fake `401 not_found`.
 * 9. Safe diagnostic logs emit structured fields without leaking PIN, SESSION_SECRET, cookies, or tokens.
 */

process.env.NODE_ENV = 'test';
const TEST_PIN = 'SuperSecretPinForTest2026!';
const TEST_SESSION_SECRET = 'SuperSecretSessionKeyThatMustNeverAppearInAnyLog2026!';
process.env.DEMO_GENERATOR_PIN = TEST_PIN;
process.env.SESSION_SECRET = TEST_SESSION_SECRET;
process.env.ADMIN_EMAIL = 'admin@smarttech.id';

const STORE_FILE = path.join(process.cwd(), 'data', 'admin_store.json');
const originalStoreSnapshot = fs.existsSync(STORE_FILE)
  ? fs.readFileSync(STORE_FILE, 'utf-8')
  : null;

function restoreStoreSnapshot() {
  if (originalStoreSnapshot !== null) {
    fs.writeFileSync(STORE_FILE, originalStoreSnapshot, 'utf-8');
  }
}

function getSetCookies(res: Response): string[] {
  const anyHeaders = res.headers as any;
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function extractCookieValue(setCookies: string[], name: string): string | null {
  for (const line of setCookies) {
    const match = line.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
    if (match) return match[1];
  }
  return null;
}

/**
 * Stateful in-memory PostgreSQL Pool simulator implementing the exact SQL statements used by:
 * - ensureOwnerDemoCodesTable
 * - ensureDemoGeneratorSessionTable
 * - insertDemoGeneratorSessionInPostgres / findDemoGeneratorSessionByTokenHashInPostgres
 * - fetchOwnerDemoCodeStringsFromPostgres / fetchOwnerDemoCodesFromPostgres / fetchOwnerDemoCodeByCodeFromPostgres
 * - insertOwnerDemoCodeInPostgres / claimOwnerDemoCodeInPostgres / revokeOwnerDemoCodeInPostgres
 * - upsertDemoRequestInPostgres / upsertDemoSessionInPostgres / upsertLeadAndActivitiesInPostgres
 */
function createSimulatedPostgresPool(options?: {
  simulateMissingColumnOnce?: boolean;
  simulateConnectionError?: boolean;
}) {
  const ownerDemoCodes = new Map<string, Record<string, any>>();
  const demoGenSessions = new Map<string, Record<string, any>>();
  const demoRequests = new Map<string, Record<string, any>>();
  const demoSessions = new Map<string, Record<string, any>>();
  let missingColumnTriggered = false;
  let alterCount = 0;

  const query = async (sql: string, params: any[] = []) => {
    const normalizedSql = sql.replace(/\s+/g, ' ').trim();

    if (options?.simulateConnectionError) {
      const err: any = new Error('connect ECONNREFUSED 127.0.0.1:5432');
      err.code = 'ECONNREFUSED';
      throw err;
    }

    // 1. Table existence & column check for owner_demo_codes
    if (normalizedSql.includes("to_regclass('public.owner_demo_codes')")) {
      return {
        rowCount: 1,
        rows: [
          {
            tbl: 'owner_demo_codes',
            matched_columns: options?.simulateMissingColumnOnce && alterCount === 0 ? 3 : 11,
          },
        ],
      };
    }

    // 2. ALTER TABLE / CREATE INDEX / CREATE TABLE DDL
    if (
      normalizedSql.startsWith('ALTER TABLE owner_demo_codes') ||
      normalizedSql.startsWith('CREATE INDEX IF NOT EXISTS') ||
      normalizedSql.startsWith('CREATE TABLE IF NOT EXISTS')
    ) {
      if (normalizedSql.startsWith('ALTER TABLE owner_demo_codes')) {
        alterCount += 1;
      }
      return { rowCount: 0, rows: [] };
    }

    // 3. demo_generator_sessions check & CRUD
    if (normalizedSql.includes("to_regclass('public.demo_generator_sessions')")) {
      return { rowCount: 1, rows: [{ sess_tbl: 'demo_generator_sessions' }] };
    }
    if (normalizedSql.startsWith('INSERT INTO demo_generator_sessions')) {
      const row = {
        id: params[0],
        admin_email: params[1],
        admin_name: params[2],
        admin_role: params[3],
        token_hash: params[4],
        auth_method: params[5],
        ip_address: params[6],
        user_agent: params[7],
        expires_at: params[8],
        revoked_at: null,
        created_at: params[9],
        last_used_at: params[10],
      };
      demoGenSessions.set(String(row.token_hash), row);
      return { rowCount: 1, rows: [row] };
    }
    if (normalizedSql.includes('FROM demo_generator_sessions WHERE token_hash = $1')) {
      const row = demoGenSessions.get(String(params[0]));
      return { rowCount: row ? 1 : 0, rows: row ? [row] : [] };
    }

    // Simulate legacy PG 42703 missing column error once on SELECT/INSERT owner_demo_codes
    if (
      options?.simulateMissingColumnOnce &&
      !missingColumnTriggered &&
      (normalizedSql.includes('FROM owner_demo_codes') || normalizedSql.startsWith('INSERT INTO owner_demo_codes'))
    ) {
      missingColumnTriggered = true;
      const err: any = new Error('column "demo_category" of relation "owner_demo_codes" does not exist');
      err.code = '42703';
      throw err;
    }

    // 4. SELECT code FROM owner_demo_codes
    if (normalizedSql === 'SELECT code FROM owner_demo_codes') {
      const rows = Array.from(ownerDemoCodes.values()).map((r) => ({ code: r.code }));
      return { rowCount: rows.length, rows };
    }

    // 5. SELECT ... FROM owner_demo_codes WHERE code = $1 LIMIT 1
    if (normalizedSql.includes('FROM owner_demo_codes WHERE code = $1 LIMIT 1')) {
      const target = String(params[0] || '');
      const row = Array.from(ownerDemoCodes.values()).find((r) => r.code === target);
      return { rowCount: row ? 1 : 0, rows: row ? [row] : [] };
    }

    // 6. SELECT ... FROM owner_demo_codes WHERE UPPER(BTRIM(code)) = $1 LIMIT 1
    if (normalizedSql.includes('FROM owner_demo_codes WHERE UPPER(BTRIM(code)) = $1 LIMIT 1')) {
      const target = String(params[0] || '').trim().toUpperCase();
      const row = Array.from(ownerDemoCodes.values()).find(
        (r) => String(r.code || '').trim().toUpperCase() === target
      );
      return { rowCount: row ? 1 : 0, rows: row ? [row] : [] };
    }

    // 7. SELECT ... FROM owner_demo_codes ORDER BY created_at DESC
    if (normalizedSql.includes('FROM owner_demo_codes ORDER BY created_at DESC')) {
      const rows = Array.from(ownerDemoCodes.values()).sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
      );
      return { rowCount: rows.length, rows };
    }

    // 8. INSERT INTO owner_demo_codes (...) RETURNING ...
    if (normalizedSql.startsWith('INSERT INTO owner_demo_codes')) {
      const code = String(params[1] || '');
      if (ownerDemoCodes.has(code)) {
        const dupErr: any = new Error('duplicate key value violates unique constraint');
        dupErr.code = '23505';
        throw dupErr;
      }
      const row = {
        id: params[0],
        code,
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
      };
      ownerDemoCodes.set(code, row);
      return { rowCount: 1, rows: [row] };
    }

    // 9. UPDATE owner_demo_codes SET status = 'USED' ...
    if (normalizedSql.startsWith("UPDATE owner_demo_codes SET status = 'USED'")) {
      const target = String(params[0] || '').trim().toUpperCase();
      const usedAt = String(params[1] || '');
      const row = Array.from(ownerDemoCodes.values()).find(
        (r) => String(r.code || '').trim().toUpperCase() === target
      );
      if (
        row &&
        row.status === 'ACTIVE' &&
        (!row.expires_at || Date.parse(row.expires_at) > Date.parse(usedAt))
      ) {
        row.status = 'USED';
        row.used_at = usedAt;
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
        return { rowCount: 1, rows: [row] };
      }
      return { rowCount: 0, rows: [] };
    }

    // 10. SELECT status, expires_at FROM owner_demo_codes WHERE ...
    if (normalizedSql.includes('SELECT status, expires_at FROM owner_demo_codes')) {
      const target = String(params[0] || '').trim().toUpperCase();
      const row = Array.from(ownerDemoCodes.values()).find(
        (r) => String(r.code || '').trim().toUpperCase() === target
      );
      return { rowCount: row ? 1 : 0, rows: row ? [row] : [] };
    }

    // 11. Secondary writes & lookups (demo_requests, demo_access_sessions, leads, activity_logs, audit logs)
    if (normalizedSql.startsWith('INSERT INTO demo_requests')) {
      demoRequests.set(String(params[0]), { id: params[0], demo_slug: params[2] });
      return { rowCount: 1, rows: [] };
    }
    if (normalizedSql.startsWith('INSERT INTO demo_access_sessions')) {
      demoSessions.set(String(params[0]), { id: params[0], request_id: params[1] });
      return { rowCount: 1, rows: [] };
    }
    if (
      normalizedSql.startsWith('INSERT INTO activity_logs') ||
      normalizedSql.startsWith('INSERT INTO demo_access_audit_logs') ||
      normalizedSql.startsWith('INSERT INTO leads') ||
      normalizedSql.startsWith('INSERT INTO lead_activities') ||
      normalizedSql.includes('FROM admin_users')
    ) {
      return { rowCount: 0, rows: [] };
    }

    return { rowCount: 0, rows: [] };
  };

  return {
    pool: {
      query,
      totalCount: 1,
      idleCount: 1,
      waitingCount: 0,
      connect: async () => ({ query, release: () => {} }),
    } as any,
    ownerDemoCodes,
    demoGenSessions,
    getAlterCount: () => alterCount,
  };
}

async function runTests() {
  console.log('Running E2E Regression Suite — Generated Demo Code Persistence & Redemption Consistency...');

  const {
    isValidPostgresUrl,
    getDatabaseIdentityDiagnostics,
    __setTestPoolOverride,
  } = await import('../src/server/db.ts');
  const { AdminStore, adminStore } = await import('../src/server/adminStore.ts');
  const { resetDemoGeneratorPinTestState } = await import('../src/server/demoGeneratorPinAuth.ts');
  const { default: app } = await import('../server.ts');

  // --------------------------------------------------------------------------
  // 1. PostgreSQL URL Validation & Safe Identity Diagnostics
  // --------------------------------------------------------------------------
  assert.equal(
    isValidPostgresUrl('postgresql://postgres:MyP@ss[123]@db.example.supabase.co:5432/postgres'),
    true,
    'isValidPostgresUrl must accept passwords containing brackets [ ]'
  );
  assert.equal(
    isValidPostgresUrl('postgresql://postgres:secret@[2600:1f18:2489:8200::1]:5432/postgres'),
    true,
    'isValidPostgresUrl must accept IPv6 PostgreSQL hosts'
  );
  assert.equal(
    isValidPostgresUrl('"postgresql://postgres:secret@db.example.co:5432/postgres"'),
    true,
    'isValidPostgresUrl must handle accidentally quoted env connection strings'
  );
  assert.equal(
    isValidPostgresUrl('postgresql://postgres:[YOUR-PASSWORD]@db.example.supabase.co:5432/postgres'),
    false,
    'isValidPostgresUrl must reject [YOUR-PASSWORD] placeholders'
  );
  assert.equal(
    isValidPostgresUrl('postgresql://postgres:<password>@db.example.co:5432/postgres'),
    false,
    'isValidPostgresUrl must reject <password> placeholders'
  );
  const diag = getDatabaseIdentityDiagnostics();
  assert.ok(
    diag.storageMode === 'postgres' || diag.storageMode === 'local_file',
    'getDatabaseIdentityDiagnostics must return valid storageMode'
  );
  assert.ok(!JSON.stringify(diag).includes(TEST_PIN), 'Diagnostics must never expose PIN');
  assert.ok(
    !JSON.stringify(diag).includes(TEST_SESSION_SECRET),
    'Diagnostics must never expose SESSION_SECRET'
  );
  console.log('  [PASS] 1. PostgreSQL URL validation & non-secret DB identity diagnostics');

  // --------------------------------------------------------------------------
  // 2. Normalization & WhatsApp Invisible Unicode Copy-Paste Resilience
  // --------------------------------------------------------------------------
  assert.equal(AdminStore.isOwnerDemoCodeCandidate('\u200EDEMOSDI482\u200F'), true);
  assert.equal(AdminStore.normalizeOwnerDemoCodeInput('\u200E  demosdi482 \u200F\uFEFF'), 'DEMOSDI482');
  assert.equal(AdminStore.normalizeOwnerDemoCodeInput('\u00A0DEMOSDI007\u00A0'), 'DEMOSDI007');
  assert.equal(AdminStore.normalizeOwnerDemoCodeInput('DEMO SDI 482'), null);
  assert.equal(AdminStore.normalizeOwnerDemoCodeInput('DEMOSDI-482'), null);
  assert.equal(AdminStore.normalizeOwnerDemoCodeInput('DEMOSDI1234'), null);
  console.log('  [PASS] 2. Canonical DEMOSDI### normalization handles WhatsApp invisible chars & rejects invalid formats');

  // Spin up ephemeral HTTP server for real E2E endpoint tests
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const originHeaders = {
    Origin: baseUrl,
    Host: `127.0.0.1:${address.port}`,
    'Content-Type': 'application/json',
  };

  // Capture console logs to audit diagnostic fields & zero-secret guarantee
  const capturedLogs: string[] = [];
  const origInfo = console.info;
  const origWarn = console.warn;
  const origError = console.error;
  console.info = (...args: any[]) => {
    capturedLogs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  };
  console.warn = (...args: any[]) => {
    capturedLogs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  };
  console.error = (...args: any[]) => {
    capturedLogs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  };

  try {
    // ------------------------------------------------------------------------
    // 3. Multi-Instance Serverless Simulation with Simulated PostgreSQL Pool
    // ------------------------------------------------------------------------
    const pgSim = createSimulatedPostgresPool();
    __setTestPoolOverride(pgSim.pool);
    resetDemoGeneratorPinTestState();

    // 3a. Sales verifies Admin email + PIN -> gets HttpOnly session cookie
    const verifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ email: 'admin@smarttech.id', pin: TEST_PIN }),
    });
    assert.equal(verifyRes.status, 200, 'Sales verify must succeed with 200');
    const genSessionCookie = extractCookieValue(getSetCookies(verifyRes), 'st_demo_gen_session');
    assert.ok(genSessionCookie, 'Sales verify must issue st_demo_gen_session cookie');

    // 3b. Instance A generates code via POST /api/owner-demo-codes/generate
    const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: {
        ...originHeaders,
        Cookie: `st_demo_gen_session=${genSessionCookie}`,
      },
      body: JSON.stringify({
        customerName: 'Budi Santoso',
        customerEmail: 'budi.kuliner@example.com',
        customerWhatsapp: '081234567890',
        customerBusiness: 'Resto Nusantara Jaya',
        demoCategory: 'food-beverage',
        expiresInDays: 7,
      }),
    });
    assert.equal(genRes.status, 201, 'Generate must return 201 Created');
    const genJson: any = await genRes.json();
    assert.equal(genJson.success, true);
    const generatedCode: string = genJson.data?.code;
    assert.match(generatedCode, /^DEMOSDI\d{3}$/, `Generated code must match DEMOSDI###, got ${generatedCode}`);

    // Confirm code is persisted in simulated PostgreSQL `owner_demo_codes` with ACTIVE status
    const savedRow = pgSim.ownerDemoCodes.get(generatedCode);
    assert.ok(savedRow, 'Generated code MUST exist immediately in PostgreSQL owner_demo_codes');
    assert.equal(savedRow.status, 'ACTIVE');
    assert.equal(savedRow.demo_category, 'food-beverage');
    console.log(`  [PASS] 3a-3b. Instance A generated & persisted ${generatedCode} in PostgreSQL owner_demo_codes`);

    // 3c. SIMULATE COLD START / SEPARATE SERVERLESS INSTANCE B: wipe all in-memory ownerDemoCodes!
    (adminStore as any).data.ownerDemoCodes = [];
    assert.equal(
      ((adminStore as any).data.ownerDemoCodes as any[]).length,
      0,
      'Instance B memory must start completely empty'
    );

    // 3d. Wrong category demo must fail with 403 wrong_demo AND leave code ACTIVE in PostgreSQL
    const wrongDemoRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders, // Incognito: ZERO cookies!
      body: JSON.stringify({
        slug: 'toko-baju',
        code: generatedCode,
      }),
    });
    assert.equal(wrongDemoRes.status, 403, 'Wrong category demo must return 403');
    const wrongDemoJson: any = await wrongDemoRes.json();
    assert.equal(wrongDemoJson.reason, 'wrong_demo');
    assert.equal(
      pgSim.ownerDemoCodes.get(generatedCode)?.status,
      'ACTIVE',
      'Code must remain ACTIVE after wrong_demo rejection'
    );

    // Wipe Instance B memory again before real customer redemption!
    (adminStore as any).data.ownerDemoCodes = [];

    // 3e. Incognito Customer pastes code from WhatsApp (lowercase + invisible LRM/RLM + NBSP) on matching demo `restoran`
    const whatsappPastedCode = `\u200E ${generatedCode.toLowerCase()} \u200F\u00A0`;
    const redeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders, // Different browser / incognito: zero cookies
      body: JSON.stringify({
        slug: 'restoran',
        code: whatsappPastedCode,
      }),
    });
    assert.equal(redeemRes.status, 200, 'Instance B must find & redeem code from PostgreSQL');
    const redeemJson: any = await redeemRes.json();
    assert.equal(redeemJson.success, true);
    assert.equal(redeemJson.granted, true);
    assert.equal(redeemJson.ownerCode, generatedCode);
    assert.equal(
      pgSim.ownerDemoCodes.get(generatedCode)?.status,
      'USED',
      'PostgreSQL row status must transition atomically to USED'
    );
    const demoAccessCookie = extractCookieValue(getSetCookies(redeemRes), 'st_demo_access');
    assert.ok(demoAccessCookie, 'Redeem must issue st_demo_access session cookie');

    // 3f. Instance C (wiped memory) tries to reuse the same code -> MUST be rejected with 409 already_used
    (adminStore as any).data.ownerDemoCodes = [];
    const secondUseRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'restoran',
        code: generatedCode,
      }),
    });
    assert.equal(secondUseRes.status, 409, 'Second use on Instance C must be rejected with 409');
    const secondUseJson: any = await secondUseRes.json();
    assert.equal(secondUseJson.reason, 'already_used');
    console.log('  [PASS] 3c-3f. Multi-instance serverless lookup, category check, WhatsApp paste, atomic single-use verified');

    // ------------------------------------------------------------------------
    // 4. Legacy Row with Whitespace/Lowercase in DB still matches via UPPER(BTRIM(code))
    // ------------------------------------------------------------------------
    pgSim.ownerDemoCodes.set(' demosdi777 ', {
      id: 'ODC-LEGACY-777',
      code: ' demosdi777 ',
      status: 'ACTIVE',
      created_by_email: 'admin@smarttech.id',
      created_by_name: 'Admin Smart Tech',
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 86400000).toISOString(),
      demo_category: 'food-beverage',
      demo_category_label: 'Kuliner & F&B',
      customer_name: 'Legacy Customer',
      customer_email: 'legacy@example.com',
      customer_whatsapp: '081234567891',
      customer_business: 'Warung Legacy',
      lead_id: 'LD-LEGACY-1',
    });
    (adminStore as any).data.ownerDemoCodes = [];
    const legacyRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'kafe', code: 'DEMOSDI777' }),
    });
    assert.equal(legacyRes.status, 200, 'UPPER(BTRIM(code)) fallback must match legacy whitespace/lowercase DB row');
    console.log('  [PASS] 4. Legacy whitespace/lowercase DB row matched & claimed safely');

    // ------------------------------------------------------------------------
    // 5. Self-Healing Migration Retry on Legacy PG 42703 (Missing Column)
    // ------------------------------------------------------------------------
    const migSim = createSimulatedPostgresPool({ simulateMissingColumnOnce: true });
    __setTestPoolOverride(migSim.pool);
    const migVerify = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ email: 'admin@smarttech.id', pin: TEST_PIN }),
    });
    const migCookie = extractCookieValue(getSetCookies(migVerify), 'st_demo_gen_session');
    const migGenRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: {
        ...originHeaders,
        Cookie: `st_demo_gen_session=${migCookie}`,
      },
      body: JSON.stringify({
        customerName: 'Siti Aminah',
        customerEmail: 'siti@example.com',
        customerWhatsapp: '081298765432',
        customerBusiness: 'Klinik Sehat',
        demoCategory: 'health-wellness',
      }),
    });
    assert.equal(migGenRes.status, 201, 'Self-healing 42703 retry must succeed on Generate');
    assert.ok(migSim.getAlterCount() > 0, 'ensureOwnerDemoCodesTable must run ALTER TABLE migration');
    const migCode = ((await migGenRes.json()) as any).data.code;
    (adminStore as any).data.ownerDemoCodes = [];
    const migRedeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'klinik-medis', code: migCode }),
    });
    assert.equal(migRedeemRes.status, 200, 'Code generated after self-healing migration must redeem cleanly');
    console.log('  [PASS] 5. Self-healing PostgreSQL 42703 migration retry verified');

    // ------------------------------------------------------------------------
    // 6. DB Outage Must Return 503 (NEVER Fake "Kode akses tidak ditemukan")
    // ------------------------------------------------------------------------
    const outageSim = createSimulatedPostgresPool({ simulateConnectionError: true });
    __setTestPoolOverride(outageSim.pool);
    const outageRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'restoran', code: 'DEMOSDI482' }),
    });
    assert.equal(outageRes.status, 503, 'DB outage during redeem must return 503, NOT 401');
    const outageJson: any = await outageRes.json();
    assert.equal(outageJson.errorCode, 'server_error');
    assert.ok(
      !String(outageJson.error || '').toLowerCase().includes('tidak ditemukan'),
      'DB outage must NEVER mislead user with "Kode akses tidak ditemukan"'
    );
    console.log('  [PASS] 6. DB connection outage returns 503 server_error instead of fake not_found');

    // ------------------------------------------------------------------------
    // 7. Hard Serverless Guard: Refuse Silent RAM-Only Fallback When VERCEL=1 & pool=null
    // ------------------------------------------------------------------------
    __setTestPoolOverride(null);
    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      const slGen = await adminStore.generateOwnerDemoCode({
        ownerEmail: 'admin@smarttech.id',
        ownerName: 'Admin Smart Tech',
        customerName: 'Serverless Guard Test',
        customerEmail: 'guard@example.com',
        customerWhatsapp: '081200001111',
        customerBusiness: 'PT Serverless Guard',
        demoCategory: 'food-beverage',
      });
      assert.equal(slGen.success, false, 'Serverless without PG must refuse silent RAM code generation');
      assert.equal(slGen.statusCode, 503);
      assert.equal(slGen.errorCode, 'DB_NOT_CONFIGURED');

      const slRedeem = await adminStore.redeemOwnerDemoCode({
        code: 'DEMOSDI482',
        canonicalSlug: 'restoran',
      });
      assert.equal(slRedeem.success, false);
      assert.equal(slRedeem.statusCode, 503);
      assert.equal(slRedeem.reason, 'db_not_configured');
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
    console.log('  [PASS] 7. Hard serverless guard blocks ephemeral RAM-only codes when PostgreSQL is missing');

    // ------------------------------------------------------------------------
    // 8. Safe Diagnostic Log Audit (Structured Fields Present, Zero Secrets Leaked)
    // ------------------------------------------------------------------------
    const allLogsJoined = capturedLogs.join('\n');
    assert.ok(
      allLogsJoined.includes('OWNER_DEMO_CODE_GENERATE'),
      'Diagnostic logs must record OWNER_DEMO_CODE_GENERATE'
    );
    assert.ok(
      allLogsJoined.includes('OWNER_DEMO_CODE_REDEEM'),
      'Diagnostic logs must record OWNER_DEMO_CODE_REDEEM'
    );
    assert.ok(allLogsJoined.includes('dbSaveSuccess'), 'Generate log must include dbSaveSuccess');
    assert.ok(allLogsJoined.includes('dbLookupFound'), 'Redeem log must include dbLookupFound');
    assert.ok(!allLogsJoined.includes(TEST_PIN), 'Logs must NEVER contain DEMO_GENERATOR_PIN');
    assert.ok(!allLogsJoined.includes(TEST_SESSION_SECRET), 'Logs must NEVER contain SESSION_SECRET');
    assert.ok(!allLogsJoined.includes(genSessionCookie), 'Logs must NEVER contain generator session cookie');
    assert.ok(!allLogsJoined.includes(demoAccessCookie), 'Logs must NEVER contain demo access cookie');
    console.log('  [PASS] 8. Safe structured diagnostic logging verified with zero secret leakage');
  } finally {
    console.info = origInfo;
    console.warn = origWarn;
    console.error = origError;
    __setTestPoolOverride(null);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreStoreSnapshot();
  }

  console.log('\nALL GENERATED DEMO CODE PERSISTENCE & REDEMPTION CONSISTENCY TESTS PASSED!');
}

runTests().catch((err) => {
  restoreStoreSnapshot();
  console.error('TEST FAILED:', err);
  process.exit(1);
});
