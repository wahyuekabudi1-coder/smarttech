import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';

const STORE_FILE = path.join(process.cwd(), 'data', 'admin_store.json');
const originalStoreBackup = fs.existsSync(STORE_FILE)
  ? fs.readFileSync(STORE_FILE, 'utf8')
  : null;

async function runTests() {
  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const {
    setupFirstAdmin,
    verifyAdminToken,
    hashPassword,
  } = await import('../src/server/adminAuth.ts');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_RECOVERY_TOKEN: process.env.ADMIN_RECOVERY_TOKEN,
    SESSION_SECRET: process.env.SESSION_SECRET,
    ENABLE_PORTAL_DEMO_ACCESS: process.env.ENABLE_PORTAL_DEMO_ACCESS,
  };

  try {
    console.log('Running Admin Login Redesign, Password Recovery & Quick Access E2E verification...');

    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_RECOVERY_TOKEN;
    delete process.env.SESSION_SECRET;
    delete process.env.ENABLE_PORTAL_DEMO_ACCESS;
    process.env.NODE_ENV = 'test';

    // -------------------------------------------------------------------------
    // 1. Unclaimed status -> Auto-detected email hint + First-time activation + Atomic concurrency guard
    // -------------------------------------------------------------------------
    const storeInternal = (adminStore as any).data;
    storeInternal.adminCredential = null;
    storeInternal.adminCredentialVersion = 1;
    storeInternal.consumedRecoveryTokenHashes = [];

    const unclaimedStatusRes = await fetch(`${baseUrl}/api/admin/auth/status`);
    assert.equal(unclaimedStatusRes.status, 200);
    const unclaimedStatus = await unclaimedStatusRes.json();
    assert.equal(unclaimedStatus.success, true);
    assert.equal(unclaimedStatus.data.needsSetup, true);
    assert.equal(unclaimedStatus.data.configured, false);
    assert.equal(unclaimedStatus.data.mode, 'unclaimed');
    assert.equal(unclaimedStatus.data.adminEmailHint, 'admin@smarttech.id');

    // Enforce >= 12 char password during setup
    const shortSetupRes = await fetch(`${baseUrl}/api/admin/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@smarttech.id',
        password: 'TooShort1!',
        name: 'Primary Admin',
      }),
    });
    assert.equal(shortSetupRes.status, 400, 'Setup must reject passwords shorter than 12 characters');

    // Concurrent first-claim race -> ONLY ONE setup succeeds (409 on loser)
    const initialPass = 'InitialStrongAdmin#2026';
    const [raceA, raceB] = await Promise.all([
      setupFirstAdmin('admin@smarttech.id', initialPass, 'Primary Admin'),
      setupFirstAdmin('attacker@smarttech.id', 'AttackerPassword#2026', 'Attacker'),
    ]);
    const winners = [raceA, raceB].filter((r) => r.success);
    const losers = [raceA, raceB].filter((r) => !r.success);
    assert.equal(winners.length, 1, 'Exactly one first-admin claim must win');
    assert.equal(losers.length, 1, 'Second concurrent claim must lose');
    assert.equal(losers[0].statusCode, 409, 'Losing concurrent setup must return 409');

    // -------------------------------------------------------------------------
    // 2. Auto-detected claimed email + Login success & wrong password failure
    // -------------------------------------------------------------------------
    const claimedStatusRes = await fetch(`${baseUrl}/api/admin/auth/status`);
    const claimedStatus = await claimedStatusRes.json();
    assert.equal(claimedStatus.data.needsSetup, false);
    assert.equal(claimedStatus.data.configured, true);
    assert.equal(claimedStatus.data.mode, 'claimed');
    assert.equal(claimedStatus.data.adminEmailHint, winners[0].user!.email);
    assert.equal(claimedStatus.data.recoveryConfigured, false);

    // Ensure test uses deterministic email for remaining steps
    const adminEmail = winners[0].user!.email;

    // Login with correct password succeeds
    const okLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: initialPass }),
    });
    assert.equal(okLoginRes.status, 200);
    const okLoginJson = await okLoginRes.json();
    assert.ok(okLoginJson.token, 'Login must issue admin Bearer token');
    const oldSessionToken: string = okLoginJson.token;

    // Old session works on protected endpoint before password reset
    const meBeforeReset = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Authorization: `Bearer ${oldSessionToken}` },
    });
    assert.equal(meBeforeReset.status, 200);

    // Login with wrong password fails with generic 401
    const badLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: 'WrongPassword#2026' }),
    });
    assert.equal(badLoginRes.status, 401);

    // -------------------------------------------------------------------------
    // 3. Recovery fails when ADMIN_RECOVERY_TOKEN is not configured (503)
    // -------------------------------------------------------------------------
    const unconfiguredRecoveryRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechAdminLogin',
      },
      body: JSON.stringify({
        email: adminEmail,
        recoveryCode: 'any-code',
        newPassword: 'ResetStrongPassword#2026',
        confirmPassword: 'ResetStrongPassword#2026',
      }),
    });
    assert.equal(unconfiguredRecoveryRes.status, 503);

    // -------------------------------------------------------------------------
    // 4. ADMIN_PASSWORD env lock blocks password reset & temp generation with clear instruction
    // -------------------------------------------------------------------------
    process.env.ADMIN_PASSWORD = 'EnvManagedPassword#2026';
    process.env.ADMIN_RECOVERY_TOKEN = 'RecToken-LockTest-2026';
    const lockedStatus = await (await fetch(`${baseUrl}/api/admin/auth/status`)).json();
    assert.equal(lockedStatus.data.envPasswordLocked, true);

    const lockedResetRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@smarttech.id',
        recoveryCode: process.env.ADMIN_RECOVERY_TOKEN,
        newPassword: 'ResetStrongPassword#2026',
        confirmPassword: 'ResetStrongPassword#2026',
      }),
    });
    assert.equal(lockedResetRes.status, 409);
    const lockedResetJson = await lockedResetRes.json();
    assert.equal(lockedResetJson.code, 'ENV_PASSWORD_LOCKED');
    assert.ok(lockedResetJson.error.includes('ADMIN_PASSWORD'));

    delete process.env.ADMIN_PASSWORD;

    // -------------------------------------------------------------------------
    // 5. Recovery Validation: Wrong code, mismatched password, short password, wrong email
    // -------------------------------------------------------------------------
    process.env.ADMIN_RECOVERY_TOKEN = 'SmartTech-Rec-Token-Alpha-987654';
    const readyStatus = await (await fetch(`${baseUrl}/api/admin/auth/status`)).json();
    assert.equal(readyStatus.data.recoveryConfigured, true);

    // Wrong recovery code -> 401
    const wrongCodeRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: adminEmail,
        recoveryCode: 'Wrong-Recovery-Code',
        newPassword: 'ResetStrongPassword#2026',
        confirmPassword: 'ResetStrongPassword#2026',
      }),
    });
    assert.equal(wrongCodeRes.status, 401);

    // Password mismatch -> 400
    const mismatchRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: adminEmail,
        recoveryCode: process.env.ADMIN_RECOVERY_TOKEN,
        newPassword: 'ResetStrongPassword#2026',
        confirmPassword: 'DifferentPassword#2026',
      }),
    });
    assert.equal(mismatchRes.status, 400);

    // Too short password -> 400
    const shortResetRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: adminEmail,
        recoveryCode: process.env.ADMIN_RECOVERY_TOKEN,
        newPassword: 'Short123!',
        confirmPassword: 'Short123!',
      }),
    });
    assert.equal(shortResetRes.status, 400);

    // Wrong email -> 401 and must NOT consume recovery token
    const wrongEmailRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'wrong@smarttech.id',
        recoveryCode: process.env.ADMIN_RECOVERY_TOKEN,
        newPassword: 'ResetStrongPassword#2026',
        confirmPassword: 'ResetStrongPassword#2026',
      }),
    });
    assert.equal(wrongEmailRes.status, 401);

    // -------------------------------------------------------------------------
    // 6. Valid Recovery Reset: Scrypt hash+salt saved, NO plaintext, Old password & Old sessions revoked, Token invalidated
    // -------------------------------------------------------------------------
    const newStrongPassword = 'NewAdminPassword!2026#Secure';
    const validResetRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechAdminLogin',
      },
      body: JSON.stringify({
        email: adminEmail,
        recoveryCode: process.env.ADMIN_RECOVERY_TOKEN,
        newPassword: newStrongPassword,
        confirmPassword: newStrongPassword,
      }),
    });
    assert.equal(validResetRes.status, 200);
    const validResetJson = await validResetRes.json();
    assert.equal(validResetJson.success, true);
    assert.equal(validResetJson.sessionsRevoked, true);
    assert.equal(validResetJson.recoveryTokenInvalidated, true);

    // Verify stored credential uses scrypt hash+salt and zero plaintext
    const updatedCred = adminStore.getAdminCredential();
    assert.ok(updatedCred?.hash && updatedCred.salt);
    assert.equal(
      updatedCred.hash,
      hashPassword(newStrongPassword, updatedCred.salt).hash,
      'Stored hash must match scrypt derivation of new password'
    );
    assert.ok(!JSON.stringify(updatedCred).includes(newStrongPassword));
    if (fs.existsSync(STORE_FILE)) {
      const rawStore = fs.readFileSync(STORE_FILE, 'utf8');
      assert.ok(!rawStore.includes(newStrongPassword), 'Plaintext password must never appear in store');
      assert.ok(
        !rawStore.includes(process.env.ADMIN_RECOVERY_TOKEN),
        'Plaintext recovery token must never appear in store'
      );
    }

    // Old session token MUST be immediately rejected with 401 (credentialVersion bumped)
    const meAfterReset = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Authorization: `Bearer ${oldSessionToken}` },
    });
    assert.equal(meAfterReset.status, 401, 'Old admin sessions MUST be revoked after password reset');

    // Old password MUST fail
    const oldPassLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: initialPass }),
    });
    assert.equal(oldPassLoginRes.status, 401, 'Old password must fail after reset');

    // New password MUST succeed
    const newPassLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: newStrongPassword }),
    });
    assert.equal(newPassLoginRes.status, 200, 'Login must succeed with newly reset password');
    const newLoginJson = await newPassLoginRes.json();
    assert.ok(newLoginJson.token);
    const activeSessionToken: string = newLoginJson.token;

    // Reusing the SAME recovery token MUST fail (consumed/invalidated)
    const replayResetRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: adminEmail,
        recoveryCode: process.env.ADMIN_RECOVERY_TOKEN,
        newPassword: 'AnotherPassword!2026#Secure',
        confirmPassword: 'AnotherPassword!2026#Secure',
      }),
    });
    assert.equal(replayResetRes.status, 403, 'Consumed recovery token must be rejected on replay');
    assert.equal((await replayResetRes.json()).code, 'RECOVERY_TOKEN_CONSUMED');

    // -------------------------------------------------------------------------
    // 7. Quick Access Security: Unauth generate-temp blocked, rotated token succeeds, old session revoked
    // -------------------------------------------------------------------------
    // GET portal access info never leaks password
    const qaInfoRes = await fetch(`${baseUrl}/api/portal-access-info/admin`);
    assert.equal(qaInfoRes.status, 200);
    const qaInfoJson = await qaInfoRes.json();
    assert.equal(qaInfoJson.data.password, undefined);
    assert.equal(qaInfoJson.data.passwordAvailable, false);
    assert.equal(qaInfoJson.data.requiresRecoveryAuth, true);
    assert.equal(
      qaInfoJson.data.notice,
      'Password belum tersedia. Buat password sementara melalui proses pemulihan yang aman.'
    );

    // Unauthenticated POST generate-temp MUST fail with 401
    const unauthTempRes = await fetch(`${baseUrl}/api/portal-access-info/admin/generate-temp`, {
      method: 'POST',
    });
    assert.equal(unauthTempRes.status, 401);

    // Rotate ADMIN_RECOVERY_TOKEN -> Quick Access temp password generation succeeds once and revokes previous session
    process.env.ADMIN_RECOVERY_TOKEN = 'SmartTech-Rec-Token-Beta-654321';
    const authTempRes = await fetch(`${baseUrl}/api/portal-access-info/admin/generate-temp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechQuickAccess',
      },
      body: JSON.stringify({ recoveryCode: process.env.ADMIN_RECOVERY_TOKEN }),
    });
    assert.equal(authTempRes.status, 201);
    const authTempJson = await authTempRes.json();
    assert.equal(authTempJson.data.passwordAvailable, true);
    assert.equal(authTempJson.data.passwordSource, 'temporary_generated');
    assert.ok(authTempJson.data.password.length >= 12);

    // Token issued before generate-temp must now be revoked
    const sessionAfterTempGen = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Authorization: `Bearer ${activeSessionToken}` },
    });
    assert.equal(sessionAfterTempGen.status, 401, 'Prior sessions must be revoked when temp password is generated');

    // Generated temporary password works for real login
    const tempLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: authTempJson.data.username,
        password: authTempJson.data.password,
      }),
    });
    assert.equal(tempLoginRes.status, 200);
    const tempLoginJson = await tempLoginRes.json();

    // -------------------------------------------------------------------------
    // 8. Persistent signing secret & credentialVersion survive simulated cold start
    // -------------------------------------------------------------------------
    const persistedSecret = adminStore.getAdminSigningSecret();
    assert.ok(persistedSecret && persistedSecret.length >= 32, 'Signing secret must persist when SESSION_SECRET is unset');
    const verifiedSession = verifyAdminToken(tempLoginJson.token);
    assert.ok(verifiedSession && verifiedSession.cv >= 3, 'Verified session must carry bumped credentialVersion');

    // Cross-origin request without valid origin fails CSRF check
    const csrfRes = await fetch(`${baseUrl}/api/admin/auth/recovery/reset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({
        email: adminEmail,
        recoveryCode: 'anything',
        newPassword: 'ResetStrongPassword#2026',
        confirmPassword: 'ResetStrongPassword#2026',
      }),
    });
    assert.equal(csrfRes.status, 403, 'Cross-origin request without CSRF defense must be rejected');

    // -------------------------------------------------------------------------
    // 9. Frontend Source & Security Hygiene Assertions
    // -------------------------------------------------------------------------
    const adminLoginSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/AdminLogin.tsx'),
      'utf8'
    );
    const quickModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/common/PortalAccessInfoModal.tsx'),
      'utf8'
    );
    const authClientSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/adminAuthClient.ts'),
      'utf8'
    );
    const envExampleSrc = fs.readFileSync(path.join(process.cwd(), '.env.example'), 'utf8');

    // Required UI & design tokens
    assert.ok(adminLoginSrc.includes('#2F70F2') && adminLoginSrc.includes('#00D2D3'));
    assert.ok(adminLoginSrc.includes('#171E24') && adminLoginSrc.includes('#F0F7FF'));
    assert.ok(adminLoginSrc.includes('Administrator Login'));
    assert.ok(adminLoginSrc.includes('Lupa Password?'));
    assert.ok(adminLoginSrc.includes('Remember Email'));
    assert.ok(adminLoginSrc.includes('Masuk ke Admin Dashboard'));
    assert.ok(adminLoginSrc.includes('Kembali ke Website'));
    assert.ok(adminLoginSrc.includes('/api/admin/auth/status'));
    assert.ok(adminLoginSrc.includes('/api/admin/auth/recovery/reset'));

    // Quick access UI contract
    assert.ok(quickModalSrc.includes('Admin Quick Access'));
    assert.ok(quickModalSrc.includes('ADMIN PORTAL'));
    assert.ok(quickModalSrc.includes('Generate New Temporary Password'));
    assert.ok(quickModalSrc.includes('Copy Password'));
    assert.ok(quickModalSrc.includes('Copy Email'));
    assert.ok(quickModalSrc.includes('Password Copied'));
    assert.ok(quickModalSrc.includes('Back to Login'));
    assert.ok(
      quickModalSrc.includes(
        'Password belum tersedia. Buat password sementara melalui proses pemulihan yang aman.'
      )
    );

    // Zero hardcoded recovery tokens or passwords in frontend & no token in localStorage
    assert.ok(!adminLoginSrc.includes('ADMIN_RECOVERY_TOKEN='));
    assert.ok(!adminLoginSrc.includes('STAdm#'));
    assert.ok(!quickModalSrc.includes('STAdm#'));
    assert.ok(!authClientSrc.includes('localStorage.'));
    assert.ok(!authClientSrc.includes('sessionStorage.'));
    assert.ok(!adminLoginSrc.includes('localStorage.setItem(\'smarttech_admin_token'));
    assert.ok(envExampleSrc.includes('ADMIN_RECOVERY_TOKEN='));

    // Ensure recovery token hash helper works cleanly
    const expectedHash = crypto
      .createHash('sha256')
      .update('SmartTech-Rec-Token-Beta-654321', 'utf8')
      .digest('hex');
    assert.ok(
      adminStore.getConsumedRecoveryTokenHashes().includes(expectedHash),
      'Used recovery token SHA-256 hash must be recorded as consumed'
    );

    console.log('✅ All Admin Login Redesign, Password Recovery & Quick Access E2E tests passed!');
  } finally {
    server.close();
    if (originalEnv.NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalEnv.NODE_ENV;
    if (originalEnv.ADMIN_PASSWORD === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = originalEnv.ADMIN_PASSWORD;
    if (originalEnv.ADMIN_EMAIL === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = originalEnv.ADMIN_EMAIL;
    if (originalEnv.ADMIN_RECOVERY_TOKEN === undefined) delete process.env.ADMIN_RECOVERY_TOKEN;
    else process.env.ADMIN_RECOVERY_TOKEN = originalEnv.ADMIN_RECOVERY_TOKEN;
    if (originalEnv.SESSION_SECRET === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = originalEnv.SESSION_SECRET;
    if (originalEnv.ENABLE_PORTAL_DEMO_ACCESS === undefined) {
      delete process.env.ENABLE_PORTAL_DEMO_ACCESS;
    } else {
      process.env.ENABLE_PORTAL_DEMO_ACCESS = originalEnv.ENABLE_PORTAL_DEMO_ACCESS;
    }

    // Restore original data/admin_store.json untouched
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Admin Login & Recovery tests failed:', err);
  process.exit(1);
});
