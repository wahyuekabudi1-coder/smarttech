import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.POSTGRES_PRISMA_URL;

const ROOT = process.cwd();
const TEST_SECRET_PIN = 'SmartTech#FinalSales2026!';

function getSetCookies(res: Response): string[] {
  const anyHeaders = res.headers as any;
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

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

async function run() {
  console.log('Running Final Implementation — Private Demo Access & Sales Generated Code (12 Mandatory Scenarios)...');

  // Static verification of UI requirements (Section 6 & Copy behavior)
  const gateSrc = fs.readFileSync(path.join(ROOT, 'src/components/public/DemoAccessGate.tsx'), 'utf-8');
  assert.ok(
    gateSrc.includes('Private Demo Access') &&
      gateSrc.includes('Masukkan kode akses demo yang diberikan oleh tim SmartTech.') &&
      gateSrc.includes('Masukkan kode demo') &&
      gateSrc.includes('Contoh format: DEMOSDI482') &&
      gateSrc.includes('Verifikasi & Masuk Demo') &&
      gateSrc.includes('Kode berhasil diverifikasi.') &&
      gateSrc.includes('Kode tidak valid.') &&
      gateSrc.includes('Kode sudah digunakan.') &&
      gateSrc.includes('Kode kedaluwarsa.') &&
      gateSrc.includes('Kode belum disetujui.') &&
      gateSrc.includes('Kode tidak sesuai dengan kategori demo.'),
    'DemoAccessGate.tsx must contain all exact Section 6 titles, placeholders, format hints, button text, and 6 status messages'
  );

  const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/public/OwnerQuickDemoModal.tsx'), 'utf-8');
  assert.ok(
    modalSrc.includes('DEMO_CATEGORY_OPTIONS') &&
      modalSrc.includes('sales-demo-customer-name') &&
      modalSrc.includes('sales-demo-customer-email') &&
      modalSrc.includes('sales-demo-customer-whatsapp') &&
      modalSrc.includes('sales-demo-customer-business') &&
      modalSrc.includes('sales-demo-category') &&
      modalSrc.includes('DEMOSDI482') &&
      !modalSrc.includes('/api/demo-access/redeem') &&
      !modalSrc.includes('window.location'),
    'OwnerQuickDemoModal.tsx must collect customer identity + demoCategory and NEVER redeem/redirect/open a demo on generate or copy'
  );

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  assert.ok(
    appSrc.includes("cleanPath.startsWith('/demo') && cleanPath !== '/demos'") &&
      appSrc.includes("cleanPath.startsWith('/private-demo/')") &&
      appSrc.includes("cleanPath === '/elane-boutique'") &&
      appSrc.includes("cleanPath === '/app-demo/tumpanggo'") &&
      appSrc.includes("cleanPath === '/app-demo/marketplace'"),
    'App.tsx must guard all demo routes behind DemoAccessGate'
  );

  const storePath = path.join(ROOT, 'data/admin_store.json');
  const originalStoreRaw = fs.existsSync(storePath) ? fs.readFileSync(storePath, 'utf-8') : null;
  process.env.DEMO_GENERATOR_PIN = TEST_SECRET_PIN;

  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');
  const {
    DEMO_GEN_SESSION_COOKIE_NAME,
    resetDemoGeneratorPinTestState,
  } = await import('../src/server/demoGeneratorPinAuth.ts');
  resetDemoGeneratorPinTestState();

  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const validAdminEmail = (adminStore.getAdminCredential()?.email || 'admin@smarttech.id').toLowerCase();
  const originHeaders = {
    Origin: baseUrl,
    'Content-Type': 'application/json',
    'X-Requested-With': 'SmartTechFinalTest',
  };
  const adminToken = issueAdminToken({
    email: validAdminEmail,
    name: 'Admin SmartTech',
    role: 'SUPER_ADMIN',
  });
  const adminHeaders = {
    ...originHeaders,
    Authorization: `Bearer ${adminToken}`,
  };

  try {
    // ------------------------------------------------------------------------
    // SCENARIO 1: Request Demo tanpa persetujuan Admin -> akses ditolak
    // ------------------------------------------------------------------------
    const reqARes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Nadia Putri',
        email: 'nadia.patha@example.com',
        whatsapp: '081234001122',
        businessName: 'Butik Nadia',
        businessCategory: 'Fashion & Retail',
        selectedService: 'Website Development',
        consent: true,
      }),
    });
    assert.equal(reqARes.status, 201);
    const reqAJson = await reqARes.json();
    const requestAId = reqAJson.data.registrationId as string;
    const pendingCookieA = extractCookieValue(getSetCookies(reqARes), 'st_demo_access');
    assert.ok(pendingCookieA);

    const verifyPendingA = await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
      headers: { Cookie: `st_demo_access=${pendingCookieA}` },
    });
    const verifyPendingAJson = await verifyPendingA.json();
    assert.equal(verifyPendingAJson.granted, false, 'Scenario 1: Pending Request Demo MUST NOT unlock demo');
    assert.equal(verifyPendingAJson.accessState, 'Pending Approval');

    const contentPendingA = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
      headers: { Cookie: `st_demo_access=${pendingCookieA}` },
    });
    assert.equal(contentPendingA.status, 403, 'Scenario 1: Pending Request Demo MUST NOT access /content/:slug');
    console.log('✓ Scenario 1 Passed: Request Demo without Admin approval is blocked.');

    // ------------------------------------------------------------------------
    // SCENARIO 2: Request Demo setelah disetujui Admin -> tetap wajib input kode
    // ------------------------------------------------------------------------
    const approveARes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestAId)}/approve`,
      {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ notes: 'Approved Path A' }),
      }
    );
    assert.equal(approveARes.status, 200);
    const approveAJson = await approveARes.json();
    const pathACode = (approveAJson.accessCode || approveAJson.data?.accessCode) as string;
    assert.match(pathACode, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // Before entering code manually, demo MUST STILL be locked!
    const verifyApprovedBeforeCode = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`,
      { headers: { Cookie: `st_demo_access=${pendingCookieA}` } }
    );
    const verifyApprovedBeforeCodeJson = await verifyApprovedBeforeCode.json();
    assert.equal(
      verifyApprovedBeforeCodeJson.granted,
      false,
      'Scenario 2: Approved Request Demo MUST STILL require manual code entry before unlocking'
    );
    assert.equal(verifyApprovedBeforeCodeJson.accessState, 'Awaiting Redemption');

    const contentApprovedBeforeCode = await fetch(
      `${baseUrl}/api/demo-access/content/fashion-boutique`,
      { headers: { Cookie: `st_demo_access=${pendingCookieA}` } }
    );
    assert.equal(contentApprovedBeforeCode.status, 403, 'Scenario 2: Content blocked until code entered');

    // Now visitor manually enters Path A code -> unlocks demo
    const redeemARes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { ...originHeaders, Cookie: `st_demo_access=${pendingCookieA}` },
      body: JSON.stringify({ slug: 'fashion-boutique', code: pathACode }),
    });
    assert.equal(redeemARes.status, 200);
    const redeemAJson = await redeemARes.json();
    assert.equal(redeemAJson.granted, true);
    assert.ok(String(redeemAJson.message || '').includes('Kode berhasil diverifikasi.'));
    console.log('✓ Scenario 2 Passed: Approved Request Demo stays locked until manual code entry, then unlocks.');

    // ------------------------------------------------------------------------
    // Authenticate Sales Generator (Admin Email + Secret PIN)
    // ------------------------------------------------------------------------
    const pinVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ email: validAdminEmail, pin: TEST_SECRET_PIN }),
    });
    assert.equal(pinVerifyRes.status, 200);
    const genSessionCookie = extractCookieValue(
      getSetCookies(pinVerifyRes),
      DEMO_GEN_SESSION_COOKIE_NAME
    );
    assert.ok(genSessionCookie);

    const salesGenerate = async (payload: {
      customerName: string;
      customerEmail: string;
      customerWhatsapp: string;
      customerBusiness: string;
      demoCategory: string;
      expiresInDays?: number;
    }) => {
      const r = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: {
          ...originHeaders,
          Cookie: `${DEMO_GEN_SESSION_COOKIE_NAME}=${genSessionCookie}`,
        },
        body: JSON.stringify(payload),
      });
      return r;
    };

    // ------------------------------------------------------------------------
    // SCENARIO 3: Generate Demo Code -> hanya menghasilkan kode (tanpa membuka demo)
    // ------------------------------------------------------------------------
    const genMainRes = await salesGenerate({
      customerName: 'Andi Pratama',
      customerEmail: 'andi.pratama@atelier.co.id',
      customerWhatsapp: '081388889900',
      customerBusiness: 'Atelier Pratama',
      demoCategory: 'fashion-boutique',
      expiresInDays: 7,
    });
    assert.equal(genMainRes.status, 201);
    const genMainCookies = getSetCookies(genMainRes);
    assert.equal(
      extractCookieValue(genMainCookies, 'st_demo_access'),
      null,
      'Scenario 3: Generate Demo Code MUST NEVER issue st_demo_access cookie'
    );
    const genMainJson = await genMainRes.json();
    assert.equal(genMainJson.granted, undefined, 'Scenario 3: Generate MUST NOT return granted');
    assert.equal(genMainJson.token, undefined, 'Scenario 3: Generate MUST NOT return demo token');
    const salesCodeMain = genMainJson.data.code as string;
    assert.match(salesCodeMain, /^DEMOSDI\d{3}$/, 'Scenario 3: Code must strictly match DEMOSDI### (no spaces)');
    assert.equal(genMainJson.data.status, 'ACTIVE');
    assert.equal(genMainJson.data.demoCategory, 'fashion-boutique');
    assert.equal(genMainJson.data.customerName, 'Andi Pratama');
    assert.ok(genMainJson.data.leadId, 'Scenario 3: Prospect must be recorded in CRM immediately');

    // Verify CRM Lead exists and is NOT granted yet
    const salesLead = adminStore.getLeadById(genMainJson.data.leadId);
    assert.ok(salesLead, 'Scenario 3: CRM Lead must exist');
    assert.equal(salesLead!.email, 'andi.pratama@atelier.co.id');
    assert.equal(salesLead!.accessStatus, 'Not Granted');
    console.log('✓ Scenario 3 Passed: Generate Demo Code creates DEMOSDI### + CRM Lead only (zero demo session).');

    // ------------------------------------------------------------------------
    // SCENARIO 4: Copy kode -> tidak membuka demo & tidak membuat sesi demo
    // ------------------------------------------------------------------------
    // Even if the browser holding ONLY the sales generator cookie visits a demo, demo remains locked
    const verifyWithOnlyGenCookie = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`,
      { headers: { Cookie: `${DEMO_GEN_SESSION_COOKIE_NAME}=${genSessionCookie}` } }
    );
    const verifyWithOnlyGenCookieJson = await verifyWithOnlyGenCookie.json();
    assert.equal(
      verifyWithOnlyGenCookieJson.granted,
      false,
      'Scenario 4: Having generated/copied a code MUST NOT grant demo access'
    );
    const contentWithOnlyGenCookie = await fetch(
      `${baseUrl}/api/demo-access/content/fashion-boutique`,
      { headers: { Cookie: `${DEMO_GEN_SESSION_COOKIE_NAME}=${genSessionCookie}` } }
    );
    assert.equal(
      contentWithOnlyGenCookie.status,
      401,
      'Scenario 4: Copying/holding generator session MUST NOT unlock /content/:slug'
    );
    console.log('✓ Scenario 4 Passed: Copy/generator session does not unlock demo or create customer session.');

    // ------------------------------------------------------------------------
    // SCENARIO 9 (tested BEFORE Scenario 5 so we also prove code remains ACTIVE!):
    // Pelanggan memasukkan kode kategori demo berbeda -> ditolak (403 wrong_demo)
    // ------------------------------------------------------------------------
    const wrongCategoryRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'toko-baju', // retail-ecommerce != fashion-boutique
        code: salesCodeMain,
      }),
    });
    assert.equal(wrongCategoryRes.status, 403, 'Scenario 9: Different demo category MUST be rejected with 403');
    const wrongCategoryJson = await wrongCategoryRes.json();
    assert.equal(wrongCategoryJson.errorCode, 'wrong_demo');
    assert.ok(
      String(wrongCategoryJson.error || '').includes('Kode tidak sesuai dengan kategori demo.'),
      'Scenario 9: Error message must clearly state category mismatch'
    );
    const codeAfterWrongCat = adminStore.getOwnerDemoCodeByCode(salesCodeMain);
    assert.equal(
      codeAfterWrongCat?.status,
      'ACTIVE',
      'Scenario 9: Code must remain ACTIVE after wrong-category attempt'
    );
    console.log('✓ Scenario 9 Passed: Different demo category denied (403 wrong_demo) and code remains ACTIVE.');

    // ------------------------------------------------------------------------
    // SCENARIO 5: Pelanggan memasukkan kode valid hasil Generate Demo -> demo terbuka
    // (tanpa perlu Request Demo terpisah atau persetujuan Admin!)
    // ------------------------------------------------------------------------
    const redeemSalesRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'fashion-boutique',
        code: salesCodeMain,
      }),
    });
    assert.equal(redeemSalesRes.status, 200, 'Scenario 5: Valid Sales DEMOSDI### code on matching category MUST unlock');
    const redeemSalesJson = await redeemSalesRes.json();
    assert.equal(redeemSalesJson.granted, true);
    assert.equal(redeemSalesJson.accessPath, 'GENERATED');
    assert.ok(String(redeemSalesJson.message || '').includes('Kode berhasil diverifikasi.'));
    const customerDemoCookie = extractCookieValue(getSetCookies(redeemSalesRes), 'st_demo_access');
    assert.ok(customerDemoCookie, 'Scenario 5: HttpOnly st_demo_access cookie must be issued upon manual code entry');

    const unlockedContentRes = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
      headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
    });
    assert.equal(unlockedContentRes.status, 200, 'Scenario 5: Unlocked demo content must return 200');
    console.log('✓ Scenario 5 Passed: Customer enters valid Sales DEMOSDI### code -> demo opens immediately.');

    // ------------------------------------------------------------------------
    // SCENARIO 6: Pelanggan memasukkan kode salah / format berspasi -> ditolak
    // ------------------------------------------------------------------------
    const wrongFormatRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'fashion-boutique', code: 'DEMO SDI 482' }),
    });
    assert.equal(wrongFormatRes.status, 400, 'Scenario 6a: Spaced DEMO SDI 482 must be rejected with 400');
    const wrongFormatJson = await wrongFormatRes.json();
    assert.ok(String(wrongFormatJson.error || '').includes('Kode tidak valid.'));

    const unknownCodeRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'fashion-boutique', code: 'DEMOSDI999' }),
    });
    assert.equal(unknownCodeRes.status, 401, 'Scenario 6b: Non-existent DEMOSDI999 must be rejected with 401');
    const unknownCodeJson = await unknownCodeRes.json();
    assert.equal(unknownCodeJson.errorCode, 'invalid');
    assert.ok(String(unknownCodeJson.error || '').includes('Kode tidak valid.'));
    console.log('✓ Scenario 6 Passed: Wrong code & legacy spaced format rejected cleanly.');

    // ------------------------------------------------------------------------
    // SCENARIO 7: Pelanggan memasukkan kode yang sudah digunakan -> ditolak (409)
    // ------------------------------------------------------------------------
    const reuseSalesRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'fashion-boutique', code: salesCodeMain }),
    });
    assert.equal(reuseSalesRes.status, 409, 'Scenario 7: Reusing USED DEMOSDI### code must return 409');
    const reuseSalesJson = await reuseSalesRes.json();
    assert.equal(reuseSalesJson.errorCode, 'already_used');
    assert.ok(String(reuseSalesJson.error || '').includes('Kode sudah digunakan.'));
    console.log('✓ Scenario 7 Passed: Already-used code rejected with 409.');

    // ------------------------------------------------------------------------
    // SCENARIO 8: Pelanggan memasukkan kode yang sudah kedaluwarsa -> ditolak (410)
    // ------------------------------------------------------------------------
    const genExpRes = await salesGenerate({
      customerName: 'Budi Expired',
      customerEmail: 'budi.expired@example.com',
      customerWhatsapp: '081377776655',
      customerBusiness: 'CV Expired',
      demoCategory: 'retail-ecommerce',
    });
    assert.equal(genExpRes.status, 201);
    const expiredCode = (await genExpRes.json()).data.code as string;
    assert.equal(
      adminStore.setOwnerDemoCodeExpiration(expiredCode, new Date(Date.now() - 3600_000).toISOString()),
      true
    );

    const redeemExpRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'toko-baju', code: expiredCode }),
    });
    assert.equal(redeemExpRes.status, 410, 'Scenario 8: Expired DEMOSDI### code must return 410');
    const redeemExpJson = await redeemExpRes.json();
    assert.equal(redeemExpJson.errorCode, 'expired');
    assert.ok(String(redeemExpJson.error || '').includes('Kode kedaluwarsa.'));
    console.log('✓ Scenario 8 Passed: Expired code rejected with 410.');

    // ------------------------------------------------------------------------
    // SCENARIO 10: Akses URL demo langsung tanpa sesi -> ditolak
    // ------------------------------------------------------------------------
    for (const slug of ['fashion-boutique', 'toko-baju', 'tumpanggo', 'marketplace-app']) {
      const directVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`);
      assert.equal(directVerify.status, 200);
      const directVerifyJson = await directVerify.json();
      assert.equal(directVerifyJson.granted, false, `Scenario 10: Direct URL verify for ${slug} must be denied`);
    }
    console.log('✓ Scenario 10 Passed: Direct demo URL access without session is denied across all demo types.');

    // ------------------------------------------------------------------------
    // SCENARIO 11: Akses API konten demo langsung tanpa sesi -> ditolak (401)
    // ------------------------------------------------------------------------
    for (const slug of ['fashion-boutique', 'toko-baju', 'tumpanggo', 'marketplace-app']) {
      const directContent = await fetch(
        `${baseUrl}/api/demo-access/content/${slug}?code=${salesCodeMain}&approved=true`
      );
      assert.equal(directContent.status, 401, `Scenario 11: Direct API /content/${slug} without session must return 401`);
    }
    console.log('✓ Scenario 11 Passed: Direct API demo content access without session returns 401.');

    // ------------------------------------------------------------------------
    // SCENARIO 12: Dua pelanggan menggunakan kode sama secara bersamaan -> hanya 1 berhasil
    // ------------------------------------------------------------------------
    const genRaceRes = await salesGenerate({
      customerName: 'Race Prospect',
      customerEmail: 'race.prospect@example.com',
      customerWhatsapp: '081322224444',
      customerBusiness: 'PT Race Concurrency',
      demoCategory: 'automotive-workshop',
    });
    assert.equal(genRaceRes.status, 201);
    const raceCode = (await genRaceRes.json()).data.code as string;

    const [raceA, raceB] = await Promise.all([
      fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'bengkel', code: raceCode }),
      }),
      fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'bengkel', code: raceCode }),
      }),
    ]);
    const raceStatuses = [raceA.status, raceB.status].sort((a, b) => a - b);
    assert.deepEqual(
      raceStatuses,
      [200, 409],
      `Scenario 12: Simultaneous redemption must strictly yield [200, 409], got ${JSON.stringify(raceStatuses)}`
    );
    console.log('✓ Scenario 12 Passed: Simultaneous redemption strictly allows 1 success (200) and blocks 1 (409).');

    // ------------------------------------------------------------------------
    // BONUS: Admin Revocation of ACTIVE & USED Sales DEMOSDI### codes + Audit Check
    // ------------------------------------------------------------------------
    const genRevRes = await salesGenerate({
      customerName: 'Revoke Test',
      customerEmail: 'revoke.test@example.com',
      customerWhatsapp: '081355551111',
      customerBusiness: 'PT Revoke',
      demoCategory: 'hotel-hospitality',
    });
    assert.equal(genRevRes.status, 201);
    const revCode = (await genRevRes.json()).data.code as string;

    const adminRevokeActive = await fetch(
      `${baseUrl}/api/admin/owner-demo-codes/${encodeURIComponent(revCode)}/revoke`,
      {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ reason: 'Salah input prospek' }),
      }
    );
    assert.equal(adminRevokeActive.status, 200);
    const tryRevoked = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'hotel-resort', code: revCode }),
    });
    assert.equal(tryRevoked.status, 403, 'Revoked DEMOSDI### code must be rejected with 403');

    // Revoking the already-redeemed salesCodeMain must immediately kill customerDemoCookie session
    const adminRevokeUsed = await fetch(
      `${baseUrl}/api/admin/owner-demo-codes/${encodeURIComponent(salesCodeMain)}/revoke`,
      {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ reason: 'Sesi dihentikan Admin' }),
      }
    );
    assert.equal(adminRevokeUsed.status, 200);
    const contentAfterRevoke = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
      headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
    });
    assert.equal(contentAfterRevoke.status, 403, 'Revoking redeemed DEMOSDI### code must immediately block active session');

    // Audit logs must contain ISSUED, GRANTED, DENIED, EXPIRED, REVOKED and ZERO PIN leakage
    const auditRes = await fetch(`${baseUrl}/api/admin/demo-access/audit-logs?limit=100`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(auditRes.status, 200);
    const auditLogs = (await auditRes.json()).data as any[];
    assert.ok(auditLogs.some((l) => l.codeRef === salesCodeMain && l.verificationStatus === 'ISSUED'));
    assert.ok(auditLogs.some((l) => l.codeRef === salesCodeMain && l.verificationStatus === 'GRANTED'));
    assert.ok(auditLogs.some((l) => l.codeRef === salesCodeMain && l.reason === 'wrong_demo'));
    assert.ok(auditLogs.some((l) => l.codeRef === revCode && l.verificationStatus === 'REVOKED'));
    assert.ok(!JSON.stringify(auditLogs).includes(TEST_SECRET_PIN), 'Audit logs must NEVER contain secret PIN');

    console.log('✓ Bonus Passed: Admin revocation (active + redeemed session) & zero-secret audit log verified.');
    console.log('\n✅ ALL 12 MANDATORY SCENARIOS + REVOCATION & CRM AUDIT CHECKS PASSED!');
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
  console.error('❌ Final Private Demo Access & Sales Code Test Failed:', err);
  process.exit(1);
});
