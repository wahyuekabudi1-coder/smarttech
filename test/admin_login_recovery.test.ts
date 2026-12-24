import assert from 'node:assert/strict';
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

async function runTests() {
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    SESSION_SECRET: process.env.SESSION_SECRET,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  };

  process.env.SESSION_SECRET = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
  process.env.ADMIN_EMAIL = 'admin@smarttech.id';
  process.env.ADMIN_PASSWORD = 'TestFixedAdminPass#2026';

  const { app } = await import('../server.ts');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('Running Total-Rebuild Admin Authentication E2E verification...');

    // 1. Public auth status NEVER leaks admin email or password
    const statusRes = await fetch(`${baseUrl}/api/admin/auth/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.success, true);
    assert.equal(statusJson.data.configured, true);
    assert.equal(statusJson.data.sessionSecretConfigured, true);
    assert.equal((statusJson.data as any).adminEmailHint, undefined);
    assert.equal((statusJson.data as any).password, undefined);
    assert.equal((statusJson.data as any).needsSetup, undefined);

    // 2. Removed registration, reset, and admin temp-password endpoints are completely inaccessible
    const setupRes = await fetch(`${baseUrl}/api/admin/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'new@smarttech.id', password: 'SomePassword123!' }),
    });
    assert.ok(setupRes.status === 401 || setupRes.status === 404, 'Registration endpoint must not exist');

    const recoveryRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@smarttech.id', newPassword: 'NewPassword123!' }),
    });
    assert.ok(recoveryRes.status === 401 || recoveryRes.status === 404, 'Reset endpoint must not exist');

    const tempGenRes = await fetch(`${baseUrl}/api/portal-access-info/admin/generate-temp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(tempGenRes.status, 404, 'Temp admin password endpoint must be removed');

    // 3. ALL Admin API routes reject unauthenticated access with 401
    const protectedEndpoints: Array<{ method: string; path: string }> = [
      { method: 'GET', path: '/api/admin/auth/me' },
      { method: 'GET', path: '/api/admin/dashboard' },
      { method: 'GET', path: '/api/admin/leads' },
      { method: 'GET', path: '/api/admin/consultations' },
      { method: 'GET', path: '/api/admin/clients' },
      { method: 'GET', path: '/api/admin/proposals' },
      { method: 'GET', path: '/api/admin/projects' },
      { method: 'GET', path: '/api/admin/invoices' },
      { method: 'GET', path: '/api/admin/calendar' },
      { method: 'GET', path: '/api/admin/documents' },
      { method: 'GET', path: '/api/admin/reports' },
      { method: 'GET', path: '/api/admin/settings' },
      { method: 'GET', path: '/api/orders' },
      { method: 'POST', path: '/api/upload-logo' },
    ];
    for (const ep of protectedEndpoints) {
      const unauthRes = await fetch(`${baseUrl}${ep.path}`, { method: ep.method });
      assert.equal(unauthRes.status, 401, `${ep.method} ${ep.path} MUST reject unauthenticated access with 401`);
    }

    // 4. Wrong email or password returns 401 with unified generic message (no user enumeration)
    const badPassRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@smarttech.id', password: 'WrongPassword#999' }),
    });
    assert.equal(badPassRes.status, 401);
    const badPassJson = await badPassRes.json();
    assert.equal(badPassJson.error, 'Email atau password tidak sesuai.');

    const badEmailRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'unknown@smarttech.id', password: process.env.ADMIN_PASSWORD }),
    });
    assert.equal(badEmailRes.status, 401);
    const badEmailJson = await badEmailRes.json();
    assert.equal(badEmailJson.error, 'Email atau password tidak sesuai.');

    // 5. Valid login succeeds, sets HttpOnly cookie, accesses all dashboard APIs, survives refresh/new tab, and revokes cleanly on logout
    const okLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        'X-Requested-With': 'SmartTechAdminLogin',
      },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    assert.equal(okLoginRes.status, 200);
    const okLoginJson = await okLoginRes.json();
    assert.equal(okLoginJson.success, true);
    assert.equal(okLoginJson.user.email, 'admin@smarttech.id');
    assert.equal(okLoginJson.user.password, undefined);

    const cookieHeader = okLoginRes.headers.get('set-cookie');
    assert.ok(cookieHeader && cookieHeader.includes('HttpOnly'));
    const cookieMatch = cookieHeader.match(/st_admin_session=([^;]+)/);
    assert.ok(cookieMatch && cookieMatch[1]);
    const cookiePair = `st_admin_session=${cookieMatch[1]}`;

    // Verify all GET admin endpoints succeed with HttpOnly cookie (refresh + new tab simulation)
    for (const ep of protectedEndpoints.filter((x) => x.method === 'GET')) {
      const authedRes = await fetch(`${baseUrl}${ep.path}`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(authedRes.status, 200, `Authenticated GET ${ep.path} must succeed (200)`);
    }

    // Logout revokes session and clears cookie; subsequent use fails with 401
    const logoutRes = await fetch(`${baseUrl}/api/admin/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        'X-Requested-With': 'SmartTechAdminClient',
      },
    });
    assert.equal(logoutRes.status, 200);
    const logoutCookie = logoutRes.headers.get('set-cookie');
    assert.ok(logoutCookie && logoutCookie.includes('Max-Age=0'));

    const meAfterLogout = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(meAfterLogout.status, 401);
    const meAfterJson = await meAfterLogout.json();
    assert.equal(meAfterJson.code, 'ADMIN_SESSION_REVOKED');

    // 6. Frontend static verification
    const adminLoginSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/AdminLogin.tsx'),
      'utf8'
    );
    assert.ok(adminLoginSrc.includes('Administrator Login'));
    assert.ok(adminLoginSrc.includes('/api/admin/auth/login'));
    assert.ok(!adminLoginSrc.includes('/api/admin/auth/setup'));
    assert.ok(!adminLoginSrc.includes('/api/admin/auth/recovery/reset'));
    assert.ok(!adminLoginSrc.includes('Lupa Password'));
    assert.ok(!adminLoginSrc.includes('PortalAccessInfoModal'));
    assert.ok(!adminLoginSrc.includes(process.env.ADMIN_PASSWORD));

    console.log('✅ All Total-Rebuild Admin Authentication E2E tests passed!');
  } finally {
    server.close();
    process.env.NODE_ENV = originalEnv.NODE_ENV;
    process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    process.env.ADMIN_EMAIL = originalEnv.ADMIN_EMAIL;
    process.env.ADMIN_PASSWORD = originalEnv.ADMIN_PASSWORD;
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Total-Rebuild Admin Authentication test failed:', err);
  process.exit(1);
});
