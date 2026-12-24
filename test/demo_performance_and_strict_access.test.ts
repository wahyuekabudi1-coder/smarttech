import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.POSTGRES_PRISMA_URL;

const ROOT = process.cwd();
const TEST_ADMIN_EMAIL = 'owner.strict.qa@smarttech.id';
const TEST_ADMIN_PASSWORD = 'StrictQaAdminPassword!2026';
process.env.ADMIN_EMAIL = TEST_ADMIN_EMAIL;
process.env.ADMIN_PASSWORD = TEST_ADMIN_PASSWORD;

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
  console.log('Running Demo Performance Optimization & Strict Access Control Test Suite...');

  // --------------------------------------------------------------------------
  // 1. Static architecture & route protection checks
  // --------------------------------------------------------------------------
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  assert.ok(
    appSrc.includes("cleanPath.startsWith('/private-demo/')") &&
      appSrc.includes("cleanPath === '/private-demo'") &&
      appSrc.includes("cleanPath === '/elane-boutique'") &&
      appSrc.includes("cleanPath === '/app-demo' || cleanPath.startsWith('/app-demo/')") &&
      appSrc.includes('const DemoAccessGate = React.lazy(') &&
      appSrc.includes('const AdminLayout = React.lazy(') &&
      appSrc.includes('const DashboardView = React.lazy(') &&
      appSrc.includes('prefetchDemoBundle'),
    'App.tsx must protect /demo/*, /private-demo/*, /elane-boutique/*, /app-demo/* with DemoAccessGate and lazy-load Admin + Demo chunks'
  );

  const gateSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/public/DemoAccessGate.tsx'),
    'utf-8'
  );
  assert.ok(
    gateSrc.includes('Private Demo Access') &&
      gateSrc.includes('Masukkan kode akses demo yang diberikan oleh tim SmartTech.') &&
      gateSrc.includes('Verifikasi & Masuk Demo') &&
      gateSrc.includes('/api/demo-access/logout') &&
      gateSrc.includes('demoPreviewMetadataCache') &&
      !gateSrc.includes('localStorage'),
    'DemoAccessGate must provide lightweight Private Demo Access UI, in-memory cache, logout, and zero localStorage usage'
  );

  const dbSrc = fs.readFileSync(path.join(ROOT, 'src/server/db.ts'), 'utf-8');
  assert.ok(
    dbSrc.includes('demo_access_audit_logs') &&
      dbSrc.includes('idx_demo_requests_id_slug') &&
      dbSrc.includes('idx_demo_codes_slug_status_exp') &&
      dbSrc.includes('idx_demo_sessions_id_status_exp') &&
      dbSrc.includes('idx_owner_demo_codes_code_status') &&
      dbSrc.includes('ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ') &&
      !dbSrc.includes('DROP TABLE'),
    'db.ts must include composite performance indexes, audit log table, and non-destructive expires_at column'
  );

  const demoViewSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/demo/DemoWebsiteView.tsx'),
    'utf-8'
  );
  assert.ok(
    demoViewSrc.includes('loadDemoFullProfile') &&
      demoViewSrc.includes("import('./shared/checkout/DemoCheckoutFlow')") &&
      demoViewSrc.includes("import('./shared/checkout/TransactionHistory')"),
    'DemoWebsiteView must dynamically load demo profile chunks and lazy-load Checkout/History flows'
  );

  console.log('✓ Test 1 Passed: Static route guarding, code splitting, and PostgreSQL index checks verified.');

  // --------------------------------------------------------------------------
  // Boot live Express server with isolated test PIN & clean store snapshot
  // --------------------------------------------------------------------------
  const storePath = path.join(
    process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.join(ROOT, 'data'),
    'admin_store.json'
  );
  const originalStoreRaw = fs.existsSync(storePath) ? fs.readFileSync(storePath, 'utf-8') : null;
  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken, ADMIN_SESSION_COOKIE_NAME } = await import('../src/server/adminAuth.ts');

  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const validAdminEmail = TEST_ADMIN_EMAIL;
  const originHeaders = {
    Origin: baseUrl,
    'Content-Type': 'application/json',
    'X-Requested-With': 'SmartTechStrictTest',
  };

  try {
    // ------------------------------------------------------------------------
    // 2. Unauthenticated access to /verify and /content/:slug MUST be blocked
    // ------------------------------------------------------------------------
    const unauthVerify = await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`);
    assert.equal(unauthVerify.status, 200);
    const unauthVerifyJson = await unauthVerify.json();
    assert.equal(unauthVerifyJson.granted, false, 'Unauthenticated /verify must return granted: false');
    assert.equal(unauthVerifyJson.grant, undefined, 'Unauthenticated /verify must never leak grant data');

    // Direct API bypass attempt with query tampering (?code=...&approved=true&requestId=...)
    const unauthContent = await fetch(
      `${baseUrl}/api/demo-access/content/toko-baju?code=DEMO%20SDI%20999&approved=true&requestId=DREQ-FAKE`
    );
    assert.equal(unauthContent.status, 401, 'Direct /content/:slug without session must return 401');

    // Protected mobile app & boutique demos must also be blocked without session
    const unauthBoutique = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`);
    assert.equal(unauthBoutique.status, 401, 'Unauthenticated fashion-boutique content must return 401');
    const unauthTumpang = await fetch(`${baseUrl}/api/demo-access/content/tumpanggo`);
    assert.equal(unauthTumpang.status, 401, 'Unauthenticated tumpanggo content must return 401');
    const unauthMarketplace = await fetch(`${baseUrl}/api/demo-access/content/marketplace-app`);
    assert.equal(unauthMarketplace.status, 401, 'Unauthenticated marketplace-app content must return 401');

    console.log('✓ Test 2 Passed: Unauthenticated & URL-tampered access blocked on all demo endpoints.');

    // ------------------------------------------------------------------------
    // 3. Authenticate Free Secure Demo Code Generator (Admin Email + PIN)
    // ------------------------------------------------------------------------
    const adminToken = issueAdminToken({
      email: validAdminEmail,
      name: 'Smart Tech Owner QA',
      role: 'SUPER_ADMIN',
    });
    const adminAuthHeaders = {
      ...originHeaders,
      Authorization: `Bearer ${adminToken}`,
    };
    assert.ok(adminToken, 'Admin session token must be issued');

    const genVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        email: validAdminEmail,
        password: TEST_ADMIN_PASSWORD,
      }),
    });
    assert.equal(genVerifyRes.status, 200, 'Generator Admin email+password verify should succeed');
    const genSessionCookie = extractCookieValue(
      getSetCookies(genVerifyRes),
      ADMIN_SESSION_COOKIE_NAME
    );
    assert.ok(genSessionCookie, 'Admin HttpOnly session cookie must be issued');

    // Generate 3 DEMOSDI### codes for testing
    const generateCode = async (demoCategory: string, tag: string): Promise<string> => {
      const r = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: {
          ...originHeaders,
          Cookie: `${ADMIN_SESSION_COOKIE_NAME}=${genSessionCookie}`,
        },
        body: JSON.stringify({
          customerName: `Strict Customer ${tag}`,
          customerEmail: `strict.${tag}@example.com`,
          customerWhatsapp: `0812345600${tag.length}9`,
          customerBusiness: `PT Strict ${tag}`,
          demoCategory,
          expiresInDays: 7,
        }),
      });
      assert.equal(r.status, 201);
      const j = await r.json();
      assert.match(j.data.code, /^DEMOSDI\d{3}$/);
      return j.data.code as string;
    };

    const codeInline = await generateCode('retail-ecommerce', 'inline');
    const codeExpired = await generateCode('retail-ecommerce', 'expired');
    const codeRace = await generateCode('mobile-super-app', 'race');

    // ------------------------------------------------------------------------
    // 4. Path 1 (GENERATED): Valid DEMO SDI XXX with inline customerInfo
    // ------------------------------------------------------------------------
    const inlineRedeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'toko-baju',
        code: codeInline,
        customerInfo: {
          fullName: 'Rina Wijaya',
          email: 'rina.strict@example.com',
          whatsapp: '081234567891',
          businessName: 'PT Busana Nusantara',
          businessCategory: 'Fashion & Retail',
          selectedService: 'Website Development',
        },
      }),
    });
    assert.equal(inlineRedeemRes.status, 200, 'Valid DEMO SDI XXX with inline customerInfo must succeed');
    const inlineRedeemJson = await inlineRedeemRes.json();
    assert.equal(inlineRedeemJson.granted, true);
    assert.equal(inlineRedeemJson.accessPath, 'GENERATED');
    const inlineDemoCookie = extractCookieValue(getSetCookies(inlineRedeemRes), 'st_demo_access');
    assert.ok(inlineDemoCookie, 'HttpOnly st_demo_access cookie must be issued on redeem');
    const inlineRequestId = inlineRedeemJson.grant.requestId as string;

    // Verify fast single-call /verify and protected /content/:slug both succeed for Customer A
    const verifyA = await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`, {
      headers: { Cookie: `st_demo_access=${inlineDemoCookie}` },
    });
    assert.equal(verifyA.status, 200);
    const verifyAJson = await verifyA.json();
    assert.equal(verifyAJson.granted, true);
    assert.ok(verifyAJson.serverTimeUtc);

    const contentA = await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
      headers: { Cookie: `st_demo_access=${inlineDemoCookie}` },
    });
    assert.equal(contentA.status, 200);

    // ------------------------------------------------------------------------
    // 5. Path 1: Active Quick DEMOSDI### allows re-redeem on redeemed category,
    //    while ANY unredeemed category remains strictly denied (401)
    // ------------------------------------------------------------------------
    const reuseRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'toko-baju',
        code: codeInline,
        customerInfo: {
          fullName: 'Pengguna Kedua',
          email: 'second.user@example.com',
          whatsapp: '081299988877',
          businessName: 'CV Dua',
        },
      }),
    });
    assert.equal(reuseRes.status, 200, 'Active Quick DEMOSDI### re-redeem on toko-baju must return 200');
    const otherCatWithoutRedeem = await fetch(`${baseUrl}/api/demo-access/content/marketplace-app`, {
      headers: { Cookie: `st_demo_access=${inlineDemoCookie}` },
    });
    assert.equal(
      otherCatWithoutRedeem.status,
      401,
      'Unredeemed category must remain blocked even with active Quick Demo session'
    );

    // ------------------------------------------------------------------------
    // 6. Path 1: Expired DEMO SDI XXX MUST fail (410 expired)
    // ------------------------------------------------------------------------
    const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const expiredSet = adminStore.setOwnerDemoCodeExpiration(codeExpired, pastIso);
    assert.equal(expiredSet, true);

    const expiredRedeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'toko-baju',
        code: codeExpired,
        customerInfo: {
          fullName: 'Expired Tester',
          email: 'expired.tester@example.com',
          whatsapp: '081277766655',
          businessName: 'PT Kedaluwarsa',
        },
      }),
    });
    assert.equal(expiredRedeemRes.status, 410, 'Expired DEMO SDI XXX must return 410');
    const expiredRedeemJson = await expiredRedeemRes.json();
    assert.equal(expiredRedeemJson.errorCode, 'expired');

    // ------------------------------------------------------------------------
    // 7. Path 1: Concurrency race test (2 customers redeem same DEMO SDI XXX)
    // ------------------------------------------------------------------------
    const [race1, race2] = await Promise.all([
      fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({
          slug: 'tumpanggo',
          code: codeRace,
          customerInfo: {
            fullName: 'Race Customer 1',
            email: 'race1@example.com',
            whatsapp: '081211112222',
            businessName: 'PT Race Satu',
          },
        }),
      }),
      fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({
          slug: 'tumpanggo',
          code: codeRace,
          customerInfo: {
            fullName: 'Race Customer 2',
            email: 'race2@example.com',
            whatsapp: '081233334444',
            businessName: 'PT Race Dua',
          },
        }),
      }),
    ]);
    const raceStatuses = [race1.status, race2.status].sort((a, b) => a - b);
    assert.ok(
      raceStatuses.every((s) => s === 200 || s === 409),
      `Concurrent redeem of Quick DEMOSDI### must resolve cleanly to 200/409 without 5xx, got ${JSON.stringify(raceStatuses)}`
    );

    console.log('✓ Test 3-7 Passed: Path 1 (GENERATED) inline identity, per-category guard, expiry 410, and concurrent redeem stability verified.');

    // ------------------------------------------------------------------------
    // 8. Path 2 (REQUEST_APPROVED): Pending Request MUST stay locked until approved
    // ------------------------------------------------------------------------
    const regBRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Dewi Anggraini',
        email: 'dewi.path2@example.com',
        whatsapp: '081355556666',
        businessName: 'Atelier Dewi',
        businessCategory: 'Fashion & Retail',
        selectedService: 'Website Development',
        consent: true,
      }),
    });
    assert.equal(regBRes.status, 201);
    const regBJson = await regBRes.json();
    const requestBId = regBJson.data.registrationId as string;
    const cookieBPending = extractCookieValue(getSetCookies(regBRes), 'st_demo_access');
    assert.ok(cookieBPending);

    // Pending Request MUST NOT access demo
    const verifyBPending = await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
      headers: { Cookie: `st_demo_access=${cookieBPending}` },
    });
    const verifyBPendingJson = await verifyBPending.json();
    assert.equal(verifyBPendingJson.granted, false);
    assert.equal(verifyBPendingJson.accessState, 'Pending Approval');

    const contentBPending = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
      headers: { Cookie: `st_demo_access=${cookieBPending}` },
    });
    assert.equal(contentBPending.status, 403, 'Pending Request Demo must be denied on /content/:slug');

    // Admin approves Request B -> issues ST-XXXX-XXXX-XXXX code
    const approveBRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestBId)}/approve`,
      {
        method: 'POST',
        headers: adminAuthHeaders,
        body: JSON.stringify({ notes: 'Approved for strict access test' }),
      }
    );
    assert.equal(approveBRes.status, 200);
    const approveBJson = await approveBRes.json();
    const stCodeB = (approveBJson.accessCode || approveBJson.data?.accessCode) as string;
    assert.match(stCodeB, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // Customer B attempts to redeem ST code on WRONG demo slug -> MUST fail (403 wrong_demo)
    const wrongSlugRedeem = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'marketplace-app', code: stCodeB }),
    });
    assert.equal(wrongSlugRedeem.status, 403, 'ST code on wrong demo slug must return 403');
    const wrongSlugJson = await wrongSlugRedeem.json();
    assert.equal(wrongSlugJson.errorCode, 'wrong_demo');

    // Customer B redeems ST code on correct demo slug -> MUST succeed
    const redeemBRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { ...originHeaders, Cookie: `st_demo_access=${cookieBPending}` },
      body: JSON.stringify({ slug: 'fashion-boutique', code: stCodeB }),
    });
    assert.equal(redeemBRes.status, 200);
    const redeemBJson = await redeemBRes.json();
    assert.equal(redeemBJson.granted, true);
    assert.equal(redeemBJson.accessPath, 'REQUEST_APPROVED');
    const cookieBGranted = extractCookieValue(getSetCookies(redeemBRes), 'st_demo_access');
    assert.ok(cookieBGranted);

    // Reusing ST code -> MUST fail (409 already_used)
    const reuseStRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: originHeaders,
      body: JSON.stringify({ slug: 'fashion-boutique', code: stCodeB }),
    });
    assert.equal(reuseStRes.status, 409, 'Reusing ST access code must return 409');

    console.log('✓ Test 8 Passed: Path 2 (REQUEST_APPROVED) pending gate, wrong-demo block, redemption, and single-use verified.');

    // ------------------------------------------------------------------------
    // 9. Strict Tenant Isolation (Customer A vs Customer B)
    // ------------------------------------------------------------------------
    // Customer A (granted toko-baju) tries to access Customer B's demo (fashion-boutique)
    const crossDemoRes = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
      headers: { Cookie: `st_demo_access=${inlineDemoCookie}` },
    });
    assert.equal(
      crossDemoRes.status,
      401,
      'Customer A must NOT access Customer B demo slug (fashion-boutique)'
    );

    // Customer A tries URL/query parameter tampering with Customer B's requestId on Customer A's slug
    const tamperReqRes = await fetch(
      `${baseUrl}/api/demo-access/content/toko-baju?requestId=${encodeURIComponent(requestBId)}`,
      {
        headers: { Cookie: `st_demo_access=${inlineDemoCookie}` },
      }
    );
    assert.equal(
      tamperReqRes.status,
      403,
      'Tenant isolation must reject requestId query parameter mismatch with 403'
    );

    // Customer B tries URL/query parameter tampering with Customer A's requestId
    const tamperLeadRes = await fetch(
      `${baseUrl}/api/demo-access/content/fashion-boutique?requestId=${encodeURIComponent(inlineRequestId)}`,
      {
        headers: { Cookie: `st_demo_access=${cookieBGranted}` },
      }
    );
    assert.equal(
      tamperLeadRes.status,
      403,
      'Tenant isolation must reject cross-tenant requestId on Customer B session'
    );

    console.log('✓ Test 9 Passed: Cross-tenant demo & query parameter isolation strictly enforced.');

    // ------------------------------------------------------------------------
    // 10. Admin Revocation MUST immediately block active Customer B session
    // ------------------------------------------------------------------------
    const revokeBRes = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestBId)}/revoke`,
      {
        method: 'POST',
        headers: adminAuthHeaders,
        body: JSON.stringify({ reason: 'Revoked in strict access test' }),
      }
    );
    assert.equal(revokeBRes.status, 200);

    const contentBAfterRevoke = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
      headers: { Cookie: `st_demo_access=${cookieBGranted}` },
    });
    assert.equal(
      contentBAfterRevoke.status,
      403,
      'Revoked session must immediately return 403 on /content/:slug'
    );
    const contentBAfterRevokeJson = await contentBAfterRevoke.json();
    assert.equal(contentBAfterRevokeJson.accessState, 'Revoked');

    console.log('✓ Test 10 Passed: Admin revocation immediately invalidates active demo session.');

    // ------------------------------------------------------------------------
    // 11. Explicit Logout MUST immediately invalidate Customer A session & cookie
    // ------------------------------------------------------------------------
    const logoutARes = await fetch(`${baseUrl}/api/demo-access/logout`, {
      method: 'POST',
      headers: { ...originHeaders, Cookie: `st_demo_access=${inlineDemoCookie}` },
      body: JSON.stringify({ slug: 'toko-baju' }),
    });
    assert.equal(logoutARes.status, 200);
    const logoutCookies = getSetCookies(logoutARes).join('; ');
    assert.ok(
      logoutCookies.includes('st_demo_access=;') || logoutCookies.includes('Max-Age=0'),
      'Logout must clear HttpOnly st_demo_access cookie'
    );

    // Replaying the old Customer A cookie after logout MUST be denied (403)
    const replayAfterLogout = await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
      headers: { Cookie: `st_demo_access=${inlineDemoCookie}` },
    });
    assert.equal(
      replayAfterLogout.status,
      403,
      'Replaying demo session cookie after /logout must be rejected with 403'
    );

    console.log('✓ Test 11 Passed: /api/demo-access/logout immediately revokes session and clears cookie.');

    // ------------------------------------------------------------------------
    // 12. Audit Logging Verification (Zero Secret/PIN Leakage)
    // ------------------------------------------------------------------------
    const auditRes = await fetch(`${baseUrl}/api/admin/demo-access/audit-logs?limit=100`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(auditRes.status, 200);
    const auditJson = await auditRes.json();
    assert.equal(auditJson.success, true);
    const logs = auditJson.data as any[];
    assert.ok(logs.length >= 4, `Expected >= 4 demo access audit logs, got ${logs.length}`);
    assert.ok(
      logs.some((l) => l.accessPath === 'GENERATED' && l.verificationStatus === 'GRANTED'),
      'Audit logs must record GENERATED GRANTED event'
    );
    assert.ok(
      logs.some((l) => l.accessPath === 'REQUEST_APPROVED' && l.verificationStatus === 'GRANTED'),
      'Audit logs must record REQUEST_APPROVED GRANTED event'
    );
    assert.ok(
      logs.some((l) => l.verificationStatus === 'LOGGED_OUT'),
      'Audit logs must record LOGGED_OUT event'
    );
    assert.ok(
      logs.some((l) => l.verificationStatus === 'REVOKED'),
      'Audit logs must record REVOKED event'
    );
    const serializedAudit = JSON.stringify(logs);
    assert.ok(
      !serializedAudit.includes(TEST_ADMIN_PASSWORD),
      'Audit logs must NEVER contain raw admin password'
    );

    console.log('✓ Test 12 Passed: Structured demo access audit logs verified with zero secret leakage.');
    console.log('\nALL DEMO PERFORMANCE & STRICT ACCESS CONTROL TESTS PASSED! (12/12)');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (originalStoreRaw !== null) {
      fs.writeFileSync(storePath, originalStoreRaw, 'utf-8');
    }
  }
}

run().catch((err) => {
  console.error('Demo Performance & Strict Access Control Test Failed:', err);
  process.exit(1);
});
