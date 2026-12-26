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

const EXPECTED_PENDING_MSG =
  'Terima kasih telah mengajukan akses demo Smart Tech Digital Indonesia. Pengajuan Anda sedang ditinjau oleh tim kami. Setelah disetujui, tim kami akan menghubungi Anda melalui WhatsApp untuk memberikan kode akses demo.';
const EXPECTED_APPROVED_MSG =
  'Akses demo aktif. Masa penggunaan demo berlaku selama maksimal 7 × 24 jam sejak kode akses diaktifkan.';
const EXPECTED_REJECTED_MSG =
  'Terima kasih atas ketertarikan Anda terhadap Smart Tech Digital Indonesia. Saat ini pengajuan akses demo Anda belum dapat kami setujui. Silakan hubungi tim kami jika ingin mendapatkan informasi lebih lanjut.';

async function runTests() {
  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken, hashPassword } = await import('../src/server/adminAuth.ts');
  const { DEMO_SESSION_TTL_MS } = await import('../src/server/demoAccessAuth.ts');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const originalNodeEnv = process.env.NODE_ENV;
  const originalAppEnv = process.env.APP_ENV;
  const originalEnableFlag = process.env.ENABLE_PORTAL_DEMO_ACCESS;
  const originalAdminPass = process.env.ADMIN_PASSWORD;
  const originalClientPass = process.env.CLIENT_DEMO_PASSWORD;

  try {
    console.log(
      'Running Portal Login Credentials & Admin Approval Demo Access E2E verification...'
    );

    // Clear env password overrides so temporary hashed password flow is exercised cleanly
    delete process.env.ADMIN_PASSWORD;
    delete process.env.CLIENT_DEMO_PASSWORD;
    delete process.env.ENABLE_PORTAL_DEMO_ACCESS;
    delete process.env.APP_ENV;
    process.env.NODE_ENV = 'test';

    // =========================================================================
    // BAGIAN 1: PORTAL ADMIN & PORTAL CLIENT LOGIN ACCESS INFORMATION
    // =========================================================================

    // 1. Separate Endpoints & Separate Portal Accounts (No Cross-Portal Leakage)
    const adminInfoRes = await fetch(`${baseUrl}/api/portal-access-info/admin`);
    assert.equal(adminInfoRes.status, 200);
    const adminInfoJson = await adminInfoRes.json();
    assert.equal(adminInfoJson.success, true);
    assert.equal(adminInfoJson.data.enabled, true);
    assert.equal(adminInfoJson.data.portal, 'admin');
    assert.equal(adminInfoJson.data.portalPath, '/admin/dashboard');
    assert.ok(adminInfoJson.data.username, 'Admin info must include admin username');
    assert.equal(
      adminInfoJson.data.password,
      undefined,
      'Must NOT return plaintext password from DB hash before temp generation'
    );

    const clientInfoRes = await fetch(`${baseUrl}/api/portal-access-info/client`);
    assert.equal(clientInfoRes.status, 200);
    const clientInfoJson = await clientInfoRes.json();
    assert.equal(clientInfoJson.success, true);
    assert.equal(clientInfoJson.data.enabled, true);
    assert.equal(clientInfoJson.data.portal, 'client');
    assert.equal(clientInfoJson.data.portalPath, '/portal');
    assert.ok(clientInfoJson.data.username, 'Client info must include client username');
    assert.notEqual(
      adminInfoJson.data.username,
      clientInfoJson.data.username,
      'Admin Portal and Client Portal MUST use separate accounts'
    );

    // 2. Temporary Password Generation for Admin is disabled (403) and password is never exposed
    const genAdminBlockedRes = await fetch(`${baseUrl}/api/portal-access-info/admin/generate-temp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechQuickAccess',
      },
      body: JSON.stringify({}),
    });
    assert.equal(
      genAdminBlockedRes.status,
      404,
      'POST /api/portal-access-info/admin/generate-temp MUST be removed (404)'
    );

    if (!adminStore.getAdminCredential()) {
      const { salt, hash } = hashPassword('StrongTestPassword123!');
      adminStore.setAdminCredential({
        email: adminInfoJson.data.username,
        name: 'Admin Test',
        salt,
        hash,
        createdAt: new Date().toISOString(),
      });
    }

    const storedAdminCred = adminStore.getAdminCredential();
    assert.ok(storedAdminCred?.hash && storedAdminCred?.salt, 'Admin credential must store scrypt hash + salt');

    // Subsequent GET /api/portal-access-info/admin must NOT expose plaintext password
    const adminInfoAfter = await (await fetch(`${baseUrl}/api/portal-access-info/admin`)).json();
    assert.equal(adminInfoAfter.data.password, undefined);
    assert.equal(adminInfoAfter.data.canGenerateTemp, false);

    // Real Admin Login with configured backend credentials MUST succeed
    const origTestAdminPass = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_PASSWORD = 'StrongTestPassword123!';
    try {
      const adminLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminInfoJson.data.username,
          password: process.env.ADMIN_PASSWORD,
        }),
      });
      assert.equal(adminLoginRes.status, 200, 'Admin credentials must log in successfully');
      const adminLoginJson = await adminLoginRes.json();
      assert.ok(adminLoginJson.token, 'Admin login must return bearer token');
    } finally {
      if (origTestAdminPass === undefined) delete process.env.ADMIN_PASSWORD;
      else process.env.ADMIN_PASSWORD = origTestAdminPass;
    }

    // 3. Generate Temporary Password for Client -> Only scrypt Hash Stored + Real Portal Login + Project Access Work
    const genClientRes = await fetch(`${baseUrl}/api/portal-access-info/client/generate-temp`, {
      method: 'POST',
    });
    assert.equal(genClientRes.status, 201);
    const genClientJson = await genClientRes.json();
    const clientTempEmail: string = genClientJson.data.username;
    const clientTempPass: string = genClientJson.data.password;
    assert.ok(clientTempPass && clientTempPass.length >= 10, 'Generated client temp password must be strong');

    const storedClientCred = adminStore.getClientTestCredential();
    assert.ok(storedClientCred?.hash && storedClientCred?.salt, 'Client credential must store scrypt hash + salt');
    assert.ok(
      !JSON.stringify(storedClientCred).includes(clientTempPass),
      'Plaintext client password MUST NEVER be stored in credential object'
    );
    if (fs.existsSync(STORE_FILE)) {
      const storeRaw = fs.readFileSync(STORE_FILE, 'utf8');
      assert.ok(
        !storeRaw.includes(clientTempPass),
        'Plaintext client password MUST NEVER appear in admin_store.json'
      );
    }

    // Real Client Portal Login via email + password MUST succeed, set HttpOnly session cookie, and NOT return accessCode
    const clientLoginRes = await fetch(`${baseUrl}/api/portal/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: clientTempEmail, password: clientTempPass }),
    });
    assert.equal(clientLoginRes.status, 200, 'Generated client temp credentials must log in to Client Portal');
    const clientLoginJson = await clientLoginRes.json();
    assert.equal(clientLoginJson.success, true);
    assert.equal(clientLoginJson.accessCode, undefined, 'Client login MUST NOT expose portalAccessCode in JSON');
    assert.ok(clientLoginJson.client?.id, 'Client login must return client profile');

    const rawSetCookies =
      typeof (clientLoginRes.headers as any).getSetCookie === 'function'
        ? (clientLoginRes.headers as any).getSetCookie()
        : [clientLoginRes.headers.get('set-cookie') || ''];
    const portalSessionSetCookie = rawSetCookies.find((c: string) => c.startsWith('st_portal_session=')) || '';
    assert.ok(portalSessionSetCookie, 'Client login must set st_portal_session cookie');
    assert.ok(/httponly/i.test(portalSessionSetCookie), 'st_portal_session cookie must be HttpOnly');
    const portalCookieHeader = portalSessionSetCookie.split(';')[0];

    // Wrong password MUST fail
    const clientLoginBad = await fetch(`${baseUrl}/api/portal/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: clientTempEmail, password: 'WrongPassword123!' }),
    });
    assert.equal(clientLoginBad.status, 401, 'Invalid client password must return 401');

    // Verify client project endpoint works using HttpOnly session cookie, and rejects ?code= / x-portal-code
    if (Array.isArray(clientLoginJson.projects) && clientLoginJson.projects.length > 0) {
      const projectId = clientLoginJson.projects[0].id;
      const projRes = await fetch(
        `${baseUrl}/api/portal/project/${encodeURIComponent(projectId)}`,
        { headers: { Cookie: portalCookieHeader } }
      );
      assert.equal(projRes.status, 200, 'Authenticated client must be able to fetch project detail via session cookie');

      const storedClientForCode = adminStore.getClientById(clientLoginJson.client.id);
      if (storedClientForCode?.portalAccessCode) {
        const queryBypass = await fetch(
          `${baseUrl}/api/portal/project/${encodeURIComponent(projectId)}?code=${encodeURIComponent(storedClientForCode.portalAccessCode)}`
        );
        assert.equal(queryBypass.status, 401, 'Query parameter ?code= auth must be disabled (401)');

        const headerBypass = await fetch(
          `${baseUrl}/api/portal/project/${encodeURIComponent(projectId)}`,
          { headers: { 'x-portal-code': storedClientForCode.portalAccessCode } }
        );
        assert.equal(headerBypass.status, 401, 'Header x-portal-code auth must be disabled (401)');
      }
    }

    // 4. Production Default-Off Security Enforcement
    process.env.NODE_ENV = 'production';
    adminStore.updateSettings({ enablePortalDemoAccess: false });

    const prodAdminInfo = await (await fetch(`${baseUrl}/api/portal-access-info/admin`)).json();
    assert.equal(prodAdminInfo.data.enabled, false, 'Admin demo access MUST be disabled by default in production');
    assert.equal(prodAdminInfo.data.password, undefined);
    assert.equal(prodAdminInfo.data.canGenerateTemp, false);

    const prodClientInfo = await (await fetch(`${baseUrl}/api/portal-access-info/client`)).json();
    assert.equal(prodClientInfo.data.enabled, false, 'Client demo access MUST be disabled by default in production');
    assert.equal(prodClientInfo.data.password, undefined);

    const prodGenAdmin = await fetch(`${baseUrl}/api/portal-access-info/admin/generate-temp`, {
      method: 'POST',
    });
    assert.equal(prodGenAdmin.status, 404, 'Removed temp admin password endpoint MUST return 404 in production');

    const prodGenClient = await fetch(`${baseUrl}/api/portal-access-info/client/generate-temp`, {
      method: 'POST',
    });
    assert.equal(prodGenClient.status, 403, 'Temp client password generation MUST return 403 in production');

    // Explicit Admin Settings override enables it in production when desired
    adminStore.updateSettings({ enablePortalDemoAccess: true });
    const prodOverrideInfo = await (await fetch(`${baseUrl}/api/portal-access-info/admin`)).json();
    assert.equal(prodOverrideInfo.data.enabled, true, 'Admin settings toggle should allow explicit opt-in');
    adminStore.updateSettings({ enablePortalDemoAccess: false });
    process.env.NODE_ENV = 'test';

    // 5. Static Security Scan: ZERO Hardcoded Passwords or Access Codes in Frontend Login Files
    const adminLoginSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/AdminLogin.tsx'),
      'utf8'
    );
    const portalLoginSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/portal/PortalLogin.tsx'),
      'utf8'
    );
    const accessModalSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/common/PortalAccessInfoModal.tsx'),
      'utf8'
    );

    assert.ok(
      !portalLoginSrc.includes('PTN-8821'),
      'PortalLogin.tsx MUST NOT contain hardcoded access code PTN-8821'
    );
    assert.ok(
      !adminLoginSrc.includes('STAdm#') && !adminLoginSrc.includes('admin123'),
      'AdminLogin.tsx MUST NOT hardcode passwords'
    );
    assert.ok(
      !accessModalSrc.includes('PTN-8821') && !accessModalSrc.includes('STAdm#'),
      'PortalAccessInfoModal.tsx MUST NOT hardcode passwords'
    );
    assert.ok(
      accessModalSrc.includes('Demo Access') && accessModalSrc.includes('Copied Successfully'),
      'PortalAccessInfoModal must include subtle Demo Access trigger and Copied Successfully toast'
    );

    // =========================================================================
    // BAGIAN 2: DEMO REQUEST MUST WAIT FOR ADMIN APPROVAL
    // =========================================================================

    const adminToken = issueAdminToken({
      email: 'admin@smarttech.id',
      name: 'Smart Tech Reviewer',
    });
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };

    // 6. Submitting Demo Request -> Pending Approval, Not Granted, Exact Indonesian Message, CRM Lead Created
    const submitRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Rina Kusuma',
        email: 'rina@kusumabridal.id',
        whatsapp: '081355551234',
        businessName: 'Kusuma Bridal House',
        businessCategory: 'Fashion & Retail',
        businessWebsite: 'https://kusumabridal.id',
        selectedService: 'E-Commerce Website',
        consent: true,
        visitorKey: 'visitor_approval_test_1',
      }),
    });
    assert.equal(submitRes.status, 201);
    const submitJson = await submitRes.json();
    assert.equal(submitJson.granted, false, 'Newly submitted demo request MUST NOT grant access immediately');
    assert.equal(submitJson.approvalStatus, 'Pending Approval');
    assert.equal(submitJson.accessStatus, 'Not Granted');
    assert.equal(submitJson.message, EXPECTED_PENDING_MSG);
    assert.equal(submitJson.data.grant, undefined, 'Pending request MUST NOT include active grant object');

    const reqId1: string = submitJson.data.registrationId;
    const reqToken1: string = submitJson.data.token;
    const leadId1: string = submitJson.data.leadId;

    // Stored record has NO grantedAt / expiresAt while Pending Approval
    const pendingRec = adminStore.getDemoRegistrationById(reqId1);
    assert.ok(pendingRec, 'Pending request must be saved in store');
    assert.equal(pendingRec.approvalStatus, 'Pending Approval');
    assert.equal(pendingRec.accessStatus, 'Not Granted');
    assert.equal(pendingRec.grantedAt, undefined, 'grantedAt MUST be undefined before Admin approval');
    assert.equal(pendingRec.expiresAt, undefined, 'expiresAt MUST be undefined before Admin approval');
    assert.equal(pendingRec.pipelineStatus, 'New Demo Request');
    assert.equal(
      pendingRec.customerNotification?.status,
      'recorded_in_system',
      'Notification status must honestly report recorded_in_system when no email provider is configured'
    );

    // 7. Direct URL & API Bypass Strictly Blocked While Pending Approval (Including ?token= Fake Query)
    const verifyPending = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique&token=bypass-attempt`,
      { headers: { 'X-Demo-Token': reqToken1 } }
    );
    const verifyPendingJson = await verifyPending.json();
    assert.equal(verifyPendingJson.granted, false, 'Pending Approval MUST NOT unlock /verify');
    assert.equal(verifyPendingJson.accessState, 'Pending Approval');
    assert.equal(verifyPendingJson.approvalStatus, 'Pending Approval');
    assert.equal(verifyPendingJson.accessStatus, 'Not Granted');
    assert.equal(verifyPendingJson.requestInfo?.customerNotificationMessage, EXPECTED_PENDING_MSG);

    const contentPending = await fetch(
      `${baseUrl}/api/demo-access/content/fashion-boutique?token=bypass-attempt`,
      { headers: { 'X-Demo-Token': reqToken1 } }
    );
    assert.equal(contentPending.status, 403, 'Pending Approval MUST return 403 on /content/:slug');
    const contentPendingJson = await contentPending.json();
    assert.equal(contentPendingJson.accessState, 'Pending Approval');

    // 8. Unauthenticated Users CANNOT Approve, Reject, Review, or List Demo Approvals
    assert.equal((await fetch(`${baseUrl}/api/admin/demo-approvals`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(reqId1)}/approve`, {
          method: 'POST',
        })
      ).status,
      401
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(reqId1)}/reject`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'Unauthorized attempt' }),
        })
      ).status,
      401
    );

    // 9. Request Appears in Admin Dashboard `Demo Approval Requests` with Pending Count
    const approvalsRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals?approvalStatus=${encodeURIComponent('Pending Approval')}`,
      { headers: adminHeaders }
    );
    assert.equal(approvalsRes.status, 200);
    const approvalsJson = await approvalsRes.json();
    assert.ok(approvalsJson.pendingCount >= 1, 'Pending count must reflect pending request');
    const foundPending = approvalsJson.data.registrations.find(
      (r: { id: string }) => r.id === reqId1
    );
    assert.ok(foundPending, 'Pending request must appear in /api/admin/demo-approvals');

    // Notifications endpoint also exposes live pendingDemoApprovalsCount
    const notifRes = await fetch(`${baseUrl}/api/admin/notifications`, { headers: adminHeaders });
    const notifJson = await notifRes.json();
    assert.ok(notifJson.pendingDemoApprovalsCount >= 1);

    // 10. Admin Marks Under Review & Adds Admin Note -> Still Blocked Until Approved
    const reviewRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(reqId1)}/review`,
      { method: 'POST', headers: adminHeaders }
    );
    assert.equal(reviewRes.status, 200);
    assert.equal((await reviewRes.json()).data.approvalStatus, 'Under Review');

    const verifyUnderReview = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
        headers: { 'X-Demo-Token': reqToken1 },
      })
    ).json();
    assert.equal(verifyUnderReview.granted, false, 'Under Review MUST STILL block demo access');
    assert.equal(verifyUnderReview.accessState, 'Under Review');

    const noteRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(reqId1)}/notes`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Sudah verifikasi profil Instagram & website bisnis prospek.' }),
      }
    );
    assert.equal(noteRes.status, 201);

    // 11. Admin Approves -> Issues One-Time Access Code, Status = Awaiting Redemption (NOT Active Yet!), Then Redemption Starts 168h
    const approveRes = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(reqId1)}/approve`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Disetujui untuk presentasi direksi Kusuma Bridal.' }),
      }
    );
    assert.equal(approveRes.status, 200);
    const approveJson = await approveRes.json();
    assert.ok(approveJson.accessCode && approveJson.accessCode.startsWith('ST-'), 'Approve must return one-time CSPRNG access code');
    assert.equal(approveJson.data.approvalStatus, 'Approved');
    assert.equal(approveJson.data.codeStatus, 'Active');
    assert.equal(approveJson.data.accessStatus, 'Awaiting Redemption', 'Approving MUST NOT unlock demo before code redemption');
    assert.ok(approveJson.data.approvedAt, 'approvedAt must be set');
    assert.equal(approveJson.data.grantedAt, undefined, 'grantedAt MUST remain undefined until code redemption');
    assert.equal(approveJson.data.expiresAt, undefined, 'expiresAt MUST remain undefined until code redemption');
    assert.ok(
      approveJson.data.accessGrantTokenHash && approveJson.data.accessGrantTokenHash.length === 64,
      'Approved request must store SHA-256 code hash'
    );
    assert.ok(
      Array.isArray(approveJson.data.approvalHistory) && approveJson.data.approvalHistory.length >= 3,
      'Approval audit trail must log submitted, under_review, code_generated, and approved events'
    );

    // Before redeeming code, /verify and /content/:slug MUST STILL stay locked (Awaiting Redemption)
    const verifyAwaiting = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
        headers: { 'X-Demo-Token': reqToken1 },
      })
    ).json();
    assert.equal(verifyAwaiting.granted, false);
    assert.equal(verifyAwaiting.accessState, 'Awaiting Redemption');

    // Now prospect redeems the code -> unlocks cleanly and starts 168h timer!
    const redeemRes = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SmartTechDemoGate' },
      body: JSON.stringify({ slug: 'fashion-boutique', code: approveJson.accessCode }),
    });
    assert.equal(redeemRes.status, 200);
    const redeemJson = await redeemRes.json();
    assert.equal(redeemJson.granted, true);
    const redeemedToken: string = redeemJson.token;
    assert.equal(
      Date.parse(redeemJson.grant.expiresAt) - Date.parse(redeemJson.grant.demoAccessStartedAt),
      DEMO_SESSION_TTL_MS,
      'Validity MUST be exactly 168 hours from redemption timestamp'
    );

    const verifyApproved = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
        headers: { 'X-Demo-Token': redeemedToken },
      })
    ).json();
    assert.equal(verifyApproved.granted, true);
    assert.equal(verifyApproved.grant.accessStatus, 'Active');
    assert.equal(verifyApproved.approvedMessage, EXPECTED_APPROVED_MSG);

    const contentApproved = await fetch(
      `${baseUrl}/api/demo-access/content/fashion-boutique`,
      { headers: { 'X-Demo-Token': redeemedToken } }
    );
    assert.equal(contentApproved.status, 200);

    // 12. Strict 168-Hour Calculation Test: Submitted at T0, Approved +24h, Redeemed +4h -> Expires at T_redeem + 168h (NOT T0 or T_approve!)
    const t0 = Date.now() - 48 * 60 * 60 * 1000;
    const tApprove = t0 + 24 * 60 * 60 * 1000;
    const tRedeem = tApprove + 4 * 60 * 60 * 1000;
    const restoranDemo = adminStore.resolveDemoBySlug('restoran');
    assert.ok(restoranDemo, 'restoran demo must exist');
    const delayedReg = adminStore.registerDemoAccess({
      demo: restoranDemo,
      demoUrl: 'https://smarttech.id/demo/restoran',
      fullName: 'Hendra Wijaya',
      email: 'hendra@wijayakitchen.id',
      whatsapp: '081277778888',
      businessName: 'Wijaya Kitchen Group',
      businessCategory: 'Culinary & Restaurant',
      selectedService: 'Website Development',
      consent: true,
      submittedAtMs: t0,
    });
    assert.equal(delayedReg.registration.approvalStatus, 'Pending Approval');
    assert.equal(delayedReg.registration.grantedAt, undefined);
    assert.equal(delayedReg.registration.expiresAt, undefined);

    const delayedApprove = adminStore.approveDemoRequest(
      delayedReg.registration.id,
      'Admin QA',
      'Approved 24 hours after submission',
      tApprove
    );
    assert.equal(delayedApprove.success, true);
    assert.equal(delayedApprove.registration!.accessStatus, 'Awaiting Redemption');
    assert.equal(delayedApprove.registration!.expiresAt, undefined);

    const delayedRedeem = adminStore.redeemDemoAccessCode({
      code: delayedApprove.plaintextCode!,
      canonicalSlug: restoranDemo.slug,
      nowMs: tRedeem,
    });
    assert.equal(delayedRedeem.success, true);
    const redeemedDelayed = delayedRedeem.registration!;
    assert.equal(Date.parse(redeemedDelayed.registeredAt), t0);
    assert.equal(Date.parse(redeemedDelayed.approvedAt!), tApprove);
    assert.equal(Date.parse(redeemedDelayed.codeRedeemedAt!), tRedeem);
    assert.equal(Date.parse(redeemedDelayed.demoAccessStartedAt!), tRedeem);
    assert.equal(
      Date.parse(redeemedDelayed.expiresAt!) - tRedeem,
      168 * 60 * 60 * 1000,
      '168-hour expiration MUST start from code redemption timestamp, NOT registeredAt or approvedAt'
    );

    // 13. Cross-Device Returning Prospect Status Check (`POST /api/demo-access/check-status`)
    // Strictly READ-ONLY: requestId + email MUST NEVER issue st_demo_access or unlock demo without code entry
    const wrongEmailCheck = await fetch(`${baseUrl}/api/demo-access/check-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        requestId: reqId1,
        email: 'wrong@otherdomain.id',
      }),
    });
    assert.equal(wrongEmailCheck.status, 404, 'Mismatched email must be rejected with 404');

    const goodCheck = await fetch(`${baseUrl}/api/demo-access/check-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        requestId: reqId1,
        email: 'rina@kusumabridal.id',
      }),
    });
    assert.equal(goodCheck.status, 200);
    const goodCheckCookie = goodCheck.headers.get('set-cookie') || '';
    assert.ok(
      !goodCheckCookie.includes('st_demo_access='),
      'Read-only /check-status MUST NEVER mint a st_demo_access cookie from requestId + email'
    );
    const goodCheckJson = await goodCheck.json();
    assert.equal(
      goodCheckJson.granted,
      false,
      'Read-only /check-status MUST NEVER return granted: true without manual code redemption'
    );
    assert.equal(goodCheckJson.approvalStatus, 'Approved');
    assert.equal(goodCheckJson.codeStatus, 'Redeemed');

    // 14. Admin Rejection: Mandatory Reason (>= 5 chars), Blocks Access Permanently, Exact Indonesian Message
    const submitRejectRes = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'hotel-resort',
        fullName: 'Bambang Test',
        email: 'bambang@competitor.example',
        whatsapp: '081900001111',
        businessName: 'Competitor Agency',
        businessCategory: 'Hotel & Hospitality',
        selectedService: 'Website Development',
        consent: true,
      }),
    });
    assert.equal(submitRejectRes.status, 201);
    const rejectReqJson = await submitRejectRes.json();
    const rejectReqId: string = rejectReqJson.data.registrationId;
    const rejectReqToken: string = rejectReqJson.data.token;

    // Short / empty reason MUST fail with 400
    const badReject = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(rejectReqId)}/reject`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'no' }),
      }
    );
    assert.equal(badReject.status, 400, 'Rejection reason < 5 chars MUST be rejected with 400');

    // Valid rejection reason succeeds
    const okReject = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(rejectReqId)}/reject`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: 'Data bisnis tidak terverifikasi dan berasal dari kompetitor langsung.',
        }),
      }
    );
    assert.equal(okReject.status, 200);
    const okRejectJson = await okReject.json();
    assert.equal(okRejectJson.customerMessage, EXPECTED_REJECTED_MSG);
    assert.equal(okRejectJson.data.approvalStatus, 'Rejected');
    assert.equal(okRejectJson.data.accessStatus, 'Not Granted');
    assert.equal(okRejectJson.data.accessGrantTokenHash, undefined);

    // Rejected request is strictly blocked on /verify and /content/:slug
    const verifyRejected = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=hotel-resort`, {
        headers: { 'X-Demo-Token': rejectReqToken },
      })
    ).json();
    assert.equal(verifyRejected.granted, false);
    assert.equal(verifyRejected.accessState, 'Rejected');
    assert.equal(verifyRejected.requestInfo?.customerNotificationMessage, EXPECTED_REJECTED_MSG);

    const contentRejected = await fetch(
      `${baseUrl}/api/demo-access/content/hotel-resort`,
      { headers: { 'X-Demo-Token': rejectReqToken } }
    );
    assert.equal(contentRejected.status, 403);

    // 15. Responsive Mobile & Exact Indonesian Copy Check on Frontend Components
    const gateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/public/DemoAccessGate.tsx'),
      'utf8'
    );
    const approvalViewSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/admin/DemoApprovalRequestsView.tsx'),
      'utf8'
    );

    assert.ok(gateSrc.includes(EXPECTED_PENDING_MSG), 'DemoAccessGate must include exact Indonesian pending message');
    assert.ok(gateSrc.includes('Your Private Demo Access'), 'DemoAccessGate must include Your Private Demo Access heading');
    assert.ok(gateSrc.includes(EXPECTED_REJECTED_MSG), 'DemoAccessGate must include exact Indonesian rejected message');
    assert.ok(gateSrc.includes('/api/demo-access/redeem'), 'DemoAccessGate must call /api/demo-access/redeem');
    assert.ok(gateSrc.includes('/api/demo-access/check-status'), 'DemoAccessGate must support returning status check');
    assert.ok(accessModalSrc.includes('max-h-[85dvh]') || accessModalSrc.includes('max-h-[90dvh]'));
    assert.ok(accessModalSrc.includes('min-h-[44px]'));
    assert.ok(approvalViewSrc.includes('Demo Requests'));
    assert.ok(approvalViewSrc.includes('overflow-y-auto'));

    console.log(
      '✅ All 15 Portal Login Credentials & Admin Approval Demo Access E2E tests passed!'
    );
  } finally {
    server.close();
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalAppEnv === undefined) delete process.env.APP_ENV;
    else process.env.APP_ENV = originalAppEnv;
    if (originalEnableFlag === undefined) delete process.env.ENABLE_PORTAL_DEMO_ACCESS;
    else process.env.ENABLE_PORTAL_DEMO_ACCESS = originalEnableFlag;
    if (originalAdminPass === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = originalAdminPass;
    if (originalClientPass === undefined) delete process.env.CLIENT_DEMO_PASSWORD;
    else process.env.CLIENT_DEMO_PASSWORD = originalClientPass;

    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Portal Credentials & Admin Approval tests failed:', err);
  process.exit(1);
});
