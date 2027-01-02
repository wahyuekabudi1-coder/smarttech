import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

// Isolated temp data directory BEFORE importing server/store
const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-owner-sdi-validation-'));
process.env.NODE_ENV = 'test';
process.env.SMARTTECH_DATA_DIR = tempDataDir;
process.env.ADMIN_EMAIL = 'owner.sdi@smarttech.id';
process.env.ADMIN_PASSWORD = 'StrongOwnerSdiPassword!2026';
process.env.SESSION_SECRET = 'test-session-secret-owner-sdi-validation-2026';
process.env.DEMO_SESSION_SECRET = 'test-demo-session-secret-owner-sdi-validation-2026';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.POSTGRES_PRISMA_URL;

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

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
  console.log('Running Owner Demo Code (SDI######) Validation & Scope Regression Tests...');

  const { app } = await import('../server.ts');
  const { adminStore, AdminStore } = await import('../src/server/adminStore.ts');

  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const originHeaders = {
    Origin: baseUrl,
    'Content-Type': 'application/json',
    'X-Requested-With': 'SmartTechSdiRegressionTest',
  };
  let ipCounter = 1;
  const groupHeaders = (extra?: Record<string, string>) => ({
    ...originHeaders,
    'X-Forwarded-For': `10.10.0.${ipCounter}`,
    ...extra,
  });
  const nextTestIp = () => {
    ipCounter += 1;
  };

  try {
    // Verify routing candidate & normalizer behavior for both namespaces
    assert.equal(AdminStore.isOwnerDemoCodeCandidate('SDI482731'), true);
    assert.equal(AdminStore.isOwnerDemoCodeCandidate('sdi482731'), true);
    assert.equal(AdminStore.isOwnerDemoCodeCandidate('\u200ESDI482731\u200F'), true);
    assert.equal(AdminStore.isOwnerDemoCodeCandidate('SDI 482731'), true);
    assert.equal(AdminStore.isOwnerDemoCodeCandidate('SDI-482731'), true);
    assert.equal(AdminStore.isOwnerDemoCodeCandidate('DEMOSDI482'), true);
    assert.equal(AdminStore.isOwnerDemoCodeCandidate('ST-ABCD-EFGH-JKMN'), false);
    assert.equal(AdminStore.isOwnerDemoCodeCandidate('SDI23456789A'), false);

    assert.equal(AdminStore.normalizeOwnerDemoCodeInput('SDI482731'), 'SDI482731');
    assert.equal(AdminStore.normalizeOwnerDemoCodeInput(' sdi482731 '), 'SDI482731');
    assert.equal(AdminStore.normalizeOwnerDemoCodeInput('\u200ESDI482731\u200F'), 'SDI482731');
    assert.equal(AdminStore.normalizeOwnerDemoCodeInput('SDI 482731'), null);
    assert.equal(AdminStore.normalizeOwnerDemoCodeInput('SDI-482731'), null);

    // Authenticate as Super Admin
    const verifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    assert.equal(verifyRes.status, 200);
    const adminCookie = extractCookieValue(getSetCookies(verifyRes), 'st_admin_session');
    assert.ok(adminCookie, 'Super Admin session cookie must be issued');
    const adminHeaders = {
      ...originHeaders,
      Cookie: `st_admin_session=${encodeURIComponent(adminCookie)}`,
    };

    // Generate active OWNER_GENERATED SDI###### code (3 hours, GLOBAL)
    const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: {
        ...adminHeaders,
        'X-Idempotency-Key': 'sdi-test-idem-key-001',
      },
      body: JSON.stringify({}),
    });
    assert.equal(genRes.status, 201);
    const genJson = await genRes.json();
    const ownerCode = genJson.data.code as string;
    assert.match(ownerCode, /^SDI\d{6}$/, 'Owner Code must strictly match SDI + 6 digits');
    assert.equal(genJson.data.sourceType, 'OWNER_GENERATED');
    assert.equal(genJson.data.scope, 'GLOBAL');
    assert.equal(genJson.data.status, 'ACTIVE');
    assert.equal(
      Date.parse(genJson.data.expiresAt) - Date.parse(genJson.data.createdAt),
      THREE_HOURS_MS,
      'Owner Code duration must remain strictly 3 hours'
    );
    const originalExpiresAt = genJson.data.expiresAt as string;

    // ------------------------------------------------------------------
    // 1. Owner Code aktif diterima (validate-code, redeem w/ slug, redeem w/o slug)
    // ------------------------------------------------------------------
    const validateActive = await fetch(`${baseUrl}/api/demo-access/validate-code`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        code: ` ${ownerCode.toLowerCase()} `,
        slug: 'fashion-boutique',
      }),
    });
    assert.equal(validateActive.status, 200);
    const validateActiveJson = await validateActive.json();
    assert.equal(validateActiveJson.valid, true);
    assert.equal(validateActiveJson.sourceType, 'OWNER_GENERATED');
    assert.equal(validateActiveJson.scope, 'GLOBAL');

    // Common entry point (/demo-access, without slug)
    const commonRedeem = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ code: `\u200E${ownerCode.toLowerCase()}\u200F` }),
    });
    assert.equal(commonRedeem.status, 200, 'Active SDI###### Owner Code must succeed on common /demo-access entry');
    const commonRedeemJson = await commonRedeem.json();
    assert.equal(commonRedeemJson.granted, true);
    assert.equal(commonRedeemJson.generationSource, 'OWNER_GENERATED');
    assert.equal(commonRedeemJson.scope, 'GLOBAL');
    assert.equal(commonRedeemJson.resolvedFromCommonEntry, true);

    // Spaced Owner Code format rejected with 400 (never misclassified as 401 not_found)
    const spacedOwner = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'fashion-boutique',
        code: `${ownerCode.slice(0, 3)} ${ownerCode.slice(3)}`,
      }),
    });
    assert.equal(spacedOwner.status, 400);
    console.log('✓ Test 1 passed: Active Owner Code (SDI######) accepted across validate-code & redeem (with/without slug).');

    // ------------------------------------------------------------------
    // 4. Owner Code dapat membuka seluruh demo product (without extending expiry)
    // ------------------------------------------------------------------
    const demoSlugs = ['fashion-boutique', 'toko-baju', 'tumpanggo', 'marketplace-app'];
    let demoCookie = '';
    for (const slug of demoSlugs) {
      const r = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: demoCookie ? { ...originHeaders, Cookie: `st_demo_access=${demoCookie}` } : originHeaders,
        body: JSON.stringify({ slug, code: ownerCode }),
      });
      assert.equal(r.status, 200, `Owner Code must unlock demo product "${slug}"`);
      const rJson = await r.json();
      assert.equal(rJson.granted, true);
      assert.equal(rJson.generationSource, 'OWNER_GENERATED');
      assert.equal(rJson.scope, 'GLOBAL');
      assert.equal(rJson.grant.expiresAt, originalExpiresAt, 'Expiry must never be extended on reuse');
      const nextCookie = extractCookieValue(getSetCookies(r), 'st_demo_access');
      if (nextCookie) demoCookie = nextCookie;

      const contentRes = await fetch(`${baseUrl}/api/demo-access/content/${slug}`, {
        headers: { Cookie: `st_demo_access=${demoCookie}` },
      });
      assert.equal(contentRes.status, 200, `Owner session must load content for "${slug}"`);
    }
    console.log('✓ Test 4 passed: Active Owner Code unlocks all tested demo products within fixed 3h window.');

    // ------------------------------------------------------------------
    // 2. Owner Code expired ditolak (410)
    // ------------------------------------------------------------------
    const genExpRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({}),
    });
    assert.equal(genExpRes.status, 201);
    const expiredCode = (await genExpRes.json()).data.code as string;
    assert.equal(
      adminStore.setOwnerDemoCodeExpiration(expiredCode, new Date(Date.now() - 60_000).toISOString()),
      true
    );

    nextTestIp();
    const redeemExpSlug = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ slug: 'fashion-boutique', code: expiredCode }),
    });
    assert.equal(redeemExpSlug.status, 410);
    assert.equal((await redeemExpSlug.json()).errorCode, 'expired');

    const redeemExpCommon = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ code: expiredCode }),
    });
    assert.equal(redeemExpCommon.status, 410);

    const validateExp = await fetch(`${baseUrl}/api/demo-access/validate-code`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ code: expiredCode, slug: 'fashion-boutique' }),
    });
    assert.equal(validateExp.status, 410);
    console.log('✓ Test 2 passed: Expired Owner Code rejected with HTTP 410.');

    // ------------------------------------------------------------------
    // 3. Owner Code revoked ditolak (403)
    // ------------------------------------------------------------------
    const revokeRes = await fetch(
      `${baseUrl}/api/owner-demo-codes/${encodeURIComponent(ownerCode)}/revoke`,
      {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ reason: 'Regression test revocation' }),
      }
    );
    assert.equal(revokeRes.status, 200);

    nextTestIp();
    const redeemRevSlug = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ slug: 'fashion-boutique', code: ownerCode }),
    });
    assert.equal(redeemRevSlug.status, 403);
    assert.equal((await redeemRevSlug.json()).errorCode, 'revoked');

    const redeemRevCommon = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ code: ownerCode }),
    });
    assert.equal(redeemRevCommon.status, 403);

    const validateRev = await fetch(`${baseUrl}/api/demo-access/validate-code`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ code: ownerCode, slug: 'toko-baju' }),
    });
    assert.equal(validateRev.status, 403);
    console.log('✓ Test 3 passed: Revoked Owner Code rejected with HTTP 403.');

    // ------------------------------------------------------------------
    // 5. Customer Code hanya membuka produk yang disetujui
    // ------------------------------------------------------------------
    const custRegRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Budi Customer Scope',
        email: 'budi.scope@example.com',
        whatsapp: '081234567891',
        businessName: 'Butik Budi',
        businessCategory: 'Fashion & Retail',
        selectedService: 'Website Development',
        consent: true,
      }),
    });
    assert.equal(custRegRes.status, 201);
    const custReqId = (await custRegRes.json()).data.registrationId as string;

    const approveRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(custReqId)}/approve`,
      {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ notes: 'Approve fashion-boutique only' }),
      }
    );
    assert.equal(approveRes.status, 200);
    const approveJson = await approveRes.json();
    const customerStCode = (approveJson.accessCode || approveJson.data?.accessCode) as string;
    assert.match(customerStCode, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    nextTestIp();
    // Customer code rejected on unapproved product
    const wrongDemoSt = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ slug: 'toko-baju', code: customerStCode }),
    });
    assert.equal(wrongDemoSt.status, 403);
    assert.equal((await wrongDemoSt.json()).errorCode, 'wrong_demo');

    // Customer code accepted on approved product
    const rightDemoSt = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ slug: 'fashion-boutique', code: customerStCode }),
    });
    assert.equal(rightDemoSt.status, 200);
    assert.equal((await rightDemoSt.json()).granted, true);

    // Also test CUSTOMER_REQUEST DEMOSDI### code bound to fashion-boutique
    const custDemoSdi = await adminStore.generateOwnerDemoCode({
      ownerEmail: process.env.ADMIN_EMAIL!,
      ownerName: 'Owner Test',
      demoRequestId: custReqId,
      demoCategory: 'fashion-boutique',
      demoCategoryLabel: 'Fashion Boutique',
      customerName: 'Budi Customer Scope',
      customerEmail: 'budi.scope@example.com',
    });
    assert.equal(custDemoSdi.success, true);
    const boundDemoSdiCode = custDemoSdi.record!.code;
    assert.equal(custDemoSdi.record!.sourceType, 'CUSTOMER_REQUEST');
    assert.equal(custDemoSdi.record!.scope, 'SINGLE_PRODUCT');
    assert.match(boundDemoSdiCode, /^DEMOSDI\d{3,6}$/);

    const wrongBoundRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ slug: 'toko-baju', code: boundDemoSdiCode }),
    });
    assert.equal(wrongBoundRes.status, 403);
    assert.equal((await wrongBoundRes.json()).errorCode, 'wrong_demo');

    const rightBoundRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ slug: 'fashion-boutique', code: boundDemoSdiCode }),
    });
    assert.equal(rightBoundRes.status, 200);
    const rightBoundJson = await rightBoundRes.json();
    assert.equal(rightBoundJson.granted, true);
    assert.equal(rightBoundJson.scope, 'SINGLE_PRODUCT');
    console.log('✓ Test 5 passed: Customer codes (ST-* & DEMOSDI* CUSTOMER_REQUEST) only unlock approved product.');

    // ------------------------------------------------------------------
    // 6. Kode yang tidak ditemukan ditolak (401)
    // ------------------------------------------------------------------
    nextTestIp();
    for (const missingCode of ['SDI999999', 'DEMOSDI999', 'ST-ZZZZ-ZZZZ-ZZZZ']) {
      const r = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: groupHeaders(),
        body: JSON.stringify({ slug: 'fashion-boutique', code: missingCode }),
      });
      assert.equal(r.status, 401, `Unknown code ${missingCode} must return HTTP 401`);
      const j = await r.json();
      assert.equal(j.granted, false);
      assert.equal(j.reason, 'not_found');
    }

    const missingValidate = await fetch(`${baseUrl}/api/demo-access/validate-code`, {
      method: 'POST',
      headers: groupHeaders(),
      body: JSON.stringify({ code: 'SDI999999', slug: 'fashion-boutique' }),
    });
    assert.equal(missingValidate.status, 401);
    assert.equal((await missingValidate.json()).errorCode, 'not_found');
    console.log('✓ Test 6 passed: Unknown codes rejected with HTTP 401 not_found.');

    console.log('\n✅ ALL 6 OWNER DEMO CODE (SDI######) VALIDATION REGRESSION TESTS PASSED!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('❌ Owner Demo Code SDI Validation Regression Test Failed:', err);
  process.exit(1);
});
