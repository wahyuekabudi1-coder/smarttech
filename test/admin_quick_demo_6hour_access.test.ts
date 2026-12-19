import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'owner@smarttech.id';
process.env.ADMIN_PASSWORD = 'TestSuperAdminPassword!2026';
process.env.SESSION_SECRET = 'test-session-secret-smarttech-quick-demo-6h-2026';
process.env.DEMO_SESSION_SECRET = 'test-demo-session-secret-smarttech-6h-2026';

import { app, adminStore } from '../server.ts';
import {
  QUICK_DEMO_ACCESS_DURATION_HOURS,
  QUICK_DEMO_SESSION_TTL_MS,
  ALL_DEMO_CATEGORIES_SLUG,
  issueDemoAccessSession,
  verifyDemoAccessToken,
  verifyDemoAccessTokenWithStatus,
} from '../src/server/demoAccessAuth.ts';

const STORE_FILE = path.join(process.cwd(), 'data', 'admin_store.json');
let originalStoreBackup: string | null = null;
let server: http.Server;
let baseUrl = '';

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
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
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

test('All 13 Mandatory Scenarios — Admin Quick Demo Code (No PIN, Unbound, 6-Hour Cross-Category, Strict Expiry & Request Demo Flow)', async () => {
  const adminJar: Record<string, string> = {};
  const customerJar: Record<string, string> = {};

  // =========================================================================
  // SCENARIO 2: Unauthorized email cannot verify or generate a code
  // =========================================================================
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
  const unauthVerifyJson = await unauthVerify.json();
  assert.equal(unauthVerifyJson.success, false);

  const unauthGenerate = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechTest',
    },
    body: JSON.stringify({}),
  });
  assert.equal(unauthGenerate.status, 401, 'Unauthenticated generate request must be rejected with 401');

  // =========================================================================
  // SCENARIO 1: Registered Admin can verify & generate a DEMOSDI### code WITHOUT an additional PIN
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
  assert.equal(adminVerify.status, 200, 'Registered Admin email + password must verify without any PIN');
  const adminVerifyJson = await adminVerify.json();
  assert.equal(adminVerifyJson.success, true);
  assert.equal(adminVerifyJson.verified, true);
  assert.equal(adminVerifyJson.session.email, 'owner@smarttech.id');

  const adminCookies = extractCookies(adminVerify);
  assert.ok(adminCookies['st_admin_session'], 'Admin verification must issue HttpOnly st_admin_session');
  assert.equal(
    adminCookies['st_demo_access'],
    undefined,
    'Admin login MUST NOT issue a customer demo session cookie'
  );
  Object.assign(adminJar, adminCookies);

  // Check session endpoint confirms Admin session immediately
  const sessionCheckRes = await fetch(`${baseUrl}/api/owner-demo-codes/session`, {
    headers: { Cookie: cookieHeader(adminJar) },
  });
  const sessionCheckJson = await sessionCheckRes.json();
  assert.equal(sessionCheckRes.status, 200);
  assert.equal(sessionCheckJson.verified, true);

  // Admin generates a quick code with ZERO category & ZERO mandatory prospect form & ZERO PIN
  const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechTest',
      Cookie: cookieHeader(adminJar),
    },
    body: JSON.stringify({}),
  });
  assert.equal(genRes.status, 201, 'Admin must generate quick code immediately without PIN or category');
  const genCookies = extractCookies(genRes);
  assert.equal(
    genCookies['st_demo_access'],
    undefined,
    'Generating a demo code MUST NOT auto-grant customer demo access'
  );
  const genJson = await genRes.json();
  assert.equal(genJson.success, true);
  const generatedCode: string = genJson.data.code;
  assert.match(generatedCode, /^DEMOSDI\d{3}$/, 'Code must keep format DEMOSDI###');
  assert.equal(genJson.data.demoCategory, undefined, 'Quick code must NOT be bound to a specific demo category');

  // Strict separation: Admin session alone MUST NOT unlock any customer demo!
  const adminOpensHotel = await fetch(`${baseUrl}/api/demo-access/verify?slug=hotel-resort`, {
    headers: { Cookie: cookieHeader(adminJar) },
  });
  const adminOpensHotelJson = await adminOpensHotel.json();
  assert.equal(
    adminOpensHotelJson.granted,
    false,
    'Admin session MUST NOT automatically unlock customer demos'
  );

  // =========================================================================
  // SCENARIO 3: Customer activates code on Hotel demo (`hotel-resort`)
  // =========================================================================
  const redeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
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
  assert.equal(redeemRes.status, 200, 'Valid DEMOSDI### code must activate Hotel demo');
  const redeemCookies = extractCookies(redeemRes);
  assert.ok(redeemCookies['st_demo_access'], 'Redeem must issue HttpOnly st_demo_access cookie');
  const setCookieHeader = redeemRes.headers.get('set-cookie') || '';
  assert.match(setCookieHeader, /HttpOnly/i, 'Customer demo session cookie must be HttpOnly');
  Object.assign(customerJar, redeemCookies);

  const redeemJson = await redeemRes.json();
  assert.equal(redeemJson.success, true);
  assert.equal(redeemJson.granted, true);
  assert.equal(redeemJson.grant.allCategories, true);
  assert.equal(redeemJson.grant.durationHours, QUICK_DEMO_ACCESS_DURATION_HOURS);

  const startedMs = Date.parse(redeemJson.grant.grantedAt);
  const initialExpiresMs = Date.parse(redeemJson.grant.expiresAt);
  assert.equal(
    initialExpiresMs - startedMs,
    QUICK_DEMO_SESSION_TTL_MS,
    'Session duration must be EXACTLY 6 hours (21,600,000 ms)'
  );

  // Verify Hotel demo content API succeeds
  const hotelContent = await fetch(`${baseUrl}/api/demo-access/content/hotel-resort`, {
    headers: { Cookie: cookieHeader(customerJar) },
  });
  assert.equal(hotelContent.status, 200, 'Hotel demo content API must succeed with active session');

  // =========================================================================
  // SCENARIO 4: Same session navigates to Travel demo (`travel-agency`) without re-entering code
  // =========================================================================
  const travelVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=travel-agency`, {
    headers: { Cookie: cookieHeader(customerJar) },
  });
  const travelVerifyJson = await travelVerify.json();
  assert.equal(travelVerify.status, 200);
  assert.equal(travelVerifyJson.granted, true, 'Same 6-hour session must unlock Travel demo');
  assert.equal(travelVerifyJson.grant.allCategories, true);

  const travelContent = await fetch(`${baseUrl}/api/demo-access/content/travel-agency`, {
    headers: { Cookie: cookieHeader(customerJar) },
  });
  assert.equal(travelContent.status, 200, 'Travel demo content API must succeed with same session');

  // =========================================================================
  // SCENARIO 5: Same session navigates to Automotive demo (`bengkel`) without re-entering code
  // =========================================================================
  const autoVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=bengkel`, {
    headers: { Cookie: cookieHeader(customerJar) },
  });
  const autoVerifyJson = await autoVerify.json();
  assert.equal(autoVerify.status, 200);
  assert.equal(autoVerifyJson.granted, true, 'Same 6-hour session must unlock Automotive demo');

  const autoContent = await fetch(`${baseUrl}/api/demo-access/content/bengkel`, {
    headers: { Cookie: cookieHeader(customerJar) },
  });
  assert.equal(autoContent.status, 200, 'Automotive demo content API must succeed with same session');

  // =========================================================================
  // SCENARIO 6: Same session navigates to E-Commerce demo (`toko-baju` & `marketplace-app`)
  // =========================================================================
  for (const ecomSlug of ['toko-baju', 'marketplace-app']) {
    const ecomVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=${ecomSlug}`, {
      headers: { Cookie: cookieHeader(customerJar) },
    });
    const ecomVerifyJson = await ecomVerify.json();
    assert.equal(ecomVerify.status, 200);
    assert.equal(ecomVerifyJson.granted, true, `Same 6-hour session must unlock E-Commerce demo (${ecomSlug})`);

    const ecomContent = await fetch(`${baseUrl}/api/demo-access/content/${ecomSlug}`, {
      headers: { Cookie: cookieHeader(customerJar) },
    });
    assert.equal(ecomContent.status, 200, `E-Commerce content API (${ecomSlug}) must succeed`);
  }

  // =========================================================================
  // SCENARIO 11: Used code CANNOT be redeemed by another customer
  // =========================================================================
  const secondCustomerRedeem = await fetch(`${baseUrl}/api/demo-access/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechDemoGate',
    },
    body: JSON.stringify({
      slug: 'travel-agency',
      code: generatedCode,
    }),
  });
  assert.equal(secondCustomerRedeem.status, 409, 'Used code must be rejected with 409 ALREADY_USED');
  const secondRedeemJson = await secondCustomerRedeem.json();
  assert.equal(secondRedeemJson.granted, false);
  assert.equal(secondRedeemJson.failureReason, 'ALREADY_USED');

  // =========================================================================
  // SCENARIO 7 & 9: Active within 6 hours + closing/reopening browser does NOT reset timer
  // =========================================================================
  const reopenedVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=hotel-resort`, {
    headers: { Cookie: cookieHeader(customerJar) },
  });
  const reopenedJson = await reopenedVerify.json();
  assert.equal(reopenedJson.granted, true);
  assert.equal(
    Date.parse(reopenedJson.grant.expiresAt),
    initialExpiresMs,
    'Reopening browser / re-verifying MUST NOT extend or reset the 6-hour expiresAt timestamp'
  );

  // Authoritative check at +5h 59m (still active)
  const requestId: string = redeemJson.grant.requestId;
  const sessionId: string = redeemJson.grant.sessionId;
  const leadId: string = reopenedJson.leadId;

  const checkAt5h59m = await adminStore.verifyDemoGrantAccessFast({
    requestId,
    canonicalSlug: 'toko-baju',
    expectedSessionId: sessionId,
    expectedLeadId: leadId,
    nowMs: startedMs + QUICK_DEMO_SESSION_TTL_MS - 60_000,
  });
  assert.equal(checkAt5h59m.allowed, true, 'Session must remain active at 5h 59m');
  assert.ok(checkAt5h59m.remainingMs > 0 && checkAt5h59m.remainingMs <= 60_000);

  // Token itself is valid at +5h 59m and expired at +6h 00m 01s
  const rawToken = decodeURIComponent(customerJar['st_demo_access']);
  assert.ok(
    verifyDemoAccessToken(rawToken, startedMs + QUICK_DEMO_SESSION_TTL_MS - 1_000),
    'Signed token must be valid before 6 hours'
  );
  assert.equal(
    verifyDemoAccessToken(rawToken, startedMs + QUICK_DEMO_SESSION_TTL_MS + 1_000),
    null,
    'Signed token must reject after 6 hours'
  );
  assert.equal(
    verifyDemoAccessTokenWithStatus(rawToken, startedMs + QUICK_DEMO_SESSION_TTL_MS + 1_000).status,
    'expired',
    'Token status helper must detect expired signed token'
  );

  // =========================================================================
  // SCENARIO 8, 10 & 12: After 6 hours, ALL protected APIs reject expired session
  //                      and verify returns accessState: 'Expired' (triggers Request Demo form)
  // =========================================================================
  const checkAt6h01s = await adminStore.verifyDemoGrantAccessFast({
    requestId,
    canonicalSlug: 'hotel-resort',
    expectedSessionId: sessionId,
    expectedLeadId: leadId,
    nowMs: startedMs + QUICK_DEMO_SESSION_TTL_MS + 1_000,
  });
  assert.equal(checkAt6h01s.allowed, false, 'Backend must reject session after 6 hours');
  assert.equal(checkAt6h01s.accessStatus, 'Expired');

  // Simulate wall-clock passage past 6 hours on persisted grant + session + signed token
  const expiredAtIso = new Date(Date.now() - 5_000).toISOString();
  const storedReg = adminStore.getDemoRegistrationById(requestId)!;
  storedReg.demoAccessStartedAt = new Date(Date.now() - QUICK_DEMO_SESSION_TTL_MS - 5_000).toISOString();
  storedReg.grantedAt = storedReg.demoAccessStartedAt;
  storedReg.expiresAt = expiredAtIso;
  const storedSessions = (adminStore as any).data.demoAccessSessions as Array<any>;
  const storedSess = storedSessions.find((s) => s.id === sessionId);
  assert.ok(storedSess, 'Persisted demo session must exist');
  assert.equal(storedSess.demoSlug, ALL_DEMO_CATEGORIES_SLUG, 'Persisted session must use wildcard * slug');
  storedSess.expiresAt = expiredAtIso;

  // Also test an already-expired signed cookie token
  const { token: expiredSignedToken } = issueDemoAccessSession({
    leadId,
    registrationId: requestId,
    demoSlug: ALL_DEMO_CATEGORIES_SLUG,
    allCategories: true,
    sessionId,
    accessPath: 'GENERATED',
    nowMs: Date.now() - QUICK_DEMO_SESSION_TTL_MS - 10_000,
    expiresAtMs: Date.now() - 10_000,
  });
  const expiredCookieJar = { st_demo_access: encodeURIComponent(expiredSignedToken) };

  // Scenario 10: ALL demo content APIs must strictly reject expired session (both DB expiry & token expiry!)
  for (const slug of ['hotel-resort', 'travel-agency', 'bengkel', 'toko-baju']) {
    const expiredApiRes = await fetch(`${baseUrl}/api/demo-access/content/${slug}`, {
      headers: { Cookie: cookieHeader(expiredCookieJar) },
    });
    assert.ok(
      expiredApiRes.status === 401 || expiredApiRes.status === 403,
      `Expired session MUST be rejected on /api/demo-access/content/${slug} (got ${expiredApiRes.status})`
    );
    const expiredApiJson = await expiredApiRes.json();
    assert.equal(expiredApiJson.success, false);
    assert.equal(expiredApiJson.accessState, 'Expired');

    // Also test with original cookie (non-expired token string, DB-expired session) -> MUST ALSO REJECT!
    const dbExpiredApiRes = await fetch(`${baseUrl}/api/demo-access/content/${slug}`, {
      headers: { Cookie: cookieHeader(customerJar) },
    });
    assert.equal(
      dbExpiredApiRes.status,
      403,
      `DB-expired session MUST be rejected on /api/demo-access/content/${slug}`
    );
    const dbExpiredApiJson = await dbExpiredApiRes.json();
    assert.equal(dbExpiredApiJson.accessState, 'Expired');
  }

  // Scenario 12: /api/demo-access/verify returns accessState: 'Expired' so DemoAccessGate mounts Request Demo form
  const verifyExpiredRes = await fetch(`${baseUrl}/api/demo-access/verify?slug=hotel-resort`, {
    headers: { Cookie: cookieHeader(expiredCookieJar) },
  });
  assert.equal(verifyExpiredRes.status, 200);
  const verifyExpiredJson = await verifyExpiredRes.json();
  assert.equal(verifyExpiredJson.granted, false, 'Expired session MUST NOT grant access');
  assert.equal(verifyExpiredJson.accessState, 'Expired');
  assert.equal(verifyExpiredJson.expiredInfo.durationHours, 6);
  assert.equal(verifyExpiredJson.expiredInfo.allCategories, true);

  // =========================================================================
  // SCENARIO 13: Expired customer completes existing Request Demo approval workflow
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
  assert.equal(registerJson.granted, false, 'Request Demo MUST NOT auto-grant access');
  assert.equal(registerJson.approvalStatus, 'Pending Approval');
  const newRequestId: string = registerJson.data?.registrationId || registerJson.data?.requestInfo?.requestId;
  assert.ok(newRequestId, 'Request Demo must return registrationId');

  // Admin reviews & approves Request Demo using existing Admin approval endpoint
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
        approvalNotes: 'Disetujui setelah sesi demo 6 jam berakhir',
      }),
    }
  );
  assert.equal(approveRes.status, 200, 'Admin must be able to approve Request Demo');
  const approveJson = await approveRes.json();
  assert.equal(approveJson.success, true);
  const approvedCode: string =
    approveJson.accessCode || approveJson.data?.accessCode || approveJson.data?.plaintextCode;
  assert.match(approvedCode, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  // Before customer enters the code manually, demo MUST stay locked (Awaiting Redemption)
  const customerRegJar = extractCookies(registerRes);
  const preRedeemVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=hotel-resort`, {
    headers: { Cookie: cookieHeader(customerRegJar) },
  });
  const preRedeemJson = await preRedeemVerify.json();
  assert.equal(preRedeemJson.granted, false, 'Approved Request Demo must remain locked until manual code entry');
  assert.equal(preRedeemJson.accessState, 'Awaiting Redemption');

  // Customer manually enters the new approved code to regain access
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
  assert.equal(redeemApprovedRes.status, 200, 'Customer must regain access after manual entry of approved code');
  const redeemApprovedJson = await redeemApprovedRes.json();
  assert.equal(redeemApprovedJson.granted, true);
  assert.equal(redeemApprovedJson.accessPath, 'REQUEST_APPROVED');
});
