import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

/**
 * CRITICAL REGRESSION TEST — FORCE MANUAL DEMO CODE ENTRY BEFORE ACCESS
 *
 * Verifies all 12 mandatory security scenarios and guarantees ZERO automatic
 * demo bypass paths exist (no Admin Dashboard cookie bypass, no Sales Generator
 * session bypass, no requestId/email check-status bypass, no frontend cache
 * bypass, and strict per-category session isolation across all demo routes).
 */

process.env.NODE_ENV = 'test';
process.env.DEMO_GENERATOR_PIN = 'TestForceManualPin2026!';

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

async function runTests() {
  console.log('Running Critical Regression Suite — Force Manual Demo Code Entry Before Access...');

  // --------------------------------------------------------------------------
  // 0. Static Security Audit: Zero Frontend Cache Bypass, Zero Admin Preview Bypass, All Routes Guarded
  // --------------------------------------------------------------------------
  const gateSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'public', 'DemoAccessGate.tsx'),
    'utf-8'
  );
  assert.ok(
    !gateSrc.includes('initialCached ? \'granted\''),
    'Static Check: DemoAccessGate must NEVER initialize status to granted from frontend cache'
  );
  assert.ok(
    !gateSrc.includes("mode: 'registered' | 'admin_preview'"),
    'Static Check: DemoAccessGate must NOT have admin_preview bypass mode'
  );
  assert.ok(
    !gateSrc.includes('verifiedDemoCache'),
    'Static Check: DemoAccessGate must NOT bypass /verify via verifiedDemoCache'
  );

  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf-8');
  assert.ok(
    appSrc.includes("cleanPath === '/elane-boutique' || cleanPath.startsWith('/elane-boutique/')"),
    'Static Check: /elane-boutique and all subpaths must be guarded'
  );
  assert.ok(
    appSrc.includes("cleanPath === '/app-demo' || cleanPath.startsWith('/app-demo/')"),
    'Static Check: /app-demo and all subpaths must be guarded'
  );
  assert.ok(
    appSrc.includes("cleanPath.startsWith('/demo') && cleanPath !== '/demos'") &&
      appSrc.includes("cleanPath.startsWith('/private-demo/')"),
    'Static Check: /demo/* and /private-demo/* must be guarded'
  );
  assert.ok(
    appSrc.includes('key="fashion-boutique"') &&
      appSrc.includes('key={appSlug}') &&
      appSrc.includes('key={slug}'),
    'Static Check: DemoAccessGate must be keyed per demo slug to prevent cross-category state leakage'
  );

  const serverSrc = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf-8');
  assert.ok(
    !serverSrc.includes("mode: 'admin_preview'"),
    'Static Check: server.ts must NOT return mode: admin_preview on demo verify or content routes'
  );

  console.log('✓ Static Security Audit Passed: Zero frontend cache bypass, zero admin_preview bypass, all routes guarded.');

  // Start local test Express server
  const { app } = await import('../server.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');
  const { resetDemoGeneratorPinTestState } = await import('../src/server/demoGeneratorPinAuth.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');

  resetDemoGeneratorPinTestState();

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const originHeaders = {
    'Content-Type': 'application/json',
    Origin: baseUrl,
    'X-Requested-With': 'SmartTechDemoGate',
  };
  const salesGenHeaders = {
    'Content-Type': 'application/json',
    Origin: baseUrl,
    'X-Requested-With': 'SmartTechDemoGenerator',
  };

  try {
    // Prepare both an Admin Dashboard session token AND a Sales Generator session cookie
    const adminToken = issueAdminToken({
      email: 'admin@smarttech.id',
      name: 'Owner SmartTech',
      role: 'SUPER_ADMIN',
    });
    const adminAuthHeaders = {
      Authorization: `Bearer ${adminToken}`,
      Cookie: `st_admin_session=${encodeURIComponent(adminToken)}`,
    };

    const salesVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: salesGenHeaders,
      body: JSON.stringify({
        email: 'admin@smarttech.id',
        pin: 'TestForceManualPin2026!',
      }),
    });
    assert.equal(salesVerifyRes.status, 200, 'Sales Email + PIN verification must succeed');
    const salesVerifyCookies = getSetCookies(salesVerifyRes);
    const salesGenCookie = extractCookieValue(salesVerifyCookies, 'st_demo_gen_session');
    assert.ok(salesGenCookie, 'Sales verification must issue st_demo_gen_session');
    assert.equal(
      extractCookieValue(salesVerifyCookies, 'st_demo_access'),
      null,
      'Sales verification must NEVER issue st_demo_access'
    );

    // ------------------------------------------------------------------------
    // SCENARIO 1: Sales membuat kode -> Demo tetap terkunci
    // ------------------------------------------------------------------------
    const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: {
        ...salesGenHeaders,
        Cookie: `st_demo_gen_session=${salesGenCookie}`,
      },
      body: JSON.stringify({
        customerName: 'Raka Pratama',
        customerEmail: 'raka.force@example.com',
        customerWhatsapp: '081277700011',
        customerBusiness: 'Pratama Fashion Group',
        demoCategory: 'retail-ecommerce',
        expiresInDays: 7,
      }),
    });
    assert.equal(genRes.status, 201, 'Sales code generation must return 201');
    const genSetCookies = getSetCookies(genRes);
    assert.equal(
      extractCookieValue(genSetCookies, 'st_demo_access'),
      null,
      'Scenario 1: Generating a demo code must NEVER set st_demo_access cookie'
    );
    const genJson = await genRes.json();
    const salesCode: string = genJson.data.code;
    assert.match(salesCode, /^DEMOSDI\d{3}$/, 'Generated code must strictly match DEMOSDI###');
    assert.equal(genJson.data.status, 'ACTIVE');

    // Immediately verify demo access (with NO customer cookie): MUST remain locked
    const verifyAfterGen = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`)
    ).json();
    assert.equal(verifyAfterGen.granted, false, 'Scenario 1: Demo MUST remain locked after code generation');
    assert.equal(verifyAfterGen.accessState, 'Unregistered');
    console.log('✓ Scenario 1 Passed: Sales generates code -> Demo remains locked.');

    // ------------------------------------------------------------------------
    // SCENARIO 2: Sales menyalin kode -> Demo tetap terkunci
    // (Simulated by fetching code list / keeping Sales session open)
    // ------------------------------------------------------------------------
    const listRes = await fetch(`${baseUrl}/api/owner-demo-codes`, {
      headers: { Cookie: `st_demo_gen_session=${salesGenCookie}` },
    });
    assert.equal(listRes.status, 200);
    assert.equal(
      extractCookieValue(getSetCookies(listRes), 'st_demo_access'),
      null,
      'Scenario 2: Reading/copying codes must NEVER set st_demo_access cookie'
    );
    const verifyAfterCopy = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`)
    ).json();
    assert.equal(verifyAfterCopy.granted, false, 'Scenario 2: Demo MUST remain locked after copying code');
    console.log('✓ Scenario 2 Passed: Sales copies code -> Demo remains locked.');

    // ------------------------------------------------------------------------
    // SCENARIO 9 (tested BEFORE customer redeems): Sesi Sales masih aktif
    // (and even Admin Dashboard cookie active!) -> Tidak memberikan akses demo
    // ------------------------------------------------------------------------
    for (const testSlug of ['toko-baju', 'fashion-boutique', 'tumpanggo', 'marketplace-app', 'bengkel']) {
      // With Sales Generator cookie alone
      const withSalesCookieVerify = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=${testSlug}`, {
          headers: { Cookie: `st_demo_gen_session=${salesGenCookie}` },
        })
      ).json();
      assert.equal(
        withSalesCookieVerify.granted,
        false,
        `Scenario 9: Active Sales Generator cookie must NEVER unlock /verify for ${testSlug}`
      );

      const withSalesCookieContent = await fetch(
        `${baseUrl}/api/demo-access/content/${testSlug}`,
        {
          headers: { Cookie: `st_demo_gen_session=${salesGenCookie}` },
        }
      );
      assert.equal(
        withSalesCookieContent.status,
        401,
        `Scenario 9: Active Sales Generator cookie must return 401 on /content/${testSlug}`
      );

      // With BOTH Sales Generator cookie AND Admin Dashboard cookie!
      const withAdminAndSalesVerify = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=${testSlug}`, {
          headers: {
            Authorization: `Bearer ${adminToken}`,
            Cookie: `st_admin_session=${encodeURIComponent(adminToken)}; st_demo_gen_session=${salesGenCookie}`,
          },
        })
      ).json();
      assert.equal(
        withAdminAndSalesVerify.granted,
        false,
        `Scenario 9: Active Admin + Sales cookies must NEVER auto-unlock /verify for ${testSlug}`
      );

      const withAdminAndSalesContent = await fetch(
        `${baseUrl}/api/demo-access/content/${testSlug}`,
        {
          headers: {
            Authorization: `Bearer ${adminToken}`,
            Cookie: `st_admin_session=${encodeURIComponent(adminToken)}; st_demo_gen_session=${salesGenCookie}`,
          },
        }
      );
      assert.equal(
        withAdminAndSalesContent.status,
        401,
        `Scenario 9: Active Admin + Sales cookies must return 401 on /content/${testSlug}`
      );
    }
    console.log('✓ Scenario 9 Passed: Active Sales Generator & Admin Dashboard sessions NEVER unlock demos.');

    // ------------------------------------------------------------------------
    // SCENARIO 3 & 4: Pelanggan membuka demo & tidak memasukkan kode -> Halaman input kode muncul, demo tidak terbuka
    // ------------------------------------------------------------------------
    const openDemoRes = await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`);
    assert.equal(openDemoRes.status, 200);
    const openDemoJson = await openDemoRes.json();
    assert.equal(openDemoJson.granted, false, 'Scenario 3: Customer opening demo must be gated');
    assert.equal(openDemoJson.accessState, 'Unregistered', 'Scenario 3: Gate must prompt for manual code input');
    assert.ok(openDemoJson.demo?.slug === 'toko-baju');
    assert.equal(
      extractCookieValue(getSetCookies(openDemoRes), 'st_demo_access'),
      null,
      'Scenario 4: Opening demo without entering code must NEVER issue st_demo_access'
    );
    console.log('✓ Scenarios 3 & 4 Passed: Customer sees Private Demo Access gate; demo stays locked without code.');

    // ------------------------------------------------------------------------
    // SCENARIO 7 & 8: Pelanggan mengakses URL langsung & API tanpa sesi -> Akses ditolak
    // ------------------------------------------------------------------------
    for (const slug of ['toko-baju', 'fashion-boutique', 'tumpanggo', 'marketplace-app', 'restoran']) {
      const directVerify = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`)
      ).json();
      assert.equal(directVerify.granted, false, `Scenario 7: Direct route ${slug} must be locked`);

      const directApi = await fetch(`${baseUrl}/api/demo-access/content/${slug}`);
      assert.equal(directApi.status, 401, `Scenario 8: Direct API /content/${slug} without session must return 401`);
    }
    console.log('✓ Scenarios 7 & 8 Passed: Direct demo URL & API access without session denied across all routes.');

    // ------------------------------------------------------------------------
    // SCENARIO 5: Pelanggan memasukkan kode salah -> Akses ditolak
    // ------------------------------------------------------------------------
    const wrongCodeRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'toko-baju', code: 'DEMOSDI000' }),
    });
    assert.ok(wrongCodeRes.status === 400 || wrongCodeRes.status === 404 || wrongCodeRes.status === 401);
    const wrongCodeJson = await wrongCodeRes.json();
    assert.equal(wrongCodeJson.granted, false);
    assert.equal(
      extractCookieValue(getSetCookies(wrongCodeRes), 'st_demo_access'),
      null,
      'Scenario 5: Wrong code must NOT issue st_demo_access'
    );
    console.log('✓ Scenario 5 Passed: Wrong code is rejected cleanly without issuing session.');

    // ------------------------------------------------------------------------
    // SCENARIO 6: Pelanggan memasukkan kode valid -> Demo terbuka
    // ------------------------------------------------------------------------
    const redeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'toko-baju', code: salesCode }),
    });
    assert.equal(redeemRes.status, 200, 'Scenario 6: Valid code on matching category must return 200');
    const redeemJson = await redeemRes.json();
    assert.equal(redeemJson.granted, true);
    assert.equal(redeemJson.mode, 'registered');
    const customerDemoCookie = extractCookieValue(getSetCookies(redeemRes), 'st_demo_access');
    assert.ok(customerDemoCookie, 'Scenario 6: Valid manual code entry must issue HttpOnly st_demo_access cookie');

    // Verify customer session now unlocks ONLY toko-baju
    const verifiedRes = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`, {
        headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
      })
    ).json();
    assert.equal(verifiedRes.granted, true);
    assert.equal(verifiedRes.mode, 'registered');

    const contentRes = await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
      headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
    });
    assert.equal(contentRes.status, 200, 'Scenario 6: Authorized customer session must access /content/toko-baju');
    console.log('✓ Scenario 6 Passed: Customer enters valid DEMOSDI### code -> Demo unlocks.');

    // ------------------------------------------------------------------------
    // SCENARIO 12: Pelanggan berpindah kategori -> Validasi kategori tetap berlaku
    // ------------------------------------------------------------------------
    for (const otherSlug of ['bengkel', 'restoran', 'hotel-resort', 'tumpanggo', 'fashion-boutique']) {
      const otherVerify = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=${otherSlug}`, {
          headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
        })
      ).json();
      assert.equal(
        otherVerify.granted,
        false,
        `Scenario 12: Switching to different demo (${otherSlug}) must remain locked`
      );
      const otherContent = await fetch(`${baseUrl}/api/demo-access/content/${otherSlug}`, {
        headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
      });
      assert.equal(
        otherContent.status,
        401,
        `Scenario 12: Accessing content API for different demo (${otherSlug}) must be denied`
      );
    }
    console.log('✓ Scenario 12 Passed: Switching to any other demo category stays strictly locked.');

    // ------------------------------------------------------------------------
    // SCENARIO 10: Kode sudah digunakan -> Akses ditolak
    // ------------------------------------------------------------------------
    const reuseRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'toko-baju', code: salesCode }),
    });
    assert.equal(reuseRes.status, 409, 'Scenario 10: Reusing a redeemed code must return 409');
    const reuseJson = await reuseRes.json();
    assert.equal(reuseJson.granted, false);
    assert.equal(reuseJson.errorCode, 'already_used');
    console.log('✓ Scenario 10 Passed: Already-used code is rejected with 409.');

    // ------------------------------------------------------------------------
    // BONUS REGRESSION: check-status with requestId + email must NEVER bypass code entry
    // ------------------------------------------------------------------------
    const redeemedReqId: string = redeemJson.grant.requestId;
    const checkStatusRes = await fetch(`${baseUrl}/api/demo-access/check-status`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'toko-baju',
        requestId: redeemedReqId,
        email: 'raka.force@example.com',
      }),
    });
    assert.equal(checkStatusRes.status, 200);
    const checkStatusJson = await checkStatusRes.json();
    assert.equal(
      checkStatusJson.granted,
      false,
      'Regression: /api/demo-access/check-status with requestId+email must NEVER return granted:true'
    );
    assert.equal(
      extractCookieValue(getSetCookies(checkStatusRes), 'st_demo_access'),
      null,
      'Regression: /api/demo-access/check-status must NEVER issue st_demo_access cookie'
    );

    // BONUS REGRESSION: Pre-redemption tracking cookie from Path A /register must NEVER unlock
    // even if someone else redeems the code on another browser/device!
    const regPathA = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'restoran',
        fullName: 'Siti Aisyah',
        email: 'siti.force@example.com',
        whatsapp: '081288811122',
        businessName: 'Aisyah Kitchen',
        businessCategory: 'Culinary & Restaurant',
        selectedService: 'Website Development',
        consent: true,
      }),
    });
    assert.equal(regPathA.status, 201);
    const trackingCookieBrowserA = extractCookieValue(getSetCookies(regPathA), 'st_demo_access');
    const regPathAJson = await regPathA.json();
    const pathAReqId: string = regPathAJson.data.registrationId;

    const approvePathA = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(pathAReqId)}/approve`,
      {
        method: 'POST',
        headers: { ...adminAuthHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Approve for tracking-cookie isolation test' }),
      }
    );
    assert.equal(approvePathA.status, 200);
    const pathACode: string = (await approvePathA.json()).accessCode;

    // Browser B redeems Path A code
    const redeemBrowserB = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'restoran', code: pathACode }),
    });
    assert.equal(redeemBrowserB.status, 200);

    // Browser A (holding ONLY the pre-redemption tracking cookie) MUST NOT be granted access!
    if (trackingCookieBrowserA) {
      const browserAVerify = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=restoran`, {
          headers: { Cookie: `st_demo_access=${trackingCookieBrowserA}` },
        })
      ).json();
      assert.equal(
        browserAVerify.granted,
        false,
        'Regression: Pre-redemption tracking cookie MUST NOT unlock demo even after code is redeemed on another device'
      );
      const browserAContent = await fetch(`${baseUrl}/api/demo-access/content/restoran`, {
        headers: { Cookie: `st_demo_access=${trackingCookieBrowserA}` },
      });
      assert.notEqual(
        browserAContent.status,
        200,
        'Regression: Pre-redemption tracking cookie MUST NOT access /content/restoran'
      );
    }
    console.log('✓ Bonus Regression Passed: /check-status and pre-redemption tracking cookies cannot bypass manual code entry.');

    // ------------------------------------------------------------------------
    // SCENARIO 11: Kode dicabut Admin -> Akses dihentikan segera
    // ------------------------------------------------------------------------
    const revokeRes = await fetch(
      `${baseUrl}/api/admin/owner-demo-codes/${encodeURIComponent(salesCode)}/revoke`,
      {
        method: 'POST',
        headers: { ...adminAuthHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Uji pencabutan akses real-time' }),
      }
    );
    assert.equal(revokeRes.status, 200, 'Scenario 11: Admin revocation must succeed');

    const verifyAfterRevoke = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`, {
        headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
      })
    ).json();
    assert.equal(
      verifyAfterRevoke.granted,
      false,
      'Scenario 11: Revoked code MUST immediately stop active customer session on /verify'
    );

    const contentAfterRevoke = await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
      headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
    });
    assert.equal(
      contentAfterRevoke.status,
      403,
      'Scenario 11: Revoked code MUST immediately return 403 on /content/toko-baju'
    );
    console.log('✓ Scenario 11 Passed: Admin revocation immediately terminates demo access.');

    // Verify adminStore has no stray unrevoked active sessions for the revoked code
    const ownerRec = (await adminStore.listOwnerDemoCodesAsync()).find((c) => c.code === salesCode);
    assert.equal(ownerRec?.status, 'REVOKED');

    console.log('\n✅ ALL 12 MANDATORY FORCE-MANUAL-CODE-ENTRY SCENARIOS + REGRESSION CHECKS PASSED!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreStoreSnapshot();
  }
}

runTests().catch((err) => {
  restoreStoreSnapshot();
  console.error('❌ Force Manual Demo Code Entry test failed:', err);
  process.exit(1);
});
