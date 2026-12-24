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
  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');
  const { DEMO_SESSION_COOKIE_NAME, DEMO_SESSION_TTL_MS } = await import(
    '../src/server/demoAccessAuth.ts'
  );
  const { normalizeVercelRequestUrl } = await import('../api/index.ts');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const adminToken = issueAdminToken({
    email: 'admin@smarttech.id',
    name: 'Smart Tech QA Lead',
  });
  const adminHeaders = { Authorization: `Bearer ${adminToken}` };

  try {
    console.log('Running Infinite Loading Regression & All-Category Demo Tests...');

    // 1. Vercel Serverless Rewrite Path Normalization
    assert.equal(
      normalizeVercelRequestUrl({
        url: '/api?__vercel_path=demo-access/verify&slug=toko-baju',
        headers: {},
      }),
      '/api/demo-access/verify?slug=toko-baju'
    );
    assert.equal(
      normalizeVercelRequestUrl({
        url: '/api/demo-access/verify?__vercel_path=demo-access/verify&slug=toko-baju',
        headers: {},
      }),
      '/api/demo-access/verify?slug=toko-baju'
    );
    assert.equal(
      normalizeVercelRequestUrl({
        url: '/api',
        headers: { 'x-vercel-original-url': '/api/demo-access/content/fashion-boutique' },
      }),
      '/api/demo-access/content/fashion-boutique'
    );
    assert.equal(
      normalizeVercelRequestUrl({
        url: '/demo-access/verify?slug=restoran',
        headers: {},
      }),
      '/demo-access/verify?slug=restoran'.startsWith('/api')
        ? '/demo-access/verify?slug=restoran'
        : '/api/demo-access/verify?slug=restoran'
    );

    // 2. Test EVERY active demo across ALL categories (E-Commerce, Automotive, Food & Beverage, Travel & Tour, Hotel, etc.)
    const allDemos = adminStore.getManagedDemos(true).filter((d) => d.active);
    assert.ok(allDemos.length >= 24, `Expected >= 24 active demos, got ${allDemos.length}`);

    for (const demo of allDemos) {
      const verifyRes = await fetch(
        `${baseUrl}/api/demo-access/verify?slug=${encodeURIComponent(demo.slug)}`
      );
      assert.equal(verifyRes.status, 200, `Verify failed for ${demo.slug} (${demo.category})`);
      const verifyCt = verifyRes.headers.get('content-type') || '';
      assert.ok(verifyCt.includes('application/json'), `Non-JSON verify response for ${demo.slug}`);
      const verifyJson = await verifyRes.json();
      assert.equal(verifyJson.success, true);
      assert.equal(verifyJson.granted, false);
      assert.equal(verifyJson.accessState, 'Unregistered');
      assert.equal(verifyJson.demo.slug, demo.slug);

      const contentRes = await fetch(
        `${baseUrl}/api/demo-access/content/${encodeURIComponent(demo.slug)}`
      );
      assert.equal(contentRes.status, 401, `Unregistered /content/${demo.slug} must return 401 JSON`);
      const contentCt = contentRes.headers.get('content-type') || '';
      assert.ok(contentCt.includes('application/json'), `Non-JSON content 401 for ${demo.slug}`);
    }
    console.log(`  ✓ Verified all ${allDemos.length} active demos across all categories return deterministic JSON`);

    // 3. Test representative categories through full lifecycle + HttpOnly Cookie refresh + New Browser
    const sampleSlugs = ['toko-baju', 'bengkel', 'restoran', 'hotel-resort', 'travel-agency', 'marketplace-app'];
    const issuedCodes: Record<string, { requestId: string; code: string; cookie: string }> = {};

    for (const slug of sampleSlugs) {
      const regRes = await fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
        },
        body: JSON.stringify({
          slug,
          fullName: `Tester ${slug}`,
          email: `tester.${slug}@example.co.id`,
          whatsapp: '081234567890',
          businessName: `PT Uji ${slug}`,
          selectedService: 'Website Development',
          consent: true,
        }),
      });
      assert.equal(regRes.status, 201);
      const regJson = await regRes.json();
      const requestId = regJson.data.registrationId;
      const trackingToken = regJson.data.token;

      // Pending Approval -> /verify returns Pending Approval, /content returns 403
      const vPending = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`, {
          headers: { 'X-Demo-Token': trackingToken },
        })
      ).json();
      assert.equal(vPending.granted, false);
      assert.equal(vPending.accessState, 'Pending Approval');

      // Admin approve
      const approveRes = await fetch(
        `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestId)}/approve`,
        {
          method: 'POST',
          headers: { ...adminHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ note: 'QA Regression Approve' }),
        }
      );
      assert.equal(approveRes.status, 200);
      const approveJson = await approveRes.json();
      const accessCode = approveJson.accessCode;

      // Awaiting Redemption
      const vAwaiting = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`, {
          headers: { 'X-Demo-Token': trackingToken },
        })
      ).json();
      assert.equal(vAwaiting.granted, false);
      assert.equal(vAwaiting.accessState, 'Awaiting Redemption');

      // Redeem code over simulated HTTPS same-origin request -> check SameSite=Lax; Secure; HttpOnly cookie
      const redeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          'X-Forwarded-Proto': 'https',
          'Sec-Fetch-Site': 'same-origin',
        },
        body: JSON.stringify({ slug, code: accessCode }),
      });
      assert.equal(redeemRes.status, 200);
      const setCookie = redeemRes.headers.get('set-cookie') || '';
      assert.ok(setCookie.includes(`${DEMO_SESSION_COOKIE_NAME}=`), 'Must set st_demo_access cookie');
      assert.ok(setCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
      assert.ok(setCookie.includes('Secure'), 'HTTPS cookie must be Secure');
      assert.ok(setCookie.includes('SameSite=Lax'), 'Same-origin HTTPS cookie must use SameSite=Lax');

      const cookiePair = setCookie.split(';')[0];
      const redeemJson = await redeemRes.json();
      assert.equal(redeemJson.granted, true);
      assert.equal(
        Date.parse(redeemJson.grant.expiresAt) - Date.parse(redeemJson.grant.demoAccessStartedAt),
        DEMO_SESSION_TTL_MS
      );

      // Page refresh using ONLY HttpOnly cookie (no X-Demo-Token header!)
      const refreshVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(refreshVerify.status, 200);
      const refreshJson = await refreshVerify.json();
      assert.equal(refreshJson.granted, true, `Cookie refresh failed for ${slug}`);

      const refreshContent = await fetch(`${baseUrl}/api/demo-access/content/${slug}`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(refreshContent.status, 200, `Cookie content fetch failed for ${slug}`);

      // New browser (no cookie, no token) -> strictly Unregistered
      const newBrowserRes = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`)
      ).json();
      assert.equal(newBrowserRes.granted, false);
      assert.equal(newBrowserRes.accessState, 'Unregistered');

      issuedCodes[slug] = { requestId, code: accessCode, cookie: cookiePair };
    }
    console.log('  ✓ Verified full lifecycle + HTTPS cookie refresh across all sample categories');

    // 4. Cross-site iframe HTTPS cookie check -> uses SameSite=None; Secure; Partitioned
    const crossSiteReg = await (
      await fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          'X-Forwarded-Proto': 'https',
          'Sec-Fetch-Site': 'cross-site',
        },
        body: JSON.stringify({
          slug: 'klinik-medis',
          fullName: 'Dr. Rina Wijaya',
          email: 'rina@kliniksehat.id',
          whatsapp: '081211122233',
          businessName: 'Klinik Sehat',
          selectedService: 'Website Development',
          consent: true,
        }),
      })
    );
    const crossCookie = crossSiteReg.headers.get('set-cookie') || '';
    assert.ok(crossCookie.includes('SameSite=None') && crossCookie.includes('Partitioned'));

    // 5. Expired Session check via cookie -> must return granted: false, accessState: 'Expired' & 403 on /content
    const tokoReq = adminStore.getDemoRegistrationById(issuedCodes['toko-baju'].requestId)!;
    tokoReq.expiresAt = new Date(Date.now() - 60 * 1000).toISOString();
    const expiredSessionVerify = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`, {
        headers: { Cookie: issuedCodes['toko-baju'].cookie },
      })
    ).json();
    assert.equal(expiredSessionVerify.granted, false);
    assert.equal(expiredSessionVerify.accessState, 'Expired');

    const expiredSessionContent = await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
      headers: { Cookie: issuedCodes['toko-baju'].cookie },
    });
    assert.equal(expiredSessionContent.status, 403);
    assert.equal((await expiredSessionContent.json()).accessState, 'Expired');

    // 6. Malformed JSON & Unmatched /api / /api/* always return JSON (never HTML)
    const badJsonRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
      },
      body: '{"broken": ',
    });
    assert.equal(badJsonRes.status, 400);
    assert.ok((badJsonRes.headers.get('content-type') || '').includes('application/json'));
    const badJsonBody = await badJsonRes.json();
    assert.equal(badJsonBody.success, false);

    const apiRoot404 = await fetch(`${baseUrl}/api`);
    assert.equal(apiRoot404.status, 404);
    assert.ok((apiRoot404.headers.get('content-type') || '').includes('application/json'));

    const apiSub404 = await fetch(`${baseUrl}/api/non-existent-route`);
    assert.equal(apiSub404.status, 404);
    assert.ok((apiSub404.headers.get('content-type') || '').includes('application/json'));

    // 7. Frontend DemoAccessGate static safety assertions (no re-verify loop, timeout & retry present)
    const gateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/public/DemoAccessGate.tsx'),
      'utf8'
    );
    assert.ok(gateSrc.includes('fetchJsonWithTimeout'), 'Frontend must use timeout-bounded JSON fetch');
    assert.ok(gateSrc.includes('AbortController'), 'Frontend must use AbortController');
    assert.ok(gateSrc.includes('Coba Lagi'), 'Error screen must expose Retry button');
    assert.ok(
      gateSrc.includes('[slugOrAlias, trackEvent]'),
      'verifyAccess must NOT depend on businessCategory or demoToken'
    );

    console.log('✅ All Infinite Loading Regression & All-Category Demo checks passed!');
  } finally {
    server.close();
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Regression tests failed:', err);
  process.exit(1);
});
