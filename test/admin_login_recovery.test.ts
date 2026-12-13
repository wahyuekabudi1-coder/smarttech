import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';

const STORE_FILE = path.join(process.cwd(), 'data', 'admin_store.json');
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
    console.log('Running Simplified Fixed Admin Login & Security verification...');

    // 1. Auth status never exposes password and never prompts registration
    const statusRes = await fetch(`${baseUrl}/api/admin/auth/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.success, true);
    assert.equal(statusJson.data.configured, true);
    assert.equal(statusJson.data.needsSetup, false);
    assert.equal(statusJson.data.adminEmailHint, 'admin@smarttech.id');
    assert.equal(statusJson.data.sessionSecretConfigured, true);
    assert.equal(statusJson.data.password, undefined);

    // 2. Registration and password reset endpoints are disabled
    const setupRes = await fetch(`${baseUrl}/api/admin/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'new@smarttech.id', password: 'SomePassword123!' }),
    });
    assert.equal(setupRes.status, 403, 'Admin registration endpoint must be disabled (403)');
    const setupJson = await setupRes.json();
    assert.equal(setupJson.code, 'ADMIN_REGISTRATION_DISABLED');

    const recoveryRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@smarttech.id',
        recoveryCode: 'any',
        newPassword: 'SomeNewPassword123!',
        confirmPassword: 'SomeNewPassword123!',
      }),
    });
    assert.equal(recoveryRes.status, 403, 'Admin recovery endpoint must be disabled (403)');
    const recoveryJson = await recoveryRes.json();
    assert.equal(recoveryJson.code, 'ADMIN_RECOVERY_DISABLED');

    // 3. Portal access info for admin never returns or generates temp passwords
    const qaInfoRes = await fetch(`${baseUrl}/api/portal-access-info/admin`);
    assert.equal(qaInfoRes.status, 200);
    const qaInfoJson = await qaInfoRes.json();
    assert.equal(qaInfoJson.data.passwordAvailable, false);
    assert.equal(qaInfoJson.data.password, undefined);
    assert.equal(qaInfoJson.data.canGenerateTemp, false);

    const qaGenRes = await fetch(`${baseUrl}/api/portal-access-info/admin/generate-temp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(qaGenRes.status, 403);

    // 4. Wrong credentials fail with 401
    const badLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@smarttech.id', password: 'WrongPassword#999' }),
    });
    assert.equal(badLoginRes.status, 401);

    // 5. Valid credentials succeed, emit HttpOnly cookie, and access protected /me + dashboard data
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

    // Simulate page refresh calling /api/admin/auth/me and /api/admin/dashboard with cookie
    const meRes = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.user.email, 'admin@smarttech.id');

    const dashRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(dashRes.status, 200);

    // 6. Frontend static security & simplification assertions
    const adminLoginSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/AdminLogin.tsx'),
      'utf8'
    );
    assert.ok(adminLoginSrc.includes('Administrator Login'));
    assert.ok(adminLoginSrc.includes('/api/admin/auth/login'));
    assert.ok(adminLoginSrc.includes('/api/admin/auth/status'));
    assert.ok(!adminLoginSrc.includes('/api/admin/auth/setup'), 'AdminLogin must not have registration flow');
    assert.ok(
      !adminLoginSrc.includes('/api/admin/auth/recovery/reset'),
      'AdminLogin must not have password reset flow'
    );
    assert.ok(!adminLoginSrc.includes('Lupa Password'), 'AdminLogin must not render Lupa Password');
    assert.ok(
      !adminLoginSrc.includes('PortalAccessInfoModal'),
      'AdminLogin must not render temp password quick access modal'
    );
    assert.ok(
      !adminLoginSrc.includes(process.env.ADMIN_PASSWORD),
      'Frontend must never embed admin password'
    );

    console.log('✅ All Simplified Fixed Admin Login & Security tests passed!');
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
  console.error('❌ Simplified Fixed Admin Login test failed:', err);
  process.exit(1);
});
