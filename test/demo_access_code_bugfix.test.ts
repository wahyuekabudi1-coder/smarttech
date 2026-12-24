import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@smarttech.id';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'SmartTechTest#2026!';

const STORE_FILE = path.join(
  process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.join(process.cwd(), 'data'),
  'admin_store.json'
);

async function runBugfixE2ETests() {
  const originalStoreBackup = fs.existsSync(STORE_FILE)
    ? fs.readFileSync(STORE_FILE, 'utf8')
    : null;

  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const {
    DEMO_SESSION_TTL_MS,
    normalizeAccessCodeInput,
    verifyDemoAccessCodeHash,
  } = await import('../src/server/demoAccessAuth.ts');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('Running Private Demo Access Bugfix E2E verification (DEMO027 Marketplace & E-Commerce)...');

    // -------------------------------------------------------------------------
    // Step 0: Admin authenticates via real login endpoint
    // -------------------------------------------------------------------------
    const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    assert.equal(loginRes.status, 200, 'Admin login must succeed');
    const loginJson = await loginRes.json();
    const adminToken: string = loginJson.token;
    assert.ok(adminToken, 'Admin session token must be issued');
    const adminHeaders = {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    };

    // -------------------------------------------------------------------------
    // Step 1: Customer registers for DEMO027 (Marketplace & E-Commerce)
    // -------------------------------------------------------------------------
    const regRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
      },
      body: JSON.stringify({
        slug: 'marketplace-ecommerce', // alias for DEMO027 -> canonical 'marketplace-app'
        fullName: 'Budi Santoso',
        email: 'budi@nusacommerce.id',
        whatsapp: '081234567890',
        businessName: 'PT Nusa Commerce',
        businessCategory: 'E-Commerce & Retail',
        selectedService: 'Mobile Application Development',
        consent: true,
      }),
    });
    assert.equal(regRes.status, 201, 'Registration for DEMO027 alias must succeed');
    const regJson = await regRes.json();
    const requestId: string = regJson.data.registrationId;
    assert.equal(regJson.data.demo.id, 'DEMO027', 'Alias must resolve to DEMO027');
    assert.equal(regJson.data.demo.slug, 'marketplace-app', 'Canonical slug must be marketplace-app');

    // -------------------------------------------------------------------------
    // Step 2: Admin approves & generates a new demo access code (default = no expiry before activation)
    // -------------------------------------------------------------------------
    const approveRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestId)}/approve`,
      {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ note: 'Verifikasi pelanggan DEMO027' }),
      }
    );
    assert.equal(approveRes.status, 200, 'Admin approval & code generation must succeed');
    const approveJson = await approveRes.json();
    const issuedCode: string = approveJson.accessCode;
    assert.match(issuedCode, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/, 'Issued code format must match ST-XXXX-XXXX-XXXX');
    assert.equal(
      approveJson.codeRecord.expiresAt,
      undefined,
      'Unactivated code MUST NOT have an automatic expiration deadline by default'
    );
    assert.equal(approveJson.codeRecord.demoId, 'DEMO027');
    assert.equal(approveJson.codeRecord.demoSlug, 'marketplace-app');

    // -------------------------------------------------------------------------
    // Step 3: Verify code is durably persisted to storage (hash + salt, NEVER plaintext)
    // -------------------------------------------------------------------------
    const persistedRaw = fs.readFileSync(STORE_FILE, 'utf8');
    assert.ok(!persistedRaw.includes(issuedCode), 'Plaintext access code must NEVER be stored in database/file');
    const persistedStore = JSON.parse(persistedRaw);
    const savedCodeRecord = (persistedStore.demoAccessCodes || []).find(
      (c: any) => c.id === approveJson.codeRecord.id
    );
    assert.ok(savedCodeRecord, 'Issued code record MUST exist in persisted store immediately after HTTP 200');
    assert.equal(savedCodeRecord.demoId, 'DEMO027');
    assert.equal(savedCodeRecord.demoSlug, 'marketplace-app');
    assert.equal(savedCodeRecord.status, 'Active');
    assert.equal(
      verifyDemoAccessCodeHash(issuedCode, savedCodeRecord.codeSalt, savedCodeRecord.codeHash),
      true,
      'Persisted hash + salt MUST match the issued code'
    );

    // -------------------------------------------------------------------------
    // Step 4: Verify WhatsApp message & wa.me link contain the EXACT issued code and correct demo URL
    // -------------------------------------------------------------------------
    const waMessage: string = approveJson.whatsappMessage;
    const waUrl: string = approveJson.whatsappUrl;
    assert.ok(waMessage.includes(issuedCode), 'WhatsApp message must contain the exact issued code');
    assert.ok(waMessage.includes('/demo/marketplace-app'), 'WhatsApp message must contain DEMO027 link');
    assert.ok(waUrl.startsWith('https://wa.me/6281234567890?text='), 'WhatsApp URL must target normalized customer phone');
    const decodedWaText = decodeURIComponent(waUrl.split('?text=')[1] || '');
    assert.equal(decodedWaText, waMessage, 'Decoded WhatsApp URL text must match message identically');
    assert.ok(decodedWaText.includes(issuedCode), 'WhatsApp URL must carry the exact issued code');

    // -------------------------------------------------------------------------
    // Step 5: Verify unactivated code is NOT expired even after 10 days (240h) unused!
    // -------------------------------------------------------------------------
    const tenDaysLaterMs = Date.now() + 240 * 60 * 60 * 1000;
    adminStore.syncDemoExpirationNotifications(tenDaysLaterMs);
    const regAfter10Days = adminStore.getDemoRegistrationById(requestId)!;
    const evalAfter10Days = adminStore.evaluateDemoGrantStatus(regAfter10Days, tenDaysLaterMs);
    assert.equal(evalAfter10Days.codeStatus, 'Active', 'Unactivated code MUST stay Active even after 10 days');
    assert.equal(evalAfter10Days.accessStatus, 'Awaiting Redemption');

    // -------------------------------------------------------------------------
    // Step 6: Verify specific error messages before consuming the code
    // -------------------------------------------------------------------------
    // 6a. Code NOT FOUND
    const notFoundRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'marketplace-app', code: 'ST-ZZZZ-ZZZZ-ZZZZ' }),
    });
    assert.equal(notFoundRes.status, 401);
    const notFoundJson = await notFoundRes.json();
    assert.equal(notFoundJson.reason, 'not_found');
    assert.ok(notFoundJson.error.toLowerCase().includes('tidak ditemukan'), 'Must report code not found specifically');

    // 6b. Wrong demo mismatch (DEMO027 code used on DEMO026 tumpanggo) — MUST NOT consume code!
    const wrongDemoRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'tumpanggo', code: issuedCode }),
    });
    assert.equal(wrongDemoRes.status, 403);
    const wrongDemoJson = await wrongDemoRes.json();
    assert.equal(wrongDemoJson.errorCode, 'wrong_demo');
    assert.ok(wrongDemoJson.error.toLowerCase().includes('tidak cocok'), 'Must report demo mismatch specifically');

    // -------------------------------------------------------------------------
    // Step 7: Customer opens Private Demo Access (via alias/whitespace/lowercase/unicode dash) & activates!
    // -------------------------------------------------------------------------
    const messyCustomerInput = `  \u200B${issuedCode.toLowerCase().replace(/-/g, ' – ')}  `;
    assert.equal(normalizeAccessCodeInput(messyCustomerInput), issuedCode, 'Normalization must handle lowercase, spaces, Unicode dashes, and zero-width chars');
    assert.equal(
      normalizeAccessCodeInput(`Kode akses Anda: ${issuedCode} (jangan dibagikan)`),
      issuedCode,
      'Normalization must extract code even if pasted with surrounding WhatsApp label text'
    );
    assert.equal(
      normalizeAccessCodeInput(issuedCode.slice(3)),
      issuedCode,
      'Normalization must handle 12-char body copied without ST- prefix'
    );

    const beforeRedeemMs = Date.now();
    const redeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({
        slug: 'marketplace-ecommerce', // alias for DEMO027
        code: messyCustomerInput,
      }),
    });
    const afterRedeemMs = Date.now();
    assert.equal(redeemRes.status, 200, 'Valid DEMO027 code MUST activate demo immediately');
    const redeemJson = await redeemRes.json();
    assert.equal(redeemJson.success, true);
    assert.equal(redeemJson.granted, true);
    assert.equal(redeemJson.demo.id, 'DEMO027');
    assert.equal(redeemJson.grant.codeStatus, 'Redeemed');
    assert.equal(redeemJson.grant.accessStatus, 'Active');

    // -------------------------------------------------------------------------
    // Step 8: Verify 168-hour validity starts strictly from activation timestamp
    // -------------------------------------------------------------------------
    const startedAtMs = Date.parse(redeemJson.grant.demoAccessStartedAt);
    const expiresAtMs = Date.parse(redeemJson.grant.expiresAt);
    assert.ok(startedAtMs >= beforeRedeemMs - 1000 && startedAtMs <= afterRedeemMs + 1000, 'Activation timestamp must match redemption time');
    assert.equal(
      expiresAtMs - startedAtMs,
      DEMO_SESSION_TTL_MS,
      'Demo validity MUST be strictly 168 hours (7 × 24h) starting from activation'
    );

    // Verify customer's activated session unlocks DEMO027 content endpoint
    const contentRes = await fetch(`${baseUrl}/api/demo-access/content/marketplace-app`, {
      headers: { 'X-Demo-Token': redeemJson.token },
    });
    assert.equal(contentRes.status, 200, 'Activated session must unlock DEMO027 content');

    // Verify Redeemed state is persisted on disk immediately
    const storeAfterRedeem = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
    const persistedCodeAfterRedeem = storeAfterRedeem.demoAccessCodes.find(
      (c: any) => c.id === approveJson.codeRecord.id
    );
    assert.equal(persistedCodeAfterRedeem.status, 'Redeemed');
    assert.ok(persistedCodeAfterRedeem.redeemedAt);

    // -------------------------------------------------------------------------
    // Step 9: Reusing the exact same code for a second activation MUST be rejected (409, already_used)
    // -------------------------------------------------------------------------
    const secondRedeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'marketplace-app', code: issuedCode }),
    });
    assert.equal(secondRedeemRes.status, 409, 'Second activation with same code MUST be rejected');
    const secondRedeemJson = await secondRedeemRes.json();
    assert.equal(secondRedeemJson.granted, false);
    assert.equal(secondRedeemJson.errorCode, 'already_used');
    assert.ok(secondRedeemJson.error.toLowerCase().includes('sudah digunakan'), 'Must report code already used specifically');

    console.log('✅ All Private Demo Access Bugfix E2E checks passed (DEMO027 full flow verified)!');
  } finally {
    server.close();
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runBugfixE2ETests().catch((err) => {
  console.error('❌ Private Demo Access Bugfix E2E test failed:', err);
  process.exit(1);
});
