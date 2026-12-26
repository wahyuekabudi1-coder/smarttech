import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';

const STORE_FILE = path.join(
  process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.join(process.cwd(), 'data'),
  'admin_store.json'
);
const originalStoreBackup = fs.existsSync(STORE_FILE)
  ? fs.readFileSync(STORE_FILE, 'utf8')
  : null;

function extractCookiePair(setCookieHeader: string | null, cookieName: string): string {
  assert.ok(setCookieHeader, `Expected Set-Cookie header for ${cookieName}`);
  const match = setCookieHeader.match(new RegExp(`${cookieName}=([^;]+)`));
  assert.ok(match && match[1], `Cookie ${cookieName} must be present in Set-Cookie`);
  return `${cookieName}=${match[1]}`;
}

async function runTests() {
  const sharedSecret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    APP_ENV: process.env.APP_ENV,
    VERCEL_ENV: process.env.VERCEL_ENV,
    SESSION_SECRET: process.env.SESSION_SECRET,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
  };

  process.env.SESSION_SECRET = sharedSecret;
  process.env.ADMIN_EMAIL = 'admin@smarttech.id';
  process.env.ADMIN_PASSWORD = 'AdminSessionTestPass#2026!';

  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { sha256Hex, ADMIN_SESSION_COOKIE_NAME } = await import('../src/server/adminAuth.ts');
  const {
    adminFetch,
    checkAdminSessionStatus,
    onAdminUnauthorized,
    setAdminUser,
    clearAdminSession,
    getAdminUser,
  } = await import('../src/lib/adminAuthClient.ts');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('Running Admin Session Persistence, Serverless & Error Handling verification...');

    // =========================================================================
    // A. LOGIN, HTTPONLY COOKIE & PERSISTENT SESSION STORAGE
    // =========================================================================
    const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        'X-Requested-With': 'SmartTechAdminLogin',
      },
      body: JSON.stringify({
        email: 'admin@smarttech.id',
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    assert.equal(loginRes.status, 200, 'Admin login must return 200');
    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie, 'Login must emit Set-Cookie header');
    assert.ok(setCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
    assert.ok(setCookie.includes('Secure'), 'Cookie must be Secure over HTTPS');
    assert.ok(setCookie.includes('SameSite=None'), 'Cookie must use SameSite=None over HTTPS');
    assert.ok(setCookie.includes('Partitioned'), 'Cookie must use Partitioned over HTTPS');
    assert.ok(setCookie.includes('Path=/'), 'Cookie must include Path=/');
    assert.ok(setCookie.includes('Max-Age=43200'), 'Cookie Max-Age must match 12h server TTL');

    const cookiePair = extractCookiePair(setCookie, ADMIN_SESSION_COOKIE_NAME);
    const loginJson = await loginRes.json();
    assert.ok(loginJson.token && loginJson.expiresAt && loginJson.user);

    // Verify stored session saves SHA-256 hash ONLY (never raw token)
    const tokenHash = sha256Hex(loginJson.token);
    const storedSess = adminStore.findAdminSessionByTokenHash(tokenHash);
    assert.ok(storedSess, 'Session record must be persisted by tokenHash');
    assert.equal(storedSess.adminEmail, 'admin@smarttech.id');
    assert.equal(storedSess.revokedAt, null);
    if (fs.existsSync(STORE_FILE)) {
      const storeRaw = fs.readFileSync(STORE_FILE, 'utf8');
      assert.ok(!storeRaw.includes(loginJson.token), 'Raw session token must NEVER be persisted');
      assert.ok(storeRaw.includes(tokenHash), 'Session token hash must be persisted');
    }

    // All protected Admin APIs must accept the HttpOnly cookie alone (no Authorization header)
    for (const ep of [
      '/api/admin/auth/me',
      '/api/admin/dashboard',
      '/api/admin/notifications',
      '/api/admin/leads',
      '/api/admin/demo-approvals',
    ]) {
      const res = await fetch(`${baseUrl}${ep}`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(res.status, 200, `${ep} must succeed via HttpOnly cookie`);
    }

    // =========================================================================
    // B. SERVERLESS CROSS-INSTANCE VERIFICATION (SEPARATE NODE PROCESS INSTANCE B)
    // =========================================================================
    // Simulate a completely separate Vercel Serverless cold-start instance B with fresh memory
    const crossInstanceScript = `
      import assert from 'node:assert/strict';
      process.env.NODE_ENV = 'test';
      process.env.SESSION_SECRET = ${JSON.stringify(sharedSecret)};
      process.env.ADMIN_EMAIL = 'admin@smarttech.id';
      process.env.ADMIN_PASSWORD = ${JSON.stringify(process.env.ADMIN_PASSWORD)};
      const { app } = await import('./server.ts');
      const srv = app.listen(0);
      const { port } = srv.address();
      try {
        const meRes = await fetch('http://127.0.0.1:' + port + '/api/admin/auth/me', {
          headers: { Cookie: ${JSON.stringify(cookiePair)} },
        });
        assert.equal(meRes.status, 200, 'Instance B must accept session cookie created by Instance A');
        const meJson = await meRes.json();
        assert.equal(meJson.user.email, 'admin@smarttech.id');
        const notifRes = await fetch('http://127.0.0.1:' + port + '/api/admin/notifications', {
          headers: { Cookie: ${JSON.stringify(cookiePair)} },
        });
        assert.equal(notifRes.status, 200, 'Instance B must serve admin notifications with Instance A cookie');
      } finally {
        srv.close();
      }
    `;
    const instanceBResult = spawnSync(
      process.execPath,
      ['--import', 'tsx', '--input-type=module', '-e', crossInstanceScript],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    assert.equal(
      instanceBResult.status,
      0,
      `Cross-instance verification failed: ${instanceBResult.stderr || instanceBResult.stdout}`
    );

    // Production SESSION_SECRET enforcement (no random fallback allowed in production)
    const prodMissingSecretScript = `
      import assert from 'node:assert/strict';
      process.env.NODE_ENV = 'production';
      process.env.VERCEL = '1';
      process.env.VERCEL_ENV = 'production';
      delete process.env.SESSION_SECRET;
      process.env.ADMIN_EMAIL = 'admin@smarttech.id';
      process.env.ADMIN_PASSWORD = 'AdminSessionTestPass#2026!';
      const { app } = await import('./server.ts');
      const srv = app.listen(0);
      const { port } = srv.address();
      try {
        const loginRes = await fetch('http://127.0.0.1:' + port + '/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'admin@smarttech.id', password: process.env.ADMIN_PASSWORD }),
        });
        assert.equal(loginRes.status, 503, 'Production without SESSION_SECRET must fail auth safely with 503');
        const loginJson = await loginRes.json();
        assert.equal(loginJson.code, 'SESSION_SECRET_NOT_CONFIGURED');

        const statusRes = await fetch('http://127.0.0.1:' + port + '/api/admin/auth/status');
        const statusJson = await statusRes.json();
        assert.equal(statusJson.data.sessionSecretConfigured, false);
        assert.ok(statusJson.data.sessionConfigError.includes('SESSION_SECRET'));
      } finally {
        srv.close();
      }
    `;
    const prodCheck = spawnSync(
      process.execPath,
      ['--import', 'tsx', '--input-type=module', '-e', prodMissingSecretScript],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    assert.equal(
      prodCheck.status,
      0,
      `Production SESSION_SECRET guard failed: ${prodCheck.stderr || prodCheck.stdout}`
    );

    // =========================================================================
    // C & D. SPECIFIC 401 ERROR CODES, CSRF, EXPIRATION & CROSS-INSTANCE LOGOUT
    // =========================================================================
    // Missing auth -> ADMIN_AUTH_REQUIRED
    const noAuthRes = await fetch(`${baseUrl}/api/admin/auth/me`);
    assert.equal(noAuthRes.status, 401);
    assert.equal((await noAuthRes.json()).code, 'ADMIN_AUTH_REQUIRED');

    // Tampered token -> ADMIN_SESSION_INVALID
    const badSigRes = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE_NAME}=invalid.token.sig` },
    });
    assert.equal(badSigRes.status, 401);
    assert.equal((await badSigRes.json()).code, 'ADMIN_SESSION_INVALID');

    // Cross-origin cookie mutation -> 403 ADMIN_CSRF_INVALID
    const csrfRes = await fetch(`${baseUrl}/api/admin/notifications/mark-read`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ all: true }),
    });
    assert.equal(csrfRes.status, 403);
    assert.equal((await csrfRes.json()).code, 'ADMIN_CSRF_INVALID');

    // Expired session -> ADMIN_SESSION_EXPIRED (create separate session and mark expiresAt in past)
    const expLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@smarttech.id',
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    const expJson = await expLoginRes.json();
    const expCookie = extractCookiePair(expLoginRes.headers.get('set-cookie'), ADMIN_SESSION_COOKIE_NAME);
    const expSessionRecord = adminStore.findAdminSessionByTokenHash(sha256Hex(expJson.token));
    assert.ok(expSessionRecord);
    expSessionRecord.expiresAt = new Date(Date.now() - 60_000).toISOString();
    adminStore.upsertAdminSession(expSessionRecord);

    const expiredRes = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Cookie: expCookie },
    });
    assert.equal(expiredRes.status, 401);
    assert.equal((await expiredRes.json()).code, 'ADMIN_SESSION_EXPIRED');

    // Logout on Instance A clears cookie and revokes session across ALL instances
    const logoutRes = await fetch(`${baseUrl}/api/admin/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        Origin: baseUrl,
        'X-Requested-With': 'SmartTechAdminClient',
      },
    });
    assert.equal(logoutRes.status, 200);
    const clearedCookie = logoutRes.headers.get('set-cookie') || '';
    assert.ok(clearedCookie.includes('Max-Age=0'), 'Logout must clear cookie via Max-Age=0');

    // Same cookie on Instance A returns ADMIN_SESSION_REVOKED
    const afterLogoutRes = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(afterLogoutRes.status, 401);
    assert.equal((await afterLogoutRes.json()).code, 'ADMIN_SESSION_REVOKED');

    // Instance B (separate process) ALSO immediately sees revoked session
    const revokedCrossInstanceScript = `
      import assert from 'node:assert/strict';
      process.env.NODE_ENV = 'test';
      process.env.SESSION_SECRET = ${JSON.stringify(sharedSecret)};
      process.env.ADMIN_EMAIL = 'admin@smarttech.id';
      process.env.ADMIN_PASSWORD = ${JSON.stringify(process.env.ADMIN_PASSWORD)};
      const { app } = await import('./server.ts');
      const srv = app.listen(0);
      const { port } = srv.address();
      try {
        const res = await fetch('http://127.0.0.1:' + port + '/api/admin/auth/me', {
          headers: { Cookie: ${JSON.stringify(cookiePair)} },
        });
        assert.equal(res.status, 401);
        const body = await res.json();
        assert.equal(body.code, 'ADMIN_SESSION_REVOKED');
      } finally {
        srv.close();
      }
    `;
    const revokedCheck = spawnSync(
      process.execPath,
      ['--import', 'tsx', '--input-type=module', '-e', revokedCrossInstanceScript],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    assert.equal(
      revokedCheck.status,
      0,
      `Cross-instance revocation check failed: ${revokedCheck.stderr || revokedCheck.stdout}`
    );

    // =========================================================================
    // E. FRONTEND ERROR HANDLING & CONCURRENT 401 GUARD (adminAuthClient.ts)
    // =========================================================================
    const originalGlobalFetch = globalThis.fetch;
    let unauthorizedEvents: Array<{ code: string; message?: string }> = [];
    const unsubscribe = onAdminUnauthorized((evt) => {
      unauthorizedEvents.push(evt);
    });

    try {
      const dummyUser = { email: 'admin@smarttech.id', name: 'Admin', role: 'admin' as const };
      setAdminUser(dummyUser);

      // 403, 404, 500, 503, network errors, and non-admin 401 MUST NOT trigger logout
      for (const status of [403, 404, 500, 503]) {
        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ success: false, error: `Error ${status}` }), {
            status,
            headers: { 'Content-Type': 'application/json' },
          })) as typeof fetch;

        const r = await adminFetch('/api/admin/leads');
        assert.equal(r.status, status);
        assert.equal(unauthorizedEvents.length, 0, `HTTP ${status} must NOT log out admin`);
        assert.ok(getAdminUser(), `Admin user must remain authenticated after HTTP ${status}`);
      }

      // Generic 401 without admin session error code MUST NOT log out admin
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ success: false, code: 'EXTERNAL_API_KEY_INVALID', error: 'Upstream 401' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;
      await adminFetch('/api/admin/leads');
      assert.equal(unauthorizedEvents.length, 0, 'Non-session 401 must NOT trigger admin logout');
      assert.ok(getAdminUser());

      // Network failure MUST NOT log out admin
      globalThis.fetch = (async () => {
        throw new Error('Network timeout');
      }) as typeof fetch;
      await assert.rejects(() => adminFetch('/api/admin/leads'));
      assert.equal(unauthorizedEvents.length, 0, 'Network timeout must NOT trigger admin logout');
      assert.ok(getAdminUser());

      // checkAdminSessionStatus on 503 returns status: 'error' without wiping user
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ success: false, code: 'ADMIN_AUTH_UNAVAILABLE', error: 'DB busy' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;
      const errStatus = await checkAdminSessionStatus();
      assert.equal(errStatus.status, 'error');
      assert.ok(getAdminUser(), 'Transient 503 during session check must preserve user state');

      // Concurrent terminal 401 responses (ADMIN_SESSION_EXPIRED) MUST trigger logout ONLY ONCE
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({ success: false, code: 'ADMIN_SESSION_EXPIRED', error: 'Sesi habis' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )) as typeof fetch;
      await Promise.all([
        adminFetch('/api/admin/dashboard'),
        adminFetch('/api/admin/notifications'),
        adminFetch('/api/admin/leads'),
      ]);
      assert.equal(
        unauthorizedEvents.length,
        1,
        'Multiple concurrent admin session 401s must trigger logout exactly once'
      );
      assert.equal(unauthorizedEvents[0].code, 'ADMIN_SESSION_EXPIRED');
      assert.equal(getAdminUser(), null);
    } finally {
      unsubscribe();
      clearAdminSession();
      globalThis.fetch = originalGlobalFetch;
    }

    // =========================================================================
    // F. MANUAL LOCKOUT FLOW, POST-LOCKOUT REJECTION, RE-LOGIN & MULTI-COOKIE RESILIENCE
    // =========================================================================
    const { lockoutAdminSession } = await import('../src/lib/adminAuthClient.ts');

    // Unauthenticated lockout must fail with 401
    const unauthLockoutRes = await fetch(`${baseUrl}/api/admin/auth/lockout`, {
      method: 'POST',
    });
    assert.equal(unauthLockoutRes.status, 401);

    // Login again to get fresh session
    const lockLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        'X-Requested-With': 'SmartTechAdminLogin',
      },
      body: JSON.stringify({
        email: 'admin@smarttech.id',
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    assert.equal(lockLoginRes.status, 200);
    const lockLoginJson = await lockLoginRes.json();
    const lockCookiePair = extractCookiePair(
      lockLoginRes.headers.get('set-cookie'),
      ADMIN_SESSION_COOKIE_NAME
    );

    // Wait 1.2s and confirm session stays active across all menus without auto-lockout
    await new Promise((r) => setTimeout(r, 1200));
    for (const menuEp of [
      '/api/admin/leads',
      '/api/admin/clients',
      '/api/admin/proposals',
      '/api/admin/projects',
      '/api/admin/invoices',
      '/api/admin/demo-approvals',
      '/api/admin/settings',
    ]) {
      const res = await fetch(`${baseUrl}${menuEp}`, { headers: { Cookie: lockCookiePair } });
      assert.equal(res.status, 200, `Menu ${menuEp} must remain accessible after waiting`);
    }

    // Duplicate/stale cookie shadowing resilience: valid cookie + stale cookie must still succeed
    const dupCookieRes = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: {
        Cookie: `${ADMIN_SESSION_COOKIE_NAME}=stale.invalid.sig; ${lockCookiePair}; ${ADMIN_SESSION_COOKIE_NAME}=another.old.token`,
      },
    });
    assert.equal(dupCookieRes.status, 200, 'Stale duplicate cookie must not shadow active session');

    // Verify manual Lockout revokes session with reason='lockout' and clears cookie
    const lockoutRes = await fetch(`${baseUrl}/api/admin/auth/lockout`, {
      method: 'POST',
      headers: {
        Cookie: lockCookiePair,
        Origin: baseUrl,
        'X-Forwarded-Proto': 'https',
        'X-Requested-With': 'SmartTechAdminClient',
      },
    });
    assert.equal(lockoutRes.status, 200);
    const lockoutJson = await lockoutRes.json();
    assert.equal(lockoutJson.success, true);
    assert.equal(lockoutJson.locked, true);
    const lockoutSetCookie = lockoutRes.headers.get('set-cookie') || '';
    assert.ok(lockoutSetCookie.includes('Max-Age=0'), 'Lockout must clear cookie');

    const storedLockedSess = adminStore.findAdminSessionByTokenHash(sha256Hex(lockLoginJson.token));
    assert.ok(storedLockedSess?.revokedAt, 'Locked session must have revokedAt set');
    assert.equal(storedLockedSess?.revokeReason, 'lockout');

    // Post-lockout access attempt must be denied with 401 ADMIN_SESSION_REVOKED
    const postLockMe = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Cookie: lockCookiePair },
    });
    assert.equal(postLockMe.status, 401);
    const postLockBody = await postLockMe.json();
    assert.equal(postLockBody.code, 'ADMIN_SESSION_REVOKED');
    assert.ok(postLockBody.error.includes('Lockout') || postLockBody.error.includes('dikunci'));

    const postLockDash = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Cookie: lockCookiePair },
    });
    assert.equal(postLockDash.status, 401);

    // Re-login after Lockout creates a new active session and opens dashboard
    const reloginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        'X-Requested-With': 'SmartTechAdminLogin',
      },
      body: JSON.stringify({
        email: 'admin@smarttech.id',
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    assert.equal(reloginRes.status, 200);
    const reloginCookie = extractCookiePair(
      reloginRes.headers.get('set-cookie'),
      ADMIN_SESSION_COOKIE_NAME
    );
    const afterReloginDash = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Cookie: reloginCookie },
    });
    assert.equal(afterReloginDash.status, 200, 'Re-login after Lockout must restore full access');

    // lockoutAdminSession() client helper must NOT clear admin user on 503 outage
    const origFetchLockout = globalThis.fetch;
    try {
      setAdminUser({ email: 'admin@smarttech.id', name: 'Admin', role: 'admin' });
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ success: false, code: 'ADMIN_AUTH_UNAVAILABLE', error: 'DB down' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;
      const outageLockout = await lockoutAdminSession();
      assert.equal(outageLockout.success, false);
      assert.equal(outageLockout.status, 503);
      assert.ok(getAdminUser(), '503 during lockout must preserve current user state until confirmed');
    } finally {
      clearAdminSession();
      globalThis.fetch = origFetchLockout;
    }

    // =========================================================================
    // G. SERVERLESS WITHOUT DATABASE_URL GUARD & VERCEL api/index.ts HANDLER
    // =========================================================================
    const serverlessNoDbScript = `
      import assert from 'node:assert/strict';
      process.env.NODE_ENV = 'production';
      process.env.VERCEL = '1';
      process.env.VERCEL_ENV = 'production';
      process.env.SESSION_SECRET = ${JSON.stringify(sharedSecret)};
      process.env.ADMIN_EMAIL = 'admin@smarttech.id';
      process.env.ADMIN_PASSWORD = 'AdminSessionTestPass#2026!';
      delete process.env.DATABASE_URL;
      const { app } = await import('./server.ts');
      const srv = app.listen(0);
      const { port } = srv.address();
      try {
        const loginRes = await fetch('http://127.0.0.1:' + port + '/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'admin@smarttech.id', password: process.env.ADMIN_PASSWORD }),
        });
        assert.equal(loginRes.status, 503, 'Serverless without DATABASE_URL must return 503 instead of creating ephemeral broken sessions');
        const body = await loginRes.json();
        assert.equal(body.code, 'ADMIN_AUTH_UNAVAILABLE');
      } finally {
        srv.close();
      }
    `;
    const noDbCheck = spawnSync(
      process.execPath,
      ['--import', 'tsx', '--input-type=module', '-e', serverlessNoDbScript],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    assert.equal(
      noDbCheck.status,
      0,
      `Serverless no-DB guard failed: ${noDbCheck.stderr || noDbCheck.stdout}`
    );

    // Verify Vercel api/index.ts handler URL normalization + Express delegation
    const { default: vercelHandler } = await import('../api/index.ts');
    const http = await import('node:http');
    const vercelServer = http.createServer((req, res) => vercelHandler(req, res));
    await new Promise<void>((resolve) => vercelServer.listen(0, resolve));
    const vercelPort = (vercelServer.address() as AddressInfo).port;
    try {
      const vRes1 = await fetch(`http://127.0.0.1:${vercelPort}/api/admin/auth/me`, {
        headers: { Cookie: reloginCookie },
      });
      assert.equal(vRes1.status, 200, 'Vercel handler must serve /api/admin/auth/me with session cookie');
      const vRes2 = await fetch(`http://127.0.0.1:${vercelPort}/admin/auth/me`, {
        headers: { Cookie: reloginCookie },
      });
      assert.equal(vRes2.status, 200, 'Vercel handler must normalize /admin/auth/me -> /api/admin/auth/me');
    } finally {
      vercelServer.close();
    }

    // =========================================================================
    // H. FRONTEND ARCHITECTURE ASSERTIONS (App.tsx, AdminLayout.tsx, DashboardView.tsx)
    // =========================================================================
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
    const layoutSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/AdminLayout.tsx'),
      'utf8'
    );
    const dashSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/DashboardView.tsx'),
      'utf8'
    );
    const authClientSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/adminAuthClient.ts'),
      'utf8'
    );
    const adminLoginSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/AdminLogin.tsx'),
      'utf8'
    );

    assert.ok(appSrc.includes('checkAdminSessionStatus'));
    assert.ok(appSrc.includes('handleAdminLockout'));
    assert.ok(appSrc.includes("'checking' | 'authenticated' | 'unauthenticated' | 'error'"));
    assert.ok(appSrc.includes('Memeriksa Sesi Administrator...'));
    assert.ok(appSrc.includes('isFetchingNotifsRef'));
    assert.ok(appSrc.includes("adminAuthState !== 'authenticated'"));
    assert.ok(layoutSrc.includes('Apakah Anda yakin ingin mengunci Dashboard Admin?'));
    assert.ok(layoutSrc.includes('Lockout'));
    assert.ok(dashSrc.includes('Coba Lagi'));
    assert.ok(authClientSrc.includes('ADMIN_SESSION_EXPIRED'));
    assert.ok(authClientSrc.includes('ADMIN_SESSION_REVOKED'));
    assert.ok(authClientSrc.includes('ADMIN_AUTH_REQUIRED'));
    assert.ok(authClientSrc.includes('ADMIN_SESSION_INVALID'));
    assert.ok(authClientSrc.includes('lockoutAdminSession'));
    assert.ok(!authClientSrc.includes('inMemoryAdminToken'), 'Client must not store tokens in JS memory');
    assert.ok(authClientSrc.includes("credentials: init.credentials || 'same-origin'"));
    assert.ok(adminLoginSrc.includes("credentials: 'same-origin'"));

    console.log('✅ All Admin Session Persistence, Manual Lockout, Serverless & Error Handling tests passed!');
  } finally {
    server.close();
    if (originalEnv.NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalEnv.NODE_ENV;
    if (originalEnv.APP_ENV === undefined) delete process.env.APP_ENV;
    else process.env.APP_ENV = originalEnv.APP_ENV;
    if (originalEnv.VERCEL_ENV === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = originalEnv.VERCEL_ENV;
    if (originalEnv.SESSION_SECRET === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    if (originalEnv.ADMIN_PASSWORD === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = originalEnv.ADMIN_PASSWORD;
    if (originalEnv.ADMIN_EMAIL === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = originalEnv.ADMIN_EMAIL;

    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Admin Session Persistence tests failed:', err);
  process.exit(1);
});
