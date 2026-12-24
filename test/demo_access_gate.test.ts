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

async function runTests() {
  const { app } = await import('../server.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');
  const { issueAdminToken } = await import('../src/server/adminAuth.ts');
  const { DEMO_SESSION_TTL_MS } = await import('../src/server/demoAccessAuth.ts');
  const { buildDemoShareWhatsAppMessage } = await import(
    '../src/components/admin/DemoManagementView.tsx'
  );
  const {
    buildExpiringSoonWhatsAppMessage,
    buildExpiredWhatsAppMessage,
  } = await import('../src/components/admin/DemoLeadsView.tsx');

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('Running 7-Day Demo Access Gate, Expiration & Sales Follow-Up E2E verification...');

    // 1. Unique Demo Links & Aliases Resolve Properly
    const resFashion = await fetch(`${baseUrl}/api/demo-access/resolve/fashion-boutique`);
    assert.equal(resFashion.status, 200, 'fashion-boutique should resolve');
    const fashionJson = await resFashion.json();
    assert.equal(fashionJson.data.id, 'DEMO001');
    assert.equal(fashionJson.data.slug, 'fashion-boutique');
    assert.equal(fashionJson.data.targetRoute, '/elane-boutique');

    const resRestaurantAlias = await fetch(`${baseUrl}/api/demo-access/resolve/restaurant`);
    assert.equal(resRestaurantAlias.status, 200, 'restaurant alias should resolve');
    assert.equal((await resRestaurantAlias.json()).data.slug, 'restoran');

    const resHotelAlias = await fetch(`${baseUrl}/api/demo-access/resolve/hotel`);
    assert.equal(resHotelAlias.status, 200, 'hotel alias should resolve');
    assert.equal((await resHotelAlias.json()).data.slug, 'hotel-resort');

    const resEventAlias = await fetch(`${baseUrl}/api/demo-access/resolve/event`);
    assert.equal(resEventAlias.status, 200, 'event alias should resolve');
    assert.equal((await resEventAlias.json()).data.slug, 'event-venue');

    const resCompanyAlias = await fetch(`${baseUrl}/api/demo-access/resolve/company-profile`);
    assert.equal(resCompanyAlias.status, 200, 'company-profile alias should resolve');
    assert.equal((await resCompanyAlias.json()).data.slug, 'developer-properti');

    // 2. Mandatory Gate Before Registration (No Direct URL Bypass)
    const verifyBefore = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`
    );
    assert.equal(verifyBefore.status, 200);
    const verifyBeforeJson = await verifyBefore.json();
    assert.equal(verifyBeforeJson.granted, false, 'Unregistered visitor MUST be gated');
    assert.equal(verifyBeforeJson.accessState, 'Unregistered');

    const contentBefore = await fetch(
      `${baseUrl}/api/demo-access/content/fashion-boutique`
    );
    assert.equal(contentBefore.status, 401, 'Unregistered /content/:slug MUST return 401');

    // Tampered token MUST be rejected
    const verifyTampered = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`,
      { headers: { 'X-Demo-Token': 'eyJzaWQiOiJmYWtlIn0.fakesig' } }
    );
    assert.equal((await verifyTampered.json()).granted, false, 'Tampered token must be rejected');

    // 3. Track Visitor Opening Link & Viewing Registration
    const trackOpen = await fetch(`${baseUrl}/api/demo-access/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        eventType: 'link_opened',
        visitorKey: 'test_visitor_alpha',
      }),
    });
    assert.equal(trackOpen.status, 201);

    const trackView = await fetch(`${baseUrl}/api/demo-access/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        eventType: 'registration_viewed',
        visitorKey: 'test_visitor_alpha',
      }),
    });
    assert.equal(trackView.status, 201);

    // 4. Validation & Anti-Spam Checks
    const badConsent = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Dewi Kartika',
        email: 'dewi@kartikaboutique.id',
        whatsapp: '081234567890',
        businessName: 'Kartika Bridal Studio',
        selectedService: 'E-Commerce Website',
        consent: false,
      }),
    });
    assert.equal(badConsent.status, 400, 'Missing consent must return 400');

    const badWebsite = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Dewi Kartika',
        email: 'dewi@kartikaboutique.id',
        whatsapp: '081234567890',
        businessName: 'Kartika Bridal Studio',
        businessWebsite: 'javascript:alert(1)',
        selectedService: 'E-Commerce Website',
        consent: true,
      }),
    });
    assert.equal(badWebsite.status, 400, 'javascript: website URL must be rejected');

    const honeypotBot = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Bot User',
        email: 'bot@example.com',
        whatsapp: '081234567890',
        businessName: 'Spam Inc',
        selectedService: 'Website Development',
        consent: true,
        company_fax: 'bot-filled-value',
      }),
    });
    assert.equal(honeypotBot.status, 400, 'Filled honeypot must be rejected');

    // 5. Registration Enters Pending Approval (Zero Immediate Access) -> Admin Approves -> Exact 168-Hour Access Begins
    const reg1 = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'fashion-boutique',
        fullName: 'Dewi Kartika',
        email: 'dewi@kartikaboutique.id',
        whatsapp: '0812-9876-5432',
        businessName: 'Kartika Bridal Studio',
        businessCategory: 'Fashion & Retail',
        businessWebsite: 'kartikabridal.id',
        selectedService: 'E-Commerce Website',
        consent: true,
        visitorKey: 'test_visitor_alpha',
      }),
    });
    assert.equal(reg1.status, 201, 'Valid registration should succeed with 201');
    const setCookieHeader = reg1.headers.get('set-cookie') || '';
    assert.ok(
      setCookieHeader.includes('st_demo_access=') && setCookieHeader.includes('HttpOnly'),
      'Server must issue HttpOnly demo session cookie'
    );
    const reg1Json = await reg1.json();
    const demoToken1: string = reg1Json.data.token;
    const leadId1: string = reg1Json.data.leadId;
    const requestId1: string = reg1Json.data.registrationId;
    assert.ok(demoToken1 && demoToken1.includes('.'), 'Signed tracking token must be issued');
    assert.equal(reg1Json.granted, false, 'New registration must wait for Admin approval');
    assert.equal(reg1Json.approvalStatus, 'Pending Approval');
    assert.equal(reg1Json.accessStatus, 'Not Granted');
    assert.equal(reg1Json.data.isRepeatContact, false);
    assert.ok(requestId1.startsWith('DREQ-'), 'Request ID must use DREQ-YYYY-NNNN format');

    // Must be blocked before Admin approval
    const verifyPending1 = await (
      await fetch(`${baseUrl}/api/demo-access/verify?slug=fashion-boutique`, {
        headers: { 'X-Demo-Token': demoToken1 },
      })
    ).json();
    assert.equal(verifyPending1.granted, false, 'Pending request must NOT unlock demo');
    assert.equal(verifyPending1.accessState, 'Pending Approval');

    // Admin approves request -> issues single-use access code (does NOT unlock yet)
    const adminToken = issueAdminToken({
      email: 'admin@smarttech.id',
      name: 'Smart Tech Admin',
    });
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };

    const approve1 = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestId1)}/approve`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Disetujui untuk pengujian E2E' }),
      }
    );
    assert.equal(approve1.status, 200, 'Admin approval must succeed');
    const approve1Json = await approve1.json();
    const accessCode1: string = approve1Json.accessCode;
    assert.ok(accessCode1 && accessCode1.startsWith('ST-'));
    assert.equal(approve1Json.data.accessStatus, 'Awaiting Redemption');

    // Redeem access code -> 168-hour timer starts strictly at redemption time
    const redeem1 = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': demoToken1,
      },
      body: JSON.stringify({ slug: 'fashion-boutique', code: accessCode1 }),
    });
    assert.equal(redeem1.status, 200, 'Code redemption must succeed');
    const redeem1Json = await redeem1.json();
    const activeToken1: string = redeem1Json.token;

    const startedMs = Date.parse(redeem1Json.grant.demoAccessStartedAt);
    const expiresMs = Date.parse(redeem1Json.grant.expiresAt);
    assert.equal(
      expiresMs - startedMs,
      DEMO_SESSION_TTL_MS,
      'Demo access duration MUST be exactly 7 x 24 hours (168 hours) from code redemption'
    );
    assert.equal(DEMO_SESSION_TTL_MS, 168 * 60 * 60 * 1000);
    assert.equal(redeem1Json.grant.accessStatus, 'Active');

    // 6. Opening Demo via /verify + /content/:slug -> Strict Cross-Slug Isolation, Visit Tracking & Condition C Notification
    const verifyGranted = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`,
      { headers: { 'X-Demo-Token': activeToken1 } }
    );
    const verifyGrantedJson = await verifyGranted.json();
    assert.equal(verifyGrantedJson.granted, true);
    assert.equal(verifyGrantedJson.mode, 'registered');
    assert.equal(verifyGrantedJson.leadId, leadId1);
    assert.equal(verifyGrantedJson.grant.requestId, requestId1);
    assert.ok(verifyGrantedJson.grant.totalAccessCount >= 1);

    const contentGranted = await fetch(
      `${baseUrl}/api/demo-access/content/fashion-boutique`,
      { headers: { 'X-Demo-Token': activeToken1 } }
    );
    assert.equal(contentGranted.status, 200, 'Authorized grant MUST receive 200 from /content/:slug');
    const contentJson = await contentGranted.json();
    assert.equal(contentJson.success, true);
    assert.equal(contentJson.mode, 'registered');
    assert.equal(contentJson.grant.requestId, requestId1);

    const verifyOtherDemo = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=restaurant`,
      { headers: { 'X-Demo-Token': activeToken1 } }
    );
    assert.equal(
      (await verifyOtherDemo.json()).granted,
      false,
      'Token scoped to fashion-boutique MUST NOT unlock restaurant demo'
    );

    const contentOtherDemo = await fetch(
      `${baseUrl}/api/demo-access/content/restaurant`,
      { headers: { 'X-Demo-Token': activeToken1 } }
    );
    assert.equal(contentOtherDemo.status, 401, 'Unauthorized slug must be blocked on /content/:slug');

    // Verify Condition C notification ("Demo Berhasil Diakses") fired & pipeline moved to "Demo Viewed"
    const regRecord1 = adminStore.getDemoRegistrationById(requestId1);
    assert.ok(regRecord1, 'Registration record must exist in store');
    assert.ok(regRecord1.firstAccessedAt, 'firstAccessedAt must be recorded');
    assert.ok(regRecord1.lastAccessedAt, 'lastAccessedAt must be recorded');
    assert.ok(regRecord1.totalAccessCount >= 1);
    assert.equal(regRecord1.pipelineStatus, 'Demo Viewed', 'First demo view must advance pipeline to Demo Viewed');
    assert.ok(regRecord1.notifiedFirstAccessAt, 'Condition C notification timestamp must be set');

    // 7. Repeat Registration with Normalized WhatsApp (+62812...) Deduplicates Lead & Preserves History
    const reg2 = await fetch(`${baseUrl}/api/demo-access/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Demo-Token': activeToken1,
      },
      body: JSON.stringify({
        slug: 'restaurant',
        fullName: 'Dewi Kartika',
        email: 'dewi.second@kartikaboutique.id',
        whatsapp: '+6281298765432', // Same phone as 0812-9876-5432
        businessName: 'Kartika Dining Group',
        businessCategory: 'Culinary & Restaurant',
        selectedService: 'Website Development',
        consent: true,
        visitorKey: 'test_visitor_alpha',
      }),
    });
    assert.equal(reg2.status, 201);
    const reg2Json = await reg2.json();
    const requestId2: string = reg2Json.data.registrationId;
    assert.equal(
      reg2Json.data.leadId,
      leadId1,
      'Normalized WhatsApp repeat contact must deduplicate to same CRM Lead ID'
    );
    assert.equal(reg2Json.data.isRepeatContact, true);

    const preRedeemToken2: string = reg2Json.data.token;
    // Before approving reg2, fashion-boutique is granted while restoran is still Pending Approval
    const verifyPending2 = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=restoran`,
      { headers: { 'X-Demo-Token': preRedeemToken2 } }
    );
    assert.equal((await verifyPending2.json()).granted, false);

    // Admin approves reg2 -> issues code -> redeem code -> now BOTH fashion-boutique and restoran unlock
    const approve2 = await fetch(
      `${baseUrl}/api/admin/demo-approvals/${encodeURIComponent(requestId2)}/approve`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Approved second demo request' }),
      }
    );
    assert.equal(approve2.status, 200);
    const accessCode2: string = (await approve2.json()).accessCode;

    const redeem2 = await fetch(`${baseUrl}/api/demo-access/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
        'X-Demo-Token': preRedeemToken2,
      },
      body: JSON.stringify({ slug: 'restoran', code: accessCode2 }),
    });
    assert.equal(redeem2.status, 200);
    const mergedToken: string = (await redeem2.json()).token;

    const verifyBoth1 = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`,
      { headers: { 'X-Demo-Token': mergedToken } }
    );
    const verifyBoth2 = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=restoran`,
      { headers: { 'X-Demo-Token': mergedToken } }
    );
    assert.equal((await verifyBoth1.json()).granted, true);
    assert.equal((await verifyBoth2.json()).granted, true);

    // 8. Admin Security Boundary — Public Cannot Access Admin Follow-up, Extension, or Revocation Routes
    assert.equal((await fetch(`${baseUrl}/api/admin/demo-leads`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/admin/demos`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId1)}/extend`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ addedHours: 72, reason: 'Unauthorized attempt' }),
        })
      ).status,
      401
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId1)}/revoke`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'Unauthorized revoke' }),
        })
      ).status,
      401
    );

    // 9. Condition A: Expiring Soon (<= 24 Hours Left) Triggers Automatic Notification & Status Transition
    const nowMs = Date.now();
    regRecord1.expiresAt = new Date(nowMs + 18 * 60 * 60 * 1000).toISOString(); // 18h left
    const notifSyncExpiring = await fetch(`${baseUrl}/api/admin/notifications`, {
      headers: adminHeaders,
    });
    assert.equal(notifSyncExpiring.status, 200);
    const notifExpiringJson = await notifSyncExpiring.json();
    const expiringNotif = notifExpiringJson.data.find(
      (n: { type: string; requestId?: string }) =>
        n.type === 'demo_expiring' && n.requestId === requestId1
    );
    assert.ok(expiringNotif, 'Condition A (demo_expiring) notification MUST fire when <= 24h left');
    assert.equal(expiringNotif.demoName, 'Fashion Rental & Boutique (ÉLANE BOUTIQUE)');
    assert.equal(regRecord1.accessStatus, 'Expiring Soon');
    assert.equal(
      regRecord1.pipelineStatus,
      'Follow-up Required',
      'Expiring uncontacted demo lead must escalate to Follow-up Required (not Lost)'
    );

    // Expiring Soon still allows viewing the demo with Expiring Soon badge
    const verifyExpiring = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`,
      { headers: { 'X-Demo-Token': mergedToken } }
    );
    const verifyExpiringJson = await verifyExpiring.json();
    assert.equal(verifyExpiringJson.granted, true);
    assert.equal(verifyExpiringJson.grant.accessStatus, 'Expiring Soon');

    // 10. Condition B: After 168 Hours -> Automatic Expired, Blocked /verify & /content/:slug, Notification Fired, Pipeline NOT Lost
    regRecord1.expiresAt = new Date(nowMs - 60 * 1000).toISOString(); // Expired 1 minute ago
    const notifSyncExpired = await fetch(`${baseUrl}/api/admin/notifications`, {
      headers: adminHeaders,
    });
    const notifExpiredJson = await notifSyncExpired.json();
    const expiredNotif = notifExpiredJson.data.find(
      (n: { type: string; requestId?: string }) =>
        n.type === 'demo_expired' && n.requestId === requestId1
    );
    assert.ok(expiredNotif, 'Condition B (demo_expired) notification MUST fire when > 168h');
    assert.equal(regRecord1.accessStatus, 'Expired');
    assert.notEqual(
      regRecord1.pipelineStatus,
      'Lost / Not Interested',
      'Expired access MUST NEVER automatically mark lead as Lost / Not Interested'
    );

    // Direct URL access after expiry MUST be blocked cleanly on BOTH /verify and /content/:slug
    const verifyExpired = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`,
      { headers: { 'X-Demo-Token': mergedToken } }
    );
    const verifyExpiredJson = await verifyExpired.json();
    assert.equal(verifyExpiredJson.granted, false, 'Expired demo MUST NOT grant access');
    assert.equal(verifyExpiredJson.accessState, 'Expired');
    assert.equal(verifyExpiredJson.expiredInfo.requestId, requestId1);

    const contentExpired = await fetch(
      `${baseUrl}/api/demo-access/content/fashion-boutique`,
      { headers: { 'X-Demo-Token': mergedToken } }
    );
    assert.equal(contentExpired.status, 403, 'Expired demo /content/:slug MUST return 403');
    assert.equal((await contentExpired.json()).accessState, 'Expired');

    // 11. Admin Extension Requires Mandatory Reason, Re-Enables Expired Access & Logs Audit Trail
    const extendMissingReason = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId1)}/extend`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ addedHours: 72, reason: 'ok' }),
      }
    );
    assert.equal(extendMissingReason.status, 400, 'Extension without >= 5 char reason MUST fail');

    const extendOk = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId1)}/extend`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addedHours: 168,
          reason: 'Klien meminta presentasi lanjutan ke direksi minggu depan.',
        }),
      }
    );
    assert.equal(extendOk.status, 200, 'Valid admin extension must succeed');
    const extendOkJson = await extendOk.json();
    assert.equal(extendOkJson.data.accessStatus, 'Extended');
    assert.equal(extendOkJson.data.extensions.length, 1);
    assert.equal(
      extendOkJson.data.extensions[0].reason,
      'Klien meminta presentasi lanjutan ke direksi minggu depan.'
    );
    assert.equal(extendOkJson.data.extensions[0].addedHours, 168);

    // Re-extended grant now unlocks the demo again immediately!
    const verifyAfterExtend = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=fashion-boutique`,
      { headers: { 'X-Demo-Token': mergedToken } }
    );
    const verifyAfterExtendJson = await verifyAfterExtend.json();
    assert.equal(verifyAfterExtendJson.granted, true, 'Extended access must re-enable demo');
    assert.equal(verifyAfterExtendJson.grant.accessStatus, 'Extended');

    // 12. Admin Revocation Immediately Blocks Active/Extended Demo Access
    const revokeRes = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId2)}/revoke`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Akses dicabut setelah evaluasi internal selesai.' }),
      }
    );
    assert.equal(revokeRes.status, 200);
    assert.equal((await revokeRes.json()).data.accessStatus, 'Revoked');

    const verifyRevoked = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=restoran`,
      { headers: { 'X-Demo-Token': mergedToken } }
    );
    const verifyRevokedJson = await verifyRevoked.json();
    assert.equal(verifyRevokedJson.granted, false, 'Revoked demo MUST be blocked immediately');
    assert.equal(verifyRevokedJson.accessState, 'Revoked');

    const contentRevoked = await fetch(
      `${baseUrl}/api/demo-access/content/restoran`,
      { headers: { 'X-Demo-Token': mergedToken } }
    );
    assert.equal(contentRevoked.status, 403, 'Revoked /content/:slug MUST return 403');

    // 13. Sales Follow-Up Actions: Assign Sales PIC, Mark Contacted, 11-Stage Pipeline, Note, Create Proposal
    const assignRes = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId1)}/assign-sales`,
      {
        method: 'PATCH',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ salesPic: 'Budi Santoso' }),
      }
    );
    assert.equal(assignRes.status, 200);
    assert.equal((await assignRes.json()).data.assignedMarketing, 'Budi Santoso');
    assert.equal(adminStore.getDemoRegistrationById(requestId1)?.salesPic, 'Budi Santoso');

    const contactedRes = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId1)}/mark-contacted`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'WhatsApp', note: 'Sudah dihubungi via WA, respon positif.' }),
      }
    );
    assert.equal(contactedRes.status, 200);
    assert.equal((await contactedRes.json()).data.status, 'Contacted');
    assert.equal(adminStore.getDemoRegistrationById(requestId1)?.pipelineStatus, 'Contacted');

    // Updating pipeline status MUST NOT alter accessStatus
    const statusPatch = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId1)}/status`,
      {
        method: 'PATCH',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Qualified' }),
      }
    );
    assert.equal(statusPatch.status, 200);
    assert.equal(
      adminStore.getDemoRegistrationById(requestId1)?.accessStatus,
      'Extended',
      'Sales pipeline update must keep accessStatus strictly separate'
    );

    const notePost = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(leadId1)}/notes`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Client tertarik fitur rental appointment bridal.' }),
      }
    );
    assert.equal(notePost.status, 201);

    // Create Proposal directly from Demo Lead -> creates CRM Client + Proposal & moves pipeline to Proposal Sent
    const proposalRes = await fetch(
      `${baseUrl}/api/admin/demo-leads/${encodeURIComponent(requestId1)}/create-proposal`,
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      }
    );
    assert.equal(proposalRes.status, 201, 'Create Proposal from Demo Lead must return 201');
    const proposalJson = await proposalRes.json();
    assert.ok(proposalJson.data.proposal?.id, 'Created proposal must have ID');
    assert.ok(proposalJson.data.client?.id, 'Linked CRM client must have ID');
    assert.equal(
      adminStore.getDemoRegistrationById(requestId1)?.pipelineStatus,
      'Proposal Sent'
    );

    // 14. Strict Access Enforcement (no implicit admin bypass), KPI Dashboard & Filters
    const adminPreviewVerify = await fetch(
      `${baseUrl}/api/demo-access/verify?slug=hotel`,
      { headers: adminHeaders }
    );
    const adminPreviewJson = await adminPreviewVerify.json();
    assert.equal(adminPreviewJson.granted, false, 'Admin header must not bypass manual demo code verification');
    assert.equal(adminPreviewJson.mode, undefined, 'Legacy implicit admin_preview bypass must stay disabled');

    const demoLeadsRes = await fetch(
      `${baseUrl}/api/admin/demo-leads?salesPic=${encodeURIComponent('Budi Santoso')}&accessStatus=Extended`,
      { headers: adminHeaders }
    );
    assert.equal(demoLeadsRes.status, 200);
    const demoLeadsJson = await demoLeadsRes.json();
    assert.equal(demoLeadsJson.data.registrations.length, 1);
    assert.equal(demoLeadsJson.data.registrations[0].id, requestId1);
    assert.equal(demoLeadsJson.data.registrations[0].salesPic, 'Budi Santoso');

    const allDemoLeadsRes = await fetch(`${baseUrl}/api/admin/demo-leads`, {
      headers: adminHeaders,
    });
    const allDemoLeadsJson = await allDemoLeadsRes.json();
    const kpis = allDemoLeadsJson.data.analytics;
    assert.ok(kpis.totalDemoRequests >= 2);
    assert.ok(kpis.activeDemoAccess >= 1);
    assert.ok(kpis.revokedDemoAccess >= 1);
    assert.ok(kpis.totalDemoViewed >= 1);
    assert.ok(kpis.proposalsSent >= 1);
    assert.equal(typeof kpis.conversionRate, 'number');
    assert.ok(Array.isArray(allDemoLeadsJson.data.filterOptions.salesPics));

    const csvRes = await fetch(`${baseUrl}/api/admin/demo-leads/export`, {
      headers: adminHeaders,
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Website Demo Registration'));
    assert.ok(csvText.includes('Dewi Kartika'));
    assert.ok(csvText.includes('Extended'));
    assert.ok(csvText.includes('Proposal Sent'));

    // 15. Admin Demo Management CRUD & Active/Inactive Toggle
    const demosRes = await fetch(`${baseUrl}/api/admin/demos`, {
      headers: adminHeaders,
    });
    assert.equal(demosRes.status, 200);
    assert.ok((await demosRes.json()).data.length >= 25, 'Should contain all 25 seeded demos');

    const createDemoRes = await fetch(`${baseUrl}/api/admin/demos`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Luxury Watch Atelier Demo',
        category: 'Luxury Retail',
        slug: 'luxury-watch-atelier',
        shortDescription: 'Interactive bespoke horology showcase.',
      }),
    });
    assert.equal(createDemoRes.status, 201);
    const createdDemo = (await createDemoRes.json()).data;

    const toggleRes = await fetch(
      `${baseUrl}/api/admin/demos/${encodeURIComponent(createdDemo.id)}/toggle`,
      {
        method: 'PATCH',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: false }),
      }
    );
    assert.equal(toggleRes.status, 200);

    const resolveInactive = await fetch(
      `${baseUrl}/api/demo-access/resolve/luxury-watch-atelier`
    );
    assert.equal(resolveInactive.status, 403, 'Inactive demo must block public visitors');

    // 16. Privacy Data Deletion Request Endpoint
    const delRes = await fetch(`${baseUrl}/api/privacy/data-deletion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'dewi@kartikaboutique.id',
        whatsapp: '081298765432',
        reason: 'Testing privacy deletion workflow',
      }),
    });
    assert.equal(delRes.status, 201);

    // 17. Verify All Exact Indonesian WhatsApp Templates (Share + Expiring Soon + Expired)
    const shareMsg = buildDemoShareWhatsAppMessage(
      'https://smarttech.id/demo/fashion-boutique'
    );
    assert.ok(
      shareMsg.includes(
        'Halo, kami dari Smart Tech Digital Indonesia ingin membagikan demo website yang mungkin sesuai dengan kebutuhan bisnis Anda.'
      )
    );
    assert.ok(shareMsg.includes('https://smarttech.id/demo/fashion-boutique'));

    const expiringWa = buildExpiringSoonWhatsAppMessage('Dewi Kartika');
    assert.ok(
      expiringWa.includes(
        'Halo Dewi Kartika, terima kasih telah mencoba demo website dari Smart Tech Digital Indonesia.'
      )
    );
    assert.ok(
      expiringWa.includes(
        'Kami ingin mengetahui apakah demo yang Anda lihat sudah sesuai dengan kebutuhan bisnis Anda.'
      )
    );

    const expiredWa = buildExpiredWhatsAppMessage('Dewi Kartika');
    assert.ok(
      expiredWa.includes(
        'Halo Dewi Kartika, masa akses demo Smart Tech yang sebelumnya kami berikan telah berakhir.'
      )
    );
    assert.ok(
      expiredWa.includes(
        'Kami ingin menindaklanjuti apakah Anda tertarik melanjutkan pengembangan solusi tersebut untuk bisnis Anda.'
      )
    );

    // 18. Verify UI Copy, Dedicated Expired View & Zero localStorage Anti-Pattern
    const gateSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/public/DemoAccessGate.tsx'),
      'utf8'
    );
    assert.ok(gateSrc.includes('Your Private Demo Access'));
    assert.ok(gateSrc.includes('Activate Demo'));
    assert.ok(gateSrc.includes('Ajukan Akses Demo'));
    assert.ok(gateSrc.includes('Demo Access Expired'));
    assert.ok(gateSrc.includes('7 × 24 jam'));
    assert.ok(gateSrc.includes('/api/demo-access/content/'));
    assert.ok(!gateSrc.includes('localStorage'), 'DemoAccessGate must NOT store access tokens in localStorage');

    console.log('✅ All 7-Day Demo Access Gate, Expiration & Sales Follow-Up E2E tests passed!');
  } finally {
    server.close();
    if (originalStoreBackup !== null) {
      fs.writeFileSync(STORE_FILE, originalStoreBackup, 'utf8');
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Demo Access Gate tests failed:', err);
  process.exit(1);
});
