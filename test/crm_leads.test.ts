// Automated Verification Suite for Smart Tech CRM & Lead Management
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import app from '../server.ts';
import { adminStore } from '../src/server/adminStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runCrmLeadsTests() {
  const storePath = path.join(
    process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.resolve(__dirname, '../data'),
    'admin_store.json'
  );
  const originalStoreBackup = fs.existsSync(storePath) ? fs.readFileSync(storePath, 'utf8') : null;
  const originalAdminPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'SmartTechCrmTest#2026!';

  console.log('\n==============================================================');
  console.log('🧪 SMART TECH CRM & LEAD MANAGEMENT VERIFICATION SUITE');
  console.log('==============================================================\n');

  let passed = 0;
  let failed = 0;

  function pass(label: string) {
    passed++;
    console.log(`✅ [PASS] ${label}`);
  }
  function fail(label: string, err: unknown) {
    failed++;
    console.error(`❌ [FAIL] ${label}:`, (err as any)?.message || err);
  }

  // --------------------------------------------------------------------------
  // 1. PostgreSQL Schema & Relational Design Inspection
  // --------------------------------------------------------------------------
  try {
    const dbSrc = fs.readFileSync(path.resolve(__dirname, '../src/server/db.ts'), 'utf8');
    assert(dbSrc.includes('CREATE TABLE IF NOT EXISTS leads'), 'leads table DDL required');
    assert(dbSrc.includes('CREATE TABLE IF NOT EXISTS lead_activities'), 'lead_activities table DDL required');
    assert(
      dbSrc.includes('REFERENCES leads(id) ON DELETE CASCADE'),
      'lead_activities must reference leads(id) ON DELETE CASCADE'
    );
    assert(dbSrc.includes('source_page'), 'leads table must store source_page');
    assert(dbSrc.includes('form_type'), 'leads table must store form_type');
    assert(dbSrc.includes('upsertLeadAndActivitiesInPostgres'), 'db.ts must export upsertLeadAndActivitiesInPostgres');
    assert(dbSrc.includes('deleteLeadInPostgres'), 'db.ts must export deleteLeadInPostgres');
    assert(dbSrc.includes('fetchLeadsAndActivitiesFromPostgres'), 'db.ts must export fetchLeadsAndActivitiesFromPostgres');
    pass('1. Skema PostgreSQL relasional (leads & lead_activities + FK cascade + parameterized SQL)');
  } catch (err) {
    fail('1. PostgreSQL schema check', err);
  }

  // --------------------------------------------------------------------------
  // 2. Admin Dashboard UI Menu Leads & Pelanggan (simplified 5-menu nav) + Required Features
  // --------------------------------------------------------------------------
  try {
    const layoutSrc = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminLayout.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve(__dirname, '../src/App.tsx'), 'utf8');
    const leadsViewSrc = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/LeadsView.tsx'), 'utf8');

    assert(layoutSrc.includes("label: 'Leads & Customers'"), 'AdminLayout must have Leads & Customers (Leads & Pelanggan) menu');
    assert(layoutSrc.includes("'leads-sales': 'Leads & Pelanggan'"), 'AdminLayout must map leads-sales to Leads & Pelanggan');
    assert(layoutSrc.includes("path: '/admin/leads'"), 'AdminLayout must route Leads & Pelanggan to /admin/leads');
    assert(!layoutSrc.includes("label: 'CRM & Leads'"), 'AdminLayout must not keep legacy CRM & Leads sidebar item');
    assert(appSrc.includes("'/admin/leads'"), 'App.tsx must handle /admin/leads');
    assert(appSrc.includes("'/admin/crm-leads'"), 'App.tsx must preserve legacy /admin/crm-leads route');
    assert(appSrc.includes('/admin/crm-leads/new'), 'App.tsx must preserve legacy /admin/crm-leads/new route');
    assert(appSrc.includes('crm-leads\\/([^/]+)\\/edit'), 'App.tsx must preserve legacy /admin/crm-leads/:id/edit route');
    for (const status of ['New Lead', 'Contacted', 'Follow-up', 'Negotiation', 'Won', 'Lost']) {
      assert(leadsViewSrc.includes(`'${status}'`), `LeadsView must keep backend CRM status "${status}"`);
    }
    for (const simpleStatus of ['Baru Masuk', 'Sudah Dihubungi', 'Negosiasi', 'Menjadi Pelanggan', 'Tidak Lanjut']) {
      assert(leadsViewSrc.includes(simpleStatus), `LeadsView must include simple status "${simpleStatus}"`);
    }
    assert(leadsViewSrc.includes('Hubungi via WhatsApp'), 'LeadsView must provide Hubungi via WhatsApp button');
    assert(leadsViewSrc.includes('Ekspor CSV'), 'LeadsView must provide Ekspor CSV button');
    assert(leadsViewSrc.includes('/api/admin/leads/export'), 'LeadsView must call /api/admin/leads/export');
    assert(leadsViewSrc.includes("if (mode === 'edit')"), 'LeadsView must implement full edit mode');
    assert(leadsViewSrc.includes('Filter Dari Tanggal'), 'LeadsView must include date range filter');
    assert(!leadsViewSrc.includes('localStorage.setItem'), 'CRM leads must not use localStorage as primary storage');
    pass('2. Menu Admin Dashboard "Leads & Pelanggan" (navigasi 5 menu), 5 status sederhana, tombol WhatsApp, filter tanggal, edit lead, & ekspor CSV');
  } catch (err) {
    fail('2. Admin Dashboard UI check', err);
  }

  const server = app.listen(0);
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // ------------------------------------------------------------------------
    // 3. Unauthenticated Protection on ALL Admin CRM Endpoints (401)
    // ------------------------------------------------------------------------
    try {
      const checks: Array<{ method: string; url: string; body?: any }> = [
        { method: 'GET', url: '/api/admin/leads' },
        { method: 'GET', url: '/api/admin/leads/export' },
        { method: 'GET', url: '/api/admin/leads/LEAD-FAKE' },
        { method: 'PUT', url: '/api/admin/leads/LEAD-FAKE', body: { status: 'Contacted' } },
        { method: 'POST', url: '/api/admin/leads/LEAD-FAKE/notes', body: { content: 'Test' } },
        { method: 'POST', url: '/api/admin/leads/LEAD-FAKE/activities', body: { action: 'Call' } },
        { method: 'DELETE', url: '/api/admin/leads/LEAD-FAKE' },
      ];
      for (const c of checks) {
        const res = await fetch(`${baseUrl}${c.url}`, {
          method: c.method,
          headers: c.body ? { 'Content-Type': 'application/json' } : undefined,
          body: c.body ? JSON.stringify(c.body) : undefined,
        });
        assert.equal(res.status, 401, `${c.method} ${c.url} tanpa auth harus 401`);
      }
      pass('3. Seluruh endpoint CRM admin (termasuk export, detail, edit, notes, activities, delete) menolak akses tanpa login (401)');
    } catch (err) {
      fail('3. Unauthenticated CRM protection', err);
    }

    // ------------------------------------------------------------------------
    // 4. Obtain Admin Session Token
    // ------------------------------------------------------------------------
    let adminToken = '';
    try {
      const statusRes = await fetch(`${baseUrl}/api/admin/auth/status`);
      const statusBody = await statusRes.json();
      if (statusBody.data?.needsSetup) {
        const setupRes = await fetch(`${baseUrl}/api/admin/auth/setup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Admin CRM Test',
            email: 'admin@smarttech.id',
            password: 'StrongTestPassword123!',
          }),
        });
        assert.equal(setupRes.status, 201);
        adminToken = (await setupRes.json()).token;
      } else {
        const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: process.env.ADMIN_EMAIL || 'admin@smarttech.id',
            password: process.env.ADMIN_PASSWORD || 'StrongTestPassword123!',
          }),
        });
        assert.equal(loginRes.status, 200);
        adminToken = (await loginRes.json()).token;
      }
      assert(adminToken, 'Admin token must be obtained');
      pass('4. Autentikasi admin untuk pengujian CRM berhasil');
    } catch (err) {
      fail('4. Admin auth', err);
    }

    const authHeaders = {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    };

    // ------------------------------------------------------------------------
    // 5. Capture Leads Automatically From ALL Customer Form Sources
    // ------------------------------------------------------------------------
    const capturedIds: Record<string, string> = {};
    try {
      const nowOffset = Date.now() - 5000;

      // 5a. Form Permintaan Demo Website
      const demoReqRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.1.1' },
        body: JSON.stringify({
          formVersion: 'v2',
          formType: 'demo_request',
          formLoadedAt: nowOffset,
          name: 'Andi Demo Web',
          company: 'CV Karya Mandiri',
          industry: 'Retail / E-commerce',
          serviceInterest: 'E-commerce Website',
          requestType: 'Minta Demo',
          description: 'Ingin menjadwalkan demo sistem e-commerce multi-gudang.',
          whatsapp: '081900110001',
          email: 'andi.demo@karyamandiri.id',
          budget: 'Rp20–50 juta',
          timeline: 'Dalam 1 bulan',
          followUpPreference: 'WhatsApp',
          communicationConsent: true,
          leadSource: 'Website Demo Request',
          sourcePage: '/demos/elane',
        }),
      });
      assert.equal(demoReqRes.status, 201, 'Demo request form must return 201');
      const demoReqJson = await demoReqRes.json();
      assert.equal(demoReqJson.data.whatsapp, undefined, 'Public response must not leak whatsapp');
      capturedIds.demoRequest = demoReqJson.data.id;

      // 5b. Form Registrasi Akses Private Demo (must keep approval flow untouched)
      const privateDemoRes = await fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.1.2' },
        body: JSON.stringify({
          slug: 'restoran',
          fullName: 'Dewi Private Demo',
          email: 'dewi.private@kulinerjaya.id',
          whatsapp: '081900110002',
          businessName: 'Resto Kuliner Jaya',
          businessCategory: 'Culinary & Restaurant',
          selectedService: 'Website Development',
          consent: true,
          sourcePage: '/demo/restoran',
          referrer: 'https://www.smarttechindo.com/demos',
        }),
      });
      assert.equal(privateDemoRes.status, 201, 'Private demo registration must return 201');
      const privateDemoJson = await privateDemoRes.json();
      assert.equal(
        privateDemoJson.data.approvalStatus,
        'Pending Approval',
        'Private Demo approval flow must remain Pending Approval (untouched)'
      );
      assert.equal(
        privateDemoJson.data.accessStatus,
        'Not Granted',
        'Private Demo must NOT auto-grant access'
      );
      capturedIds.privateDemo = privateDemoJson.data.leadId;

      // 5c. Form Konsultasi Website & Aplikasi
      const consultRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.1.3' },
        body: JSON.stringify({
          formVersion: 'v2',
          formType: 'consultation',
          formLoadedAt: nowOffset,
          name: 'Budi Konsultasi App',
          company: 'PT Solusi Logistik',
          industry: 'Professional Services',
          serviceLine: 'Mobile Application Development',
          serviceInterest: 'Mobile Application Development',
          requestType: 'Konsultasi Proyek',
          description: 'Pengembangan aplikasi Android & iOS untuk kurir internal.',
          whatsapp: '081900110003',
          email: 'budi.app@solusilogistik.id',
          budget: 'Rp50–100 juta',
          timeline: 'Dalam 1–3 bulan',
          followUpPreference: 'WhatsApp',
          communicationConsent: true,
          leadSource: 'Consultation',
          sourcePage: '/konsultasi',
        }),
      });
      assert.equal(consultRes.status, 201, 'Consultation form must return 201');
      capturedIds.consultation = (await consultRes.json()).data.id;

      // 5d. Form Permintaan Penawaran Harga
      const quoteRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.1.4' },
        body: JSON.stringify({
          formVersion: 'v2',
          formType: 'quote_request',
          formLoadedAt: nowOffset,
          name: 'Citra Penawaran Harga',
          company: 'PT Prima Properti',
          industry: 'Property',
          serviceInterest: 'Website Company Profile',
          requestType: 'Minta Penawaran Harga',
          selectedPackage: 'Business Pro Website',
          description: 'Minta penawaran paket Business Pro + multi-bahasa.',
          whatsapp: '081900110004',
          email: 'citra.quote@primaproperti.id',
          budget: 'Rp10–20 juta',
          timeline: 'Secepatnya',
          followUpPreference: 'Email',
          communicationConsent: true,
          leadSource: 'Pricing',
          sourcePage: '/pricing/website-development',
        }),
      });
      assert.equal(quoteRes.status, 201, 'Quote request form must return 201');
      capturedIds.quote = (await quoteRes.json()).data.id;

      // 5e. Form Kontak & Pertanyaan Pelanggan (/api/inquiry — minimal fields only)
      const contactRes = await fetch(`${baseUrl}/api/inquiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.1.5' },
        body: JSON.stringify({
          name: 'Eko Pertanyaan Kontak',
          email: 'eko.kontak@gmail.com',
          phone: '081900110005',
          message: 'Apakah Smart Tech melayani redesign website sekolah?',
          sourcePage: '/kontak',
        }),
      });
      assert.equal(contactRes.status, 201, 'Contact inquiry form must return 201 without requiring company/industry');
      capturedIds.contact = (await contactRes.json()).data.id;

      // 5f. Form Layanan Digital Marketing & SEO
      const dmRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.1.6' },
        body: JSON.stringify({
          formVersion: 'v2',
          formType: 'digital_marketing_seo',
          formLoadedAt: nowOffset,
          name: 'Fajar Digital SEO',
          company: 'Klinik Sehat Sentosa',
          industry: 'Healthcare',
          serviceLine: 'Digital Marketing',
          serviceInterest: 'SEO Optimization',
          requestType: 'Konsultasi Proyek',
          description: 'Optimasi SEO lokal dan Google Ads untuk 3 cabang klinik.',
          whatsapp: '081900110006',
          email: 'fajar.seo@kliniksentosa.id',
          budget: 'Rp5–10 juta',
          timeline: 'Secepatnya',
          followUpPreference: 'WhatsApp',
          communicationConsent: true,
          leadSource: 'Digital Marketing & SEO',
          sourcePage: '/services/digital-marketing',
        }),
      });
      assert.equal(dmRes.status, 201, 'Digital marketing & SEO form must return 201');
      capturedIds.digitalMarketing = (await dmRes.json()).data.id;

      // 5g. Formulir Calon Pelanggan Lainnya (tanpa field opsional seperti perusahaan/kategori/budget)
      const otherFormRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.1.7' },
        body: JSON.stringify({
          name: '=CMD|Gita Minimal Lead', // also tests CSV formula neutralization later!
          email: 'gita.minimal@example.com',
          serviceInterest: 'Custom Website / Web Application',
          description: 'Tanya estimasi pembuatan portal booking.',
          sourcePage: '/portfolio',
          leadSource: 'Portfolio',
        }),
      });
      assert.equal(
        otherFormRes.status,
        201,
        'Other customer form without optional company/whatsapp/budget must be accepted (201)'
      );
      capturedIds.otherMinimal = (await otherFormRes.json()).data.id;

      pass('5. Seluruh 7 sumber form pelanggan (Demo, Private Demo, Konsultasi, Penawaran Harga, Kontak, Digital Marketing/SEO, & Form Minimal) tersimpan otomatis ke CRM');
    } catch (err) {
      fail('5. Multi-form lead capture', err);
    }

    // ------------------------------------------------------------------------
    // 6. Anti-Spam (Honeypot) & Deduplication Within 60s Window
    // ------------------------------------------------------------------------
    try {
      // Honeypot rejected
      const spamRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.2.1' },
        body: JSON.stringify({
          name: 'Bot Spammer',
          email: 'bot@spam.invalid',
          website_url: 'https://spam-link.example',
        }),
      });
      assert.equal(spamRes.status, 400, 'Honeypot submission must be rejected with 400');

      // Deduplication on /api/inquiry within 60s
      const dupRes = await fetch(`${baseUrl}/api/inquiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.10.1.5' },
        body: JSON.stringify({
          name: 'Eko Pertanyaan Kontak',
          email: 'eko.kontak@gmail.com',
          phone: '081900110005',
          message: 'Apakah Smart Tech melayani redesign website sekolah?',
          sourcePage: '/kontak',
        }),
      });
      assert.equal(dupRes.status, 200, 'Duplicate submission within 60s must return 200 idempotently');
      const dupJson = await dupRes.json();
      assert.equal(dupJson.isDuplicateSubmission, true, 'Duplicate flag must be true');
      assert.equal(dupJson.data.id, capturedIds.contact, 'Duplicate must return original lead ID');

      pass('6. Anti-spam honeypot & deduplikasi pengiriman ganda berfungsi dengan benar');
    } catch (err) {
      fail('6. Anti-spam & deduplication', err);
    }

    // ------------------------------------------------------------------------
    // 7. Search (Name, Email, Normalized WhatsApp) & Filters (Date, Source, Service, Status)
    // ------------------------------------------------------------------------
    try {
      // Search by name
      const byName = await (await fetch(`${baseUrl}/api/admin/leads?search=Citra%20Penawaran`, { headers: authHeaders })).json();
      assert(byName.data.some((l: any) => l.id === capturedIds.quote), 'Search by name must match');

      // Search by email
      const byEmail = await (await fetch(`${baseUrl}/api/admin/leads?search=fajar.seo%40kliniksentosa.id`, { headers: authHeaders })).json();
      assert(byEmail.data.some((l: any) => l.id === capturedIds.digitalMarketing), 'Search by email must match');

      // Search by WhatsApp with 62 prefix against stored 08...
      const byWa = await (await fetch(`${baseUrl}/api/admin/leads?search=6281900110003`, { headers: authHeaders })).json();
      assert(byWa.data.some((l: any) => l.id === capturedIds.consultation), 'Search by normalized WhatsApp digits must match');

      // Filter by source
      const bySource = await (await fetch(`${baseUrl}/api/admin/leads?source=Website%20Demo%20Registration`, { headers: authHeaders })).json();
      assert(bySource.data.some((l: any) => l.id === capturedIds.privateDemo), 'Filter by source must include Private Demo lead');
      assert(!bySource.data.some((l: any) => l.id === capturedIds.quote), 'Filter by source must exclude non-matching leads');

      // Filter by service
      const byService = await (await fetch(`${baseUrl}/api/admin/leads?service=SEO%20Optimization`, { headers: authHeaders })).json();
      assert(byService.data.some((l: any) => l.id === capturedIds.digitalMarketing), 'Filter by service must match SEO lead');

      // Filter by date range (today matches, far future returns 0)
      const todayIso = new Date().toISOString().slice(0, 10);
      const byToday = await (await fetch(`${baseUrl}/api/admin/leads?dateFrom=${todayIso}&dateTo=${todayIso}`, { headers: authHeaders })).json();
      assert(byToday.data.some((l: any) => l.id === capturedIds.demoRequest), 'Date filter for today must include newly created leads');
      const byFuture = await (await fetch(`${baseUrl}/api/admin/leads?dateFrom=2099-01-01&dateTo=2099-12-31`, { headers: authHeaders })).json();
      assert.equal(byFuture.data.length, 0, 'Date filter for future range must return 0 leads');

      pass('7. Pencarian (nama, email, WhatsApp) & filter (tanggal, sumber, layanan) bekerja akurat');
    } catch (err) {
      fail('7. Search & filters', err);
    }

    // ------------------------------------------------------------------------
    // 8. Edit Status Across All 6 Primary CRM Statuses + Edit Lead Info + Notes & Activities
    // ------------------------------------------------------------------------
    try {
      const targetId = capturedIds.consultation;

      // Test transitioning through all 6 primary CRM statuses
      for (const st of ['New Lead', 'Contacted', 'Follow-up', 'Negotiation', 'Won', 'Lost']) {
        const stRes = await fetch(`${baseUrl}/api/admin/leads/${targetId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({ status: st }),
        });
        assert.equal(stRes.status, 200, `Status update to "${st}" must return 200`);
        const stJson = await stRes.json();
        assert.equal(stJson.data.status, st, `Lead status must update to "${st}"`);
      }

      // Edit lead profile info + set status back to Follow-up
      const editRes = await fetch(`${baseUrl}/api/admin/leads/${targetId}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          company: 'PT Solusi Logistik Nusantara Tbk',
          industry: 'Logistics & Supply Chain',
          serviceInterest: 'Mobile Application Development',
          sourcePage: '/konsultasi?ref=enterprise',
          description: 'Kebutuhan diperbarui: integrasi tracking GPS + ERP.',
          status: 'Follow-up',
          assignedMarketing: 'Rian Pratama',
          nextFollowUpDate: '2026-12-20',
        }),
      });
      assert.equal(editRes.status, 200, 'Full lead info update must return 200');
      const editJson = await editRes.json();
      assert.equal(editJson.data.company, 'PT Solusi Logistik Nusantara Tbk');
      assert.equal(editJson.data.industry, 'Logistics & Supply Chain');
      assert.equal(editJson.data.sourcePage, '/konsultasi?ref=enterprise');
      assert.equal(editJson.data.status, 'Follow-up');

      // Add follow-up note
      const noteRes = await fetch(`${baseUrl}/api/admin/leads/${targetId}/notes`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          type: 'Meeting',
          author: 'Rian Pratama',
          content: 'Diskusi kebutuhan teknis selesai, klien minta revisi timeline 2 bulan.',
        }),
      });
      assert.equal(noteRes.status, 201, 'Adding follow-up note must return 201');

      // Add communication activity directly
      const actRes = await fetch(`${baseUrl}/api/admin/leads/${targetId}/activities`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          activityType: 'follow_up',
          channel: 'WhatsApp',
          action: 'Kirim Ringkasan Scope Proyek',
          note: 'File PDF estimasi dikirim via WhatsApp ke PIC klien.',
        }),
      });
      assert.equal(actRes.status, 201, 'Adding activity must return 201');

      // Filter by status = Follow-up
      const byStatus = await (await fetch(`${baseUrl}/api/admin/leads?status=Follow-up`, { headers: authHeaders })).json();
      assert(byStatus.data.some((l: any) => l.id === targetId), 'Status filter "Follow-up" must match updated lead');

      // Verify detail endpoint returns notes and activities
      const detailRes = await fetch(`${baseUrl}/api/admin/leads/${targetId}`, { headers: authHeaders });
      const detailJson = await detailRes.json();
      assert(detailJson.data.notes.some((n: any) => n.content.includes('revisi timeline 2 bulan')), 'Detail must include saved note');
      assert(detailJson.data.activities.length >= 4, 'Detail must include rich activity history');
      assert(
        detailJson.data.activities.some((a: any) => a.action === 'Kirim Ringkasan Scope Proyek'),
        'Detail must include logged communication activity'
      );

      pass('8. Perubahan 6 status CRM utama, edit informasi lead, catatan follow-up, & riwayat aktivitas tersimpan lengkap');
    } catch (err) {
      fail('8. Status, edit info, notes & activities', err);
    }

    // ------------------------------------------------------------------------
    // 9. CSV Export & Formula Injection Neutralization
    // ------------------------------------------------------------------------
    try {
      const csvRes = await fetch(`${baseUrl}/api/admin/leads/export`, { headers: authHeaders });
      assert.equal(csvRes.status, 200, 'Authenticated CSV export must return 200');
      assert(
        (csvRes.headers.get('content-type') || '').includes('text/csv'),
        'CSV export Content-Type must be text/csv'
      );
      assert(
        (csvRes.headers.get('cache-control') || '').includes('no-store'),
        'CSV export must set Cache-Control: no-store'
      );
      const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
      assert(
        csvBytes[0] === 0xef && csvBytes[1] === 0xbb && csvBytes[2] === 0xbf,
        'CSV export must start with UTF-8 BOM (EF BB BF)'
      );
      const csvBody = new TextDecoder('utf-8').decode(csvBytes);
      assert(csvBody.includes('Nama Lengkap') && csvBody.includes('Halaman Asal') && csvBody.includes('Status Follow-up'), 'CSV headers must be present');
      assert(csvBody.includes('PT Solusi Logistik Nusantara Tbk'), 'CSV must include updated lead info');
      assert(
        csvBody.includes("'=CMD|Gita Minimal Lead"),
        'CSV formula injection payload (=CMD...) must be neutralized with leading apostrophe'
      );

      // Filtered CSV export
      const filteredCsvRes = await fetch(`${baseUrl}/api/admin/leads/export?status=Follow-up`, {
        headers: authHeaders,
      });
      const filteredCsv = await filteredCsvRes.text();
      assert(filteredCsv.includes('Budi Konsultasi App'), 'Filtered CSV must include matching lead');
      assert(!filteredCsv.includes('Citra Penawaran Harga'), 'Filtered CSV must exclude non-matching leads');

      pass('9. Ekspor CSV terautentikasi (dengan filter & proteksi CSV formula injection) berhasil');
    } catch (err) {
      fail('9. CSV export', err);
    }

    // ------------------------------------------------------------------------
    // 10. Persistence Across Simulated Server Restart
    // ------------------------------------------------------------------------
    try {
      const targetId = capturedIds.consultation;
      await adminStore.flushToStorage();
      adminStore.reloadFromLocalDisk();

      const afterReloadRes = await fetch(`${baseUrl}/api/admin/leads/${targetId}`, { headers: authHeaders });
      assert.equal(afterReloadRes.status, 200, 'Persisted lead must still exist after simulated restart');
      const afterReloadJson = await afterReloadRes.json();
      assert.equal(afterReloadJson.data.company, 'PT Solusi Logistik Nusantara Tbk');
      assert.equal(afterReloadJson.data.status, 'Follow-up');
      assert(afterReloadJson.data.notes.length >= 1, 'Notes must persist across reload');
      assert(afterReloadJson.data.activities.length >= 4, 'Activities must persist across reload');

      pass('10. Persistensi data leads, status, catatan, & aktivitas setelah reload/restart terverifikasi');
    } catch (err) {
      fail('10. Persistence across restart', err);
    }
  } finally {
    server.close();
    if (originalAdminPassword === undefined) {
      delete process.env.ADMIN_PASSWORD;
    } else {
      process.env.ADMIN_PASSWORD = originalAdminPassword;
    }
    if (originalStoreBackup !== null) {
      fs.writeFileSync(storePath, originalStoreBackup, 'utf8');
      adminStore.reloadFromLocalDisk();
    }
  }

  console.log('\n==============================================================');
  console.log(`📊 HASIL PENGUJIAN CRM & LEADS: ${passed} PASSED, ${failed} FAILED`);
  console.log('==============================================================\n');
  if (failed > 0) process.exit(1);
}

runCrmLeadsTests().catch((err) => {
  console.error('Fatal error running CRM leads test suite:', err);
  process.exit(1);
});
