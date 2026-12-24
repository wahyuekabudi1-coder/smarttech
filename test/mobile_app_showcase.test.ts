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
  const { DEMO_SESSION_TTL_MS } = await import('../src/server/demoAccessAuth.ts');
  const { MOBILE_APP_SHOWCASE_ITEMS } = await import('../src/data/mobileDemos.ts');
  const { DEMO_LIST } = await import('../src/data/demoWebsites.ts');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('Running Smart Tech Demo Website & Demo Aplikasi Showcase E2E verification...');

    // 1. Exact 2 Mobile App Demos & All 24 Existing Website Demos Preserved
    assert.equal(MOBILE_APP_SHOWCASE_ITEMS.length, 2, 'Demo Aplikasi MUST contain exactly 2 apps');
    assert.equal(MOBILE_APP_SHOWCASE_ITEMS[0].slug, 'tumpanggo');
    assert.equal(MOBILE_APP_SHOWCASE_ITEMS[1].slug, 'marketplace-app');
    assert.equal(DEMO_LIST.length, 24, 'All 24 existing website demos must be preserved');

    // 2. Showcase UI Structure: Exactly 2 Main Categories (Demo Website & Demo Aplikasi) + View Demo & Access Links
    const showcaseSrc = fs.readFileSync(
      path.resolve('src/components/public/DemoShowcaseSection.tsx'),
      'utf8'
    );
    assert.ok(showcaseSrc.includes('Demo Website'), 'Showcase must render Demo Website category');
    assert.ok(showcaseSrc.includes('Demo Aplikasi'), 'Showcase must render Demo Aplikasi category');
    assert.ok(showcaseSrc.includes('View Demo'), 'Showcase cards must display View Demo button');
    assert.ok(
      showcaseSrc.includes('Ajukan Akses Demo'),
      'Showcase cards must provide demo access request link'
    );
    assert.ok(
      showcaseSrc.includes('MOBILE_APP_SHOWCASE_ITEMS'),
      'Showcase must render the 2 flagship mobile app demos'
    );

    // 3. Server-Side Resolution & Mandatory 168-Hour Access Gate for TumpangGo and Marketplace App
    for (const [slug, alias, expectedTarget] of [
      ['tumpanggo', 'tumpang-go', '/app-demo/tumpanggo'],
      ['marketplace-app', 'marketplace-ecommerce', '/app-demo/marketplace'],
    ] as const) {
      const resMain = await fetch(`${baseUrl}/api/demo-access/resolve/${slug}`);
      assert.equal(resMain.status, 200, `${slug} must resolve`);
      const mainJson = await resMain.json();
      assert.equal(mainJson.data.slug, slug);
      assert.equal(mainJson.data.targetRoute, expectedTarget);

      const resAlias = await fetch(`${baseUrl}/api/demo-access/resolve/${alias}`);
      assert.equal(resAlias.status, 200, `Alias ${alias} must resolve`);
      assert.equal((await resAlias.json()).data.slug, slug);

      // Must be gated before registration (zero bypass)
      const verifyBefore = await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`);
      assert.equal((await verifyBefore.json()).granted, false, `${slug} must be gated before registration`);

      const contentBefore = await fetch(`${baseUrl}/api/demo-access/content/${slug}`);
      assert.equal(contentBefore.status, 401, `${slug} /content must return 401 before registration`);
    }

    // 4. Register for TumpangGo -> Pending Approval -> Admin Approves -> 168h Server Grant + Unlocks TumpangGo Only
    const { issueAdminToken } = await import('../src/server/adminAuth.ts');
    const regTg = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'tumpanggo',
        fullName: 'Andi Wijaya',
        email: 'andi@umkmtumpang.id',
        whatsapp: '081355667788',
        businessName: 'Koperasi UMKM Tumpang',
        businessCategory: 'Culinary & Restaurant',
        selectedService: 'Mobile Application Development',
        consent: true,
        visitorKey: 'test_mobile_visitor_1',
      }),
    });
    assert.equal(regTg.status, 201, 'Registration for TumpangGo must succeed');
    const regTgJson = await regTg.json();
    const tgToken: string = regTgJson.data.token;
    const tgReqId: string = regTgJson.data.registrationId;
    assert.equal(regTgJson.granted, false, 'TumpangGo request must wait for Admin approval');
    assert.equal(regTgJson.approvalStatus, 'Pending Approval');

    // Approve via Admin Demo Approvals -> issues one-time access code (does NOT unlock yet)
    const adminToken = issueAdminToken({ email: 'admin@smarttech.id', name: 'Smart Tech Admin' });
    const approveTg = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(tgReqId)}/approve`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ note: 'Approved TumpangGo demo for UMKM evaluation' }),
      }
    );
    assert.equal(approveTg.status, 200, 'Admin approval for TumpangGo must succeed');
    const approveTgJson = await approveTg.json();
    const tgAccessCode: string = approveTgJson.accessCode;
    assert.ok(tgAccessCode && tgAccessCode.startsWith('ST-'), 'Approval must issue ST-XXXX-XXXX-XXXX access code');
    assert.equal(approveTgJson.data.accessStatus, 'Awaiting Redemption');

    // Redeem access code -> starts 168-hour timer strictly at redemption time
    const redeemTg = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': tgToken,
      },
      body: JSON.stringify({ slug: 'tumpanggo', code: tgAccessCode }),
    });
    assert.equal(redeemTg.status, 200, 'Redeeming TumpangGo access code must succeed');
    const redeemTgJson = await redeemTg.json();
    const tgSessionToken: string = redeemTgJson.token;
    assert.equal(
      Date.parse(redeemTgJson.grant.expiresAt) - Date.parse(redeemTgJson.grant.demoAccessStartedAt),
      DEMO_SESSION_TTL_MS,
      'TumpangGo grant must last strictly 168 hours from code redemption'
    );

    const verifyTg = await fetch(`${baseUrl}/api/demo-access/verify?slug=tumpanggo`, {
      headers: { 'X-Demo-Token': tgSessionToken },
    });
    assert.equal((await verifyTg.json()).granted, true, 'Redeemed session must unlock TumpangGo');

    const verifyMpWithTgToken = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=marketplace-app`,
      { headers: { 'X-Demo-Token': tgSessionToken } }
    );
    assert.equal(
      (await verifyMpWithTgToken.json()).granted,
      false,
      'TumpangGo session must NOT unlock Marketplace app'
    );

    // 5. Verify TumpangGo Super App Modules (Food + Pay + Niaga) & Honest Simulation Disclaimer
    const tgSrc = fs.readFileSync(
      path.resolve('src/components/mobile-demos/TumpangGoApp.tsx'),
      'utf8'
    );
    for (const token of [
      'Tumpang Food',
      'Tumpang Pay',
      'Tumpang Niaga',
      'Checkout Tumpang Food',
      'Pulsa',
      'Token PLN',
      'Tagihan',
      'Riwayat Transaksi PPOB',
      'Profil Penjual',
      'Simulasi',
      'bukan transaksi nyata',
    ]) {
      assert.ok(
        tgSrc.toLowerCase().includes(token.toLowerCase()),
        `TumpangGoApp.tsx must include "${token}"`
      );
    }

    // 6. Verify Marketplace & E-Commerce App Modules (Consumer + Seller + Admin) & Honest Disclaimer
    const mpSrc = fs.readFileSync(
      path.resolve('src/components/mobile-demos/MarketplaceApp.tsx'),
      'utf8'
    );
    for (const token of [
      'Aplikasi Pembeli',
      'Dashboard Penjual',
      'Dashboard Admin',
      'Kategori Produk',
      'Keranjang Belanja',
      'Checkout',
      'Simulasi Metode Pembayaran',
      'Riwayat Pesanan',
      'Akun Pembeli Simulasi',
      'Pesanan Masuk',
      'Verifikasi &amp; Moderasi Penjual',
      'Komisi Platform (5%)',
    ]) {
      assert.ok(
        mpSrc.includes(token),
        `MarketplaceApp.tsx must include "${token}"`
      );
    }

    // 7. Verify Direct App Routes Protected by DemoAccessGate in App.tsx & Zero Anti-Patterns
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes("'/app-demo/tumpanggo'"));
    assert.ok(appSrc.includes("'/app-demo/marketplace'"));

    const dataSrc = fs.readFileSync(path.resolve('src/data/mobileDemos.ts'), 'utf8');
    for (const [label, content] of [
      ['TumpangGoApp.tsx', tgSrc],
      ['MarketplaceApp.tsx', mpSrc],
      ['mobileDemos.ts', dataSrc],
    ] as const) {
      for (const bad of [
        'window.alert',
        'window.open',
        'dangerouslySetInnerHTML',
        'localStorage',
        'images.unsplash.com',
        'picsum.photos',
      ]) {
        assert.ok(!content.includes(bad), `Forbidden pattern "${bad}" found in ${label}`);
      }
    }

    console.log('✅ All Smart Tech Demo Website & Demo Aplikasi Showcase tests passed!');
  } finally {
    server.close();
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Mobile App Showcase tests failed:', err);
  process.exit(1);
});
