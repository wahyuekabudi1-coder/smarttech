// Comprehensive Automated Test Suite for Smart Tech Lead Generation & CRM Upgrade
// Covers all 17 scenarios from Section 14 (Pengujian Menyeluruh)
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@smarttech.id';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'StrongTestPassword123!';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runLeadCrmTests() {
  const { default: app } = await import('../server.ts');
  const storePath = path.join(
    process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.resolve(__dirname, '../data'),
    'admin_store.json'
  );
  const originalStoreBackup = fs.existsSync(storePath) ? fs.readFileSync(storePath, 'utf8') : null;

  console.log('\n======================================================');
  console.log('🧪 SMART TECH LEAD GENERATION & CRM TEST SUITE (17 CASES)');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  function recordPass(name: string) {
    passed++;
    console.log(`✅ [PASS] ${name}`);
  }

  function recordFail(name: string, err: any) {
    failed++;
    console.error(`❌ [FAIL] ${name}:`, err?.message || err);
  }

  // --------------------------------------------------------------------------
  // 1. ZERO PUBLIC WHATSAPP NUMBER / DIRECT WA.ME LINKS ON PUBLIC PAGES
  // --------------------------------------------------------------------------
  try {
    const publicDir = path.resolve(__dirname, '../src/components/public');
    const demoDir = path.resolve(__dirname, '../src/components/demo');
    const filesToCheck = [
      ...fs.readdirSync(publicDir).map((f) => path.join(publicDir, f)),
      ...fs.readdirSync(demoDir).map((f) => path.join(demoDir, f)),
    ].filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'));

    for (const filePath of filesToCheck) {
      const content = fs.readFileSync(filePath, 'utf8');
      const rel = path.basename(filePath);
      assert(!content.includes('wa.me'), `${rel} tidak boleh mengandung tautan wa.me`);
      assert(!content.includes('6281298765432'), `${rel} tidak boleh mengandung nomor WA perusahaan`);
      assert(!content.includes('812-9876-5432'), `${rel} tidak boleh menampilkan nomor WA perusahaan`);
    }

    // Verify official email is still present in public pages
    const inquirySrc = fs.readFileSync(path.join(publicDir, 'InquirySection.tsx'), 'utf8');
    const footerSrc = fs.readFileSync(path.join(publicDir, 'Footer.tsx'), 'utf8');
    assert(inquirySrc.includes('info@smarttechindo.com'), 'Email resmi harus tetap ditampilkan di halaman konsultasi');
    assert(footerSrc.includes('info@smarttechindo.com'), 'Email resmi harus tampil di footer');

    recordPass('1. Tidak ada nomor WhatsApp perusahaan maupun tautan wa.me di seluruh halaman publik');
  } catch (err) {
    recordFail('1. Zero public WhatsApp check', err);
  }

  // --------------------------------------------------------------------------
  // 2 & 3. DEMO INTERAKTIF BEBAS TANPA FORM + PERMINTAAN DEMO KHUSUS
  // --------------------------------------------------------------------------
  try {
    const demoViewSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/demo/DemoWebsiteView.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(path.resolve(__dirname, '../src/App.tsx'), 'utf8');
    const inquirySrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/public/InquirySection.tsx'),
      'utf8'
    );

    assert(!demoViewSrc.includes('requireForm'), 'Demo tidak boleh memaksa formulir untuk mencoba');
    assert(demoViewSrc.includes("recordLeadTouchpoint('Demo Showcase'"), 'Demo harus mencatat interest source');
    assert(demoViewSrc.includes('Minta Demo Khusus'), 'Demo harus memiliki CTA Minta Demo Khusus');
    assert(appSrc.includes("setPrefillLeadSource('Demo Showcase')"), 'App harus meneruskan Lead Source Demo Showcase');
    assert(inquirySrc.includes('communicationConsent: false'), 'Checkbox persetujuan komunikasi harus default unchecked');
    assert(inquirySrc.includes('marketingConsent: false'), 'Checkbox persetujuan pemasaran harus terpisah & default unchecked');
    assert(inquirySrc.includes('Tahap ${step} dari 2') || inquirySrc.includes('Tahap {step} dari 2'), 'Formulir harus menggunakan tampilan multi-step 2 tahap');

    recordPass('2 & 3. Demo interaktif bebas tanpa form & permintaan demo khusus mengarah ke form 2 tahap dengan atribusi');
  } catch (err) {
    recordFail('2 & 3. Demo flow & attribution', err);
  }

  // Start ephemeral Express server for API & E2E backend tests
  const server = app.listen(0);
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // ------------------------------------------------------------------------
    // 4. VALIDASI STEP 1 KOSONG DITOLAK (formVersion: 'v2')
    // ------------------------------------------------------------------------
    try {
      const res = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.10' },
        body: JSON.stringify({
          formVersion: 'v2',
          name: '',
          company: '',
          industry: '',
          serviceInterest: '',
          requestType: '',
          email: 'valid@company.co.id',
          whatsapp: '081234567890',
          communicationConsent: true,
        }),
      });
      assert.strictEqual(res.status, 400, 'Step 1 kosong harus ditolak 400');
      recordPass('4. Validasi Step 1: data bisnis/kebutuhan kosong ditolak dengan HTTP 400');
    } catch (err) {
      recordFail('4. Validasi Step 1', err);
    }

    // ------------------------------------------------------------------------
    // 5. VALIDASI STEP 2 & NOMOR WHATSAPP TIDAK VALID DITOLAK
    // ------------------------------------------------------------------------
    try {
      const res = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.11' },
        body: JSON.stringify({
          formVersion: 'v2',
          name: 'Andi Wijaya',
          company: 'CV Karya Mandiri',
          industry: 'Retail / E-commerce',
          serviceInterest: 'E-commerce Website',
          requestType: 'Minta Demo',
          whatsapp: '1234',
          email: 'andi@karyamandiri.id',
          budget: 'Rp10–20 juta',
          timeline: 'Dalam 1 bulan',
          followUpPreference: 'WhatsApp',
          communicationConsent: true,
        }),
      });
      assert.strictEqual(res.status, 400, 'WhatsApp tidak valid harus ditolak 400');
      recordPass('5. Validasi nomor WhatsApp tidak valid ditolak dengan HTTP 400');
    } catch (err) {
      recordFail('5. Validasi nomor WhatsApp', err);
    }

    // ------------------------------------------------------------------------
    // 6. VALIDASI EMAIL TIDAK VALID DITOLAK
    // ------------------------------------------------------------------------
    try {
      const res = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.12' },
        body: JSON.stringify({
          formVersion: 'v2',
          name: 'Andi Wijaya',
          company: 'CV Karya Mandiri',
          industry: 'Retail / E-commerce',
          serviceInterest: 'E-commerce Website',
          requestType: 'Minta Demo',
          whatsapp: '081234567890',
          email: 'email-tidak-valid',
          budget: 'Rp10–20 juta',
          timeline: 'Dalam 1 bulan',
          followUpPreference: 'WhatsApp',
          communicationConsent: true,
        }),
      });
      assert.strictEqual(res.status, 400, 'Email tidak valid harus ditolak 400');
      recordPass('6. Validasi email tidak valid ditolak dengan HTTP 400');
    } catch (err) {
      recordFail('6. Validasi email', err);
    }

    // ------------------------------------------------------------------------
    // 7. VALIDASI PERSETUJUAN KOMUNIKASI BELUM DICENTANG DITOLAK
    // ------------------------------------------------------------------------
    try {
      const res = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.13' },
        body: JSON.stringify({
          formVersion: 'v2',
          name: 'Andi Wijaya',
          company: 'CV Karya Mandiri',
          industry: 'Retail / E-commerce',
          serviceInterest: 'E-commerce Website',
          requestType: 'Minta Demo',
          whatsapp: '081234567890',
          email: 'andi@karyamandiri.id',
          budget: 'Rp10–20 juta',
          timeline: 'Dalam 1 bulan',
          followUpPreference: 'WhatsApp',
          communicationConsent: false,
          consent: false,
        }),
      });
      assert.strictEqual(res.status, 400, 'Persetujuan komunikasi false harus ditolak 400');
      recordPass('7. Validasi persetujuan komunikasi: belum dicentang ditolak HTTP 400');
    } catch (err) {
      recordFail('7. Validasi consent', err);
    }

    // ------------------------------------------------------------------------
    // 8. ANTI-SPAM HONEYPOT REJECTION
    // ------------------------------------------------------------------------
    try {
      const res = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.14' },
        body: JSON.stringify({
          formVersion: 'v2',
          name: 'Bot Spammer',
          company: 'Spam Corp',
          industry: 'Other',
          serviceInterest: 'SEO Optimization',
          requestType: 'Informasi Layanan',
          whatsapp: '081299998888',
          email: 'bot@spam.example',
          budget: 'Belum menentukan',
          timeline: 'Secepatnya',
          followUpPreference: 'Email',
          communicationConsent: true,
          website_url: 'http://evil-spam.example',
        }),
      });
      assert.strictEqual(res.status, 400, 'Honeypot terisi harus ditolak 400');
      recordPass('8. Proteksi anti-spam honeypot menolak pengiriman bot dengan HTTP 400');
    } catch (err) {
      recordFail('8. Honeypot protection', err);
    }

    // ------------------------------------------------------------------------
    // 9 & 10. SUBMIT LEAD VALID + ANTI-DOUBLE-SUBMISSION IDEMPOTENCY + PRIVACY RESPONSE
    // ------------------------------------------------------------------------
    let createdLeadId = '';
    const uniqueSubmissionId = `sub-test-${Date.now()}`;
    try {
      const validPayload = {
        formVersion: 'v2',
        submissionId: uniqueSubmissionId,
        formLoadedAt: Date.now() - 5000,
        name: 'Siti Rahmawati',
        company: 'PT Sentosa Kuliner',
        industry: 'Food & Beverage',
        serviceInterest: 'Custom Website / Web Application',
        requestType: 'Minta Demo',
        description: 'Membutuhkan sistem pemesanan online multi-cabang dan dashboard laporan.',
        whatsapp: '081344556677',
        email: 'siti@sentosakuliner.id',
        budget: 'Rp20–50 juta',
        timeline: 'Dalam 1 bulan',
        followUpPreference: 'WhatsApp',
        communicationConsent: true,
        marketingConsent: false,
        leadSource: 'Demo Showcase',
        interestSource: 'Demo: Restoran & Kuliner (Nusantara Bistro)',
        demoInterest: 'Demo: Restoran & Kuliner (Nusantara Bistro)',
        demoSlug: 'restoran',
        demoName: 'Restoran & Kuliner',
        utm: {
          utm_source: 'google',
          utm_medium: 'cpc',
          utm_campaign: 'q4_demo_fnb',
        },
        landingPage: '/demo/restoran',
        referrer: 'https://www.google.com/',
      };

      const res1 = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.15' },
        body: JSON.stringify(validPayload),
      });
      assert.strictEqual(res1.status, 201, 'Pengiriman lead valid harus 201 Created');
      const body1 = await res1.json();
      assert.strictEqual(body1.success, true);
      assert(body1.data?.id, 'Lead ID otomatis harus diterbitkan');
      assert.strictEqual(body1.data.whatsapp, undefined, 'Respons publik tidak boleh membocorkan nomor WA');
      createdLeadId = body1.data.id;

      // Submit exact same submissionId again -> idempotent (returns same leadId, no duplicate)
      const res2 = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.15' },
        body: JSON.stringify(validPayload),
      });
      assert.strictEqual(res2.status, 200, 'Double submission harus ditangani secara idempotent (200)');
      const body2 = await res2.json();
      assert.strictEqual(body2.data.id, createdLeadId, 'Double submission harus mengembalikan Lead ID yang sama');
      assert.strictEqual(body2.isDuplicateSubmission, true);

      recordPass('9 & 10. Pengiriman lead 2-tahap tersimpan, privacy-safe, dan anti-double-submission idempotent');
    } catch (err) {
      recordFail('9 & 10. Lead submission & idempotency', err);
    }

    // ------------------------------------------------------------------------
    // 11. PRIVASI & OTORISASI: AKSES ADMIN & DATA LEADS TANPA AUTH DITOLAK 401
    // ------------------------------------------------------------------------
    try {
      const unauthEndpoints = [
        '/api/admin/leads',
        '/api/admin/dashboard',
        '/api/admin/leads/analytics',
        '/api/admin/notifications',
        '/api/leads',
        '/api/orders',
      ];
      for (const ep of unauthEndpoints) {
        const res = await fetch(`${baseUrl}${ep}`);
        assert.strictEqual(res.status, 401, `Endpoint ${ep} tanpa token admin wajib mengembalikan 401`);
      }
      recordPass('11. Seluruh endpoint CRM admin dan daftar leads/orders terlindungi autentikasi (401 tanpa login)');
    } catch (err) {
      recordFail('11. Auth protection', err);
    }

    // ------------------------------------------------------------------------
    // 12. ADMIN AUTH FLOW (FIRST-RUN SETUP / LOGIN -> BEARER TOKEN)
    // ------------------------------------------------------------------------
    let adminToken = '';
    try {
      const statusRes = await fetch(`${baseUrl}/api/admin/auth/status`);
      const statusBody = await statusRes.json();
      assert.strictEqual(statusRes.status, 200);

      if (statusBody.data?.needsSetup) {
        const setupRes = await fetch(`${baseUrl}/api/admin/auth/setup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Admin Test Lead',
            email: 'admin@smarttech.id',
            password: 'StrongTestPassword123!',
          }),
        });
        assert.strictEqual(setupRes.status, 201, 'First-run admin setup harus 201');
        const setupBody = await setupRes.json();
        assert(setupBody.token, 'Token Bearer harus diterbitkan saat setup');
        adminToken = setupBody.token;
      } else {
        const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: process.env.ADMIN_EMAIL || 'admin@smarttech.id',
            password: process.env.ADMIN_PASSWORD || 'StrongTestPassword123!',
          }),
        });
        assert.strictEqual(loginRes.status, 200, 'Admin login harus 200');
        const loginBody = await loginRes.json();
        assert(loginBody.token, 'Token Bearer harus diterbitkan saat login');
        adminToken = loginBody.token;
      }

      const meRes = await fetch(`${baseUrl}/api/admin/auth/me`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(meRes.status, 200);
      recordPass('12. Alur autentikasi Admin (setup/login + Bearer token verification) berhasil');
    } catch (err) {
      recordFail('12. Admin auth flow', err);
    }

    // ------------------------------------------------------------------------
    // 13. LEAD MASUK KE CRM + NOTIFIKASI INTERNAL + KONFIRMASI EMAIL TERCATAT
    // ------------------------------------------------------------------------
    try {
      assert(createdLeadId && adminToken, 'Prasyarat lead ID dan admin token harus tersedia');
      const detailRes = await fetch(`${baseUrl}/api/admin/leads/${createdLeadId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(detailRes.status, 200);
      const detailBody = await detailRes.json();
      const lead = detailBody.data;

      assert.strictEqual(lead.name, 'Siti Rahmawati');
      assert.strictEqual(lead.company, 'PT Sentosa Kuliner');
      assert.strictEqual(lead.industry, 'Food & Beverage');
      assert.strictEqual(lead.serviceInterest, 'Custom Website / Web Application');
      assert.strictEqual(lead.requestType, 'Minta Demo');
      assert.strictEqual(lead.budget, 'Rp20–50 juta');
      assert.strictEqual(lead.source, 'Demo Showcase');
      assert.strictEqual(lead.utm?.utm_campaign, 'q4_demo_fnb');
      assert.strictEqual(lead.communicationConsent, true);
      assert(lead.communicationConsentAt, 'Timestamp persetujuan komunikasi harus tercatat');
      assert.strictEqual(lead.marketingConsent, false);
      assert(lead.status === 'New Lead', 'Status awal lead baru harus New Lead');
      assert(
        Array.isArray(lead.followUpHistory) && lead.followUpHistory.length >= 1,
        'Riwayat email konfirmasi otomatis harus tercatat di followUpHistory'
      );

      // Verify internal admin notification was created
      const notifRes = await fetch(`${baseUrl}/api/admin/notifications`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const notifBody = await notifRes.json();
      assert.strictEqual(notifRes.status, 200);
      assert(notifBody.unreadCount >= 1, 'Harus ada notifikasi belum dibaca untuk lead baru');
      assert(
        notifBody.data.some((n: any) => n.leadId === createdLeadId),
        'Notifikasi internal harus merujuk ke Lead ID yang baru masuk'
      );

      recordPass('13. Lead tersimpan lengkap di CRM beserta UTM, consent timestamp, email konfirmasi & notifikasi admin');
    } catch (err) {
      recordFail('13. Lead CRM detail & notifications', err);
    }

    // ------------------------------------------------------------------------
    // 14. FOLLOW-UP WHATSAPP, EMAIL & PENJADWALAN DARI CRM
    // ------------------------------------------------------------------------
    try {
      // 14a. WhatsApp follow-up
      const waRes = await fetch(`${baseUrl}/api/admin/leads/${createdLeadId}/follow-up`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          channel: 'WhatsApp',
          message: 'Halo Siti Rahmawati, terima kasih telah menghubungi Smart Tech.',
        }),
      });
      assert.strictEqual(waRes.status, 200);
      const waBody = await waRes.json();
      assert.strictEqual(waBody.success, true);
      assert(waBody.waUrl && waBody.waUrl.includes('https://wa.me/6281344556677'), 'Link WhatsApp follow-up admin harus disiapkan dengan benar');

      // 14b. Email follow-up
      const emailRes = await fetch(`${baseUrl}/api/admin/leads/${createdLeadId}/follow-up`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          channel: 'Email',
          subject: 'Follow-up Demo Khusus Smart Tech',
          message: 'Halo Ibu Siti, kami lampirkan agenda demo khusus untuk PT Sentosa Kuliner.',
        }),
      });
      assert.strictEqual(emailRes.status, 200);
      const emailBody = await emailRes.json();
      assert.strictEqual(emailBody.success, true);

      // 14c. Schedule follow-up
      const schedRes = await fetch(`${baseUrl}/api/admin/leads/${createdLeadId}/follow-up`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          channel: 'Schedule',
          scheduleDate: '2026-12-20',
          scheduleTime: '14:00',
          message: 'Demo Zoom bersama tim IT PT Sentosa Kuliner',
          addToCalendar: true,
        }),
      });
      assert.strictEqual(schedRes.status, 200);

      recordPass('14. Sistem Follow-up Digital (WhatsApp, Email, dan Jadwal Kalender) berjalan & tercatat di riwayat');
    } catch (err) {
      recordFail('14. Digital Follow-up System', err);
    }

    // ------------------------------------------------------------------------
    // 15. PERUBAHAN STATUS LEAD (11 STATUS PIPELINE) + LOG AKTIVITAS
    // ------------------------------------------------------------------------
    try {
      const updateRes = await fetch(`${baseUrl}/api/admin/leads/${createdLeadId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          status: 'Consultation Scheduled',
          assignedMarketing: 'Rian Pratama',
          nextFollowUpDate: '2026-12-20',
        }),
      });
      assert.strictEqual(updateRes.status, 200);
      const updated = await updateRes.json();
      assert.strictEqual(updated.data.status, 'Consultation Scheduled');
      assert.strictEqual(updated.data.assignedMarketing, 'Rian Pratama');
      assert(
        updated.data.activities.some((a: any) => a.note && a.note.includes('Consultation Scheduled')),
        'Log aktivitas harus mencatat perubahan status lead'
      );

      // Transition to Won
      const wonRes = await fetch(`${baseUrl}/api/admin/leads/${createdLeadId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: 'Won' }),
      });
      assert.strictEqual(wonRes.status, 200);
      const wonBody = await wonRes.json();
      assert.strictEqual(wonBody.data.status, 'Won');

      recordPass('15. Perubahan status pipeline CRM (11 status) & penugasan PIC tercatat di audit log');
    } catch (err) {
      recordFail('15. CRM status workflow', err);
    }

    // ------------------------------------------------------------------------
    // 16. ANALITIK DASHBOARD BERBASIS DATA NYATA + FILTER TANGGAL
    // ------------------------------------------------------------------------
    try {
      const analyticsRes = await fetch(`${baseUrl}/api/admin/leads/analytics`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(analyticsRes.status, 200);
      const analyticsBody = await analyticsRes.json();
      const metrics = analyticsBody.data;

      assert(metrics.totals.totalLeads >= 1, 'Total leads harus membaca data aktual');
      assert(metrics.totals.wonLeads >= 1, 'Jumlah Won leads harus mencerminkan status Won yang baru diubah');
      assert(metrics.totals.conversionRate > 0, 'Conversion rate harus terhitung akurat');
      assert(Array.isArray(metrics.byService) && metrics.byService.length > 0, 'Breakdown berdasarkan layanan harus tersedia');
      assert(Array.isArray(metrics.bySource) && metrics.bySource.length > 0, 'Breakdown berdasarkan sumber harus tersedia');
      assert(Array.isArray(metrics.byBudget) && metrics.byBudget.length > 0, 'Breakdown berdasarkan anggaran harus tersedia');
      assert(Array.isArray(metrics.dailyTrend) && metrics.dailyTrend.length === 14, 'Tren harian 14 hari harus tersedia');

      // Date range filter check
      const futureRes = await fetch(
        `${baseUrl}/api/admin/leads/analytics?from=2099-01-01&to=2099-01-31`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      const futureBody = await futureRes.json();
      assert.strictEqual(futureBody.data.totals.totalLeads, 0, 'Filter rentang tanggal kosong harus mengembalikan 0');

      recordPass('16. Analitik Dashboard menampilkan metrik database nyata, breakdown & filter rentang tanggal');
    } catch (err) {
      recordFail('16. Dashboard analytics', err);
    }

    // ------------------------------------------------------------------------
    // 17. RATE LIMITING PUBLIK FORM ANTI-ABUSE
    // ------------------------------------------------------------------------
    try {
      let hitRateLimit = false;
      for (let i = 0; i < 45; i++) {
        const res = await fetch(`${baseUrl}/api/leads`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.99' },
          body: JSON.stringify({ name: '', whatsapp: '' }),
        });
        if (res.status === 429) {
          hitRateLimit = true;
          break;
        }
      }
      assert(hitRateLimit, 'Rate limiter harus memblokir permintaan beruntun dengan HTTP 429');
      recordPass('17. Rate limiting pada endpoint formulir publik aktif memblokir spam (HTTP 429)');
    } catch (err) {
      recordFail('17. Rate limiting', err);
    }
  } finally {
    server.close();
    // Restore original store file so test artifacts & test credentials do not pollute production data
    if (originalStoreBackup !== null) {
      fs.writeFileSync(storePath, originalStoreBackup, 'utf8');
    }
  }

  console.log('\n======================================================');
  console.log(`🏁 HASIL LEAD & CRM TEST: ${passed} LULUS, ${failed} GAGAL`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runLeadCrmTests().catch((err) => {
  console.error('Fatal Lead CRM test error:', err);
  process.exit(1);
});
