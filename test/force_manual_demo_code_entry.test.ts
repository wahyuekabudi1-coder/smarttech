import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

/**
 * CRITICAL REGRESSION TEST — FORCE MANUAL DEMO CODE ENTRY BEFORE ACCESS
 *
 * Uses modern Admin Email + Password authentication (st_admin_session) — zero
 * legacy PIN login and zero st_demo_gen_session. Runs strictly inside an
 * isolated temporary data directory via SMARTTECH_DATA_DIR.
 */

const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-force-manual-demo-'));
process.env.NODE_ENV = 'test';
process.env.SMARTTECH_DATA_DIR = tempDataDir;
process.env.ADMIN_EMAIL = 'admin.manual@smarttech.id';
process.env.ADMIN_PASSWORD = 'StrongForceManualPassword!2026';
process.env.SESSION_SECRET = 'test-session-secret-force-manual-2026';
process.env.DEMO_SESSION_SECRET = 'test-demo-session-secret-force-manual-2026';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.POSTGRES_PRISMA_URL;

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
  console.log('Running Critical Regression Suite — Force Manual Demo Code Entry Before Access (Admin Email+Password & Temp-Dir Isolated)...');

  try {
    // 0. Static Security Audit: Zero Frontend Cache Bypass, Zero Admin Preview Bypass, All Routes Guarded
    const gateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src', 'components', 'public', 'DemoAccessGate.tsx'),
      'utf-8'
    );
    assert.ok(
      !gateSrc.includes("initialCached ? 'granted'"),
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
      appSrc.includes("cleanPath === '/elane-boutique' || cleanPath.startsWith('/elane-boutique/')") &&
        appSrc.includes("cleanPath === '/app-demo' || cleanPath.startsWith('/app-demo/')") &&
        appSrc.includes("cleanPath.startsWith('/demo') && cleanPath !== '/demos'") &&
        appSrc.includes("cleanPath.startsWith('/private-demo/')") &&
        appSrc.includes('key="fashion-boutique"') &&
        appSrc.includes('key={appSlug}') &&
        appSrc.includes('key={slug}'),
      'Static Check: All private demo routes must be guarded and keyed per slug'
    );

    const serverSrc = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf-8');
    assert.ok(
      !serverSrc.includes("mode: 'admin_preview'"),
      'Static Check: server.ts must NOT return mode: admin_preview on demo verify or content routes'
    );
    console.log('✓ Static Security Audit Passed.');

    const { app } = await import('../server.ts');
    const { issueAdminToken } = await import('../src/server/adminAuth.ts');
    const { adminStore } = await import('../src/server/adminStore.ts');

    const marketingEmail = 'marketing.manual@smarttech.id';
    const marketingPassword = 'MarketingManualPassword!2026';
    adminStore.createStaffUser(
      {
        name: 'Marketing Manual Test',
        email: marketingEmail,
        role: 'MARKETING',
        password: marketingPassword,
        status: 'active',
      },
      'Test Setup'
    );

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
    const genHeaders = {
      'Content-Type': 'application/json',
      Origin: baseUrl,
      'X-Requested-With': 'SmartTechDemoGenerator',
    };

    try {
      // Legacy PIN-only login must NOT work
      const pinOnlyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: genHeaders,
        body: JSON.stringify({ email: process.env.ADMIN_EMAIL, pin: 'TestForceManualPin2026!' }),
      });
      assert.equal(pinOnlyRes.status, 400, 'Legacy PIN-only auth must be rejected with 400');

      // MARKETING must NOT verify or generate
      const mktVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: genHeaders,
        body: JSON.stringify({ email: marketingEmail, password: marketingPassword }),
      });
      assert.equal(mktVerifyRes.status, 403, 'MARKETING must receive 403 on /owner-demo-codes/verify');

      const mktToken = issueAdminToken({
        email: marketingEmail,
        name: 'Marketing Manual Test',
        role: 'MARKETING',
      });
      const mktGenRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: { ...genHeaders, Authorization: `Bearer ${mktToken}` },
        body: JSON.stringify({}),
      });
      assert.equal(mktGenRes.status, 403, 'MARKETING must receive 403 on /owner-demo-codes/generate');

      // Modern SUPER_ADMIN Email + Password verification -> st_admin_session ONLY
      const adminVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: genHeaders,
        body: JSON.stringify({
          email: process.env.ADMIN_EMAIL,
          password: process.env.ADMIN_PASSWORD,
        }),
      });
      assert.equal(adminVerifyRes.status, 200, 'Admin Email + Password verification must succeed');
      const adminVerifyCookies = getSetCookies(adminVerifyRes);
      const adminSessionCookie = extractCookieValue(adminVerifyCookies, 'st_admin_session');
      assert.ok(adminSessionCookie, 'Admin verification must issue HttpOnly st_admin_session');
      assert.equal(
        extractCookieValue(adminVerifyCookies, 'st_demo_gen_session'),
        null,
        'Legacy st_demo_gen_session must NOT be issued'
      );
      assert.equal(
        extractCookieValue(adminVerifyCookies, 'st_demo_access'),
        null,
        'Admin verification must NEVER issue st_demo_access'
      );

      const adminAuthHeaders = {
        ...genHeaders,
        Cookie: `st_admin_session=${adminSessionCookie}`,
      };

      // SCENARIO 1: Admin generates Quick Demo code -> Demo stays locked
      const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: adminAuthHeaders,
        body: JSON.stringify({
          customerName: 'Raka Pratama',
          customerBusiness: 'Pratama Fashion Group',
        }),
      });
      assert.equal(genRes.status, 201);
      assert.equal(extractCookieValue(getSetCookies(genRes), 'st_demo_access'), null);
      const genJson = await genRes.json();
      const quickCode: string = genJson.data.code;
      assert.match(quickCode, /^DEMOSDI\d{3}$/);
      assert.equal(genJson.data.status, 'ACTIVE');
      assert.equal(
        Date.parse(genJson.data.expiresAt) - Date.parse(genJson.data.createdAt),
        6 * 60 * 60 * 1000,
        'Quick Demo code must expire in exactly 6 hours'
      );

      const verifyAfterGen = await (await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`)).json();
      assert.equal(verifyAfterGen.granted, false);
      assert.equal(verifyAfterGen.accessState, 'Unregistered');
      console.log('✓ Scenario 1 Passed: Generating Quick Demo code keeps demo locked.');

      // SCENARIO 2: Reading/listing codes never sets demo cookie
      const listRes = await fetch(`${baseUrl}/api/owner-demo-codes`, { headers: adminAuthHeaders });
      assert.equal(listRes.status, 200);
      assert.equal(extractCookieValue(getSetCookies(listRes), 'st_demo_access'), null);

      // SCENARIO 3: Active SUPER_ADMIN session NEVER bypasses any demo route or API
      for (const testSlug of ['toko-baju', 'fashion-boutique', 'tumpanggo', 'marketplace-app', 'bengkel']) {
        const vJson = await (
          await fetch(`${baseUrl}/api/demo-access/verify?slug=${testSlug}`, {
            headers: { Cookie: `st_admin_session=${adminSessionCookie}` },
          })
        ).json();
        assert.equal(vJson.granted, false, `Admin session must NEVER bypass /verify for ${testSlug}`);
        const cRes = await fetch(`${baseUrl}/api/demo-access/content/${testSlug}`, {
          headers: { Cookie: `st_admin_session=${adminSessionCookie}` },
        });
        assert.equal(cRes.status, 401, `Admin session must return 401 on /content/${testSlug}`);
      }
      console.log('✓ Scenarios 2 & 3 Passed: Active Admin session & code listing NEVER unlock demos.');

      // SCENARIO 4: Direct URL & content API without session denied
      for (const slug of ['toko-baju', 'fashion-boutique', 'tumpanggo', 'marketplace-app', 'restoran']) {
        const dv = await (await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`)).json();
        assert.equal(dv.granted, false);
        const dc = await fetch(`${baseUrl}/api/demo-access/content/${slug}`);
        assert.equal(dc.status, 401);
      }

      // SCENARIO 5: Wrong code rejected cleanly
      const wrongCodeRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'toko-baju', code: 'DEMOSDI000' }),
      });
      assert.equal(wrongCodeRes.status, 401);
      assert.equal((await wrongCodeRes.json()).granted, false);
      assert.equal(extractCookieValue(getSetCookies(wrongCodeRes), 'st_demo_access'), null);
      console.log('✓ Scenarios 4 & 5 Passed: Direct access & wrong code denied without issuing session.');

      // SCENARIO 6: Valid manual redeem unlocks ONLY redeemed category (no wildcard)
      const redeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'toko-baju', code: quickCode }),
      });
      assert.equal(redeemRes.status, 200);
      const redeemJson = await redeemRes.json();
      assert.equal(redeemJson.granted, true);
      const customerDemoCookie = extractCookieValue(getSetCookies(redeemRes), 'st_demo_access');
      assert.ok(customerDemoCookie);

      const okContent = await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
        headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
      });
      assert.equal(okContent.status, 200);

      for (const otherSlug of ['bengkel', 'restoran', 'hotel-resort', 'tumpanggo', 'fashion-boutique']) {
        const ov = await (
          await fetch(`${baseUrl}/api/demo-access/verify?slug=${otherSlug}`, {
            headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
          })
        ).json();
        assert.equal(ov.granted, false, `Unredeemed ${otherSlug} must remain locked`);
        const oc = await fetch(`${baseUrl}/api/demo-access/content/${otherSlug}`, {
          headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
        });
        assert.equal(oc.status, 401, `Unredeemed /content/${otherSlug} must return 401`);
      }
      console.log('✓ Scenario 6 Passed: Manual entry unlocks only redeemed category (no cross-category leakage).');

      // SCENARIO 7: check-status & pre-redemption tracking cookies cannot bypass manual entry; Request Demo ST-XXXX is single-use (409)
      const checkStatusRes = await fetch(`${baseUrl}/api/demo-access/check-status`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({
          slug: 'toko-baju',
          requestId: redeemJson.grant.requestId,
          email: 'raka.force@example.com',
        }),
      });
      assert.ok(
        checkStatusRes.status === 200 || checkStatusRes.status === 404,
        `check-status must return 200 or 404 (got ${checkStatusRes.status})`
      );
      const checkStatusJson = await checkStatusRes.json();
      assert.notEqual(checkStatusJson.granted, true, 'check-status must NEVER grant access');
      assert.equal(extractCookieValue(getSetCookies(checkStatusRes), 'st_demo_access'), null);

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
      const trackingCookieA = extractCookieValue(getSetCookies(regPathA), 'st_demo_access');
      const pathAReqId: string = (await regPathA.json()).data.registrationId;

      const approvePathA = await fetch(
        `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(pathAReqId)}/approve`,
        {
          method: 'POST',
          headers: adminAuthHeaders,
          body: JSON.stringify({ note: 'Approve for tracking-cookie isolation test' }),
        }
      );
      assert.equal(approvePathA.status, 200);
      const pathACode: string = (await approvePathA.json()).accessCode;
      assert.match(pathACode, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

      // Browser B redeems Path A code -> succeeds; second reuse -> 409
      const redeemB = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'restoran', code: pathACode }),
      });
      assert.equal(redeemB.status, 200);
      const reuseB = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'restoran', code: pathACode }),
      });
      assert.equal(reuseB.status, 409);

      if (trackingCookieA) {
        const av = await (
          await fetch(`${baseUrl}/api/demo-access/verify?slug=restoran`, {
            headers: { Cookie: `st_demo_access=${trackingCookieA}` },
          })
        ).json();
        assert.equal(av.granted, false);
        const ac = await fetch(`${baseUrl}/api/demo-access/content/restoran`, {
          headers: { Cookie: `st_demo_access=${trackingCookieA}` },
        });
        assert.notEqual(ac.status, 200);
      }
      console.log('✓ Scenario 7 Passed: /check-status & tracking cookies blocked; ST-XXXX code strictly single-use.');

      // SCENARIO 8: Admin revocation immediately terminates active Quick Demo session
      const revokeRes = await fetch(
        `${baseUrl}/api/admin/owner-demo-codes/${encodeURIComponent(quickCode)}/revoke`,
        {
          method: 'POST',
          headers: adminAuthHeaders,
          body: JSON.stringify({ reason: 'Uji pencabutan real-time' }),
        }
      );
      assert.equal(revokeRes.status, 200);
      const afterRevokeVerify = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`, {
          headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
        })
      ).json();
      assert.equal(afterRevokeVerify.granted, false);
      const afterRevokeContent = await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
        headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
      });
      assert.equal(afterRevokeContent.status, 403);
      console.log('✓ Scenario 8 Passed: Revocation terminates active demo session immediately.');

      console.log('\n✅ ALL FORCE-MANUAL-DEMO-CODE-ENTRY REGRESSION CHECKS PASSED!');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('❌ Force Manual Demo Code Entry test failed:', err);
  process.exit(1);
});
