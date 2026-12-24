import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AdminStore } from '../src/server/adminStore';
import {
  DEFAULT_ROLE_PERMISSIONS,
  VALID_STAFF_ROLES,
  normalizeStaffRole,
} from '../src/server/commandPermissions';
import { normalizeAdminRole, isMarketingUser } from '../src/lib/adminAuthClient';
import {
  buildDemoCodeWhatsAppMessage,
  buildValidatedWhatsAppUrl,
} from '../src/lib/demoRequestWhatsApp';

function createIsolatedStore(): AdminStore {
  const store = new AdminStore();
  // Completely isolate disk mutations so real data/admin_store.json is NEVER touched
  (store as any).saveData = () => {};
  (store as any).reloadOwnerDemoCodesFromDiskIfLocal = () => {};
  (store as any).syncOwnerDemoCodesToDisk = () => {};
  (store as any).data.staffUsers = [];
  (store as any).data.demoRegistrations = [];
  (store as any).data.ownerDemoCodes = [];
  (store as any).data.demoAccessCodes = [];
  (store as any).data.demoAccessSessions = [];
  (store as any).data.leads = [];
  (store as any).data.activityLogs = [];
  return store;
}

async function run() {
  const storePath = path.resolve('data/admin_store.json');
  const beforeBytes = fs.readFileSync(storePath);

  console.log('Running Demo Leads & Marketing Management isolated verification...');

  // 0. Static role & permission matrix checks
  assert.ok(VALID_STAFF_ROLES.has('MARKETING'), 'MARKETING must be a valid StaffRole');
  assert.equal(normalizeStaffRole('MARKETING'), 'MARKETING', 'server normalizeStaffRole must preserve MARKETING');
  assert.equal(normalizeAdminRole('MARKETING'), 'MARKETING', 'client normalizeAdminRole must preserve MARKETING');
  assert.equal(isMarketingUser({ id: 'm1', name: 'M', email: 'm@x.id', role: 'MARKETING' }), true);
  assert.equal(isMarketingUser({ id: 'a1', name: 'A', email: 'a@x.id', role: 'SUPER_ADMIN' }), false);

  const mktPerms = DEFAULT_ROLE_PERMISSIONS.MARKETING;
  assert.ok(mktPerms.includes('demo.view'), 'MARKETING must have demo.view');
  for (const forbidden of [
    'demo.manage',
    'crm.view',
    'crm.manage',
    'clients.view',
    'projects.view',
    'finance.view',
    'settings.manage',
    'users_roles.manage',
    'command.overview',
  ] as const) {
    assert.ok(!mktPerms.includes(forbidden), `MARKETING must NOT have ${forbidden}`);
  }
  assert.deepEqual([...mktPerms].sort(), ['demo.view', 'notifications.view'].sort());

  // Verify backend global RBAC firewall & Super Admin guards exist in server.ts
  const serverSrc = fs.readFileSync(path.resolve('server.ts'), 'utf8');
  for (const guarded of [
    "app.post('/api/admin/demo-approvals/:requestId/assign-marketing', requireSuperAdmin",
    "app.get('/api/admin/marketing-demo/staff', requireSuperAdmin",
    "app.post('/api/admin/demo-leads/:requestId/create-proposal', requireSuperAdmin",
    'sharedInboxConfigured: false',
    'incomingWebhookConfigured: false',
  ]) {
    assert.ok(serverSrc.includes(guarded), `server.ts must include: ${guarded}`);
  }
  console.log('PASS: Role permissions & server.ts RBAC guard assertions');

  // Set up isolated store with 1 SUPER_ADMIN + 2 MARKETING accounts
  const store = createIsolatedStore();
  const nowIso = new Date().toISOString();
  const superAdmin = {
    id: 'STAFF-SA-1',
    name: 'Admin Utama Test',
    email: 'admin.utama@test.local',
    role: 'SUPER_ADMIN' as const,
    status: 'active' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const marketingA = {
    id: 'STAFF-MKT-A',
    name: 'Marketing A',
    email: 'marketing.a@test.local',
    role: 'MARKETING' as const,
    status: 'active' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const marketingB = {
    id: 'STAFF-MKT-B',
    name: 'Marketing B',
    email: 'marketing.b@test.local',
    role: 'MARKETING' as const,
    status: 'active' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  (store as any).data.staffUsers.push(superAdmin, marketingA, marketingB);

  const staffList = store.getMarketingStaffList();
  assert.equal(staffList.length, 2, 'Should list exactly 2 MARKETING accounts');

  // Scenario 1: Customer submits Request Demo (Learning Management System)
  const regResult = store.registerDemoAccess({
    demo: {
      id: 'demo-lms',
      name: 'Learning Management System',
      slug: 'lms',
      category: 'Education',
      shortDescription: 'Platform pembelajaran online dan ujian terpadu',
      demoUrl: 'https://smarttech.id/demo/lms',
      status: 'active',
      accessType: 'protected',
      accessDurationHours: 168,
      displayOrder: 1,
      featured: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    } as any,
    demoUrl: 'https://smarttech.id/demo/lms',
    fullName: 'Budi Santoso',
    businessName: 'PT Edukasi Nusantara',
    businessCategory: 'Education',
    email: 'budi.edukasi@example.com',
    whatsapp: '081234567890',
    selectedService: 'Learning Management System',
    visitorKey: 'test-visitor-key-lms',
  });
  assert.ok(regResult.registration, 'Scenario 1: demo request must succeed');
  const reqId = regResult.registration.id;
  assert.equal(regResult.registration.marketingStatus, 'Baru Masuk', 'Initial marketingStatus must be Baru Masuk');
  console.log('PASS [1]: Customer submits Request Demo (Learning Management System)');

  // Scenario 2: Admin Utama sees the request
  const adminView = store.getDemoLeadsData({});
  assert.equal(adminView.registrations.length, 1);
  assert.equal(adminView.registrations[0].id, reqId);
  assert.equal(adminView.registrations[0].marketingStatus, 'Baru Masuk');
  console.log('PASS [2]: Admin Utama sees new request');

  // Scenario 3: Admin Utama assigns request to Marketing A
  const assignRes = store.assignMarketingToDemoRequest(
    reqId,
    marketingA.id,
    { name: superAdmin.name, email: superAdmin.email },
    'Mohon follow-up pagi ini.'
  );
  assert.equal(assignRes.success, true);
  assert.equal(assignRes.registration?.assignedMarketingId, marketingA.id);
  assert.equal(assignRes.registration?.marketingStatus, 'Sudah Ditugaskan');
  assert.equal(assignRes.registration?.marketingAssignmentHistory?.length, 1);
  assert.equal(assignRes.registration?.marketingAssignmentHistory?.[0].newMarketingName, 'Marketing A');
  console.log('PASS [3]: Admin assigns request to Marketing A with history entry');

  // Scenario 4: Marketing A sees the assigned request
  const mktAList = store.getDemoLeadsData({
    assignedMarketingId: marketingA.id,
    assignedMarketingEmail: marketingA.email,
  });
  assert.equal(mktAList.registrations.length, 1);
  assert.equal(mktAList.registrations[0].id, reqId);
  const mktASummary = store.getMarketingDemoSummary({
    userId: marketingA.id,
    email: marketingA.email,
    role: 'MARKETING',
  });
  assert.equal(mktASummary.totalAssigned, 1);
  assert.equal(mktASummary.teamWorkload, undefined, 'Marketing summary must NOT expose teamWorkload');
  console.log('PASS [4]: Marketing A sees assigned request and scoped summary');

  // Scenario 5: Marketing B CANNOT see or modify Marketing A's request
  const mktBList = store.getDemoLeadsData({
    assignedMarketingId: marketingB.id,
    assignedMarketingEmail: marketingB.email,
  });
  assert.equal(mktBList.registrations.length, 0, 'Marketing B must see 0 requests');
  const mktBSummary = store.getMarketingDemoSummary({
    userId: marketingB.id,
    email: marketingB.email,
    role: 'MARKETING',
  });
  assert.equal(mktBSummary.totalAssigned, 0);
  const bOwns = store.isDemoRequestAssignedToMarketing(assignRes.registration!, {
    userId: marketingB.id,
    email: marketingB.email,
  });
  assert.equal(bOwns, false, 'Marketing B ownership check must be false');
  const bStatusAttempt = store.updateDemoRequestMarketingStatus(
    reqId,
    'Sedang Follow-up',
    { userId: marketingB.id, name: marketingB.name, email: marketingB.email, role: 'MARKETING' }
  );
  assert.equal(bStatusAttempt.success, false);
  assert.equal(bStatusAttempt.statusCode, 403, 'Marketing B status update must return 403');
  const bNoteAttempt = store.addMarketingFollowUpNote(
    reqId,
    'Coba akses ilegal',
    { userId: marketingB.id, name: marketingB.name, email: marketingB.email, role: 'MARKETING' }
  );
  assert.equal(bNoteAttempt.success, false);
  assert.equal(bNoteAttempt.statusCode, 403, 'Marketing B note creation must return 403');
  console.log('PASS [5]: Marketing B is isolated (0 rows, 403 on status/note)');

  // Scenario 6: Marketing A records follow-up note & updates status
  const aNote = store.addMarketingFollowUpNote(
    reqId,
    'Sudah dihubungi via WA, pelanggan tertarik fitur ujian online dan siap terima kode demo.',
    { userId: marketingA.id, name: marketingA.name, email: marketingA.email, role: 'MARKETING' },
    'WhatsApp'
  );
  assert.equal(aNote.success, true);
  const aStatus1 = store.updateDemoRequestMarketingStatus(
    reqId,
    'Sedang Follow-up',
    { userId: marketingA.id, name: marketingA.name, email: marketingA.email, role: 'MARKETING' }
  );
  assert.equal(aStatus1.success, true);
  const aStatus2 = store.updateDemoRequestMarketingStatus(
    reqId,
    'Menunggu Konfirmasi Admin',
    { userId: marketingA.id, name: marketingA.name, email: marketingA.email, role: 'MARKETING' },
    'Pelanggan sudah siap mencoba demo LMS.'
  );
  assert.equal(aStatus2.success, true);
  assert.equal(aStatus2.registration?.marketingStatus, 'Menunggu Konfirmasi Admin');
  console.log('PASS [6]: Marketing A adds follow-up note and updates status');

  // Scenario 7: Admin Utama sees Marketing A's note & reassigns to Marketing B preserving notes + history
  const adminSummary = store.getMarketingDemoSummary({
    userId: superAdmin.id,
    email: superAdmin.email,
    role: 'SUPER_ADMIN',
  });
  assert.equal(adminSummary.waitingAdminConfirmation, 1);
  assert.equal(adminSummary.teamWorkload?.length, 2);
  const mktARow = adminSummary.teamWorkload?.find((w) => w.id === marketingA.id);
  assert.equal(mktARow?.totalAssigned, 1);
  assert.equal(mktARow?.waitingAdminConfirmation, 1);

  const reassignRes = store.assignMarketingToDemoRequest(
    reqId,
    marketingB.id,
    { name: superAdmin.name, email: superAdmin.email },
    'Dialihkan karena Marketing A cuti.'
  );
  assert.equal(reassignRes.success, true);
  assert.equal(reassignRes.registration?.assignedMarketingId, marketingB.id);
  assert.equal(reassignRes.registration?.marketingAssignmentHistory?.length, 2);
  assert.equal(reassignRes.registration?.marketingAssignmentHistory?.[0].previousMarketingName, 'Marketing A');
  assert.equal(reassignRes.registration?.marketingAssignmentHistory?.[0].newMarketingName, 'Marketing B');
  assert.equal(reassignRes.registration?.marketingFollowUpNotes?.length, 1, 'Prior notes must be preserved on reassignment');
  assert.equal(
    store.isDemoRequestAssignedToMarketing(reassignRes.registration!, { userId: marketingA.id, email: marketingA.email }),
    false,
    'Marketing A must lose access after reassignment to Marketing B'
  );
  console.log('PASS [7]: Admin sees notes & reassigning preserves history/notes while revoking prior PIC');

  // Scenario 8: Marketing CANNOT set Demo Disetujui, Belum Ditugaskan, or Baru Masuk (403)
  for (const blockedStatus of ['Demo Disetujui', 'Belum Ditugaskan', 'Baru Masuk'] as const) {
    const attempt = store.updateDemoRequestMarketingStatus(
      reqId,
      blockedStatus,
      { userId: marketingB.id, name: marketingB.name, email: marketingB.email, role: 'MARKETING' }
    );
    assert.equal(attempt.success, false, `Marketing must NOT set status ${blockedStatus}`);
    assert.equal(attempt.statusCode, 403, `Expected 403 for ${blockedStatus}`);
  }
  console.log('PASS [8]: Marketing blocked (403) from approving or resetting assignment status');

  // Scenario 9: Admin Utama approves & generates 7-day DEMOSDI### code
  const confirmRes = await store.confirmDemoRequestAndGenerateCode(reqId, {
    email: superAdmin.email,
    name: superAdmin.name,
  });
  assert.equal(confirmRes.success, true);
  assert.ok(confirmRes.code && /^DEMOSDI\d{3,}$/.test(confirmRes.code), `Unexpected code format: ${confirmRes.code}`);
  assert.equal(confirmRes.registration?.marketingStatus, 'Demo Disetujui');
  const durationDays =
    (new Date(confirmRes.expiresAt!).getTime() - new Date(confirmRes.createdAt!).getTime()) /
    (1000 * 60 * 60 * 24);
  assert.ok(Math.abs(durationDays - 7) < 0.01, `Code must expire in 7 days, got ${durationDays}`);

  // Idempotent repeat click returns exact same code
  const confirmRepeat = await store.confirmDemoRequestAndGenerateCode(reqId, {
    email: superAdmin.email,
    name: superAdmin.name,
  });
  assert.equal(confirmRepeat.success, true);
  assert.equal(confirmRepeat.code, confirmRes.code, 'Idempotent confirm must reuse active code');
  console.log('PASS [9]: Admin approves & generates idempotent 7-day DEMOSDI### code');

  // Scenario 10: Official 7-day WhatsApp message has exact name, category, and code
  const waMsg = buildDemoCodeWhatsAppMessage({
    fullName: 'Budi Santoso',
    demoCategoryLabel: 'Learning Management System',
    accessCode: confirmRes.code!,
  });
  assert.ok(waMsg.includes('Budi Santoso'), 'WA message must include customer name');
  assert.ok(waMsg.includes('Learning Management System'), 'WA message must include exact category');
  assert.ok(waMsg.includes(confirmRes.code!), 'WA message must include generated code');
  assert.ok(waMsg.includes('7 hari'), 'WA message must mention 7 hari validity');
  const waRes = buildValidatedWhatsAppUrl({
    whatsapp: '081234567890',
    fullName: 'Budi Santoso',
    demoCategoryLabel: 'Learning Management System',
    message: waMsg,
  });
  assert.ok(waRes.valid && waRes.waUrl.startsWith('https://wa.me/6281234567890?text='));
  console.log('PASS [10]: Official 7-day WhatsApp message uses exact name, category & code');

  // Verify data/admin_store.json byte-for-byte unchanged
  const afterBytes = fs.readFileSync(storePath);
  assert.equal(Buffer.compare(beforeBytes, afterBytes), 0, 'data/admin_store.json MUST remain untouched!');
  console.log('PASS: data/admin_store.json verified byte-for-byte untouched');

  console.log('TOTAL PASSED: All 10 Demo Leads & Marketing Management scenarios!');
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
