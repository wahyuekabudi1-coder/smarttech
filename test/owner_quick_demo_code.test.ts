import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.POSTGRES_PRISMA_URL;

const ROOT = process.cwd();
const TEST_SECRET_PIN = 'Sdi#9xK2!mQ7vL4@2026';

function extractCookieValue(setCookieHeaders: string[], name: string): string | null {
  for (const raw of setCookieHeaders) {
    const firstPart = raw.split(';')[0] || '';
    const idx = firstPart.indexOf('=');
    if (idx === -1) continue;
    if (firstPart.slice(0, idx).trim() === name) {
      return decodeURIComponent(firstPart.slice(idx + 1).trim());
    }
  }
  return null;
}

function getSetCookies(res: Response): string[] {
  const anyHeaders = res.headers as any;
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

async function run() {
  console.log('Running Free Secure Demo Code Generator (Admin Email + PIN + 15-min Session) Tests...');

  // --------------------------------------------------------------------------
  // 1. Static checks: 13-click trigger, mobile-first PIN modal, zero OTP/Resend/SMTP,
  //    non-destructive PostgreSQL migration (no DROP TABLE), package.json & .env.example
  // --------------------------------------------------------------------------
  const footerSrc = fs.readFileSync(path.join(ROOT, 'src/components/public/Footer.tsx'), 'utf-8');
  assert.ok(
    footerSrc.includes('const isOwnerGenerateVisible = copyrightClicks === 13;') &&
      footerSrc.includes('id="btn-owner-generate-demo"') &&
      footerSrc.includes('Generate Demo') &&
      !footerSrc.includes('/api/owner-demo-codes/access') &&
      !footerSrc.includes('ownerDemoAuthorized'),
    'Footer must show Generate Demo directly at click 13 without legacy Owner login gate'
  );

  const modalSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/public/OwnerQuickDemoModal.tsx'),
    'utf-8'
  );
  assert.ok(
    modalSrc.includes('Generate Demo Code') &&
      modalSrc.includes('Verifikasi akses administrator untuk membuat kode demo pelanggan.') &&
      modalSrc.includes('Email Admin') &&
      modalSrc.includes('PIN Rahasia Generator') &&
      modalSrc.includes("showPin ? 'text' : 'password'") &&
      modalSrc.includes('Verifikasi & Masuk') &&
      modalSrc.includes('Generate New Code') &&
      modalSrc.includes('Logout') &&
      modalSrc.includes('/api/owner-demo-codes/verify') &&
      modalSrc.includes('/api/owner-demo-codes/session') &&
      modalSrc.includes('/api/owner-demo-codes/logout') &&
      modalSrc.includes('text-base') &&
      modalSrc.includes('min-h-[48px]') &&
      modalSrc.includes('min-h-[50px]') &&
      modalSrc.includes('touch-manipulation') &&
      !modalSrc.includes('request-otp') &&
      !modalSrc.includes('verify-otp') &&
      !modalSrc.includes('localStorage') &&
      !modalSrc.includes('sessionStorage'),
    'Modal must implement mobile-first Admin Email + PIN verification and mini dashboard without OTP or client storage'
  );

  const dbSrc = fs.readFileSync(path.join(ROOT, 'src/server/db.ts'), 'utf-8');
  assert.ok(
    dbSrc.includes('ensureDemoGeneratorSessionTable') &&
      dbSrc.includes("to_regclass('public.demo_generator_sessions')") &&
      dbSrc.includes('ADD COLUMN IF NOT EXISTS auth_method') &&
      dbSrc.includes('owner_demo_codes') &&
      !dbSrc.includes('demo_generator_otps') &&
      !dbSrc.includes('DROP TABLE'),
    'PostgreSQL schema migration must stop using demo_generator_otps non-destructively without DROP TABLE'
  );

  const emailSrc = fs.readFileSync(path.join(ROOT, 'src/server/emailService.ts'), 'utf-8');
  assert.ok(
    !emailSrc.includes('nodemailer') &&
      !emailSrc.includes('RESEND_API_KEY') &&
      !emailSrc.includes('api.resend.com') &&
      !emailSrc.includes('SMTP_HOST') &&
      !emailSrc.includes('sendDemoGeneratorOtpEmail'),
    'emailService.ts must contain zero Nodemailer, Resend API, SMTP, or OTP email delivery code'
  );

  const pkgSrc = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8');
  assert.ok(
    !pkgSrc.includes('nodemailer'),
    'package.json must not depend on nodemailer or @types/nodemailer'
  );

  const envExampleSrc = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf-8');
  assert.ok(
    envExampleSrc.includes('DEMO_GENERATOR_PIN=') &&
      envExampleSrc.includes('DATABASE_URL=') &&
      envExampleSrc.includes('SESSION_SECRET=') &&
      envExampleSrc.includes('ADMIN_EMAIL=') &&
      !envExampleSrc.includes('RESEND_API_KEY=') &&
      !envExampleSrc.includes('SMTP_HOST=') &&
      !envExampleSrc.includes('SMTP_PORT=') &&
      !envExampleSrc.includes('SMTP_SECURE=') &&
      !envExampleSrc.includes('SMTP_USER=') &&
      !envExampleSrc.includes('SMTP_PASS='),
    '.env.example must define DEMO_GENERATOR_PIN and remove Resend/SMTP env vars'
  );

  assert.ok(
    !fs.existsSync(path.join(ROOT, 'src/server/demoGeneratorOtpAuth.ts')),
    'Legacy demoGeneratorOtpAuth.ts file must be deleted'
  );

  // --------------------------------------------------------------------------
  // 2. Boot Express server & import helpers
  // --------------------------------------------------------------------------
  const storePath = path.join(ROOT, 'data/admin_store.json');
  const originalStoreRaw = fs.existsSync(storePath) ? fs.readFileSync(storePath, 'utf-8') : null;
  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');
  const {
    DEMO_GEN_SESSION_COOKIE_NAME,
    NEUTRAL_VERIFICATION_FAILED_MESSAGE,
    resetDemoGeneratorPinTestState,
    expireDemoGenSessionForTest,
  } = await import('../src/server/demoGeneratorPinAuth.ts');

  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const validAdminEmail = (adminStore.getAdminCredential()?.email || 'admin@smarttech.id').toLowerCase();

  try {
    resetDemoGeneratorPinTestState();

    // ------------------------------------------------------------------------
    // 3. Unconfigured DEMO_GENERATOR_PIN -> HTTP 503 (zero default/hardcoded PIN)
    // ------------------------------------------------------------------------
    delete process.env.DEMO_GENERATOR_PIN;
    const unconfiguredRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
      },
      body: JSON.stringify({ email: validAdminEmail, pin: '123456' }),
    });
    assert.equal(unconfiguredRes.status, 503, 'Missing DEMO_GENERATOR_PIN must return 503');
    const unconfiguredJson = await unconfiguredRes.json();
    assert.equal(unconfiguredJson.code, 'DEMO_GENERATOR_PIN_NOT_CONFIGURED');
    assert.ok(String(unconfiguredJson.requestId || '').startsWith('ODC-'), 'Must include ODC Request ID');

    // Configure secret PIN strictly via env var
    process.env.DEMO_GENERATOR_PIN = TEST_SECRET_PIN;

    // ------------------------------------------------------------------------
    // 4. Removed OTP endpoints must return 404 (not served)
    // ------------------------------------------------------------------------
    const oldReqOtp = await fetch(`${baseUrl}/api/owner-demo-codes/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ email: validAdminEmail }),
    });
    assert.equal(oldReqOtp.status, 404, 'Legacy /request-otp endpoint must no longer exist');

    const oldVerifyOtp = await fetch(`${baseUrl}/api/owner-demo-codes/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ email: validAdminEmail, otp: '123456' }),
    });
    assert.equal(oldVerifyOtp.status, 404, 'Legacy /verify-otp endpoint must no longer exist');

    // ------------------------------------------------------------------------
    // 5. Unauthenticated request & old Owner Dashboard token -> HTTP 401
    // ------------------------------------------------------------------------
    const noAuthList = await fetch(`${baseUrl}/api/owner-demo-codes`);
    assert.equal(noAuthList.status, 401, 'GET /api/owner-demo-codes without session must return 401');

    const noAuthGen = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({}),
    });
    assert.equal(noAuthGen.status, 401, 'POST /api/owner-demo-codes/generate without session must return 401');

    const legacyOwnerToken = issueAdminToken({
      email: validAdminEmail,
      name: 'Owner',
      role: 'SUPER_ADMIN',
    });
    const legacyOwnerGen = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${legacyOwnerToken}`,
        'Content-Type': 'application/json',
        Origin: baseUrl,
      },
      body: JSON.stringify({}),
    });
    assert.equal(
      legacyOwnerGen.status,
      401,
      'Legacy Owner Dashboard Bearer token must NOT authorize generator routes'
    );

    // ------------------------------------------------------------------------
    // 6. CSRF protection on state-changing endpoints
    // ------------------------------------------------------------------------
    const badCsrfRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ email: validAdminEmail, pin: TEST_SECRET_PIN }),
    });
    assert.equal(badCsrfRes.status, 403, 'Cross-origin POST /verify must be rejected with 403');
    const badCsrfJson = await badCsrfRes.json();
    assert.equal(badCsrfJson.code, 'CSRF_REJECTED');

    // ------------------------------------------------------------------------
    // 7. Non-admin email + correct PIN & admin email + wrong PIN -> identical
    //    neutral 401 message (anti-enumeration)
    // ------------------------------------------------------------------------
    const nonAdminRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': '203.0.113.10',
      },
      body: JSON.stringify({ email: 'visitor@external-company.com', pin: TEST_SECRET_PIN }),
    });
    assert.equal(nonAdminRes.status, 401, 'Non-admin email must be rejected with 401');
    const nonAdminJson = await nonAdminRes.json();
    assert.equal(nonAdminJson.error, NEUTRAL_VERIFICATION_FAILED_MESSAGE);
    assert.ok(!JSON.stringify(nonAdminJson).includes(TEST_SECRET_PIN), 'Must never leak PIN');

    const wrongPinRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': '203.0.113.11',
      },
      body: JSON.stringify({ email: validAdminEmail, pin: 'WrongPin#000' }),
    });
    assert.equal(wrongPinRes.status, 401, 'Wrong PIN must be rejected with 401');
    const wrongPinJson = await wrongPinRes.json();
    assert.equal(
      wrongPinJson.error,
      NEUTRAL_VERIFICATION_FAILED_MESSAGE,
      'Wrong PIN and non-admin email must return identical neutral message'
    );

    // ------------------------------------------------------------------------
    // 8. Brute-force rate limit: 5 failed attempts per IP -> 429 lockout
    // ------------------------------------------------------------------------
    const bruteIp = '203.0.113.55';
    for (let i = 1; i <= 4; i++) {
      const failRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: baseUrl,
          'X-Forwarded-For': bruteIp,
        },
        body: JSON.stringify({ email: validAdminEmail, pin: `WrongAttempt-${i}` }),
      });
      assert.equal(failRes.status, 401, `Failed attempt ${i} must return 401`);
    }
    const fifthFail = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': bruteIp,
      },
      body: JSON.stringify({ email: validAdminEmail, pin: 'WrongAttempt-5' }),
    });
    assert.equal(fifthFail.status, 429, '5th failed attempt must trigger IP lockout (429)');
    const fifthJson = await fifthFail.json();
    assert.equal(fifthJson.code, 'VERIFY_RATE_LIMITED');
    assert.ok(Number(fifthJson.retryAfterSec) > 0, 'Lockout must include retryAfterSec');

    // Even valid credentials from locked IP must stay blocked during cooldown
    const blockedValidRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': bruteIp,
      },
      body: JSON.stringify({ email: validAdminEmail, pin: TEST_SECRET_PIN }),
    });
    assert.equal(blockedValidRes.status, 429, 'Locked IP must remain blocked even with valid PIN');

    // ------------------------------------------------------------------------
    // 9. Valid Admin Email + Valid PIN -> 200 + HttpOnly 15-min session cookie
    // ------------------------------------------------------------------------
    const validIp = '203.0.113.88';
    const verifyOkRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': validIp,
      },
      body: JSON.stringify({ email: validAdminEmail, pin: TEST_SECRET_PIN }),
    });
    assert.equal(verifyOkRes.status, 200, 'Valid Admin Email + PIN must succeed');
    const verifyOkText = await verifyOkRes.text();
    assert.ok(!verifyOkText.includes(TEST_SECRET_PIN), 'Response body must NEVER contain PIN');
    const verifyOkJson = JSON.parse(verifyOkText);
    assert.equal(verifyOkJson.verified, true);
    assert.equal(verifyOkJson.session.email, validAdminEmail);
    assert.equal(verifyOkJson.session.expiresInSec, 900, 'Session TTL must be exactly 15 minutes (900s)');
    assert.equal(verifyOkJson.token, undefined, 'Raw session token must NOT be exposed in JSON body');

    const setCookies = getSetCookies(verifyOkRes);
    const cookieRaw = setCookies.find((c) => c.startsWith(`${DEMO_GEN_SESSION_COOKIE_NAME}=`)) || '';
    assert.ok(cookieRaw.includes('HttpOnly'), 'Session cookie must have HttpOnly flag');
    assert.ok(cookieRaw.includes('Max-Age=900'), 'Session cookie must have Max-Age=900');

    const sessionToken = extractCookieValue(setCookies, DEMO_GEN_SESSION_COOKIE_NAME);
    assert.ok(sessionToken && sessionToken.length > 32, 'HttpOnly session cookie value must be issued');
    const sessionCookieHeader = `${DEMO_GEN_SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}`;

    // Verify GET /session reports active 15-min session
    const sessCheck = await fetch(`${baseUrl}/api/owner-demo-codes/session`, {
      headers: { Cookie: sessionCookieHeader, 'X-Forwarded-For': validIp },
    });
    assert.equal(sessCheck.status, 200);
    const sessCheckJson = await sessCheck.json();
    assert.equal(sessCheckJson.verified, true);
    assert.equal(sessCheckJson.session.email, validAdminEmail);
    assert.ok(sessCheckJson.session.remainingSec > 850 && sessCheckJson.session.remainingSec <= 900);

    // ------------------------------------------------------------------------
    // 10. Generate 10 unique DEMOSDI### codes within active 15-min session
    //     (bound to customer identity + demoCategory; NEVER issues demo cookie)
    // ------------------------------------------------------------------------
    const generatedCodes: string[] = [];
    for (let i = 0; i < 10; i++) {
      const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: {
          Cookie: sessionCookieHeader,
          'Content-Type': 'application/json',
          Origin: baseUrl,
          'X-Forwarded-For': validIp,
        },
        body: JSON.stringify({
          customerName: `Prospek Sales ${i + 1}`,
          customerEmail: `prospek${i + 1}@smartclient.co.id`,
          customerWhatsapp: `0812777000${String(i + 10).padStart(2, '0')}`,
          customerBusiness: `PT Prospek Digital ${i + 1}`,
          demoCategory: 'mobile-super-app',
          expiresInDays: 7,
        }),
      });
      assert.equal(genRes.status, 201, `Generate #${i + 1} must succeed with 201`);
      const genSetCookies = getSetCookies(genRes);
      assert.equal(
        extractCookieValue(genSetCookies, 'st_demo_access'),
        null,
        'Generating a sales code must NEVER issue st_demo_access cookie'
      );
      const genJson = await genRes.json();
      assert.ok(String(genJson.requestId || '').startsWith('ODC-'));
      assert.match(genJson.data.code, /^DEMOSDI\d{3}$/, 'Must strictly match DEMOSDI### format without spaces');
      assert.equal(genJson.data.status, 'ACTIVE');
      assert.equal(genJson.data.createdByEmail, validAdminEmail);
      assert.equal(genJson.data.demoCategory, 'mobile-super-app');
      assert.ok(genJson.data.leadId, 'CRM Lead must be recorded on code generation');
      assert.ok(genJson.data.createdAt, 'createdAt timestamp must be recorded');
      generatedCodes.push(genJson.data.code);
    }
    assert.equal(new Set(generatedCodes).size, 10, 'All 10 generated codes must be strictly unique');

    // ------------------------------------------------------------------------
    // 11. Category Binding + Strict Format + Single-Use Redemption + CRM Lead
    // ------------------------------------------------------------------------
    const demoSlug = 'tumpanggo';
    const firstCode = generatedCodes[0];

    // Wrong demo category must be rejected with 403 and keep code ACTIVE
    const wrongCategoryRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        Origin: baseUrl,
      },
      body: JSON.stringify({ code: firstCode, slug: 'toko-baju' }),
    });
    assert.equal(
      wrongCategoryRes.status,
      403,
      `Code redeemed on wrong demo category must return 403 (got ${wrongCategoryRes.status})`
    );
    const wrongCategoryJson = await wrongCategoryRes.json();
    assert.equal(wrongCategoryJson.errorCode, 'wrong_demo');

    // Spaced legacy format must be rejected (strict DEMOSDI### only)
    const spacedCode = `DEMO SDI ${firstCode.slice(-3)}`;
    const spacedRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        Origin: baseUrl,
      },
      body: JSON.stringify({ code: spacedCode, slug: demoSlug }),
    });
    assert.equal(spacedRes.status, 400, 'Spaced format DEMO SDI XXX must be rejected with 400');

    const cust1Email = 'rina@kusumabutik.co.id';
    const req1Res = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        Origin: baseUrl,
      },
      body: JSON.stringify({
        slug: demoSlug,
        fullName: 'Rina Kusuma',
        email: cust1Email,
        whatsapp: '081277700011',
        businessName: 'Kusuma Boutique',
        businessCategory: 'Fashion & Apparel',
        selectedService: 'Mobile Application Development',
        consent: true,
        visitorKey: 'vis_pin_test_1',
      }),
    });
    assert.equal(req1Res.status, 201, 'Customer 1 Request Demo must succeed');
    const req1Json = await req1Res.json();
    const requestId1 = req1Json.data.registrationId;
    const token1 = req1Json.data.token;

    const redeem1Res = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': token1,
        Origin: baseUrl,
      },
      body: JSON.stringify({ code: firstCode, slug: demoSlug, email: cust1Email, requestId: requestId1 }),
    });
    assert.equal(redeem1Res.status, 200, 'First redemption must succeed');

    // Reuse attempt on same code by another customer -> 409
    const cust2Email = 'budi@wijayacorp.co.id';
    const req2Res = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        Origin: baseUrl,
      },
      body: JSON.stringify({
        slug: demoSlug,
        fullName: 'Budi Wijaya',
        email: cust2Email,
        whatsapp: '081277700022',
        businessName: 'Wijaya Retail',
        businessCategory: 'Retail',
        selectedService: 'Web Application',
        consent: true,
        visitorKey: 'vis_pin_test_2',
      }),
    });
    assert.equal(req2Res.status, 201);
    const req2Json = await req2Res.json();

    const reuseRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': req2Json.data.token,
        Origin: baseUrl,
      },
      body: JSON.stringify({
        code: firstCode,
        slug: demoSlug,
        email: cust2Email,
        requestId: req2Json.data.registrationId,
      }),
    });
    assert.equal(reuseRes.status, 409, 'Already-used code must be rejected with 409');

    // Verify CRM Lead was recorded
    const lead1 = adminStore.getLeadById(req1Json.data.leadId);
    assert.ok(
      lead1 && lead1.email.toLowerCase() === cust1Email,
      'Customer 1 must be persisted in CRM Leads'
    );

    // ------------------------------------------------------------------------
    // 12. Concurrency race: 2 customers redeem the same code simultaneously
    // ------------------------------------------------------------------------
    const raceCode = generatedCodes[1];
    const [raceReqA, raceReqB] = await Promise.all([
      fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          Origin: baseUrl,
        },
        body: JSON.stringify({
          slug: demoSlug,
          fullName: 'Siti Rahma',
          email: 'siti@rahmacafe.id',
          whatsapp: '081311112222',
          businessName: 'Rahma Cafe',
          businessCategory: 'F&B',
          selectedService: 'POS System',
          consent: true,
          visitorKey: 'vis_pin_race_a',
        }),
      }).then((r) => r.json()),
      fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          Origin: baseUrl,
        },
        body: JSON.stringify({
          slug: demoSlug,
          fullName: 'Hendra Gunawan',
          email: 'hendra@gunawanbistro.id',
          whatsapp: '081333334444',
          businessName: 'Gunawan Bistro',
          businessCategory: 'F&B',
          selectedService: 'POS System',
          consent: true,
          visitorKey: 'vis_pin_race_b',
        }),
      }).then((r) => r.json()),
    ]);

    const [raceResA, raceResB] = await Promise.all([
      fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          'X-Demo-Token': raceReqA.data.token,
          Origin: baseUrl,
        },
        body: JSON.stringify({
          code: raceCode,
          slug: demoSlug,
          email: 'siti@rahmacafe.id',
          requestId: raceReqA.data.registrationId,
        }),
      }),
      fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          'X-Demo-Token': raceReqB.data.token,
          Origin: baseUrl,
        },
        body: JSON.stringify({
          code: raceCode,
          slug: demoSlug,
          email: 'hendra@gunawanbistro.id',
          requestId: raceReqB.data.registrationId,
        }),
      }),
    ]);
    assert.deepEqual(
      [raceResA.status, raceResB.status].sort((a, b) => a - b),
      [200, 409],
      'Exactly one concurrent redemption may succeed (200) and the other must fail (409)'
    );

    // ------------------------------------------------------------------------
    // 13. History endpoint returns ACTIVE/USED status & customer identity
    // ------------------------------------------------------------------------
    const listRes = await fetch(`${baseUrl}/api/owner-demo-codes`, {
      headers: { Cookie: sessionCookieHeader, 'X-Forwarded-For': validIp },
    });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    const usedRow = listJson.data.codes.find((c: any) => c.code === firstCode);
    assert.ok(usedRow, 'Redeemed code must appear in history');
    assert.equal(usedRow.status, 'USED');
    assert.equal(usedRow.usedByName, 'Rina Kusuma');
    assert.equal(usedRow.usedByEmail, cust1Email);
    assert.equal(usedRow.usedByBusiness, 'Kusuma Boutique');
    assert.ok(usedRow.usedAt, 'usedAt must be recorded');

    // ------------------------------------------------------------------------
    // 14. Logout immediately revokes session -> subsequent calls return 401
    // ------------------------------------------------------------------------
    const logoutRes = await fetch(`${baseUrl}/api/owner-demo-codes/logout`, {
      method: 'POST',
      headers: {
        Cookie: sessionCookieHeader,
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': validIp,
      },
      body: JSON.stringify({}),
    });
    assert.equal(logoutRes.status, 200, 'POST /logout must succeed');

    const afterLogoutGen = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: {
        Cookie: sessionCookieHeader,
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': validIp,
      },
      body: JSON.stringify({}),
    });
    assert.equal(afterLogoutGen.status, 401, 'Revoked session after logout must return 401');
    const afterLogoutJson = await afterLogoutGen.json();
    assert.equal(afterLogoutJson.code, 'DEMO_GEN_SESSION_REVOKED');

    // ------------------------------------------------------------------------
    // 15. Expired 15-min session -> HTTP 401 DEMO_GEN_SESSION_EXPIRED
    // ------------------------------------------------------------------------
    const verify2Res = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': validIp,
      },
      body: JSON.stringify({ email: validAdminEmail, pin: TEST_SECRET_PIN }),
    });
    assert.equal(verify2Res.status, 200);
    const token2 = extractCookieValue(getSetCookies(verify2Res), DEMO_GEN_SESSION_COOKIE_NAME)!;
    const cookie2 = `${DEMO_GEN_SESSION_COOKIE_NAME}=${encodeURIComponent(token2)}`;

    expireDemoGenSessionForTest(token2);

    const expiredList = await fetch(`${baseUrl}/api/owner-demo-codes`, {
      headers: { Cookie: cookie2, 'X-Forwarded-For': validIp },
    });
    assert.equal(expiredList.status, 401, 'Expired session must return 401 on GET /api/owner-demo-codes');
    const expiredListJson = await expiredList.json();
    assert.equal(expiredListJson.code, 'DEMO_GEN_SESSION_EXPIRED');

    const expiredGen = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: {
        Cookie: cookie2,
        'Content-Type': 'application/json',
        Origin: baseUrl,
        'X-Forwarded-For': validIp,
      },
      body: JSON.stringify({}),
    });
    assert.equal(expiredGen.status, 401, 'Expired session must return 401 on POST /generate');

    const expiredSessionCheck = await fetch(`${baseUrl}/api/owner-demo-codes/session`, {
      headers: { Cookie: cookie2, 'X-Forwarded-For': validIp },
    });
    const expiredSessionJson = await expiredSessionCheck.json();
    assert.equal(expiredSessionJson.verified, false, 'GET /session must report verified: false when expired');

    console.log('✅ ALL FREE SECURE DEMO CODE GENERATOR TESTS PASSED!');
  } finally {
    delete process.env.DEMO_GENERATOR_PIN;
    resetDemoGeneratorPinTestState();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (originalStoreRaw !== null) {
      fs.writeFileSync(storePath, originalStoreRaw, 'utf-8');
    }
  }
}

run().catch((err) => {
  console.error('❌ Free Secure Demo Code Generator test failed:', err);
  process.exit(1);
});
