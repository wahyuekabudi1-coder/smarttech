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

const EXACT_PENDING_MESSAGE =
  'Terima kasih telah mengajukan akses demo Smart Tech Digital Indonesia. Pengajuan Anda sedang ditinjau oleh tim kami. Setelah disetujui, tim kami akan menghubungi Anda melalui WhatsApp untuk memberikan kode akses demo.';

async function runTests() {
  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');
  const { DEMO_SESSION_TTL_MS } = await import('../src/server/demoAccessAuth.ts');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const adminToken = issueAdminToken({
    email: 'admin@smarttech.id',
    name: 'Smart Tech Admin QA',
  });
  const adminHeaders = { Authorization: `Bearer ${adminToken}` };

  try {
    console.log('Running Private Demo Access System (18 E2E Scenarios)...');

    // =========================================================================
    // SCENARIO 1: Unregistered visitor CANNOT view any website or mobile demo
    // =========================================================================
    for (const slug of ['fashion-boutique', 'restoran', 'tumpanggo', 'marketplace-app']) {
      const verifyUnreg = await fetch(`${baseUrl}/api/demo-access/verify?slug=${slug}`);
      assert.equal(verifyUnreg.status, 200);
      assert.ok((verifyUnreg.headers.get('cache-control') || '').includes('no-store'));
      const vj = await verifyUnreg.json();
      assert.equal(vj.granted, false, `Unregistered visitor must NOT access ${slug}`);
      assert.equal(vj.accessState, 'Unregistered');

      const contentUnreg = await fetch(`${baseUrl}/api/demo-access/content/${slug}`);
      assert.equal(contentUnreg.status, 401, `Unregistered /content/${slug} must return 401`);
    }

    // =========================================================================
    // SCENARIO 2: Prospect submits registration -> Pending Approval, Not Issued, Not Granted, Exact Message, CRM Lead created
    // =========================================================================
    const regRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({
        slug: 'tumpanggo',
        fullName: 'Andi Pratama',
        email: 'andi@pratamalogistics.co.id',
        whatsapp: '081234567890',
        businessName: 'PT Pratama Logistics',
        businessCategory: 'Automotive & Logistics',
        selectedService: 'Mobile Application Development',
        consent: true,
        visitorKey: 'vis_private_test_1',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    assert.equal(regJson.granted, false);
    assert.equal(regJson.approvalStatus, 'Pending Approval');
    assert.equal(regJson.codeStatus, 'Not Issued');
    assert.equal(regJson.accessStatus, 'Not Granted');
    assert.equal(regJson.message, EXACT_PENDING_MESSAGE);

    const requestId1: string = regJson.data.registrationId;
    const trackingToken1: string = regJson.data.token;
    const leadId1: string = regJson.data.leadId;

    // =========================================================================
    // SCENARIO 3: Admin sees request in Admin Dashboard Demo Requests & CRM Lead exists
    // =========================================================================
    const listRes = await fetch(`${baseUrl}/api/admin/demo-approvals`, { headers: adminHeaders });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    const listedReq = listJson.data.registrations.find((r: { id: string }) => r.id === requestId1);
    assert.ok(listedReq, 'Submitted request must appear in Admin Demo Approvals');
    assert.equal(listedReq.approvalStatus, 'Pending Approval');
    assert.equal(listedReq.codeStatus, 'Not Issued');
    assert.equal(listedReq.accessStatus, 'Not Granted');
    assert.ok(adminStore.getLeadById(leadId1), 'CRM lead must be created automatically');

    // =========================================================================
    // SCENARIO 4: While Pending Approval, prospect CANNOT access demo
    // =========================================================================
    const verifyPending = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=tumpanggo`, {
        headers: { 'X-Demo-Token': trackingToken1 },
      })
    ).json();
    assert.equal(verifyPending.granted, false);
    assert.equal(verifyPending.accessState, 'Pending Approval');

    const contentPending = await fetch(`${baseUrl}/api/demo-access/content/tumpanggo`, {
      headers: { 'X-Demo-Token': trackingToken1 },
    });
    assert.equal(contentPending.status, 403);

    // =========================================================================
    // SCENARIO 5 & 6: Admin approves -> generates CSPRNG code, hash-only stored, DOES NOT unlock demo, WhatsApp template exact
    // =========================================================================
    const approveRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestId1)}/approve`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ codeExpirationHours: 24, note: 'Qualified enterprise fleet lead' }),
      }
    );
    assert.equal(approveRes.status, 200);
    const approveJson = await approveRes.json();
    const plaintextCode1: string = approveJson.accessCode;

    assert.match(plaintextCode1, /^ST-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.equal(approveJson.data.approvalStatus, 'Approved');
    assert.equal(approveJson.data.codeStatus, 'Active');
    assert.equal(approveJson.data.accessStatus, 'Awaiting Redemption');
    assert.equal(approveJson.data.expiresAt, undefined, '168h timer MUST NOT start on approval');
    assert.equal(approveJson.data.demoAccessStartedAt, undefined);

    // Exact WhatsApp template verification
    const waMsg: string = approveJson.whatsappMessage;
    assert.ok(waMsg.includes(`Halo Andi Pratama,`));
    assert.ok(waMsg.includes('telah disetujui oleh Smart Tech Digital Indonesia.'));
    assert.ok(waMsg.includes('Berikut kode akses khusus Anda:'));
    assert.ok(waMsg.includes(plaintextCode1));
    assert.ok(waMsg.includes('Masa penggunaan demo adalah maksimal 7 × 24 jam sejak kode berhasil diaktifkan.'));
    assert.ok(approveJson.whatsappUrl.startsWith('https://wa.me/6281234567890?text='));

    // Security: Plaintext code MUST NEVER appear in admin_store.json or subsequent GETs
    if (fs.existsSync(STORE_FILE)) {
      const storeRaw = fs.readFileSync(STORE_FILE, 'utf8');
      assert.ok(!storeRaw.includes(plaintextCode1), 'Plaintext code MUST NEVER be stored in admin_store.json');
    }
    const detailAfter = await (
      await fetch(`${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestId1)}`, {
        headers: adminHeaders,
      })
    ).json();
    assert.ok(!JSON.stringify(detailAfter).includes(plaintextCode1), 'Plaintext code MUST NOT be returned on subsequent GET');
    assert.equal(detailAfter.data.accessHistory.codes[0].codeHash, undefined, 'codeHash must be stripped from API');
    assert.equal(detailAfter.data.accessHistory.codes[0].codeSalt, undefined, 'codeSalt must be stripped from API');

    // Demo STILL locked after approval until code redemption!
    const verifyAwaiting = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=tumpanggo`, {
        headers: { 'X-Demo-Token': trackingToken1 },
      })
    ).json();
    assert.equal(verifyAwaiting.granted, false);
    assert.equal(verifyAwaiting.accessState, 'Awaiting Redemption');

    const contentAwaiting = await fetch(`${baseUrl}/api/demo-access/content/tumpanggo`, {
      headers: { 'X-Demo-Token': trackingToken1 },
    });
    assert.equal(contentAwaiting.status, 403);

    // Cross-device check-status MUST ALSO NOT bypass code redemption
    const statusBeforeRedeem = await (
      await fetch(`${baseUrl}/api/demo-access/check-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: 'tumpanggo',
          requestId: requestId1,
          email: 'andi@pratamalogistics.co.id',
        }),
      })
    ).json();
    assert.equal(statusBeforeRedeem.granted, false);
    assert.equal(statusBeforeRedeem.accessState, 'Awaiting Redemption');

    // =========================================================================
    // SCENARIO 7: Wrong code rejected (401) without leaking email/user data
    // =========================================================================
    const wrongCodeRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'tumpanggo', code: 'ST-XXXX-YYYY-ZZZZ' }),
    });
    assert.equal(wrongCodeRes.status, 401);
    const wrongCodeJson = await wrongCodeRes.json();
    assert.equal(wrongCodeJson.granted, false);
    assert.equal(wrongCodeJson.errorCode, 'invalid');
    assert.ok(!JSON.stringify(wrongCodeJson).includes('andi@pratamalogistics.co.id'));

    // =========================================================================
    // SCENARIO 8: Code used on WRONG demo is rejected (403, wrong_demo) and NOT consumed
    // =========================================================================
    const wrongDemoRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'marketplace-app', code: plaintextCode1 }),
    });
    assert.equal(wrongDemoRes.status, 403);
    const wrongDemoJson = await wrongDemoRes.json();
    assert.equal(wrongDemoJson.granted, false);
    assert.equal(wrongDemoJson.errorCode, 'wrong_demo');
    assert.ok(!JSON.stringify(wrongDemoJson).includes('andi@pratamalogistics.co.id'));

    // =========================================================================
    // SCENARIO 9 & 11: Valid code unlocks ONLY its demo, starts 168h timer NOW, sets HttpOnly cookie
    // =========================================================================
    const redeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'tumpanggo', code: plaintextCode1 }),
    });
    assert.equal(redeemRes.status, 200);
    const redeemSetCookie = redeemRes.headers.get('set-cookie') || '';
    assert.ok(redeemSetCookie.includes('st_demo_access=') && redeemSetCookie.includes('HttpOnly'));
    const redeemJson = await redeemRes.json();
    assert.equal(redeemJson.granted, true);
    assert.equal(redeemJson.grant.codeStatus, 'Redeemed');
    assert.equal(redeemJson.grant.accessStatus, 'Active');
    assert.equal(
      Date.parse(redeemJson.grant.expiresAt) - Date.parse(redeemJson.grant.demoAccessStartedAt),
      DEMO_SESSION_TTL_MS,
      '168-hour duration MUST start from redemption time'
    );
    const sessionToken1: string = redeemJson.token;

    // TumpangGo unlocked, but Marketplace STILL blocked with this session!
    const contentTumpangOk = await fetch(`${baseUrl}/api/demo-access/content/tumpanggo`, {
      headers: { 'X-Demo-Token': sessionToken1 },
    });
    assert.equal(contentTumpangOk.status, 200);

    const contentOtherDemoBlocked = await fetch(`${baseUrl}/api/demo-access/content/marketplace-app`, {
      headers: { 'X-Demo-Token': sessionToken1 },
    });
    assert.equal(contentOtherDemoBlocked.status, 401, 'Session MUST ONLY authorize the approved demo');

    // =========================================================================
    // SCENARIO 10: Reusing an already-redeemed code is strictly rejected (409, already_used)
    // =========================================================================
    const reuseRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'tumpanggo', code: plaintextCode1 }),
    });
    assert.equal(reuseRes.status, 409);
    const reuseJson = await reuseRes.json();
    assert.equal(reuseJson.granted, false);
    assert.equal(reuseJson.errorCode, 'already_used');

    // =========================================================================
    // SCENARIO 12: Expired code rejected (410) + Regenerate New Code cancels old code & new code works
    // =========================================================================
    const reg2Res = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({
        slug: 'marketplace-app',
        fullName: 'Dewi Sartika',
        email: 'dewi@sartikaretail.id',
        whatsapp: '081398765432',
        businessName: 'Sartika Retail',
        selectedService: 'Mobile Application Development',
        consent: true,
      }),
    });
    const reg2Id: string = (await reg2Res.json()).data.registrationId;

    // Approve with timestamp 48h in the past so the 24h redemption code is already expired
    const pastApprove = adminStore.approveDemoRequest(
      reg2Id,
      'Admin QA',
      'Testing code expiry',
      Date.now() - 48 * 60 * 60 * 1000,
      { codeExpirationHours: 24 }
    );
    assert.equal(pastApprove.success, true);
    const expiredCode = pastApprove.plaintextCode!;

    const expiredCodeRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'marketplace-app', code: expiredCode }),
    });
    assert.equal(expiredCodeRes.status, 410);
    const expiredCodeJson = await expiredCodeRes.json();
    assert.equal(expiredCodeJson.errorCode, 'expired');

    // Regenerate code twice to also verify that regenerating cancels an Active unused code!
    const regen1Res = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(reg2Id)}/regenerate-code`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ codeExpirationHours: 24, note: 'First regen' }),
      }
    );
    assert.equal(regen1Res.status, 200);
    const supersededCode: string = (await regen1Res.json()).accessCode;

    const regen2Res = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(reg2Id)}/regenerate-code`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ codeExpirationHours: 24, note: 'Second regen cancels first' }),
      }
    );
    assert.equal(regen2Res.status, 200);
    const freshCode: string = (await regen2Res.json()).accessCode;
    assert.notEqual(supersededCode, freshCode);

    // Superseded code MUST be rejected (403, revoked)
    const oldCodeTry = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'marketplace-app', code: supersededCode }),
    });
    assert.equal(oldCodeTry.status, 403);
    assert.equal((await oldCodeTry.json()).errorCode, 'revoked');

    // Fresh regenerated code MUST succeed!
    const freshRedeem = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'marketplace-app', code: freshCode }),
    });
    assert.equal(freshRedeem.status, 200);
    assert.equal((await freshRedeem.json()).granted, true);

    // =========================================================================
    // SCENARIO 13 & 15: <= 24h left triggers Expiring Soon notification; > 168h expires automatically WITHOUT marking lead Lost
    // =========================================================================
    const reg1Rec = adminStore.getDemoRegistrationById(requestId1)!;
    const redeemedAtMs = Date.parse(reg1Rec.codeRedeemedAt!);

    // Simulate T + 150 hours (18 hours remaining -> Expiring Soon!)
    const evalExpiringSoon = adminStore.verifyDemoGrantAccess(
      requestId1,
      'tumpanggo',
      redeemedAtMs + 150 * 60 * 60 * 1000
    );
    assert.equal(evalExpiringSoon.allowed, true);
    assert.equal(evalExpiringSoon.accessStatus, 'Expiring Soon');
    const expSoonNotif = adminStore
      .getNotifications()
      .find((n) => n.requestId === requestId1 && n.type === 'demo_expiring');
    assert.ok(expSoonNotif, 'Sales notification MUST be created when <= 24h remain');

    // Simulate T + 169 hours (Expired!)
    const evalExpired = adminStore.verifyDemoGrantAccess(
      requestId1,
      'tumpanggo',
      redeemedAtMs + 169 * 60 * 60 * 1000
    );
    assert.equal(evalExpired.allowed, false);
    assert.equal(evalExpired.accessStatus, 'Expired');
    const expNotif = adminStore
      .getNotifications()
      .find((n) => n.requestId === requestId1 && n.type === 'demo_expired');
    assert.ok(expNotif, 'Sales notification MUST be created when 168h demo expires');
    const leadAfterExpire = adminStore.getLeadById(leadId1)!;
    assert.notEqual(leadAfterExpire.status, 'Lost', 'Expired demo MUST NEVER mark CRM lead as Lost');
    assert.notEqual(
      leadAfterExpire.status,
      'Lost / Not Interested',
      'Expired demo MUST NEVER mark CRM lead as Lost / Not Interested'
    );

    // =========================================================================
    // SCENARIO 14: Admin Revoke immediately terminates active session & blocks content
    // =========================================================================
    const revokeRes = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(reg2Id)}/revoke`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Akses dicabut oleh admin QA' }),
      }
    );
    assert.equal(revokeRes.status, 200);
    const checkRevoked = adminStore.verifyDemoGrantAccess(reg2Id, 'marketplace-app');
    assert.equal(checkRevoked.allowed, false);
    assert.equal(checkRevoked.accessStatus, 'Revoked');

    // =========================================================================
    // SCENARIO 16: Direct URL / Query-Param Bypass Blocked (?code=... & ?token=... ignored)
    // =========================================================================
    const queryBypassVerify = await (
      await fetch(
        `${baseUrl}/api/demo-access/verify?slug=tumpanggo&code=${encodeURIComponent(plaintextCode1)}&token=fake&approved=true`
      )
    ).json();
    assert.equal(queryBypassVerify.granted, false, 'Query params MUST NEVER unlock private demo');

    const queryBypassContent = await fetch(
      `${baseUrl}/api/demo-access/content/tumpanggo?code=${encodeURIComponent(plaintextCode1)}&token=fake`
    );
    assert.equal(queryBypassContent.status, 401);

    // =========================================================================
    // SCENARIO 17: CSRF Origin Rejection + Brute-Force Rate Limiting (429) on /redeem
    // =========================================================================
    const csrfRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ slug: 'tumpanggo', code: 'ST-AAAA-BBBB-CCCC' }),
    });
    assert.equal(csrfRes.status, 403, 'Cross-origin request without CSRF header must be blocked');

    let hitRateLimit = false;
    for (let i = 0; i < 15; i++) {
      const rlRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
          'X-Forwarded-For': '198.51.100.77',
        },
        body: JSON.stringify({ slug: 'tumpanggo', code: `ST-BRUT-FORC-${String(i).padStart(4, '0')}` }),
      });
      if (rlRes.status === 429) {
        hitRateLimit = true;
        assert.ok(rlRes.headers.get('retry-after'), '429 response must include Retry-After header');
        break;
      }
    }
    assert.equal(hitRateLimit, true, 'Redemption endpoint MUST enforce rate limiting (429)');

    // =========================================================================
    // SCENARIO 18: Frontend Lazy Loading, Mobile-First UI, and Admin History Check
    // =========================================================================
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
    const gateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/public/DemoAccessGate.tsx'),
      'utf8'
    );
    const adminViewSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/DemoApprovalRequestsView.tsx'),
      'utf8'
    );

    assert.ok(appSrc.includes('React.lazy(') && appSrc.includes('<Suspense'), 'Demo components must be lazy-loaded inside DemoAccessGate');
    assert.ok(gateSrc.includes('Your Private Demo Access'));
    assert.ok(gateSrc.includes('Activate Demo'));
    assert.ok(gateSrc.includes('Demo Access Code'));
    assert.ok(gateSrc.includes(EXACT_PENDING_MESSAGE));
    assert.ok(gateSrc.includes('overflow-x-hidden') && gateSrc.includes('min-h-[48px]'));
    assert.ok(adminViewSrc.includes('Copy Access Code') && adminViewSrc.includes('Open WhatsApp'));
    assert.ok(adminViewSrc.includes('Generate New Code') && adminViewSrc.includes('/regenerate-code'));
    assert.ok(adminViewSrc.includes('Displayed Once for Security'));

    const histRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(reg2Id)}/history`,
      { headers: adminHeaders }
    );
    assert.equal(histRes.status, 200);
    const histJson = await histRes.json();
    assert.ok(histJson.data.codes.length >= 3, 'Access history must record all issued/expired/replaced codes');
    assert.ok(histJson.data.sessions.length >= 1, 'Access history must record redeemed sessions');

    console.log('✅ All 18 Private Demo Access System E2E scenarios passed!');
  } finally {
    server.close();
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Private Demo Access tests failed:', err);
  process.exit(1);
});
