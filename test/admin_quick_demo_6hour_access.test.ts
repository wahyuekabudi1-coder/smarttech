import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'owner@smarttech.id';
process.env.ADMIN_PASSWORD = 'TestSuperAdminPassword!2026';
process.env.SESSION_SECRET = 'test-session-secret-smarttech-quick-demo-6h-2026';
process.env.DEMO_SESSION_SECRET = 'test-demo-session-secret-smarttech-6h-2026';

import {
  QUICK_DEMO_ACCESS_DURATION_HOURS,
  QUICK_DEMO_SESSION_TTL_MS,
  issueDemoAccessSession,
  verifyDemoAccessToken,
  verifyDemoAccessTokenWithStatus,
  hasDemoSlugAccess,
  getGrantRefForSlug,
} from '../src/server/demoAccessAuth.ts';

const STORE_FILE = path.join(
  process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.join(process.cwd(), 'data'),
  'admin_store.json'
);
let originalStoreBackup: string | null = null;
let server: http.Server;
let baseUrl = '';
let adminStore: any;

function extractCookies(res: Response): Record<string, string> {
  const jar: Record<string, string> = {};
  const setCookies =
    typeof (res.headers as any).getSetCookie === 'function'
      ? ((res.headers as any).getSetCookie() as string[])
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')!]
        : [];
  for (const raw of setCookies) {
    const first = raw.split(';')[0];
    const eqIdx = first.indexOf('=');
    if (eqIdx > 0) {
      jar[first.slice(0, eqIdx).trim()] = first.slice(eqIdx + 1).trim();
    }
  }
  return jar;
}

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

before(async () => {
  if (fs.existsSync(STORE_FILE)) {
    originalStoreBackup = fs.readFileSync(STORE_FILE, 'utf-8');
  }
  const mod = await import('../server.ts');
  adminStore = mod.adminStore;
  await new Promise<void>((resolve) => {
    server = mod.app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  if (originalStoreBackup !== null) {
    fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf-8');
  }
});

test('All 10 Mandatory Scenarios — Same DEMOSDI### Code, 6-Hour Fixed Validity, Separate Per-Category Redeem (No Wildcard *), Strict Expiry & Request Demo', async () => {
  const adminJar: Record<string, string> = {};
  const customerJar: Record<string, string> = {};

  // Security baseline: Unauthorized email cannot verify or generate
  const unauthVerify = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechTest',
    },
    body: JSON.stringify({
      email: 'random.outsider@example.com',
      password: 'WrongPassword123!',
    }),
  });
  assert.equal(unauthVerify.status, 401, 'Unauthorized email must be rejected with 401');

  // =========================================================================
  // SCENARIO 1: Admin generates DEMOSDI### code without PIN, valid for 6 hours
  // =========================================================================
  const adminVerify = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechTest',
    },
    body: JSON.stringify({
      email: 'owner@smarttech.id',
      password: 'TestSuperAdminPassword!2026',
    }),
  });
  assert.equal(adminVerify.status, 200, 'Registered Admin email + password must verify without PIN');
  const adminCookies = extractCookies(adminVerify);
  assert.ok(adminCookies['st_admin_session'], 'Admin login must set HttpOnly st_admin_session');
  assert.equal(adminCookies['st_demo_access'], undefined, 'Admin login must NEVER set customer demo cookie');
  Object.assign(adminJar, adminCookies);

  const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechTest',
      Cookie: cookieHeader(adminJar),
    },
    body: JSON.stringify({}),
  });
  assert.equal(genRes.status, 201, 'Admin must generate code immediately without PIN or category');
  const genJson = await genRes.json();
  const generatedCode: string = genJson.data.code;
  assert.match(generatedCode, /^DEMOSDI\d{3}$/, 'Code must keep format DEMOSDI###');
  assert.equal(genJson.data.status, 'ACTIVE');
  assert.equal(genJson.data.demoCategory, undefined, 'Code must not be bound to a single category');

  const codeCreatedMs = Date.parse(genJson.data.createdAt);
  const codeExpiresMs = Date.parse(genJson.data.expiresAt);
  assert.equal(
    codeExpiresMs - codeCreatedMs,
    QUICK_DEMO_SESSION_TTL_MS,
    'Code validity must be strictly 6 hours (21,600,000 ms) from Admin creation'
  );

  // Admin session alone MUST NOT unlock any customer demo
  const adminOpensHotel = await fetch(`${baseUrl}/api/demo-access/verify?slug=hotel-resort`, {
    headers: { Cookie: cookieHeader(adminJar) },
  });
  assert.equal((await adminOpensHotel.json()).granted, false);

  // Wildcard '*' token issuance must be strictly forbidden
  assert.throws(
    () =>
      issueDemoAccessSession({
        leadId: 'LD-TEST',
        registrationId: 'DREQ-TEST',
        demoSlug: '*',
        accessPath: 'GENERATED',
      }),
    /Wildcard demo sessions are strictly forbidden/
  );

  // Even a legacy/tampered signed cookie containing wildcard '*' MUST be stripped and rejected
  const legacyWildcardPayload = {
    sid: 'legacy-wild-sid',
    leadId: 'LD-LEGACY',
    registrationId: 'DREQ-LEGACY',
    allowedSlugs: ['*'],
    grants: [{ demoSlug: '*', requestId: 'DREQ-LEGACY', sessionId: 'legacy-wild-sid', allCategories: true }],
    iat: Date.now(),
    exp: Date.now() + 3600_000,
  };
  const legacyEncoded = Buffer.from(JSON.stringify(legacyWildcardPayload), 'utf8').toString('base64url');
  const legacySig = crypto
    .createHmac('sha256', process.env.DEMO_SESSION_SECRET!)
    .update(legacyEncoded)
    .digest('base64url');
  const legacyWildcardToken = `${legacyEncoded}.${legacySig}`;
  const parsedLegacy = verifyDemoAccessToken(legacyWildcardToken);
  assert.equal(hasDemoSlugAccess(parsedLegacy, 'hotel-resort'), false, 'Legacy wildcard token must NEVER grant access');
  assert.equal(getGrantRefForSlug(parsedLegacy, 'hotel-resort'), null, 'Legacy wildcard grant must be stripped');

  // =========================================================================
  // SCENARIO 2 & 3: Redeem Hotel succeeds & Hotel access succeeds
  // =========================================================================
  const redeemHotelRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechDemoGate',
    },
    body: JSON.stringify({
      slug: 'hotel-resort',
      code: generatedCode,
    }),
  });
  assert.equal(redeemHotelRes.status, 200, 'Redeem Hotel with DEMOSDI### must succeed');
  Object.assign(customerJar, extractCookies(redeemHotelRes));
  assert.ok(customerJar['st_demo_access'], 'Redeem must issue st_demo_access cookie');
  const redeemHotelJson = await redeemHotelRes.json();
  assert.equal(redeemHotelJson.granted, true);
  assert.equal(redeemHotelJson.grant.durationHours, QUICK_DEMO_ACCESS_DURATION_HOURS);
  assert.equal(
    Date.parse(redeemHotelJson.grant.expiresAt),
    codeExpiresMs,
    'Hotel session expiry must match exact 6-hour code expiration'
  );

  // Verify code remains ACTIVE in store (NOT consumed / NOT marked USED!)
  const storedCodeAfterHotel = (adminStore as any).data.ownerDemoCodes.find(
    (c: any) => c.code === generatedCode
  );
  assert.equal(storedCodeAfterHotel.status, 'ACTIVE', 'Code MUST stay ACTIVE after first category redeem');

  // Access Hotel verify + content API -> ALLOWED
  const hotelVerifyRes = await fetch(`${baseUrl}/api/demo-access/verify?slug=hotel-resort`, {
    headers: { Cookie: cookieHeader(customerJar) },
  });
  assert.equal((await hotelVerifyRes.json()).granted, true, 'Hotel verify must be granted');
  const hotelContentRes = await fetch(`${baseUrl}/api/demo-access/content/hotel-resort`, {
    headers: { Cookie: cookieHeader(customerJar) },
  });
  assert.equal(hotelContentRes.status, 200, 'Hotel content API must return 200');

  // =========================================================================
  // SCENARIO 7: Opening ANY other category WITHOUT redeeming MUST BE DENIED!
  // =========================================================================
  for (const unredeemedSlug of ['travel-agency', 'bengkel', 'toko-baju', 'marketplace-app']) {
    const deniedVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=${unredeemedSlug}`, {
      headers: { Cookie: cookieHeader(customerJar) },
    });
    const deniedVerifyJson = await deniedVerify.json();
    assert.equal(
      deniedVerifyJson.granted,
      false,
      `Unredeemed category (${unredeemedSlug}) MUST NOT be auto-unlocked by Hotel session`
    );

    const deniedContent = await fetch(`${baseUrl}/api/demo-access/content/${unredeemedSlug}`, {
      headers: { Cookie: cookieHeader(customerJar) },
    });
    assert.equal(
      deniedContent.status,
      401,
      `Direct API access to unredeemed category (${unredeemedSlug}) must be rejected with 401`
    );
  }

  // =========================================================================
  // SCENARIO 4: Redeem SAME code for Travel (`travel-agency`) succeeds
  // =========================================================================
  const redeemTravelRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechDemoGate',
      Cookie: cookieHeader(customerJar),
    },
    body: JSON.stringify({
      slug: 'travel-agency',
      code: generatedCode,
    }),
  });
  assert.equal(redeemTravelRes.status, 200, 'Same code must redeem successfully for Travel');
  Object.assign(customerJar, extractCookies(redeemTravelRes));
  const redeemTravelJson = await redeemTravelRes.json();
  assert.equal(redeemTravelJson.granted, true);
  assert.equal(
    Date.parse(redeemTravelJson.grant.expiresAt),
    codeExpiresMs,
    'Redeeming Travel MUST NOT extend expiry beyond original 6-hour code expiration'
  );

  // Travel AND Hotel work; Automotive & E-Commerce still DENIED
  assert.equal(
    (await fetch(`${baseUrl}/api/demo-access/content/travel-agency`, { headers: { Cookie: cookieHeader(customerJar) } })).status,
    200
  );
  assert.equal(
    (await fetch(`${baseUrl}/api/demo-access/content/hotel-resort`, { headers: { Cookie: cookieHeader(customerJar) } })).status,
    200
  );
  assert.equal(
    (await fetch(`${baseUrl}/api/demo-access/content/bengkel`, { headers: { Cookie: cookieHeader(customerJar) } })).status,
    401,
    'Automotive must remain locked until redeemed separately'
  );

  // =========================================================================
  // SCENARIO 5: Redeem SAME code for Automotive (`bengkel`) succeeds
  // =========================================================================
  const redeemAutoRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechDemoGate',
      Cookie: cookieHeader(customerJar),
    },
    body: JSON.stringify({
      slug: 'bengkel',
      code: generatedCode,
    }),
  });
  assert.equal(redeemAutoRes.status, 200, 'Same code must redeem successfully for Automotive');
  Object.assign(customerJar, extractCookies(redeemAutoRes));
  const redeemAutoJson = await redeemAutoRes.json();
  assert.equal(
    Date.parse(redeemAutoJson.grant.expiresAt),
    codeExpiresMs,
    'Redeeming Automotive MUST NOT extend expiry'
  );
  assert.equal(
    (await fetch(`${baseUrl}/api/demo-access/content/bengkel`, { headers: { Cookie: cookieHeader(customerJar) } })).status,
    200
  );
  assert.equal(
    (await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, { headers: { Cookie: cookieHeader(customerJar) } })).status,
    401,
    'E-Commerce must remain locked until redeemed separately'
  );

  // =========================================================================
  // SCENARIO 6: Redeem SAME code for E-Commerce (`toko-baju`) succeeds
  // =========================================================================
  const redeemEcomRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechDemoGate',
      Cookie: cookieHeader(customerJar),
    },
    body: JSON.stringify({
      slug: 'toko-baju',
      code: generatedCode,
    }),
  });
  assert.equal(redeemEcomRes.status, 200, 'Same code must redeem successfully for E-Commerce');
  Object.assign(customerJar, extractCookies(redeemEcomRes));
  const redeemEcomJson = await redeemEcomRes.json();
  assert.equal(
    Date.parse(redeemEcomJson.grant.expiresAt),
    codeExpiresMs,
    'Redeeming E-Commerce MUST NOT extend expiry'
  );
  assert.equal(
    (await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, { headers: { Cookie: cookieHeader(customerJar) } })).status,
    200
  );
  // Another E-Commerce demo slug (`marketplace-app`) not yet redeemed MUST still be locked!
  assert.equal(
    (await fetch(`${baseUrl}/api/demo-access/content/marketplace-app`, { headers: { Cookie: cookieHeader(customerJar) } })).status,
    401,
    'Unredeemed marketplace-app must remain locked'
  );

  // =========================================================================
  // SCENARIO 8: Re-redeeming later NEVER extends code expiry
  // =========================================================================
  const twoHoursLaterMs = codeCreatedMs + 2 * 60 * 60 * 1000;
  const laterRedeem = await adminStore.redeemOwnerDemoCode({
    code: generatedCode,
    canonicalSlug: 'marketplace-app',
    nowMs: twoHoursLaterMs,
  });
  assert.equal(laterRedeem.success, true, 'Redeem at +2h must still succeed');
  assert.equal(
    Date.parse(laterRedeem.session.expiresAt),
    codeExpiresMs,
    'Redeem at +2h MUST NOT extend expiry past original createdAt + 6h'
  );
  assert.equal(
    Date.parse(storedCodeAfterHotel.expiresAt),
    codeExpiresMs,
    'Stored code expiresAt must remain immutable'
  );

  // Verify signed token expires strictly at codeExpiresMs
  const rawToken = decodeURIComponent(customerJar['st_demo_access']);
  assert.ok(verifyDemoAccessToken(rawToken, codeExpiresMs - 1_000), 'Token valid before 6h');
  assert.equal(verifyDemoAccessToken(rawToken, codeExpiresMs + 1_000), null, 'Token invalid after 6h');
  assert.equal(verifyDemoAccessTokenWithStatus(rawToken, codeExpiresMs + 1_000).status, 'expired');

  // =========================================================================
  // SCENARIO 9: After 6 hours, ALL Redeems and ALL active sessions are REJECTED
  // =========================================================================
  const afterSixHoursMs = codeExpiresMs + 1_000;
  const expiredDirectRedeem = await adminStore.redeemOwnerDemoCode({
    code: generatedCode,
    canonicalSlug: 'hotel-resort',
    nowMs: afterSixHoursMs,
  });
  assert.equal(expiredDirectRedeem.success, false, 'Redeem after 6h must fail');
  assert.equal(expiredDirectRedeem.statusCode, 410);
  assert.equal(expiredDirectRedeem.failureReason, 'EXPIRED');

  // Simulate wall-clock expiry on the stored code & sessions and verify live HTTP endpoints reject everything
  const pastIso = new Date(Date.now() - 5_000).toISOString();
  storedCodeAfterHotel.createdAt = new Date(Date.now() - QUICK_DEMO_SESSION_TTL_MS - 5_000).toISOString();
  storedCodeAfterHotel.expiresAt = pastIso;

  // HTTP POST /api/demo-access/redeem after expiry -> 410 EXPIRED + accessState: 'Expired'
  for (const slug of ['hotel-resort', 'travel-agency', 'bengkel', 'toko-baju']) {
    const httpExpiredRedeem = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
      },
      body: JSON.stringify({ slug, code: generatedCode }),
    });
    assert.equal(httpExpiredRedeem.status, 410, `Redeem after 6h on ${slug} must return 410`);
    const expRedeemJson = await httpExpiredRedeem.json();
    assert.equal(expRedeemJson.failureReason, 'EXPIRED');
    assert.equal(expRedeemJson.accessState, 'Expired');

    // Previously unlocked category session must ALSO be rejected now that code expired
    const httpExpiredContent = await fetch(`${baseUrl}/api/demo-access/content/${slug}`, {
      headers: { Cookie: cookieHeader(customerJar) },
    });
    assert.ok(
      httpExpiredContent.status === 401 || httpExpiredContent.status === 403,
      `Active session on ${slug} must be rejected once code expires`
    );
    const expContentJson = await httpExpiredContent.json();
    assert.equal(expContentJson.accessState, 'Expired');

    const httpExpiredVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`, {
      headers: { Cookie: cookieHeader(customerJar) },
    });
    const expVerifyJson = await httpExpiredVerify.json();
    assert.equal(expVerifyJson.granted, false);
    assert.equal(expVerifyJson.accessState, 'Expired');
  }

  // =========================================================================
  // SCENARIO 10: Request Demo workflow after code expiration remains fully intact
  // =========================================================================
  const registerRes = await fetch(`${baseUrl}/api/demo-access/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechDemoGate',
    },
    body: JSON.stringify({
      slug: 'hotel-resort',
      fullName: 'Budi Santoso',
      email: 'budi.santoso.expired@resortnusantara.co.id',
      whatsapp: '081234567890',
      businessName: 'Resort Nusantara Bali',
      businessCategory: 'Hotel & Resort',
      selectedService: 'Website Development',
      consent: true,
    }),
  });
  assert.equal(registerRes.status, 201, 'Expired customer must be able to submit Request Demo');
  const registerJson = await registerRes.json();
  assert.equal(registerJson.success, true);
  assert.equal(registerJson.granted, false, 'Request Demo must NOT auto-grant access');
  assert.equal(registerJson.approvalStatus, 'Pending Approval');
  const newRequestId: string = registerJson.data?.registrationId || registerJson.data?.requestInfo?.requestId;
  assert.ok(newRequestId);

  const approveRes = await fetch(
    `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(newRequestId)}/approve`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechAdmin',
        Cookie: cookieHeader(adminJar),
      },
      body: JSON.stringify({
        approvalNotes: 'Disetujui setelah kode demo 6 jam berakhir',
      }),
    }
  );
  assert.equal(approveRes.status, 200, 'Admin approval must succeed');
  const approveJson = await approveRes.json();
  const approvedCode: string =
    approveJson.accessCode || approveJson.data?.accessCode || approveJson.data?.plaintextCode;
  assert.match(approvedCode, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  const redeemApprovedRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechDemoGate',
    },
    body: JSON.stringify({
      slug: 'hotel-resort',
      code: approvedCode,
    }),
  });
  assert.equal(redeemApprovedRes.status, 200, 'Customer regains access with Admin-approved code');
  const redeemApprovedJson = await redeemApprovedRes.json();
  assert.equal(redeemApprovedJson.granted, true);
  assert.equal(redeemApprovedJson.accessPath, 'REQUEST_APPROVED');
});
