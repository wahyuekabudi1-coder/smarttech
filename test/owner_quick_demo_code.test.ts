import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

// True temp-directory isolation BEFORE any server/store import
const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-owner-quick-demo-'));
process.env.NODE_ENV = 'test';
process.env.SMARTTECH_DATA_DIR = tempDataDir;
process.env.ADMIN_EMAIL = 'owner.quick@smarttech.id';
process.env.ADMIN_PASSWORD = 'StrongQuickAdminPassword!2026';
process.env.SESSION_SECRET = 'test-session-secret-owner-quick-2026';
process.env.DEMO_SESSION_SECRET = 'test-demo-session-secret-owner-quick-2026';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.POSTGRES_PRISMA_URL;

const ROOT = process.cwd();
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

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

function getSetCookies(res: Response): string[] {
  const anyHeaders = res.headers as any;
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

async function run() {
  console.log('Running Admin Quick Demo Code Generator Tests (Email + Password, RBAC, 6-Hour Separate Redeem & Temp-Dir Isolated)...');

  try {
    // 1. Static checks: 13-click trigger, mobile-first Admin Email+Password modal, zero PIN/OTP/client storage
    const footerSrc = fs.readFileSync(path.join(ROOT, 'src/components/public/Footer.tsx'), 'utf-8');
    assert.ok(
      footerSrc.includes('const isOwnerGenerateVisible = copyrightClicks === 13;') &&
        footerSrc.includes('id="btn-owner-generate-demo"') &&
        footerSrc.includes('Generate Demo'),
      'Footer must show Generate Demo trigger at click 13'
    );

    const modalSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/public/OwnerQuickDemoModal.tsx'),
      'utf-8'
    );
    assert.ok(
      modalSrc.includes('quick-demo-admin-email') &&
        modalSrc.includes('quick-demo-admin-password') &&
        modalSrc.includes("showPassword ? 'text' : 'password'") &&
        modalSrc.includes('Generate Kode Demo Baru') &&
        modalSrc.includes('Berlaku 6 jam sejak dibuat') &&
        modalSrc.includes('/api/owner-demo-codes/verify') &&
        modalSrc.includes('/api/owner-demo-codes/session') &&
        modalSrc.includes('/api/owner-demo-codes/logout') &&
        modalSrc.includes('min-h-[48px]') &&
        modalSrc.includes('min-h-[50px]') &&
        !modalSrc.includes('PIN Rahasia Generator') &&
        !modalSrc.includes('request-otp') &&
        !modalSrc.includes('verify-otp') &&
        !modalSrc.includes('localStorage') &&
        !modalSrc.includes('sessionStorage'),
      'Modal must implement mobile-first Admin Email + Password flow without PIN, OTP, or client storage'
    );

    const pkgSrc = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8');
    assert.ok(!pkgSrc.includes('nodemailer'), 'package.json must not depend on nodemailer');

    const dbSrc = fs.readFileSync(path.join(ROOT, 'src/server/db.ts'), 'utf-8');
    assert.ok(
      dbSrc.includes('owner_demo_codes') && !dbSrc.includes('demo_generator_otps') && !dbSrc.includes('DROP TABLE'),
      'DB schema migration must be non-destructive without DROP TABLE or legacy OTP table'
    );

    assert.ok(
      !fs.existsSync(path.join(ROOT, 'src/server/demoGeneratorOtpAuth.ts')),
      'Legacy demoGeneratorOtpAuth.ts must remain deleted'
    );

    const { app } = await import('../server.ts');
    const { adminStore } = await import('../src/server/adminStore.ts');
    const { issueAdminToken } = await import('../src/server/adminAuth.ts');

    const marketingEmail = 'marketing.quick@smarttech.id';
    const marketingPassword = 'MarketingQuickPassword!2026';
    adminStore.createStaffUser(
      {
        name: 'Marketing Quick Test',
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
      'Content-Type': 'application/json',
      Origin: baseUrl,
      'X-Requested-With': 'SmartTechDemoGenerator',
    };

    try {
      // 2. Removed OTP endpoints return 404
      assert.equal(
        (
          await fetch(`${baseUrl}/api/owner-demo-codes/request-otp`, {
            method: 'POST',
            headers: originHeaders,
            body: JSON.stringify({ email: process.env.ADMIN_EMAIL }),
          })
        ).status,
        404
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/owner-demo-codes/verify-otp`, {
            method: 'POST',
            headers: originHeaders,
            body: JSON.stringify({ email: process.env.ADMIN_EMAIL, otp: '123456' }),
          })
        ).status,
        404
      );

      // 3. Unauthenticated calls return 401
      assert.equal((await fetch(`${baseUrl}/api/owner-demo-codes`)).status, 401);
      assert.equal(
        (
          await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
            method: 'POST',
            headers: originHeaders,
            body: JSON.stringify({}),
          })
        ).status,
        401
      );

      // 4. Legacy PIN-only request rejected (400)
      assert.equal(
        (
          await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
            method: 'POST',
            headers: originHeaders,
            body: JSON.stringify({ email: process.env.ADMIN_EMAIL, pin: '123456' }),
          })
        ).status,
        400
      );

      // 5. Cross-origin CSRF rejected (403 CSRF_REJECTED)
      const badCsrfRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil-attacker.example',
        },
        body: JSON.stringify({
          email: process.env.ADMIN_EMAIL,
          password: process.env.ADMIN_PASSWORD,
        }),
      });
      assert.equal(badCsrfRes.status, 403);
      assert.equal((await badCsrfRes.json()).code, 'CSRF_REJECTED');

      // 6. RBAC: MARKETING cannot verify or generate quick demo codes
      const mktVerify = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: originHeaders,
        body: JSON.stringify({ email: marketingEmail, password: marketingPassword }),
      });
      assert.equal(mktVerify.status, 403);
      assert.equal((await mktVerify.json()).code, 'UNAUTHORIZED_ADMIN_EMAIL');

      const mktToken = issueAdminToken({
        email: marketingEmail,
        name: 'Marketing Quick Test',
        role: 'MARKETING',
      });
      const mktGen = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: { ...originHeaders, Authorization: `Bearer ${mktToken}` },
        body: JSON.stringify({}),
      });
      assert.equal(mktGen.status, 403);

      // 7. Invalid credentials rejected with 401 and no password leakage
      const wrongPassRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: { ...originHeaders, 'X-Forwarded-For': '203.0.113.21' },
        body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: 'WrongPassword#000' }),
      });
      assert.equal(wrongPassRes.status, 401);
      const wrongPassText = await wrongPassRes.text();
      assert.ok(!wrongPassText.includes(process.env.ADMIN_PASSWORD!));

      // 8. Valid SUPER_ADMIN Email + Password -> 200 + HttpOnly st_admin_session
      const validIp = '203.0.113.88';
      const verifyOkRes = await fetch(`${baseUrl}/api/owner-demo-codes/verify`, {
        method: 'POST',
        headers: { ...originHeaders, 'X-Forwarded-For': validIp },
        body: JSON.stringify({
          email: process.env.ADMIN_EMAIL,
          password: process.env.ADMIN_PASSWORD,
        }),
      });
      assert.equal(verifyOkRes.status, 200);
      const verifyOkText = await verifyOkRes.text();
      assert.ok(!verifyOkText.includes(process.env.ADMIN_PASSWORD!));
      const verifyOkJson = JSON.parse(verifyOkText);
      assert.equal(verifyOkJson.verified, true);
      assert.equal(verifyOkJson.session.role, 'SUPER_ADMIN');

      const setCookies = getSetCookies(verifyOkRes);
      const adminCookieRaw = setCookies.find((c) => c.startsWith('st_admin_session=')) || '';
      assert.ok(adminCookieRaw.includes('HttpOnly'), 'st_admin_session cookie must be HttpOnly');
      assert.equal(extractCookieValue(setCookies, 'st_demo_gen_session'), null);
      assert.equal(extractCookieValue(setCookies, 'st_demo_access'), null);
      const adminTokenVal = extractCookieValue(setCookies, 'st_admin_session')!;
      const sessionCookieHeader = `st_admin_session=${encodeURIComponent(adminTokenVal)}`;

      // GET /session confirms active session
      const sessRes = await fetch(`${baseUrl}/api/owner-demo-codes/session`, {
        headers: { Cookie: sessionCookieHeader, 'X-Forwarded-For': validIp },
      });
      assert.equal(sessRes.status, 200);
      assert.equal((await sessRes.json()).verified, true);

      // 9. Generate 10 unique DEMOSDI### codes strictly valid for 6 hours, unbound
      const generatedCodes: string[] = [];
      for (let i = 0; i < 10; i++) {
        const genRes = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
          method: 'POST',
          headers: { ...originHeaders, Cookie: sessionCookieHeader, 'X-Forwarded-For': validIp },
          body: JSON.stringify({ customerName: `Prospek Quick ${i + 1}` }),
        });
        assert.equal(genRes.status, 201);
        assert.equal(extractCookieValue(getSetCookies(genRes), 'st_demo_access'), null);
        const genJson = await genRes.json();
        assert.match(genJson.data.code, /^DEMOSDI\d{3}$/);
        assert.equal(genJson.data.status, 'ACTIVE');
        assert.equal(genJson.data.demoCategory, undefined);
        assert.equal(
          Date.parse(genJson.data.expiresAt) - Date.parse(genJson.data.createdAt),
          SIX_HOURS_MS,
          'Quick Demo code must strictly expire 6 hours from creation'
        );
        generatedCodes.push(genJson.data.code);
      }
      assert.equal(new Set(generatedCodes).size, 10);

      // 10. Separate per-category redemption within 6 hours + strict format check
      const firstCode = generatedCodes[0];
      const spacedRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate', Origin: baseUrl },
        body: JSON.stringify({ code: `DEMO SDI ${firstCode.slice(-3)}`, slug: 'tumpanggo' }),
      });
      assert.equal(spacedRes.status, 400);

      const redeem1 = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate', Origin: baseUrl },
        body: JSON.stringify({ code: firstCode, slug: 'tumpanggo' }),
      });
      assert.equal(redeem1.status, 200);
      const custCookie = extractCookieValue(getSetCookies(redeem1), 'st_demo_access')!;

      // Other category stays locked until separately redeemed
      assert.equal(
        (await fetch(`${baseUrl}/api/demo-access/content/toko-baju`, {
          headers: { Cookie: `st_demo_access=${custCookie}` },
        })).status,
        401
      );
      // Separate redeem with same 6h code unlocks toko-baju
      const redeem2 = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          Origin: baseUrl,
          Cookie: `st_demo_access=${custCookie}`,
        },
        body: JSON.stringify({ code: firstCode, slug: 'toko-baju' }),
      });
      assert.equal(redeem2.status, 200);

      // 11. Expired Quick Demo code rejected (410)
      const expCode = generatedCodes[1];
      adminStore.setOwnerDemoCodeExpiration(expCode, new Date(Date.now() - 1000).toISOString());
      const expRedeem = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate', Origin: baseUrl },
        body: JSON.stringify({ code: expCode, slug: 'tumpanggo' }),
      });
      assert.equal(expRedeem.status, 410);

      // 12. Logout immediately revokes Admin session
      const logoutRes = await fetch(`${baseUrl}/api/owner-demo-codes/logout`, {
        method: 'POST',
        headers: { ...originHeaders, Cookie: sessionCookieHeader, 'X-Forwarded-For': validIp },
        body: JSON.stringify({}),
      });
      assert.equal(logoutRes.status, 200);
      const afterLogoutGen = await fetch(`${baseUrl}/api/owner-demo-codes/generate`, {
        method: 'POST',
        headers: { ...originHeaders, Cookie: sessionCookieHeader, 'X-Forwarded-For': validIp },
        body: JSON.stringify({}),
      });
      assert.equal(afterLogoutGen.status, 401);

      console.log('✅ ALL ADMIN QUICK DEMO CODE GENERATOR TESTS PASSED!');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('❌ Admin Quick Demo Code Generator test failed:', err);
  process.exit(1);
});
