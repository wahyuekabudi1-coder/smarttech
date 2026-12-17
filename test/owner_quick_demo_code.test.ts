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
  console.log('Running Owner Quick Demo Code Generator E2E & Security Tests...');

  // 1. Static UI guardrails: hidden 13-click trigger, untouched default footer, backend-verified button
  const footerSrc = fs.readFileSync(path.resolve('src/components/public/Footer.tsx'), 'utf8');
  assert.ok(footerSrc.includes('id="copyright-trigger"'), 'Footer must preserve copyright trigger');
  assert.ok(
    footerSrc.includes('copyrightClicks === 13 && ownerDemoAuthorized'),
    'Generate Demo button must ONLY render at click 13 AND after backend OWNER verification'
  );
  assert.ok(
    footerSrc.includes('/api/owner-demo-codes/access'),
    'Footer must verify OWNER / SUPER_ADMIN access via backend API'
  );
  assert.ok(
    footerSrc.includes('id="btn-owner-generate-demo"') && footerSrc.includes('Generate Demo'),
    'Footer must render clean Generate Demo button when authorized on click 13'
  );
  assert.ok(
    footerSrc.includes('if (copyrightClicks !== 13)'),
    'Clicks less than 13 (or reset at 14) must reset ownerDemoAuthorized to false'
  );
  assert.ok(
    footerSrc.includes('touch-manipulation'),
    'Footer copyright trigger and Generate Demo button must include touch-manipulation for mobile taps'
  );

  // 1b. Static UI & serverless hardening checks
  const modalSrc = fs.readFileSync(
    path.resolve('src/components/public/OwnerQuickDemoModal.tsx'),
    'utf8'
  );
  assert.ok(
    modalSrc.includes('Sedang membuat kode demo...'),
    'Modal must show clear Indonesian loading copy during generation'
  );
  assert.ok(
    modalSrc.includes('AbortController') && modalSrc.includes('GENERATE_TIMEOUT_MS'),
    'Modal must enforce request timeout via AbortController to prevent infinite loading'
  );
  assert.ok(
    modalSrc.includes('Coba Lagi') && modalSrc.includes('btn-retry-owner-demo-code'),
    'Modal must render a dedicated Coba Lagi retry action on error'
  );
  assert.ok(
    modalSrc.includes('generateInFlightRef') && modalSrc.includes('touch-manipulation'),
    'Modal must block duplicate in-flight requests and support smooth mobile taps'
  );
  assert.ok(
    modalSrc.includes('setSelectionRange(0, 99999)'),
    'Modal clipboard fallback must support iPhone Safari selection range'
  );
  assert.ok(
    !modalSrc.includes('Math.random') && !modalSrc.includes('DEMO SDI ${'),
    'Frontend must NEVER fabricate fallback demo codes on the client'
  );

  const dbSrc = fs.readFileSync(path.resolve('src/server/db.ts'), 'utf8');
  assert.ok(
    dbSrc.includes('export async function ensureOwnerDemoCodesTable') &&
      dbSrc.includes('allowExitOnIdle: isServerlessRuntime()'),
    'db.ts must bootstrap owner_demo_codes on-demand and tune pool for serverless'
  );

  const { classifyPostgresError } = await import('../src/server/db.ts');
  const timeoutErr = classifyPostgresError({ code: '57014', message: 'canceling statement due to statement timeout' });
  assert.equal(timeoutErr.errorCode, 'DB_TIMEOUT');
  assert.equal(timeoutErr.httpStatus, 504);
  assert.ok(!timeoutErr.publicMessage.toLowerCase().includes('sql'), 'Timeout error must not expose SQL');

  const connErr = classifyPostgresError({ code: '08006', message: 'connection failure on host 10.0.0.5' });
  assert.equal(connErr.errorCode, 'DB_UNAVAILABLE');
  assert.equal(connErr.httpStatus, 503);
  assert.ok(!connErr.publicMessage.includes('10.0.0.5'), 'Connection error must not expose internal host');

  const schemaErr = classifyPostgresError({ code: '42P01', message: 'relation "owner_demo_codes" does not exist' });
  assert.equal(schemaErr.errorCode, 'DB_SAVE_ERROR');
  assert.equal(schemaErr.httpStatus, 503);
  assert.ok(!schemaErr.publicMessage.includes('owner_demo_codes'), 'Save error must not leak table name');

  const { app } = await import('../server.ts');
  const { AdminStore, adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const ownerToken = issueAdminToken({
    email: 'owner@smarttech.id',
    name: 'Smart Tech Owner',
    role: 'SUPER_ADMIN',
  });
  const ownerHeaders = {
    Authorization: `Bearer ${ownerToken}`,
    'Content-Type': 'application/json',
    'X-Requested-With': 'SmartTechOwnerClient',
  };

  try {
    // 2. Security: Unauthenticated visitor & non-SUPER_ADMIN staff roles MUST be denied
    const unauthAccess = await (await fetch(`${baseUrl}/api/owner-demo-codes/access`)).json();
    assert.equal(unauthAccess.authorized, false, 'Unauthenticated visitor must NOT be authorized');

    const unauthGen = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechOwnerClient' },
    });
    assert.equal(unauthGen.status, 401, 'Unauthenticated generate must return 401');

    const unauthList = await fetch(`${baseUrl}/api/owner-demo-codes`);
    assert.equal(unauthList.status, 401, 'Unauthenticated list must return 401');

    for (const forbiddenRole of [
      'ADMIN',
      'SALES',
      'PROJECT_MANAGER',
      'DEVELOPER',
      'SUPPORT',
      'FINANCE',
    ] as const) {
      const staffToken = issueAdminToken({
        email: `${forbiddenRole.toLowerCase()}@smarttech.id`,
        name: `Staff ${forbiddenRole}`,
        role: forbiddenRole,
      });
      const staffHeaders = {
        Authorization: `Bearer ${staffToken}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechOwnerClient',
      };

      const accessRes = await (
        await fetch(`${baseUrl}/api/owner-demo-codes/access`, { headers: staffHeaders })
      ).json();
      assert.equal(
        accessRes.authorized,
        false,
        `Role ${forbiddenRole} must NOT be authorized for Generate Demo`
      );

      const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: staffHeaders,
      });
      assert.equal(
        genRes.status,
        403,
        `Role ${forbiddenRole} must receive HTTP 403 on POST /api/owner-demo-codes/generate`
      );

      const listRes = await fetch(`${baseUrl}/api/owner-demo-codes`, { headers: staffHeaders });
      assert.equal(
        listRes.status,
        403,
        `Role ${forbiddenRole} must receive HTTP 403 on GET /api/owner-demo-codes`
      );
    }

    // 3. OWNER / SUPER_ADMIN authorized check & code format/uniqueness verification
    const ownerAccessRes = await (
      await fetch(`${baseUrl}/api/owner-demo-codes/access`, { headers: ownerHeaders })
    ).json();
    assert.equal(ownerAccessRes.authorized, true, 'SUPER_ADMIN must be authorized');
    assert.equal(ownerAccessRes.role, 'SUPER_ADMIN');

    const generatedCodes: string[] = [];
    const codeRegex = /^DEMO SDI \d{3}$/;
    for (let i = 0; i < 15; i++) {
      const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: ownerHeaders,
      });
      assert.equal(genRes.status, 201, `Generate #${i + 1} must succeed with 201`);
      const genJson = await genRes.json();
      assert.equal(genJson.success, true);
      assert.match(genJson.data.code, codeRegex, 'Code must strictly match DEMO SDI XXX');
      assert.equal(genJson.data.status, 'ACTIVE');
      generatedCodes.push(genJson.data.code);
    }
    assert.equal(
      new Set(generatedCodes).size,
      generatedCodes.length,
      'Every generated code must be unique'
    );

    const codeForCustomer1 = generatedCodes[0];
    const codeForRaceTest = generatedCodes[1];

    // 4. Mandatory Request Demo check: visitor CANNOT redeem code without submitting Request Demo first
    const redeemWithoutReq = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        code: codeForCustomer1,
      }),
    });
    assert.equal(
      redeemWithoutReq.status,
      400,
      'Redeeming owner code without Request Demo must be rejected with 400'
    );
    const redeemWithoutReqJson = await redeemWithoutReq.json();
    assert.equal(redeemWithoutReqJson.granted, false);
    assert.equal(redeemWithoutReqJson.errorCode, 'request_demo_required');

    // Verify code was NOT consumed by the rejected pre-registration attempt
    assert.equal(
      adminStore.getOwnerDemoCodeByCode(codeForCustomer1)?.status,
      'ACTIVE',
      'Code must stay ACTIVE if Request Demo was not submitted'
    );

    // 5. Customer submits Request Demo -> Pending Approval -> Redeems DEMO SDI XXX -> Instant unlock + CRM Lead logged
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
        visitorKey: 'vis_owner_code_test_1',
      }),
    });
    assert.equal(reg1Res.status, 201);
    const reg1Json = await reg1Res.json();
    assert.equal(reg1Json.granted, false, 'Request Demo alone must still be Pending Approval');
    const token1: string = reg1Json.data.token;
    const req1Id: string = reg1Json.data.registrationId;
    const lead1Id: string = reg1Json.data.leadId;

    // Customer immediately enters owner quick code WITHOUT manual admin approval
    const redeem1Res = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': token1,
      },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        code: codeForCustomer1,
      }),
    });
    assert.equal(redeem1Res.status, 200, 'Valid owner code after Request Demo must unlock immediately');
    const redeem1Json = await redeem1Res.json();
    assert.equal(redeem1Json.granted, true);
    assert.equal(redeem1Json.ownerQuickDemo, true);
    assert.equal(redeem1Json.ownerCode, codeForCustomer1);
    const activeToken1: string = redeem1Json.token;

    // Confirm protected demo content is immediately accessible
    const content1Res = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
      headers: { 'X-Demo-Token': activeToken1 },
    });
    assert.equal(content1Res.status, 200, 'Customer must immediately access demo content');

    // Confirm code is now USED with full audit metadata
    const usedRecord = adminStore.getOwnerDemoCodeByCode(codeForCustomer1);
    assert.ok(usedRecord);
    assert.equal(usedRecord.status, 'USED');
    assert.equal(usedRecord.usedByName, 'Rina Kusuma');
    assert.equal(usedRecord.usedByEmail, 'rina@kusumabutik.co.id');
    assert.equal(usedRecord.usedByBusiness, 'Kusuma Boutique');
    assert.equal(usedRecord.usedDemoSlug, 'fashion-boutique');
    assert.equal(usedRecord.usedRequestId, req1Id);
    assert.equal(usedRecord.usedLeadId, lead1Id);
    assert.equal(usedRecord.demoAccessStatus, 'Active');
    assert.ok(usedRecord.usedAt, 'Usage timestamp must be recorded');

    // Confirm CRM Lead exists and logs code, customer identity, time, and status
    const crmLead1 = adminStore.getLeadById(lead1Id);
    assert.ok(crmLead1, 'Lead must remain recorded in CRM');
    assert.equal(crmLead1.accessStatus, 'Active');
    assert.ok(
      crmLead1.activities.some(
        (a) =>
          (a.action || '').includes(codeForCustomer1) &&
          (a.note || '').includes('Rina Kusuma') &&
          (a.note || '').includes('Active')
      ),
      'CRM Lead activity must record used code, customer identity, time, and active status'
    );

    // 6. Single-use enforcement: another customer CANNOT reuse codeForCustomer1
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
        visitorKey: 'vis_owner_code_test_2',
      }),
    });
    assert.equal(reg2Res.status, 201);
    const token2: string = (await reg2Res.json()).data.token;

    const reuseRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': token2,
      },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        code: codeForCustomer1,
      }),
    });
    assert.equal(reuseRes.status, 409, 'Already-used owner code must return HTTP 409');
    const reuseJson = await reuseRes.json();
    assert.equal(reuseJson.granted, false);
    assert.equal(reuseJson.errorCode, 'already_used');

    // 7. Concurrency protection: two customers redeeming the SAME active code simultaneously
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
        visitorKey: 'vis_owner_code_test_3',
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
        visitorKey: 'vis_owner_code_test_4',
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

    const raceStatuses = [raceA.status, raceB.status].sort((a, b) => a - b);
    assert.deepEqual(
      raceStatuses,
      [200, 409],
      'Concurrent redemption of same code must allow strictly ONE success (200) and reject the other (409)'
    );

    // 8. Persistence across server restart (re-instantiate fresh AdminStore from persisted file/DB)
    const restartedStore = new AdminStore();
    const persistedUsed = restartedStore.getOwnerDemoCodeByCode(codeForCustomer1);
    assert.ok(persistedUsed, 'Used code must persist across server restart');
    assert.equal(persistedUsed.status, 'USED', 'USED status must persist across server restart');
    assert.equal(persistedUsed.usedByEmail, 'rina@kusumabutik.co.id');

    const persistedRaceUsed = restartedStore.getOwnerDemoCodeByCode(codeForRaceTest);
    assert.ok(persistedRaceUsed, 'Race-claimed code must persist across server restart');
    assert.equal(persistedRaceUsed.status, 'USED');

    const persistedActive = restartedStore.getOwnerDemoCodeByCode(generatedCodes[2]);
    assert.ok(persistedActive, 'Unused active code must persist across server restart');
    assert.equal(persistedActive.status, 'ACTIVE');

    console.log('✅ ALL OWNER QUICK DEMO CODE GENERATOR TESTS PASSED!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Owner Quick Demo Code test failed:', err);
  process.exit(1);
});
