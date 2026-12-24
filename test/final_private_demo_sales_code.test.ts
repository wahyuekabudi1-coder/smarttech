import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

// True temp-directory isolation BEFORE any server/store import
const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-final-private-demo-'));
process.env.NODE_ENV = 'test';
process.env.SMARTTECH_DATA_DIR = tempDataDir;
process.env.ADMIN_EMAIL = 'owner.final@smarttech.id';
process.env.ADMIN_PASSWORD = 'StrongFinalAdminPassword!2026';
process.env.SESSION_SECRET = 'test-session-secret-final-private-demo-2026';
process.env.DEMO_SESSION_SECRET = 'test-demo-session-secret-final-private-demo-2026';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.POSTGRES_PRISMA_URL;

const ROOT = process.cwd();
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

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
  console.log('Running Final Private Demo Access & Admin Quick Demo Code Suite (Admin Email+Password, RBAC, 7d Request Demo & 6h Quick Demo)...');

  try {
    // Static verification of current UI & route guards (no legacy PIN UI, no client storage, no bypass)
    const gateSrc = fs.readFileSync(path.join(ROOT, 'src/components/public/DemoAccessGate.tsx'), 'utf-8');
    assert.ok(
      gateSrc.includes('Private Demo Access') &&
        gateSrc.includes('Masukkan kode akses demo yang diberikan oleh tim SmartTech.') &&
        gateSrc.includes('Masukkan kode demo') &&
        gateSrc.includes('DEMOSDI482') &&
        gateSrc.includes('ST-XXXX-XXXX-XXXX') &&
        gateSrc.includes('Verifikasi & Masuk Demo') &&
        gateSrc.includes('Kode berhasil diverifikasi.') &&
        gateSrc.includes('Kode tidak valid.') &&
        gateSrc.includes('Kode sudah digunakan.') &&
        gateSrc.includes('Kode kedaluwarsa.') &&
        gateSrc.includes('Kode belum disetujui.') &&
        gateSrc.includes('Kode tidak sesuai dengan kategori demo.'),
      'DemoAccessGate.tsx must contain current Private Demo Access titles, hints, button text, and all 6 status messages'
    );

    const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/public/OwnerQuickDemoModal.tsx'), 'utf-8');
    assert.ok(
      modalSrc.includes('/api/owner-demo-codes/verify') &&
        modalSrc.includes('/api/owner-demo-codes/generate') &&
        modalSrc.includes('quick-demo-admin-email') &&
        modalSrc.includes('quick-demo-admin-password') &&
        modalSrc.includes('Berlaku 6 jam sejak dibuat') &&
        !modalSrc.includes('PIN Rahasia Generator') &&
        !modalSrc.includes('st_demo_gen_session') &&
        !modalSrc.includes('/api/demo-access/redeem') &&
        !modalSrc.includes('window.location') &&
        !modalSrc.includes('localStorage') &&
        !modalSrc.includes('sessionStorage'),
      'OwnerQuickDemoModal.tsx must use Admin Email + Password (zero PIN/st_demo_gen_session/redeem/redirect/client storage)'
    );

    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
    assert.ok(
      appSrc.includes("cleanPath.startsWith('/demo') && cleanPath !== '/demos'") &&
        appSrc.includes("cleanPath.startsWith('/private-demo/')") &&
        appSrc.includes("cleanPath === '/elane-boutique'") &&
        appSrc.includes("cleanPath === '/app-demo' || cleanPath.startsWith('/app-demo/')"),
      'App.tsx must guard all private demo routes behind DemoAccessGate'
    );

    const { app } = await import('../server.ts');
    const { adminStore } = await import('../src/server/adminStore.ts');
    const { issueAdminToken } = await import('../src/server/adminAuth.ts');

    const marketingEmail = 'marketing.final@smarttech.id';
    const marketingPassword = 'MarketingPassword!2026';
    adminStore.createStaffUser(
      {
        name: 'Marketing Final Test',
        email: marketingEmail,
        role: 'MARKETING',
        password: marketingPassword,
        status: 'active',
      },
      'Test Setup'
    );

    const server = await new Promise<import('node:http').Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;
    const originHeaders = {
      Origin: baseUrl,
      'Content-Type': 'application/json',
      'X-Requested-With': 'SmartTechFinalTest',
    };

    try {
      // ----------------------------------------------------------------------
      // RBAC 1: MARKETING role MUST be blocked from Quick Demo verify & generate
      // ----------------------------------------------------------------------
      const marketingVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ email: marketingEmail, password: marketingPassword }),
      });
      assert.equal(marketingVerifyRes.status, 403, 'MARKETING role must receive 403 on /owner-demo-codes/verify');
      const marketingVerifyJson = await marketingVerifyRes.json();
      assert.equal(marketingVerifyJson.code, 'UNAUTHORIZED_ADMIN_EMAIL');
      assert.equal(extractCookieValue(getSetCookies(marketingVerifyRes), 'st_admin_session'), null);
      assert.equal(extractCookieValue(getSetCookies(marketingVerifyRes), 'st_demo_gen_session'), null);

      const marketingToken = issueAdminToken({
        email: marketingEmail,
        name: 'Marketing Final Test',
        role: 'MARKETING',
      });
      const marketingGenRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: { ...originHeaders, Authorization: `Bearer ${marketingToken}` },
        body: JSON.stringify({}),
      });
      assert.equal(marketingGenRes.status, 403, 'MARKETING role must receive 403 on /owner-demo-codes/generate');
      console.log('✓ RBAC Check Passed: MARKETING is strictly blocked from generating quick demo codes.');

      // ----------------------------------------------------------------------
      // Legacy PIN-only payload MUST be rejected (no obsolete PIN login fallback)
      // ----------------------------------------------------------------------
      const legacyPinRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ email: process.env.ADMIN_EMAIL, pin: '123456' }),
      });
      assert.equal(legacyPinRes.status, 400, 'Legacy PIN-only payload without password must be rejected with 400');

      // ----------------------------------------------------------------------
      // SUPER_ADMIN authenticates via Email + Password -> HttpOnly st_admin_session
      // ----------------------------------------------------------------------
      const adminVerifyRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({
          email: process.env.ADMIN_EMAIL,
          password: process.env.ADMIN_PASSWORD,
        }),
      });
      assert.equal(adminVerifyRes.status, 200, 'SUPER_ADMIN email + password verification must succeed');
      const verifyCookies = getSetCookies(adminVerifyRes);
      const adminSessionCookie = extractCookieValue(verifyCookies, 'st_admin_session');
      assert.ok(adminSessionCookie, 'Modern verification must issue st_admin_session cookie');
      assert.equal(
        extractCookieValue(verifyCookies, 'st_demo_gen_session'),
        null,
        'Legacy st_demo_gen_session cookie MUST NOT be issued'
      );
      assert.equal(
        extractCookieValue(verifyCookies, 'st_demo_access'),
        null,
        'Admin verification MUST NEVER issue st_demo_access cookie'
      );
      const adminAuthHeaders = {
        ...originHeaders,
        Cookie: `st_admin_session=${encodeURIComponent(adminSessionCookie)}`,
      };

      // ----------------------------------------------------------------------
      // SCENARIO 1: Request Demo tanpa persetujuan Admin -> akses ditolak
      // ----------------------------------------------------------------------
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

      const verifyPendingA = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
          headers: { Cookie: `st_demo_access=${pendingCookieA}` },
        })
      ).json();
      assert.equal(verifyPendingA.granted, false, 'Pending Request Demo MUST NOT unlock demo');
      assert.equal(verifyPendingA.accessState, 'Pending Approval');

      const contentPendingA = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
        headers: { Cookie: `st_demo_access=${pendingCookieA}` },
      });
      assert.equal(contentPendingA.status, 403, 'Pending Request Demo MUST NOT access /content/:slug');

      // RBAC 2: MARKETING cannot approve Request Demo
      const mktApproveRes = await fetch(
        `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestAId)}/approve`,
        {
          method: 'POST',
          headers: { ...originHeaders, Authorization: `Bearer ${marketingToken}` },
          body: JSON.stringify({ notes: 'Unauthorized attempt' }),
        }
      );
      assert.equal(mktApproveRes.status, 403, 'MARKETING must receive 403 when trying to approve Request Demo');
      console.log('✓ Scenario 1 Passed: Pending Request Demo locked & MARKETING cannot approve.');

      // ----------------------------------------------------------------------
      // SCENARIO 2: Request Demo disetujui SUPER_ADMIN -> ST-XXXX-XXXX-XXXX (7 hari, single-use)
      // ----------------------------------------------------------------------
      const approveARes = await fetch(
        `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestAId)}/approve`,
        {
          method: 'POST',
          headers: adminAuthHeaders,
          body: JSON.stringify({ notes: 'Approved Path A' }),
        }
      );
      assert.equal(approveARes.status, 200);
      const approveAJson = await approveARes.json();
      const pathACode = (approveAJson.accessCode || approveAJson.data?.accessCode) as string;
      assert.match(pathACode, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

      // Still locked until code manually entered
      const verifyApprovedBeforeCode = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
          headers: { Cookie: `st_demo_access=${pendingCookieA}` },
        })
      ).json();
      assert.equal(verifyApprovedBeforeCode.granted, false);
      assert.equal(verifyApprovedBeforeCode.accessState, 'Awaiting Redemption');

      const redeemARes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: { ...originHeaders, Cookie: `st_demo_access=${pendingCookieA}` },
        body: JSON.stringify({ slug: 'fashion-boutique', code: pathACode }),
      });
      assert.equal(redeemARes.status, 200);
      const redeemAJson = await redeemARes.json();
      assert.equal(redeemAJson.granted, true);
      assert.ok(String(redeemAJson.message || '').includes('Kode berhasil diverifikasi.'));
      const pathAExpiryMs = Date.parse(redeemAJson.grant.expiresAt) - Date.now();
      assert.ok(
        pathAExpiryMs > SEVEN_DAYS_MS - 120_000 && pathAExpiryMs <= SEVEN_DAYS_MS + 60_000,
        'Request Demo access grant must strictly be 7 days'
      );

      // Single-use enforcement for ST-XXXX-XXXX-XXXX
      const reusePathARes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'fashion-boutique', code: pathACode }),
      });
      assert.equal(reusePathARes.status, 409, 'Request Demo ST-XXXX code must be strictly single-use (409 on reuse)');
      console.log('✓ Scenario 2 Passed: Request Demo ST-XXXX code valid 7 days, manual entry required, strictly single-use.');

      // ----------------------------------------------------------------------
      // SCENARIO 3 & 4: Generate Quick Demo Code (DEMOSDI###, 6 jam, unbound, zero demo session)
      // ----------------------------------------------------------------------
      const genMainRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: adminAuthHeaders,
        body: JSON.stringify({
          customerName: 'Andi Pratama',
          customerBusiness: 'Atelier Pratama',
        }),
      });
      assert.equal(genMainRes.status, 201);
      assert.equal(
        extractCookieValue(getSetCookies(genMainRes), 'st_demo_access'),
        null,
        'Generate Demo Code MUST NEVER issue st_demo_access cookie'
      );
      const genMainJson = await genMainRes.json();
      assert.equal(genMainJson.granted, undefined);
      assert.equal(genMainJson.token, undefined);
      const quickCode = genMainJson.data.code as string;
      assert.match(quickCode, /^DEMOSDI\d{3}$/);
      assert.equal(genMainJson.data.status, 'ACTIVE');
      assert.equal(genMainJson.data.demoCategory, undefined, 'Quick Demo code must be unbound');
      assert.equal(
        Date.parse(genMainJson.data.expiresAt) - Date.parse(genMainJson.data.createdAt),
        SIX_HOURS_MS,
        'Quick Demo code validity must strictly be 6 hours'
      );

      // Admin session cookie alone MUST NOT unlock any demo
      const adminVerifyDemo = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
          headers: adminAuthHeaders,
        })
      ).json();
      assert.equal(adminVerifyDemo.granted, false);
      const adminContentDemo = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
        headers: adminAuthHeaders,
      });
      assert.equal(adminContentDemo.status, 401);
      console.log('✓ Scenarios 3 & 4 Passed: Quick Demo generates 6h DEMOSDI### only (no demo bypass).');

      // ----------------------------------------------------------------------
      // SCENARIO 5: Separate Per-Category Redeem (NO wildcard '*' access)
      // ----------------------------------------------------------------------
      const redeemQuickRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'fashion-boutique', code: quickCode }),
      });
      assert.equal(redeemQuickRes.status, 200);
      const redeemQuickJson = await redeemQuickRes.json();
      assert.equal(redeemQuickJson.granted, true);
      assert.equal(redeemQuickJson.accessPath, 'GENERATED');
      const customerDemoCookie = extractCookieValue(getSetCookies(redeemQuickRes), 'st_demo_access');
      assert.ok(customerDemoCookie);

      // Redeemed slug opens
      const contentOk = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
        headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
      });
      assert.equal(contentOk.status, 200);

      // Unredeemed slug stays strictly locked until redeemed separately
      const unredeemedVerify = await (
        await fetch(`${baseUrl}/api/demo-access/verify?slug=toko-baju`, {
          headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
        })
      ).json();
      assert.equal(unredeemedVerify.granted, false);
      const unredeemedContent = await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
        headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
      });
      assert.equal(unredeemedContent.status, 401);

      // Separate redeem on toko-baju with SAME 6h DEMOSDI### succeeds
      const redeemSecondCat = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: { ...originHeaders, Cookie: `st_demo_access=${customerDemoCookie}` },
        body: JSON.stringify({ slug: 'toko-baju', code: quickCode }),
      });
      assert.equal(redeemSecondCat.status, 200);
      console.log('✓ Scenario 5 Passed: Quick Demo supports separate per-category redeem without wildcard bypass.');

      // ----------------------------------------------------------------------
      // SCENARIO 6 & 7: Format validation, unknown code, and expiry (410)
      // ----------------------------------------------------------------------
      const spacedRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'fashion-boutique', code: 'DEMO SDI 482' }),
      });
      assert.equal(spacedRes.status, 400);

      const unknownRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ slug: 'fashion-boutique', code: 'DEMOSDI999' }),
      });
      assert.equal(unknownRes.status, 401);

      const genExpRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: adminAuthHeaders,
        body: JSON.stringify({ customerName: 'Expired Test' }),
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
      assert.equal(redeemExpRes.status, 410);
      console.log('✓ Scenarios 6 & 7 Passed: Invalid/spaced format rejected & expired code returns 410.');

      // ----------------------------------------------------------------------
      // SCENARIO 8: Direct URL & content API without session denied across all types
      // ----------------------------------------------------------------------
      for (const slug of ['fashion-boutique', 'toko-baju', 'tumpanggo', 'marketplace-app']) {
        const dv = await (await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`)).json();
        assert.equal(dv.granted, false);
        const dc = await fetch(
          `${baseUrl}/api/demo-access/content/${slug}?code=${quickCode}&approved=true`
        );
        assert.equal(dc.status, 401);
      }
      console.log('✓ Scenario 8 Passed: Direct demo URL & API access denied without session.');

      // ----------------------------------------------------------------------
      // SCENARIO 9: Admin Revocation immediately terminates active session + Audit logs clean
      // ----------------------------------------------------------------------
      const revokeRes = await fetch(
        `${baseUrl}/api/admin/owner-demo-codes/${encodeURIComponent(quickCode)}/revoke`,
        {
          method: 'POST',
          headers: adminAuthHeaders,
          body: JSON.stringify({ reason: 'Sesi dihentikan Admin' }),
        }
      );
      assert.equal(revokeRes.status, 200);
      const contentAfterRevoke = await fetch(`${baseUrl}/api/demo-access/content/fashion-boutique`, {
        headers: { Cookie: `st_demo_access=${customerDemoCookie}` },
      });
      assert.equal(contentAfterRevoke.status, 403);

      const auditRes = await fetch(`${baseUrl}/api/admin/demo-access/audit-logs?limit=100`, {
        headers: adminAuthHeaders,
      });
      assert.equal(auditRes.status, 200);
      const auditLogs = (await auditRes.json()).data as any[];
      assert.ok(auditLogs.some((l) => l.codeRef === quickCode && l.verificationStatus === 'ISSUED'));
      assert.ok(auditLogs.some((l) => l.codeRef === quickCode && l.verificationStatus === 'GRANTED'));
      assert.ok(auditLogs.some((l) => l.codeRef === quickCode && l.verificationStatus === 'REVOKED'));
      assert.ok(
        !JSON.stringify(auditLogs).includes(process.env.ADMIN_PASSWORD!),
        'Audit logs must NEVER leak admin password'
      );
      console.log('✓ Scenario 9 Passed: Revocation terminates active session & audit logs contain zero secrets.');
      console.log('\n✅ ALL FINAL PRIVATE DEMO ACCESS & ADMIN QUICK DEMO SECURITY TESTS PASSED!');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('❌ Final Private Demo Access & Quick Demo Code Test Failed:', err);
  process.exit(1);
});
