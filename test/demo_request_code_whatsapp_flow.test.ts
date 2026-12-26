import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AdminStore } from '../src/server/adminStore.ts';
import {
  __setTestPoolOverride,
  ensureOwnerDemoCodesTable,
} from '../src/server/db.ts';
import {
  buildDemoCodeWhatsAppMessage,
  buildValidatedWhatsAppUrl,
} from '../src/lib/demoRequestWhatsApp.ts';
import type { DemoRegistrationRecord, Lead } from '../src/types.ts';

function createIsolatedStore(): AdminStore {
  const store = Object.create(AdminStore.prototype) as AdminStore;
  const anyStore = store as any;
  anyStore.data = {
    leads: [],
    demoRegistrations: [],
    demoAccessCodes: [],
    demoAccessSessions: [],
    demoAnalyticsEvents: [],
    demoAccessHistory: [],
    ownerDemoCodes: [],
    activityLogs: [],
    notifications: [],
    demos: [
      {
        id: 'DEMO004',
        slug: 'ecommerce-modern',
        name: 'E-Commerce Modern',
        category: 'E-Commerce',
        demoUrl: 'https://smarttechindo.com/demo/ecommerce-modern',
      },
      {
        id: 'DEMO005',
        slug: 'lms-enterprise',
        name: 'Learning Management System (LMS)',
        category: 'Education',
        demoUrl: 'https://smarttechindo.com/demo/lms-enterprise',
      },
    ],
  };
  anyStore.saveData = () => undefined;
  anyStore.reloadOwnerDemoCodesFromDiskIfLocal = () => undefined;
  anyStore.logActivity = () => undefined;
  anyStore.data.demoAccessAuditLogs = [];
  anyStore.recordDemoAccessAuditLog = (entry: any) => {
    anyStore.data.demoAccessAuditLogs.unshift(entry);
    return entry;
  };
  anyStore.generateLeadActivityId = (() => {
    let i = 1;
    return () => `ACT-TEST-${i++}`;
  })();
  anyStore.inFlightConfirmDemoRequests = new Map();
  anyStore.inFlightOwnerCodeRedemptions = new Set();
  return store;
}

function makeLead(overrides: Partial<Lead>): Lead {
  const now = new Date().toISOString();
  return {
    id: overrides.id || 'LEAD-TEST-1',
    date: now.slice(0, 10),
    createdAt: now,
    updatedAt: now,
    name: overrides.name || 'Customer Uji',
    company: overrides.company || 'PT Uji',
    email: overrides.email || 'uji@example.com',
    phone: overrides.phone || '081234567890',
    whatsapp: overrides.whatsapp || '081234567890',
    serviceInterest: overrides.serviceInterest || 'Pengembangan Website',
    source: overrides.source || 'Website Demo Request',
    formType: overrides.formType || 'private_demo_registration',
    status: overrides.status || 'New Demo Request',
    notes: [],
    activities: [],
    ...overrides,
  } as Lead;
}

function makeDemoReg(overrides: Partial<DemoRegistrationRecord>): DemoRegistrationRecord {
  const now = new Date().toISOString();
  return {
    id: overrides.id || 'DREQ-TEST-0001',
    leadId: overrides.leadId || 'LEAD-TEST-1',
    registrationDate: now.slice(0, 10),
    registeredAt: now,
    fullName: overrides.fullName || 'Customer Uji',
    email: overrides.email || 'uji@example.com',
    whatsapp: overrides.whatsapp || '081234567890',
    businessName: overrides.businessName || 'PT Uji',
    businessCategory: overrides.businessCategory || 'Retail',
    selectedService: overrides.selectedService || 'Pembuatan Website E-Commerce',
    demoId: overrides.demoId || 'DEMO004',
    demoSlug: overrides.demoSlug || 'ecommerce-modern',
    demoName: overrides.demoName || 'E-Commerce Modern',
    demoUrl: overrides.demoUrl || 'https://smarttechindo.com/demo/ecommerce-modern',
    approvalStatus: overrides.approvalStatus || 'Pending Approval',
    codeStatus: overrides.codeStatus || 'Not Issued',
    accessStatus: overrides.accessStatus || 'Not Granted',
    pipelineStatus: overrides.pipelineStatus || 'New Demo Request',
    approvalHistory: [],
    extensions: [],
    adminNotes: [],
    ...overrides,
  } as DemoRegistrationRecord;
}

async function runTests() {
  const results: Array<{ id: number; name: string; status: 'PASS' }> = [];
  const store = createIsolatedStore();
  const data = (store as any).data;
  const baseNowMs = Date.parse('2026-12-23T05:00:00.000Z');
  const actor = { email: 'admin@smarttechindo.com', name: 'Admin SmartTech' };

  // Scenario 1: Customer submits E-Commerce Demo Request
  const lead1 = makeLead({
    id: 'LEAD-TEST-ECOM',
    name: 'Budi Santoso',
    company: 'Toko Maju Jaya',
    email: 'budi@majujaya.id',
    whatsapp: '081298765432',
    demoId: 'DEMO004',
    demoSlug: 'ecommerce-modern',
    demoName: 'E-Commerce Modern',
  });
  const reg1 = makeDemoReg({
    id: 'DREQ-TEST-ECOM',
    leadId: lead1.id,
    fullName: lead1.name,
    businessName: lead1.company,
    email: lead1.email,
    whatsapp: lead1.whatsapp,
    demoId: 'DEMO004',
    demoSlug: 'ecommerce-modern',
    demoName: 'E-Commerce Modern',
    demoUrl: 'https://smarttechindo.com/demo/ecommerce-modern',
  });
  data.leads.push(lead1);
  data.demoRegistrations.push(reg1);
  results.push({ id: 1, name: 'Customer mengirim permintaan demo E-Commerce', status: 'PASS' });

  // Scenario 2: Request appears in Admin Permintaan Demo (and separated from non-demo leads)
  const nonDemoLead = makeLead({
    id: 'LEAD-TEST-CONSULT',
    name: 'Siti Rahma',
    email: 'siti@konsultasi.id',
    whatsapp: '081311112222',
    source: 'Website Consultation',
    formType: 'consultation',
    demoId: undefined,
    demoSlug: undefined,
    demoName: undefined,
    status: 'New Lead',
  });
  data.leads.push(nonDemoLead);
  const initialList = store.getDemoLeadsData({}, baseNowMs);
  assert.equal(initialList.registrations.length, 1);
  assert.equal(initialList.registrations[0].id, 'DREQ-TEST-ECOM');
  assert.equal(initialList.registrations[0].demoName, 'E-Commerce Modern');
  assert.equal(initialList.registrations[0].demoSlug, 'ecommerce-modern');
  results.push({ id: 2, name: 'Permintaan tampil di daftar Permintaan Demo Admin (terpisah dari lead biasa)', status: 'PASS' });

  // Scenario 3: Admin confirms request & invokes single-button workflow
  const confirm1 = await store.confirmDemoRequestAndGenerateCode('DREQ-TEST-ECOM', actor, {
    nowMs: baseNowMs,
  });
  assert.equal(confirm1.success, true);
  assert.equal(confirm1.alreadyActive, false);
  assert.equal(confirm1.registration?.approvalStatus, 'Approved');
  results.push({ id: 3, name: 'Admin mengonfirmasi permintaan demo', status: 'PASS' });

  // Scenario 4: DEMOSDI### code generated with 7-day expiration and strict ID linking
  assert.ok(confirm1.code && /^DEMOSDI\d{3}$/.test(confirm1.code), `Invalid code: ${confirm1.code}`);
  const expectedExpiryMs = baseNowMs + 7 * 24 * 60 * 60 * 1000;
  assert.equal(Date.parse(confirm1.expiresAt || ''), expectedExpiryMs);
  const storedCode1 = data.ownerDemoCodes.find((c: any) => c.code === confirm1.code);
  assert.ok(storedCode1);
  assert.equal(storedCode1.demoRequestId, 'DREQ-TEST-ECOM');
  assert.equal(storedCode1.leadId, 'LEAD-TEST-ECOM');
  results.push({ id: 4, name: 'Kode DEMOSDI### berhasil dibuat (berlaku 7 hari) & tertaut ID', status: 'PASS' });

  // Scenario 5: Code displayed in detail lookup (getDemoRequestQuickCodeStatus)
  const detailStatus1 = store.getDemoRequestQuickCodeStatus(reg1, baseNowMs + 1000);
  assert.equal(detailStatus1.code, confirm1.code);
  assert.equal(detailStatus1.status, 'ACTIVE');
  assert.equal(detailStatus1.isActive, true);
  assert.equal(detailStatus1.isExpired, false);
  results.push({ id: 5, name: 'Kode demo tampil di detail permintaan', status: 'PASS' });

  // Scenario 6: WhatsApp link contains E-Commerce product label + exact DEMOSDI### code
  const waMsg1 = buildDemoCodeWhatsAppMessage({
    fullName: reg1.fullName,
    demoCategoryLabel: reg1.demoName,
    accessCode: detailStatus1.code,
    demoUrl: reg1.demoUrl,
    lang: 'id',
  });
  assert.ok(waMsg1.includes('Budi Santoso'));
  assert.ok(waMsg1.includes('Produk: E-Commerce Modern'));
  assert.ok(waMsg1.includes(`Kode Akses: ${confirm1.code}`));
  assert.ok(waMsg1.includes('Masa Berlaku: 7 hari sejak kode diterbitkan.'));
  assert.ok(!waMsg1.includes('LMS'));
  const waUrl1 = buildValidatedWhatsAppUrl({
    whatsapp: reg1.whatsapp,
    fullName: reg1.fullName,
    demoCategoryLabel: reg1.demoName,
    message: waMsg1,
    requireCategory: true,
  });
  assert.equal(waUrl1.valid, true);
  assert.ok(waUrl1.waUrl.startsWith('https://wa.me/6281298765432?text='));
  results.push({ id: 6, name: 'Link WhatsApp memuat kategori E-Commerce & kode persis', status: 'PASS' });

  // Scenario 7: Code persists after page refresh / re-fetch via getDemoLeadsData()
  const refetchedList = store.getDemoLeadsData({}, baseNowMs + 60_000);
  const refetched1 = refetchedList.registrations.find((r: any) => r.id === 'DREQ-TEST-ECOM');
  assert.ok(refetched1);
  assert.equal(refetched1.activeQuickCode, confirm1.code);
  assert.equal(refetched1.activeQuickCodeStatus, 'ACTIVE');
  results.push({ id: 7, name: 'Kode tetap muncul setelah refresh / re-fetch backend', status: 'PASS' });

  // Scenario 8: Active code is NOT regenerated on repeat click / double-click
  const confirm1Again = await store.confirmDemoRequestAndGenerateCode('DREQ-TEST-ECOM', actor, {
    nowMs: baseNowMs + 120_000,
  });
  assert.equal(confirm1Again.success, true);
  assert.equal(confirm1Again.alreadyActive, true);
  assert.equal(confirm1Again.code, confirm1.code);
  assert.equal(data.ownerDemoCodes.length, 1);
  results.push({ id: 8, name: 'Klik ulang tidak membuat kode duplikat saat masih aktif', status: 'PASS' });

  // Scenario 9: Second customer requests LMS and NEVER receives first customer's code
  const lead2 = makeLead({
    id: 'LEAD-TEST-LMS',
    name: 'Dewi Lestari',
    company: 'Akademi Nusantara',
    email: 'dewi@akademi.id',
    whatsapp: '081555556666',
    demoId: 'DEMO005',
    demoSlug: 'lms-enterprise',
    demoName: 'Learning Management System (LMS)',
  });
  const reg2 = makeDemoReg({
    id: 'DREQ-TEST-LMS',
    leadId: lead2.id,
    fullName: lead2.name,
    businessName: lead2.company,
    email: lead2.email,
    whatsapp: lead2.whatsapp,
    demoId: 'DEMO005',
    demoSlug: 'lms-enterprise',
    demoName: 'Learning Management System (LMS)',
    demoUrl: 'https://smarttechindo.com/demo/lms-enterprise',
  });
  data.leads.push(lead2);
  data.demoRegistrations.push(reg2);
  const confirm2 = await store.confirmDemoRequestAndGenerateCode('DREQ-TEST-LMS', actor, {
    nowMs: baseNowMs + 180_000,
  });
  assert.equal(confirm2.success, true);
  assert.ok(confirm2.code && /^DEMOSDI\d{3}$/.test(confirm2.code));
  assert.notEqual(confirm2.code, confirm1.code);
  const waMsg2 = buildDemoCodeWhatsAppMessage({
    fullName: reg2.fullName,
    demoCategoryLabel: reg2.demoName,
    accessCode: confirm2.code,
    demoUrl: reg2.demoUrl,
    lang: 'id',
  });
  assert.ok(waMsg2.includes('Produk: Learning Management System (LMS)'));
  assert.ok(waMsg2.includes(`Kode Akses: ${confirm2.code}`));
  assert.ok(!waMsg2.includes(confirm1.code));
  assert.ok(!waMsg2.includes('E-Commerce Modern'));
  results.push({ id: 9, name: 'Customer kedua (LMS) menerima kode berbeda tanpa kebocoran data', status: 'PASS' });

  // Scenario 10: Expired code is displayed properly as EXPIRED after >7 days
  const afterExpiryMs = baseNowMs + 7 * 24 * 60 * 60 * 1000 + 60_000;
  const expiredCheck = store.getDemoRequestQuickCodeStatus(reg1, afterExpiryMs);
  assert.equal(expiredCheck.code, confirm1.code);
  assert.equal(expiredCheck.status, 'EXPIRED');
  assert.equal(expiredCheck.isActive, false);
  assert.equal(expiredCheck.isExpired, true);
  const listAfterExpiry = store.getDemoLeadsData({}, afterExpiryMs);
  const reg1AfterExpiry = listAfterExpiry.registrations.find((r: any) => r.id === 'DREQ-TEST-ECOM');
  assert.equal(reg1AfterExpiry?.activeQuickCodeStatus, 'EXPIRED');
  results.push({ id: 10, name: 'Kode lewat 7 hari ditandai EXPIRED secara akurat', status: 'PASS' });

  // Scenario 11: Non-demo lead view does NOT contain any generate demo code button
  const leadsViewPath = path.resolve(process.cwd(), 'src/components/admin/LeadsView.tsx');
  const leadsViewSrc = fs.readFileSync(leadsViewPath, 'utf-8');
  assert.ok(!leadsViewSrc.includes('confirm-and-generate'));
  assert.ok(!leadsViewSrc.includes('KONFIRMASI & BUAT KODE DEMO'));
  assert.ok(!leadsViewSrc.includes('SETUJUI & TERBITKAN KODE DEMO'));
  assert.ok(!leadsViewSrc.includes('generateOwnerDemoCode'));
  assert.ok(!leadsViewSrc.includes('setConfirmApproveTarget'));
  results.push({ id: 11, name: 'Lead non-demo tidak menampilkan tombol buat kode demo', status: 'PASS' });

  // Scenario 12: Request Demo bound code enforces strict category lock & updates original request (no DREQ-Q duplicate)
  const wrongCatRedeem = await store.redeemOwnerDemoCode({
    code: confirm1.code,
    canonicalSlug: 'lms',
    nowMs: baseNowMs + 60_000,
  });
  assert.equal(wrongCatRedeem.success, false);
  assert.equal(wrongCatRedeem.errorCode, 'wrong_demo');
  assert.equal(wrongCatRedeem.failureReason, 'CATEGORY_MISMATCH');
  assert.equal(wrongCatRedeem.statusCode, 403);

  const countRegsBefore = data.demoRegistrations.length;
  const rightCatRedeem = await store.redeemOwnerDemoCode({
    code: confirm1.code,
    canonicalSlug: 'ecommerce-modern',
    nowMs: baseNowMs + 120_000,
  });
  assert.equal(rightCatRedeem.success, true);
  assert.equal(rightCatRedeem.registration?.id, 'DREQ-TEST-ECOM');
  assert.equal(data.demoRegistrations.length, countRegsBefore, 'Must NOT create synthetic DREQ-Q duplicate');
  assert.equal(reg1.accessStatus, 'Active');
  assert.ok(reg1.firstAccessedAt);
  assert.equal(reg1.approvedBy, actor.name);
  assert.equal(reg1.expiresAt, confirm1.expiresAt, 'Expiry must stay pinned to exact 7-day code expiry');

  // Expired after 7 days rejected
  const expiredRedeem = await store.redeemOwnerDemoCode({
    code: confirm1.code,
    canonicalSlug: 'ecommerce-modern',
    nowMs: afterExpiryMs,
  });
  assert.equal(expiredRedeem.success, false);
  assert.equal(expiredRedeem.errorCode, 'expired');
  assert.equal(expiredRedeem.statusCode, 410);

  // Revoked code rejected
  const revokeRes = await store.revokeOwnerDemoCode({
    code: confirm2.code,
    actorEmail: actor.email,
    actorName: actor.name,
    reason: 'Uji pencabutan',
  });
  assert.equal(revokeRes.success, true);
  assert.equal(reg2.activeQuickCodeStatus, 'REVOKED');
  const revokedRedeem = await store.redeemOwnerDemoCode({
    code: confirm2.code,
    canonicalSlug: 'lms',
    nowMs: baseNowMs + 240_000,
  });
  assert.equal(revokedRedeem.success, false);
  assert.equal(revokedRedeem.errorCode, 'revoked');
  assert.equal(revokedRedeem.statusCode, 403);

  // Explicitly verify Rejected request cannot be redeemed even with an active bound code
  const rejectedReg = makeDemoReg({
    id: 'DREQ-TEST-REJECTED',
    leadId: 'LEAD-TEST-REJECTED',
    demoSlug: 'ecommerce-modern',
    demoName: 'E-Commerce Modern',
    approvalStatus: 'Rejected',
  });
  data.demoRegistrations.push(rejectedReg);
  data.ownerDemoCodes.push({
    id: 'ODC-TEST-REJECTED',
    code: 'DEMOSDI992',
    status: 'ACTIVE',
    createdByEmail: actor.email,
    createdByName: actor.name,
    createdAt: new Date(baseNowMs).toISOString(),
    expiresAt: new Date(baseNowMs + 7 * 24 * 60 * 60 * 1000).toISOString(),
    demoCategory: 'ecommerce-modern',
    demoCategoryLabel: 'E-Commerce Modern',
    customerName: 'Synthetic Rejected Check',
    customerEmail: 'rejected@example.test',
    customerWhatsapp: '081200009992',
    customerBusiness: 'Toko Uji Rejected',
    leadId: 'LEAD-TEST-REJECTED',
    demoRequestId: 'DREQ-TEST-REJECTED',
    demoAccessStatus: 'Not Granted',
  });
  const rejectedRedeem = await store.redeemOwnerDemoCode({
    code: 'DEMOSDI992',
    canonicalSlug: 'ecommerce-modern',
    nowMs: baseNowMs + 30_000,
  });
  assert.equal(rejectedRedeem.success, false);
  assert.equal(rejectedRedeem.errorCode, 'revoked');
  assert.equal(rejectedRedeem.statusCode, 403);

  results.push({ id: 12, name: 'Validasi kategori ketat, ikatan request asli, kedaluwarsa 7 hari, dan penolakan Rejected/Revoked berfungsi', status: 'PASS' });

  // Bonus safety check: invalid category blocks code generation and leaves status unchanged
  const badReg = makeDemoReg({
    id: 'DREQ-TEST-BADCAT',
    leadId: 'LEAD-TEST-BAD',
    demoName: '',
    demoSlug: '',
    approvalStatus: 'Pending Approval',
  });
  data.demoRegistrations.push(badReg);
  const badConfirm = await store.confirmDemoRequestAndGenerateCode('DREQ-TEST-BADCAT', actor, {
    nowMs: baseNowMs,
  });
  assert.equal(badConfirm.success, false);
  assert.equal(badReg.approvalStatus, 'Pending Approval');
  assert.equal(badReg.activeQuickCode, undefined);

  // Scenario 13: Request Demo bound code with missing original registration returns 404 (NEVER creates DREQ-Q-*)
  data.ownerDemoCodes.push({
    id: 'ODC-TEST-ORPHAN',
    code: 'DEMOSDI991',
    status: 'ACTIVE',
    createdByEmail: actor.email,
    createdByName: actor.name,
    createdAt: new Date(baseNowMs).toISOString(),
    expiresAt: new Date(baseNowMs + 7 * 24 * 60 * 60 * 1000).toISOString(),
    demoCategory: 'ecommerce-modern',
    demoCategoryLabel: 'E-Commerce Modern',
    customerName: 'Synthetic Orphan Check',
    customerEmail: 'orphan@example.test',
    customerWhatsapp: '081200009999',
    customerBusiness: 'Toko Uji Orphan',
    leadId: 'LEAD-TEST-ORPHAN',
    demoRequestId: 'DREQ-DOES-NOT-EXIST',
    demoAccessStatus: 'Not Granted',
  });
  const countBeforeOrphan = data.demoRegistrations.length;
  const orphanRedeem = await store.redeemOwnerDemoCode({
    code: 'DEMOSDI991',
    canonicalSlug: 'ecommerce-modern',
    nowMs: baseNowMs + 30_000,
  });
  assert.equal(orphanRedeem.success, false);
  assert.equal(orphanRedeem.statusCode, 404);
  assert.equal(orphanRedeem.failureReason, 'NOT_FOUND');
  assert.equal(data.demoRegistrations.length, countBeforeOrphan, 'Must NOT create synthetic DREQ-Q-* registration');
  assert.equal(
    data.demoRegistrations.some((r: any) => String(r.id).startsWith('DREQ-Q-')),
    false,
    'No DREQ-Q-* registration may exist for Request Demo bound code'
  );
  const orphanAudit = (data.demoAccessAuditLogs || []).find(
    (a: any) => a.codeRef === 'DEMOSDI991' && a.verificationStatus === 'DENIED' && a.reason === 'not_found'
  );
  assert.ok(orphanAudit, 'Must record DENIED audit log with reason not_found when boundReg is missing');
  results.push({ id: 13, name: 'boundReg tidak ditemukan mengembalikan 404, mencatat audit DENIED not_found, dan memblokir DREQ-Q-*', status: 'PASS' });

  // Scenario 14: ensureOwnerDemoCodesTable uses SAVEPOINT so CREATE INDEX failure does not abort ALTER TABLE COMMIT
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    const executedSql: string[] = [];
    let releasedCount = 0;
    let simulatedAborted = false;
    let savepointActive: string | null = null;
    const makeFakePool = (options: { failIndexOnce?: boolean; failAlter?: boolean }) => ({
      query: async (sql: string) => {
        const s = String(sql).trim();
        executedSql.push(`POOL: ${s}`);
        if (s.includes('information_schema.columns')) {
          return { rows: [{ tbl: 'owner_demo_codes', matched_columns: 29 }] };
        }
        return { rows: [] };
      },
      connect: async () => ({
        query: async (sql: string) => {
          const s = String(sql).trim();
          executedSql.push(s);
          if (s === 'BEGIN') {
            simulatedAborted = false;
            savepointActive = null;
            return { rows: [] };
          }
          if (s === 'ROLLBACK') {
            simulatedAborted = false;
            savepointActive = null;
            return { rows: [] };
          }
          if (s.startsWith('SAVEPOINT ')) {
            savepointActive = s.slice('SAVEPOINT '.length).trim();
            return { rows: [] };
          }
          if (s.startsWith('ROLLBACK TO SAVEPOINT ')) {
            simulatedAborted = false;
            return { rows: [] };
          }
          if (s.startsWith('RELEASE SAVEPOINT ')) {
            savepointActive = null;
            return { rows: [] };
          }
          if (simulatedAborted) {
            const err: any = new Error('current transaction is aborted, commands ignored until end of transaction block');
            err.code = '25P02';
            throw err;
          }
          if (options.failAlter && s.includes('ADD COLUMN IF NOT EXISTS demo_request_id')) {
            simulatedAborted = true;
            const err: any = new Error('simulated alter failure');
            err.code = '42501';
            throw err;
          }
          if (options.failIndexOnce && s.includes('idx_owner_demo_codes_demo_request_id')) {
            if (!savepointActive) {
              simulatedAborted = true;
            } else {
              simulatedAborted = true; // PostgreSQL marks tx aborted until ROLLBACK TO SAVEPOINT
            }
            const err: any = new Error('simulated index lock timeout');
            err.code = '55P03';
            throw err;
          }
          return { rows: [] };
        },
        release: () => {
          releasedCount++;
        },
      }),
    });

    // 14a: Index failure inside SAVEPOINT rolls back ONLY the index and COMMIT succeeds
    __setTestPoolOverride(makeFakePool({ failIndexOnce: true }) as any);
    const migOk = await ensureOwnerDemoCodesTable({ force: true });
    assert.equal(migOk, true);
    assert.ok(executedSql.some((s) => s.includes('pg_advisory_xact_lock')));
    assert.ok(executedSql.some((s) => s.includes('lock_timeout')));
    assert.ok(executedSql.some((s) => s.includes('ADD COLUMN IF NOT EXISTS demo_request_id')));
    assert.ok(executedSql.some((s) => s.startsWith('SAVEPOINT sp_odc_idx_')));
    assert.ok(executedSql.some((s) => s.startsWith('ROLLBACK TO SAVEPOINT sp_odc_idx_')));
    assert.ok(executedSql.some((s) => s.startsWith('RELEASE SAVEPOINT sp_odc_idx_')));
    assert.equal(executedSql[executedSql.length - 1], 'COMMIT');
    assert.equal(releasedCount, 1);

    // 14b: Critical ALTER TABLE failure rolls back transaction, releases client, and rethrows
    executedSql.length = 0;
    releasedCount = 0;
    __setTestPoolOverride(makeFakePool({ failAlter: true }) as any);
    await assert.rejects(
      () => ensureOwnerDemoCodesTable({ force: true }),
      /simulated alter failure/
    );
    assert.ok(executedSql.includes('ROLLBACK'));
    assert.equal(executedSql.includes('COMMIT'), false);
    assert.equal(releasedCount, 1);
  } finally {
    __setTestPoolOverride(null);
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
  results.push({ id: 14, name: 'ensureOwnerDemoCodesTable SAVEPOINT menjaga COMMIT saat CREATE INDEX gagal dan ROLLBACK saat error kritis', status: 'PASS' });

  for (const r of results) {
    console.log(`PASS [${r.id}/14] ${r.name}`);
  }
  console.log('ALL 14 SCENARIOS + INVALID CATEGORY GUARD PASSED');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
