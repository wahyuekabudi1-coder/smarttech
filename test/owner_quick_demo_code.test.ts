import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'admin-otp-test@smarttech.id';

const STORE_FILE = path.join(process.cwd(), 'data', 'admin_store.json');
const originalStoreBackup = fs.existsSync(STORE_FILE)
  ? fs.readFileSync(STORE_FILE, 'utf8')
  : null;

function extractCookiePair(res: Response, cookieName: string): string | null {
  const getSetCookie = (res.headers as any).getSetCookie;
  const rawList: string[] =
    typeof getSetCookie === 'function'
      ? getSetCookie.call(res.headers)
      : [res.headers.get('set-cookie') || ''];
  for (const raw of rawList) {
    if (!raw) continue;
    const firstPart = raw.split(';')[0].trim();
    if (firstPart.startsWith(`${cookieName}=`)) {
      return firstPart;
    }
  }
  return null;
}

async function runTests() {
  console.log('Running Email-Verified Demo Code Generator (OTP + 15-min Session) E2E & Security Tests...');

  // 1. Static UI, Mobile-First, & Infrastructure Guardrails
  const footerSrc = fs.readFileSync(path.resolve('src/components/public/Footer.tsx'), 'utf8');
  assert.ok(footerSrc.includes('id="copyright-trigger"'), 'Footer must preserve copyright trigger');
  assert.ok(
    footerSrc.includes('copyrightClicks === 13'),
    'Footer must reveal Generate Demo at click 13 without requiring Owner login'
  );
  assert.ok(
    !footerSrc.includes('/api/owner-demo-codes/access'),
    'Footer must no longer depend on old Owner Dashboard login gate'
  );
  assert.ok(
    footerSrc.includes('touch-manipulation'),
    'Footer trigger and button must support smooth mobile tapping'
  );

  const modalSrc = fs.readFileSync(
    path.resolve('src/components/public/OwnerQuickDemoModal.tsx'),
    'utf8'
  );
  assert.ok(modalSrc.includes('Generate Demo Code'), 'Modal must show Generate Demo Code heading/button');
  assert.ok(modalSrc.includes('Masukkan Email Admin'), 'Modal must show Admin Email input label');
  assert.ok(modalSrc.includes('Verifikasi Email'), 'Modal must show Verifikasi Email submit button');
  assert.ok(
    modalSrc.includes('inputMode="numeric"') && modalSrc.includes('autoComplete="one-time-code"'),
    'OTP input must be mobile-first numeric with one-time-code autofill'
  );
  assert.ok(
    modalSrc.includes('inputMode="email"') && modalSrc.includes('text-base'),
    'Email input must use mobile email keyboard and 16px font-size to prevent iOS zoom'
  );
  assert.ok(
    modalSrc.includes('overflow-x-hidden') && modalSrc.includes('touch-manipulation'),
    'Modal must prevent horizontal scrolling and double-tap zoom on Android/iPhone'
  );
  assert.ok(
    modalSrc.includes('setSelectionRange(0, 99999)'),
    'Clipboard copy fallback must support iPhone Safari'
  );
  assert.ok(
    modalSrc.includes('/api/owner-demo-codes/request-otp') &&
      modalSrc.includes('/api/owner-demo-codes/verify-otp') &&
      modalSrc.includes('/api/owner-demo-codes/session'),
    'Modal must integrate full backend Email OTP verification flow'
  );
  assert.ok(
    !modalSrc.includes('Math.random') && !modalSrc.includes('DEMO SDI ${'),
    'Frontend must NEVER fabricate OTP or demo codes on the client'
  );

  const dbSrc = fs.readFileSync(path.resolve('src/server/db.ts'), 'utf8');
  assert.ok(
    dbSrc.includes('demo_generator_otps') &&
      dbSrc.includes('demo_generator_sessions') &&
      dbSrc.includes("to_regclass('public.demo_generator_otps')") &&
      dbSrc.includes("to_regclass('public.owner_demo_codes')"),
    'db.ts must define lock-free OTP/session tables while preserving owner_demo_codes'
  );

  const serverSrc = fs.readFileSync(path.resolve('server.ts'), 'utf8');
  assert.ok(
    serverSrc.includes("req.path === '/owner-demo-codes'") &&
      serverSrc.includes("req.path.startsWith('/owner-demo-codes/')"),
    'Global /api middleware must skip heavy sync on /owner-demo-codes/* routes'
  );
  assert.ok(
    !serverSrc.includes("'/api/owner-demo-codes/access'"),
    'Old Owner access endpoint must be removed from generator flow'
  );

  const { app } = await import('../server.ts');
  const { AdminStore, adminStore } = await import('../src/server/adminStore.ts');
  const { registerTestOtpEmailTransport } = await import('../src/server/emailService.ts');
  const {
    resetDemoGeneratorOtpTestState,
    expireLatestDemoGenOtpForTest,
    expireDemoGenSessionForTest,
    clearDemoGenCooldownForTest,
    DEMO_GEN_SESSION_COOKIE_NAME,
  } = await import('../src/server/demoGeneratorOtpAuth.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const sentEmails: Array<{ to: string; otpCode: string; subject: string }> = [];
  let shouldFailEmailDelivery = false;

  const baseHeaders = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'SmartTechDemoGenerator',
  };

  try {
    resetDemoGeneratorOtpTestState();

    // 2. Unconfigured email provider MUST fail clearly (503) — NEVER pretend OTP sent
    registerTestOtpEmailTransport(null);
    const unconfiguredRes = await fetch(`${baseUrl}/api/owner-demo-codes/request-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id' }),
    });
    assert.equal(unconfiguredRes.status, 503, 'Unconfigured email provider must return 503');
    const unconfiguredJson = await unconfiguredRes.json();
    assert.equal(unconfiguredJson.code, 'EMAIL_PROVIDER_NOT_CONFIGURED');
    assert.ok(unconfiguredJson.requestId, 'Error response must include requestId');

    // Register test email transport capturing real OTP dispatches
    registerTestOtpEmailTransport(async (payload) => {
      if (shouldFailEmailDelivery) {
        return { success: false, error: 'Simulated SMTP outage' };
      }
      sentEmails.push({ to: payload.to, otpCode: payload.otpCode, subject: payload.subject });
      return { success: true, messageId: `msg_${sentEmails.length}` };
    });

    // 3. Old Owner login cookie/token MUST NOT bypass Email OTP verification
    const oldOwnerToken = issueAdminToken({
      email: 'admin-otp-test@smarttech.id',
      name: 'Owner',
      role: 'SUPER_ADMIN',
    });
    const bypassGenRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: {
        ...baseHeaders,
        Authorization: `Bearer ${oldOwnerToken}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(
      bypassGenRes.status,
      401,
      'Old Admin/Owner login token must NOT unlock generator without Email OTP session'
    );

    // 4. Scenario 2: Non-Admin arbitrary email — NO email sent, neutral anti-enumeration response
    const nonAdminRes = await fetch(`${baseUrl}/api/owner-demo-codes/request-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'random-outsider@gmail.com' }),
    });
    assert.equal(nonAdminRes.status, 200, 'Non-admin email must return neutral 200 (anti-enumeration)');
    const nonAdminJson = await nonAdminRes.json();
    assert.equal(nonAdminJson.success, true);
    assert.equal(sentEmails.length, 0, 'System MUST NOT send OTP to non-Admin arbitrary email');

    const nonAdminVerify = await fetch(`${baseUrl}/api/owner-demo-codes/verify-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'random-outsider@gmail.com', otp: '123456' }),
    });
    assert.equal(nonAdminVerify.status, 401, 'Non-admin email cannot verify any OTP');

    // 5. Scenario 7: Registered Admin email when email provider fails -> returns 503, no access granted
    shouldFailEmailDelivery = true;
    const failedSendRes = await fetch(`${baseUrl}/api/owner-demo-codes/request-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id' }),
    });
    assert.equal(failedSendRes.status, 503, 'Failed email delivery must return 503');
    const failedSendJson = await failedSendRes.json();
    assert.equal(failedSendJson.code, 'EMAIL_DELIVERY_FAILED');
    shouldFailEmailDelivery = false;

    // 6. Scenario 1: Registered Admin Dashboard email -> 6-digit OTP sent, never exposed in response
    const reqOtp1 = await fetch(`${baseUrl}/api/owner-demo-codes/request-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id' }),
    });
    assert.equal(reqOtp1.status, 200);
    const reqOtp1Json = await reqOtp1.json();
    assert.equal(reqOtp1Json.success, true);
    assert.equal(sentEmails.length, 1, 'OTP email must be sent to registered Admin email');
    assert.equal(sentEmails[0].to, 'admin-otp-test@smarttech.id');
    assert.match(sentEmails[0].otpCode, /^\d{6}$/, 'OTP must be strictly 6 digits');
    assert.ok(
      !JSON.stringify(reqOtp1Json).includes(sentEmails[0].otpCode),
      'Plaintext OTP must NEVER appear in API response JSON'
    );

    // 7. Resend cooldown enforcement (immediate resend rejected with 429)
    const cooldownRes = await fetch(`${baseUrl}/api/owner-demo-codes/request-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id' }),
    });
    assert.equal(cooldownRes.status, 429, 'Immediate OTP resend must be blocked by 60s cooldown');

    // 8. Scenario 4: Wrong OTP -> rejected (401) with remainingAttempts
    const wrongOtp = sentEmails[0].otpCode === '000000' ? '111111' : '000000';
    const wrongVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id', otp: wrongOtp }),
    });
    assert.equal(wrongVerifyRes.status, 401, 'Wrong OTP must return 401');
    const wrongVerifyJson = await wrongVerifyRes.json();
    assert.equal(wrongVerifyJson.code, 'OTP_INVALID');
    assert.equal(wrongVerifyJson.remainingAttempts, 4);

    // 9. Scenario 5: Expired OTP (> 5 minutes) -> rejected (410 OTP_EXPIRED)
    expireLatestDemoGenOtpForTest('admin-otp-test@smarttech.id');
    const expiredVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id', otp: sentEmails[0].otpCode }),
    });
    assert.equal(expiredVerifyRes.status, 410, 'Expired OTP must return 410');
    assert.equal((await expiredVerifyRes.json()).code, 'OTP_EXPIRED');

    // 10. Scenario 3: Fresh OTP -> correct OTP succeeds & sets 15-minute HttpOnly session cookie
    clearDemoGenCooldownForTest('admin-otp-test@smarttech.id');
    const reqOtp2 = await fetch(`${baseUrl}/api/owner-demo-codes/request-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id' }),
    });
    assert.equal(reqOtp2.status, 200);
    assert.equal(sentEmails.length, 2);
    const validOtp = sentEmails[1].otpCode;

    const verifyOkRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id', otp: validOtp }),
    });
    assert.equal(verifyOkRes.status, 200, 'Correct OTP must return 200');
    const verifyOkJson = await verifyOkRes.json();
    assert.equal(verifyOkJson.verified, true);
    assert.equal(verifyOkJson.session.email, 'admin-otp-test@smarttech.id');
    assert.equal(verifyOkJson.session.expiresInSec, 900, 'Verified session must be 15 minutes (900s)');

    const sessionCookie = extractCookiePair(verifyOkRes, DEMO_GEN_SESSION_COOKIE_NAME);
    assert.ok(sessionCookie, 'Backend must issue HttpOnly st_demo_gen_session cookie');
    const rawSessionToken = decodeURIComponent(sessionCookie.split('=')[1]);

    // 11. Scenario 6: Reusing the SAME OTP -> rejected (409 OTP_ALREADY_USED)
    const reuseOtpRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify-otp`, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ email: 'admin-otp-test@smarttech.id', otp: validOtp }),
    });
    assert.equal(reuseOtpRes.status, 409, 'Reusing an already-verified OTP must return 409');
    assert.equal((await reuseOtpRes.json()).code, 'OTP_ALREADY_USED');

    // Confirm session check endpoint recognizes active 15-minute session
    const sessionCheckRes = await fetch(`${baseUrl}/api/owner-demo-codes/session`, {
      headers: { Cookie: sessionCookie },
    });
    const sessionCheckJson = await sessionCheckRes.json();
    assert.equal(sessionCheckJson.verified, true);
    assert.equal(sessionCheckJson.session.email, 'admin-otp-test@smarttech.id');

    // 12. Scenario 8: Generate multiple unique DEMO SDI XXX codes during active 15-minute session
    const verifiedHeaders = {
      ...baseHeaders,
      Cookie: sessionCookie,
    };
    const generatedCodes: string[] = [];
    const codeRegex = /^DEMO SDI \d{3}$/;
    for (let i = 0; i < 10; i++) {
      const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: verifiedHeaders,
        body: JSON.stringify({}),
      });
      assert.equal(genRes.status, 201, `Generate #${i + 1} must succeed with 201`);
      assert.ok(genRes.headers.get('x-request-id'), 'Response must include X-Request-Id header');
      const genJson = await genRes.json();
      assert.equal(genJson.success, true);
      assert.match(genJson.data.code, codeRegex, 'Code must strictly match DEMO SDI XXX');
      assert.equal(genJson.data.status, 'ACTIVE');
      generatedCodes.push(genJson.data.code);
    }
    assert.equal(new Set(generatedCodes).size, generatedCodes.length, 'Every generated code must be unique');

    // Verify list endpoint returns generated codes
    const listRes = await fetch(`${baseUrl}/api/owner-demo-codes`, {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.ok(listJson.data.codes.some((c: any) => c.code === generatedCodes[0]));

    // 13. Scenario 9 & 10: Customer Request Demo + single-use redemption + concurrent race protection
    const codeForCustomer1 = generatedCodes[0];
    const codeForRaceTest = generatedCodes[1];

    // Cannot redeem without Request Demo
    const redeemNoReq = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'fashion-boutique', code: codeForCustomer1 }),
    });
    assert.equal(redeemNoReq.status, 400);
    assert.equal(adminStore.getOwnerDemoCodeByCode(codeForCustomer1)?.status, 'ACTIVE');

    // Customer 1 submits Request Demo and redeems code -> instant unlock + CRM Lead recorded
    const reg1Res = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Rina Kusuma',
        email: 'rina@kusumabutik.co.id',
        whatsapp: '081299887766',
        businessName: 'Kusuma Boutique',
        businessCategory: 'Fashion & Retail',
        selectedService: 'Website Development',
        consent: true,
        visitorKey: 'vis_otp_demo_test_1',
      }),
    });
    assert.equal(reg1Res.status, 201);
    const reg1Json = await reg1Res.json();
    const token1: string = reg1Json.data.token;
    const lead1Id: string = reg1Json.data.leadId;

    const redeem1Res = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': token1,
      },
      body: JSON.stringify({ slug: 'fashion-boutique', code: codeForCustomer1 }),
    });
    assert.equal(redeem1Res.status, 200);
    const redeem1Json = await redeem1Res.json();
    assert.equal(redeem1Json.granted, true);
    assert.equal(adminStore.getOwnerDemoCodeByCode(codeForCustomer1)?.status, 'USED');
    assert.equal(adminStore.getLeadById(lead1Id)?.accessStatus, 'Active');

    // Customer 2 tries reusing codeForCustomer1 -> 409 already_used
    const reg2Res = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Budi Wijaya',
        email: 'budi@wijayacorp.co.id',
        whatsapp: '081355667788',
        businessName: 'PT Wijaya Corp',
        businessCategory: 'Fashion & Retail',
        selectedService: 'Website Development',
        consent: true,
        visitorKey: 'vis_otp_demo_test_2',
      }),
    });
    const token2: string = (await reg2Res.json()).data.token;
    const reuseCodeRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': token2,
      },
      body: JSON.stringify({ slug: 'fashion-boutique', code: codeForCustomer1 }),
    });
    assert.equal(reuseCodeRes.status, 409);

    // Two customers racing on codeForRaceTest simultaneously -> strictly ONE 200 and ONE 409
    const reg3Res = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({
        slug: 'restoran',
        fullName: 'Siti Rahma',
        email: 'siti@rahmacafe.id',
        whatsapp: '081244556677',
        businessName: 'Rahma Cafe',
        businessCategory: 'Culinary & Restaurant',
        selectedService: 'Website Development',
        consent: true,
        visitorKey: 'vis_otp_demo_test_3',
      }),
    });
    const token3: string = (await reg3Res.json()).data.token;
    const reg4Res = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({
        slug: 'restoran',
        fullName: 'Hendra Gunawan',
        email: 'hendra@gunawanbistro.id',
        whatsapp: '081233445566',
        businessName: 'Gunawan Bistro',
        businessCategory: 'Culinary & Restaurant',
        selectedService: 'Website Development',
        consent: true,
        visitorKey: 'vis_otp_demo_test_4',
      }),
    });
    const token4: string = (await reg4Res.json()).data.token;

    const [raceA, raceB] = await Promise.all([
      fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          'X-Demo-Token': token3,
        },
        body: JSON.stringify({ slug: 'restoran', code: codeForRaceTest }),
      }),
      fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          'X-Demo-Token': token4,
        },
        body: JSON.stringify({ slug: 'restoran', code: codeForRaceTest }),
      }),
    ]);
    assert.deepEqual(
      [raceA.status, raceB.status].sort((a, b) => a - b),
      [200, 409],
      'Concurrent redemption must permit strictly ONE customer (200) and reject the other (409)'
    );

    // 14. Scenario 13: Verification session expires (> 15 min) -> MUST require OTP again
    expireDemoGenSessionForTest(rawSessionToken);
    const expiredGenRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: verifiedHeaders,
      body: JSON.stringify({}),
    });
    assert.equal(expiredGenRes.status, 401, 'Expired 15-min session must return 401');
    assert.equal((await expiredGenRes.json()).code, 'DEMO_GEN_SESSION_EXPIRED');

    // 15. Persistence verification across AdminStore reload
    const restartedStore = new AdminStore();
    assert.equal(restartedStore.getOwnerDemoCodeByCode(codeForCustomer1)?.status, 'USED');
    assert.equal(restartedStore.getOwnerDemoCodeByCode(codeForRaceTest)?.status, 'USED');
    assert.equal(restartedStore.getOwnerDemoCodeByCode(generatedCodes[2])?.status, 'ACTIVE');

    console.log('✅ ALL EMAIL-VERIFIED DEMO CODE GENERATOR TESTS PASSED!');
  } finally {
    registerTestOtpEmailTransport(null);
    resetDemoGeneratorOtpTestState();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Email-Verified Demo Code Generator test failed:', err);
  process.exit(1);
});
