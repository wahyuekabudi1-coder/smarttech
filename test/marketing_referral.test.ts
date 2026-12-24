/**
 * End-to-End Regression & Security Tests for Marketing Referral & 10% Commission System
 * Covers:
 * 1. Marketing Account creation, unique auto-generated referral codes & duplicate prevention
 * 2. Referral link resolution (/api/referral/resolve/:code) & click tracking
 * 3. Public Lead & Private Demo registration referral attribution (link + manual code)
 * 4. Full pipeline propagation (Lead -> Consultation -> Client -> Proposal -> Project -> Invoice)
 * 5. Zero commission on demo request, consultation, proposal, and unpaid invoice
 * 6. Exact 10% commission calculation, proportional partial payments, and idempotency
 * 7. Refund / Cancellation reversal (manual invoice status + ArtoPay webhook)
 * 8. Configurable Admin commission rate setting
 * 9. Isolated Marketing Portal RBAC (own data only, blocked from /api/admin/*, inactive user blocked)
 * 10. Commission Approval, Batch Payout, and CSV Formula-Injection Sanitization
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type http from 'node:http';

process.env.NODE_ENV = 'test';
if (!process.env.ADMIN_PASSWORD) {
  process.env.ADMIN_PASSWORD = 'StrongTestPassword123!';
}

const { default: app } = await import('../server.ts');
const { adminStore } = await import('../src/server/adminStore.ts');

const DATA_DIR = process.env.SMARTTECH_DATA_DIR
  ? path.resolve(process.env.SMARTTECH_DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const BACKUP_FILES = ['admin_store.json', 'orders.json', 'processed_events.json'].map((name) => {
  const fullPath = path.join(DATA_DIR, name);
  return {
    name,
    fullPath,
    existed: fs.existsSync(fullPath),
    content: fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : null,
  };
});

let passed = 0;
let failed = 0;

function pass(name: string) {
  console.log(`✅ PASS: ${name}`);
  passed += 1;
}

function fail(name: string, err: unknown) {
  console.error(`❌ FAIL: ${name} ->`, err);
  failed += 1;
}

async function runTests() {
  let server: http.Server | null = null;
  const serverInstance = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  server = serverInstance;

  try {
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;
    assert(port > 0, 'Test server must listen on a valid port');

    // ------------------------------------------------------------------------
    // Authenticate Admin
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
            name: 'Admin Referral Test',
            email: 'admin@smarttech.id',
            password: process.env.ADMIN_PASSWORD,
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
            password: process.env.ADMIN_PASSWORD,
          }),
        });
        assert.equal(loginRes.status, 200);
        adminToken = (await loginRes.json()).token;
      }
      assert(adminToken, 'Admin token must be issued');
      pass('0. Admin auth siap untuk pengujian referral & komisi');
    } catch (err) {
      fail('0. Admin auth', err);
      throw err;
    }

    const adminHeaders = {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    };

    // Ensure default 10% settings during baseline tests
    await fetch(`${baseUrl}/api/admin/marketing/settings`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        defaultCommissionRate: 10,
        attributionWindowDays: 30,
        allowManualReferralCode: true,
      }),
    });

    // ------------------------------------------------------------------------
    // 1. Account Creation, Unique Auto-Generated Codes & Collision Prevention
    // ------------------------------------------------------------------------
    let budiAccount: any;
    let sariAccount: any;
    let budi2Account: any;
    try {
      // Unique email suffix in case PostgreSQL holds prior records in some env
      const suffix = Date.now().toString(36).slice(-4);
      const createBudiRes = await fetch(`${baseUrl}/api/admin/marketing/accounts`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          name: 'Budi',
          email: `budi.${suffix}@smarttech.id`,
          whatsapp: '081234567890',
          password: 'BudiPassword123!',
          referralCode: `BUDI${suffix.toUpperCase()}`,
          status: 'active',
        }),
      });
      assert.equal(createBudiRes.status, 201, 'Create Budi marketing account must return 201');
      budiAccount = (await createBudiRes.json()).data;
      assert.equal(budiAccount.referralCode, `BUDI${suffix.toUpperCase()}`);
      assert.equal(budiAccount.referralLink, `https://www.smarttechindo.com/?ref=${budiAccount.referralCode}`);
      assert.equal((budiAccount as any).passwordHash, undefined, 'Password hash must never be leaked');

      // Auto-generated code for second Budi (without explicit referralCode)
      const createBudiAutoRes = await fetch(`${baseUrl}/api/admin/marketing/accounts`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          name: 'Budi',
          email: `budi2.${suffix}@smarttech.id`,
          whatsapp: '081234567891',
          password: 'Budi2Password123!',
          status: 'active',
        }),
      });
      assert.equal(createBudiAutoRes.status, 201);
      budi2Account = (await createBudiAutoRes.json()).data;
      assert(budi2Account.referralCode && budi2Account.referralCode !== budiAccount.referralCode);

      // Duplicate custom referralCode must be rejected (400)
      const dupRes = await fetch(`${baseUrl}/api/admin/marketing/accounts`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          name: 'Duplicate Tester',
          email: `dup.${suffix}@smarttech.id`,
          whatsapp: '081234567892',
          password: 'DupPassword123!',
          referralCode: budiAccount.referralCode,
        }),
      });
      assert.equal(dupRes.status, 400, 'Duplicate custom referral code must return 400');

      // Create Sari (second marketer for isolation testing)
      const createSariRes = await fetch(`${baseUrl}/api/admin/marketing/accounts`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          name: 'Sari',
          email: `sari.${suffix}@smarttech.id`,
          whatsapp: '081234567893',
          password: 'SariPassword123!',
          referralCode: `SARI${suffix.toUpperCase()}`,
          status: 'active',
        }),
      });
      assert.equal(createSariRes.status, 201);
      sariAccount = (await createSariRes.json()).data;

      pass('1. Akun marketing dibuat dengan kode referral unik otomatis & validasi anti-duplikat');
    } catch (err) {
      fail('1. Marketing account creation & uniqueness', err);
      throw err;
    }

    // ------------------------------------------------------------------------
    // 2. Referral Link Resolution, Click Tracking & Inactive Deactivation
    // ------------------------------------------------------------------------
    try {
      const resolveLower = await fetch(`${baseUrl}/api/referral/resolve/${budiAccount.referralCode.toLowerCase()}`);
      assert.equal(resolveLower.status, 200);
      const resolveJson = await resolveLower.json();
      assert.equal(resolveJson.valid, true);
      assert.equal(resolveJson.data.referralCode, budiAccount.referralCode);
      assert.equal(resolveJson.data.marketingName, 'Budi');
      assert.equal(resolveJson.data.attributionWindowDays, 30);

      // Track 2 clicks (from distinct visitors)
      const click1 = await fetch(`${baseUrl}/api/referral/track-click`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.20.0.1' },
        body: JSON.stringify({
          referralCode: budiAccount.referralCode,
          sourcePage: '/',
          landingPage: `/?ref=${budiAccount.referralCode}`,
          visitorKey: 'vis-1',
        }),
      });
      assert.equal(click1.status, 200);
      assert.equal((await click1.json()).tracked, true);

      // Toggle inactive -> resolve fails -> toggle active back
      const deactRes = await fetch(`${baseUrl}/api/admin/marketing/accounts/${budi2Account.id}`, {
        method: 'PUT',
        headers: adminHeaders,
        body: JSON.stringify({ status: 'inactive' }),
      });
      assert.equal(deactRes.status, 200);
      const resolveInactive = await fetch(`${baseUrl}/api/referral/resolve/${budi2Account.referralCode}`);
      assert.equal(resolveInactive.status, 404, 'Inactive referral code must return 404');

      pass('2. Resolusi kode referral, click tracking, dan penolakan kode non-aktif berfungsi');
    } catch (err) {
      fail('2. Referral resolution & click tracking', err);
    }

    // ------------------------------------------------------------------------
    // 3. Referral Attribution on Private Demo Registration & Public Inquiry Form
    // ------------------------------------------------------------------------
    let demoLeadId = '';
    let inquiryLeadId = '';
    try {
      // 3a. Private Demo registration via referral link
      const demoRes = await fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.20.1.1' },
        body: JSON.stringify({
          slug: 'restoran',
          fullName: 'Calon Klien Demo Budi',
          email: `demo.budi.${Date.now()}@perusahaan.id`,
          whatsapp: '081988877701',
          businessName: 'PT Maju Bersama',
          businessCategory: 'Culinary & Restaurant',
          selectedService: 'Website Development',
          consent: true,
          referralCode: budiAccount.referralCode,
          referralSource: 'referral_link',
          sourcePage: `/demo/restoran?ref=${budiAccount.referralCode}`,
        }),
      });
      assert.equal(demoRes.status, 201, 'Private Demo registration with referral must succeed');

      // Locate lead created by demo registration
      const leadsListRes = await fetch(`${baseUrl}/api/admin/leads?search=${encodeURIComponent('Calon Klien Demo Budi')}`, {
        headers: adminHeaders,
      });
      const leadsListJson = await leadsListRes.json();
      assert(leadsListJson.data.length >= 1, 'Demo registration must create an attributed lead');
      const demoLead = leadsListJson.data[0];
      demoLeadId = demoLead.id;
      assert.equal(demoLead.marketingId, budiAccount.id);
      assert.equal(demoLead.referralCode, budiAccount.referralCode);
      assert.equal(demoLead.referralSource, 'referral_link');

      // 3b. Manual referral code entry on Public Consultation/Quote Inquiry form (for Sari)
      const inqRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.20.1.2' },
        body: JSON.stringify({
          formVersion: 'v2',
          formType: 'consultation',
          formLoadedAt: Date.now() - 4000,
          name: 'Calon Klien Manual Sari',
          company: 'CV Sari Karya',
          industry: 'Healthcare',
          serviceInterest: 'Website Company Profile',
          requestType: 'Konsultasi Proyek',
          description: '=cmd|calc manual referral test with spreadsheet-like note',
          whatsapp: '081988877702',
          email: `manual.sari.${Date.now()}@cvkarya.id`,
          budget: 'Rp10–25 juta',
          timeline: '1–2 bulan',
          followUpPreference: 'WhatsApp',
          communicationConsent: true,
          referralCode: sariAccount.referralCode.toLowerCase(),
          referralSource: 'manual_input',
        }),
      });
      assert.equal(inqRes.status, 201, 'Lead submission with manual referral code must return 201');
      inquiryLeadId = (await inqRes.json()).data.id;

      const sariLeadDetailRes = await fetch(`${baseUrl}/api/admin/leads/${inquiryLeadId}`, { headers: adminHeaders });
      const sariLeadDetail = (await sariLeadDetailRes.json()).data;
      assert.equal(sariLeadDetail.marketingId, sariAccount.id);
      assert.equal(sariLeadDetail.referralCode, sariAccount.referralCode);
      assert.equal(sariLeadDetail.referralSource, 'manual_input');

      pass('3. Atribusi referral otomatis tersimpan pada Private Demo Registration & Formulir Publik');
    } catch (err) {
      fail('3. Public form & demo referral attribution', err);
      throw err;
    }

    // ------------------------------------------------------------------------
    // 4. Full Pipeline Propagation & Zero Commission Before Net Payment
    // ------------------------------------------------------------------------
    let clientId = '';
    let proposalId = '';
    let projectId = '';
    let invoiceId = '';
    try {
      // 4a. Lead -> Consultation
      const consRes = await fetch(`${baseUrl}/api/admin/leads/${demoLeadId}/convert-to-consultation`, {
        method: 'POST',
        headers: adminHeaders,
      });
      assert.equal(consRes.status, 200);
      const consData = (await consRes.json()).data.consultation;
      assert.equal(consData.marketingId, budiAccount.id);
      assert.equal(consData.referralCode, budiAccount.referralCode);

      // 4b. Lead -> Client
      const cliRes = await fetch(`${baseUrl}/api/admin/leads/${demoLeadId}/convert-to-client`, {
        method: 'POST',
        headers: adminHeaders,
      });
      assert.equal(cliRes.status, 200);
      const cliData = (await cliRes.json()).data.client;
      clientId = cliData.id;
      assert.equal(cliData.marketingId, budiAccount.id);
      assert.equal(cliData.referralCode, budiAccount.referralCode);

      // 4c. Create Proposal (Rp 10.000.000) -> inherits Budi's attribution
      const propRes = await fetch(`${baseUrl}/api/admin/proposals`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          consultationId: consData.id,
          clientId,
          clientName: cliData.name,
          clientCompany: cliData.company,
          title: '=SUM(A1:A2) Platform E-Commerce PT Maju Bersama',
          totalPrice: 10000000,
        }),
      });
      assert.equal(propRes.status, 200);
      const propData = (await propRes.json()).data;
      proposalId = propData.id;
      assert.equal(propData.marketingId, budiAccount.id);
      assert.equal(propData.referralCode, budiAccount.referralCode);

      // 4d. Convert Proposal -> Project -> inherits Budi's attribution
      const projRes = await fetch(`${baseUrl}/api/admin/proposals/${proposalId}/convert-to-project`, {
        method: 'POST',
        headers: adminHeaders,
      });
      assert.equal(projRes.status, 200);
      const projPayload = (await projRes.json()).data;
      projectId = projPayload.project.id;
      assert.equal(projPayload.project.marketingId, budiAccount.id);
      assert.equal(projPayload.project.referralCode, budiAccount.referralCode);
      assert.equal(projPayload.invoice.marketingId, budiAccount.id);

      // 4e. Create Unpaid Invoice Rp 10.000.000
      const invRes = await fetch(`${baseUrl}/api/admin/invoices`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          projectId,
          clientId,
          clientName: '=MaliciousClientName',
          title: 'Termin Proyek Utama Rp 10jt',
          type: 'Termin Progres',
          amount: 10000000,
          status: 'Menunggu Pembayaran',
        }),
      });
      assert.equal(invRes.status, 200);
      const invData = (await invRes.json()).data;
      invoiceId = invData.id;
      assert.equal(invData.marketingId, budiAccount.id);
      assert.equal(invData.referralCode, budiAccount.referralCode);

      // Assert ZERO commissions exist before any payment is received!
      const prePayCommsRes = await fetch(
        `${baseUrl}/api/admin/marketing/commissions?marketingId=${encodeURIComponent(budiAccount.id)}`,
        { headers: adminHeaders }
      );
      const prePayComms = (await prePayCommsRes.json()).data;
      assert.equal(
        prePayComms.length,
        0,
        'Demo, consultation, client conversion, proposal, and unpaid invoice must produce 0 commissions'
      );

      pass('4. Atribusi menyebar ke seluruh pipeline dan TIDAK menghasilkan komisi sebelum ada pembayaran diterima');
    } catch (err) {
      fail('4. Pipeline propagation & pre-payment zero commission', err);
      throw err;
    }

    // ------------------------------------------------------------------------
    // 5. Exact 10% Commission, Proportional Partial Payments & Anti-Double Idempotency
    // ------------------------------------------------------------------------
    let firstCommissionId = '';
    let secondCommissionId = '';
    try {
      // Staged payment #1: Rp 5.000.000 -> Expected commission = 10% * 5.000.000 = Rp 500.000
      const pay1Res = await fetch(`${baseUrl}/api/admin/invoices/${invoiceId}/record-payment`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          amount: 5000000,
          paymentMethod: 'Transfer Bank BCA',
          stageLabel: 'Pembayaran Termin 1 (50%)',
          transactionRef: `TX-${invoiceId}-PART1`,
        }),
      });
      assert.equal(pay1Res.status, 200);
      const pay1Data = (await pay1Res.json()).data;
      assert.equal(pay1Data.invoice.paidAmount, 5000000);
      assert.equal(pay1Data.invoice.status, 'Menunggu Pembayaran');
      assert(pay1Data.commission, 'Partial payment must generate proportional commission');
      assert.equal(pay1Data.commission.netPaymentReceived, 5000000);
      assert.equal(pay1Data.commission.commissionRate, 10);
      assert.equal(pay1Data.commission.commissionAmount, 500000);
      assert.equal(pay1Data.commission.status, 'Pending');
      firstCommissionId = pay1Data.commission.id;

      // Staged payment #2: Rp 5.000.000 -> Invoice turns Lunas, 2nd commission = Rp 500.000 (total Rp 1.000.000)
      const pay2Res = await fetch(`${baseUrl}/api/admin/invoices/${invoiceId}/record-payment`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          amount: 5000000,
          paymentMethod: 'Transfer Bank BCA',
          stageLabel: 'Pelunasan Termin 2 (50%)',
          transactionRef: `TX-${invoiceId}-PART2`,
        }),
      });
      assert.equal(pay2Res.status, 200);
      const pay2Data = (await pay2Res.json()).data;
      assert.equal(pay2Data.invoice.paidAmount, 10000000);
      assert.equal(pay2Data.invoice.status, 'Lunas');
      assert.equal(pay2Data.commission.commissionAmount, 500000);
      secondCommissionId = pay2Data.commission.id;

      // Idempotency check: repeating same transactionRef must return existing commission without creating duplicate
      const dupComm = adminStore.recordPaymentCommission({
        invoiceId,
        clientId,
        projectId,
        grossAmount: 10000000,
        netPaymentReceived: 5000000,
        transactionRef: `TX-${invoiceId}-PART2`,
        actor: 'IdempotencyTest',
      });
      assert(dupComm);
      assert.equal(dupComm.id, secondCommissionId, 'Same transactionRef must never create double commission');

      const allBudiCommsRes = await fetch(
        `${baseUrl}/api/admin/marketing/commissions?marketingId=${encodeURIComponent(budiAccount.id)}`,
        { headers: adminHeaders }
      );
      const allBudiComms = (await allBudiCommsRes.json()).data;
      assert.equal(allBudiComms.length, 2);
      const sumBudiComm = allBudiComms.reduce((s: number, c: any) => s + c.commissionAmount, 0);
      assert.equal(sumBudiComm, 1000000, 'Total commission for Rp 10.000.000 paid must equal Rp 1.000.000');

      pass('5. Rumus 10%, pembayaran bertahap proporsional (Rp5jt -> Rp500rb x 2 = Rp1jt), & anti-duplikasi lolos');
    } catch (err) {
      fail('5. 10% calculation, partial payment & idempotency', err);
      throw err;
    }

    // ------------------------------------------------------------------------
    // 6. Refund / Cancellation Reversal (Invoice Refund + ArtoPay Webhook)
    // ------------------------------------------------------------------------
    try {
      // 6a. Manual Invoice status -> Lunas -> Refund
      const refInvRes = await fetch(`${baseUrl}/api/admin/invoices`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          projectId,
          clientId,
          clientName: cliDataName(cliDataSafe(clientId)),
          title: 'Termin Tambahan Uji Refund',
          type: 'Pelunasan',
          amount: 4000000,
          status: 'Lunas',
        }),
      });
      assert.equal(refInvRes.status, 200);
      const refInvId = (await refInvRes.json()).data.id;

      let refComms = (await (
        await fetch(`${baseUrl}/api/admin/marketing/commissions?marketingId=${encodeURIComponent(budiAccount.id)}`, {
          headers: adminHeaders,
        })
      ).json()).data;
      const refundTargetComm = refComms.find((c: any) => c.invoiceId === refInvId);
      assert(refundTargetComm, 'Paid invoice must create commission before refund');
      assert.equal(refundTargetComm.commissionAmount, 400000);

      const doRefundRes = await fetch(`${baseUrl}/api/admin/invoices/${refInvId}`, {
        method: 'PUT',
        headers: adminHeaders,
        body: JSON.stringify({ status: 'Refund' }),
      });
      assert.equal(doRefundRes.status, 200);

      refComms = (await (
        await fetch(`${baseUrl}/api/admin/marketing/commissions?marketingId=${encodeURIComponent(budiAccount.id)}`, {
          headers: adminHeaders,
        })
      ).json()).data;
      const updatedRefComm = refComms.find((c: any) => c.id === refundTargetComm.id);
      assert.equal(updatedRefComm.status, 'Refunded', 'Refunded invoice must automatically reverse commission');

      // 6b. ArtoPay Checkout Webhook PAID then REFUNDED for Sari
      const checkoutRes = await fetch(`${baseUrl}/api/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: 'ArtoPay Sari Client',
          customerEmail: 'artopay.sari@test.id',
          customerPhone: '081299990000',
          items: [{ id: 'pkg-web', name: 'Website Starter', price: 2000000, quantity: 1 }],
          referralCode: sariAccount.referralCode,
        }),
      });
      assert.equal(checkoutRes.status, 201);
      const checkoutJson = await checkoutRes.json();
      const orderId = checkoutJson.orderId;
      const grossAmount = checkoutJson.grossAmount;
      const webhookSecret = process.env.ARTOPAY_SECRET_KEY || 'sandbox_sec_smarttech_test';

      const sendWebhook = async (evtId: string, status: 'PAID' | 'REFUNDED') => {
        const payload = JSON.stringify({
          event: status === 'PAID' ? 'payment.paid' : 'payment.refunded',
          event_id: evtId,
          timestamp: new Date().toISOString(),
          data: {
            payment_id: `PAY-${orderId}`,
            order_id: orderId,
            gross_amount: grossAmount,
            status,
            paid_at: new Date().toISOString(),
            payment_method: 'QRIS',
          },
        });
        const sig = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');
        return fetch(`${baseUrl}/api/payment/artopay/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Artopay-Signature': sig,
          },
          body: payload,
        });
      };

      const whPaid = await sendWebhook(`evt-paid-${Date.now()}`, 'PAID');
      assert.equal(whPaid.status, 200);

      let sariComms = (await (
        await fetch(`${baseUrl}/api/admin/marketing/commissions?marketingId=${encodeURIComponent(sariAccount.id)}`, {
          headers: adminHeaders,
        })
      ).json()).data;
      const orderComm = sariComms.find((c: any) => c.orderId === orderId);
      assert(orderComm, 'PAID ArtoPay webhook with referralCode must create commission');
      assert.equal(orderComm.commissionAmount, Math.round((grossAmount * 10) / 100));

      const whRefund = await sendWebhook(`evt-refund-${Date.now()}`, 'REFUNDED');
      assert.equal(whRefund.status, 200);

      sariComms = (await (
        await fetch(`${baseUrl}/api/admin/marketing/commissions?marketingId=${encodeURIComponent(sariAccount.id)}`, {
          headers: adminHeaders,
        })
      ).json()).data;
      const orderCommAfter = sariComms.find((c: any) => c.orderId === orderId);
      assert.equal(orderCommAfter.status, 'Refunded', 'REFUNDED webhook must reverse order commission');

      pass('6. Pembatalan & Refund (Invoice manual + Webhook ArtoPay) membatalkan komisi terkait');
    } catch (err) {
      fail('6. Refund & cancellation commission reversal', err);
      throw err;
    }

    // ------------------------------------------------------------------------
    // 7. Configurable Commission Rate Setting
    // ------------------------------------------------------------------------
    try {
      const set12Res = await fetch(`${baseUrl}/api/admin/marketing/settings`, {
        method: 'PUT',
        headers: adminHeaders,
        body: JSON.stringify({ defaultCommissionRate: 12 }),
      });
      assert.equal(set12Res.status, 200);

      // Create a Paid invoice for Sari (note: Sari's inquiry lead wasn't converted yet; attach explicit client with sariAccount)
      const sariCliRes = await fetch(`${baseUrl}/api/admin/clients`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          name: '=MaliciousClientName',
          company: 'PT Custom Rate',
          email: 'customrate@sari.id',
          whatsapp: '081900011122',
          referralCode: sariAccount.referralCode,
        }),
      });
      const sariCli = (await sariCliRes.json()).data;

      const inv12Res = await fetch(`${baseUrl}/api/admin/invoices`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          clientId: sariCli.id,
          clientName: sariCli.name,
          title: 'Tagihan Uji Rate 12%',
          type: 'Pelunasan',
          amount: 10000000,
          status: 'Lunas',
        }),
      });
      const inv12Id = (await inv12Res.json()).data.id;
      const sariComms = (await (
        await fetch(`${baseUrl}/api/admin/marketing/commissions?marketingId=${encodeURIComponent(sariAccount.id)}`, {
          headers: adminHeaders,
        })
      ).json()).data;
      const comm12 = sariComms.find((c: any) => c.invoiceId === inv12Id);
      assert(comm12);
      assert.equal(comm12.commissionRate, 12);
      assert.equal(comm12.commissionAmount, 1200000, 'Commission rate 12% on Rp10jt must equal Rp1.200.000');

      // Reset commission rate back to 10%
      await fetch(`${baseUrl}/api/admin/marketing/settings`, {
        method: 'PUT',
        headers: adminHeaders,
        body: JSON.stringify({ defaultCommissionRate: 10 }),
      });

      pass('7. Persentase komisi dapat dikonfigurasi Admin (uji 12% = Rp1.200.000 dari Rp10.000.000)');
    } catch (err) {
      fail('7. Configurable commission rate', err);
      throw err;
    }

    // ------------------------------------------------------------------------
    // 8. Isolated Marketing Portal RBAC & Data Isolation
    // ------------------------------------------------------------------------
    let budiToken = '';
    try {
      // Unauthenticated dashboard access blocked
      const unauthRes = await fetch(`${baseUrl}/api/marketing/dashboard`);
      assert.equal(unauthRes.status, 401);

      // Budi logs in
      const loginRes = await fetch(`${baseUrl}/api/marketing/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: budiAccount.email,
          password: 'BudiPassword123!',
        }),
      });
      assert.equal(loginRes.status, 200);
      const loginJson = await loginRes.json();
      budiToken = loginJson.token;
      assert(budiToken);

      // Budi's dashboard returns ONLY Budi's metrics, leads, and commissions (never Sari's)
      const dashRes = await fetch(`${baseUrl}/api/marketing/dashboard`, {
        headers: { Authorization: `Bearer ${budiToken}` },
      });
      assert.equal(dashRes.status, 200);
      const dashData = (await dashRes.json()).data;
      assert.equal(dashData.profile.id, budiAccount.id);
      assert.equal(dashData.profile.referralCode, budiAccount.referralCode);
      assert(dashData.metrics.totalClicks >= 1);
      assert.equal(dashData.metrics.totalLeads, 1);
      assert.equal(dashData.metrics.totalDemoRequests, 1);
      assert.equal(dashData.metrics.totalConvertedClients, 1);
      assert.equal(dashData.metrics.totalTransactionValue, 10000000);
      assert.equal(dashData.metrics.pendingCommission, 1000000);

      // Ensure ZERO Sari records leak into Budi's portal
      assert(
        !dashData.clientRows.some((r: any) => String(r.clientName).includes('Sari')),
        'Budi portal must never see Sari client rows'
      );
      assert(
        dashData.commissions.every((c: any) => c.marketingId === budiAccount.id),
        'Budi portal commissions must belong exclusively to Budi'
      );

      // Marketing token MUST NOT access /api/admin/* endpoints
      const privEscRes = await fetch(`${baseUrl}/api/admin/marketing/overview`, {
        headers: { Authorization: `Bearer ${budiToken}` },
      });
      assert.equal(privEscRes.status, 401, 'Marketing bearer token must be rejected by Admin APIs');

      // Inactive account login blocked (403)
      const inactiveLogin = await fetch(`${baseUrl}/api/marketing/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: budi2Account.email,
          password: 'Budi2Password123!',
        }),
      });
      assert.equal(inactiveLogin.status, 403, 'Inactive marketing account must be blocked from login (403)');

      pass('8. Marketing Dashboard terisolasi ketat per akun & diblokir dari API Admin / akun non-aktif');
    } catch (err) {
      fail('8. Marketing Portal RBAC & isolation', err);
      throw err;
    }

    // ------------------------------------------------------------------------
    // 9. Commission Approval, Batch Payout & CSV Formula Injection Escaping
    // ------------------------------------------------------------------------
    try {
      // Approve both Budi commissions
      for (const cid of [firstCommissionId, secondCommissionId]) {
        const appRes = await fetch(`${baseUrl}/api/admin/marketing/commissions/${cid}/approve`, {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ notes: 'Terverifikasi mutasi masuk' }),
        });
        assert.equal(appRes.status, 200);
        assert.equal((await appRes.json()).data.status, 'Approved');
      }

      // Pay batch of 2 commissions -> total Rp 1.000.000
      const payBatchRes = await fetch(`${baseUrl}/api/admin/marketing/payments`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          marketingId: budiAccount.id,
          commissionIds: [firstCommissionId, secondCommissionId],
          paymentMethod: 'Transfer Bank BCA',
          referenceNumber: 'TRF-BCA-2026-009',
          notes: 'Pencairan komisi batch Q4',
        }),
      });
      assert.equal(payBatchRes.status, 201);
      const payBatchJson = (await payBatchRes.json()).data;
      assert.equal(payBatchJson.payment.amount, 1000000);
      assert.equal(payBatchJson.payment.commissionIds.length, 2);

      // Verify Budi's dashboard now reflects Paid Commission = 1.000.000 and payout history
      const postPayDash = (await (
        await fetch(`${baseUrl}/api/marketing/dashboard`, {
          headers: { Authorization: `Bearer ${budiToken}` },
        })
      ).json()).data;
      assert.equal(postPayDash.metrics.pendingCommission, 0);
      assert.equal(postPayDash.metrics.approvedCommission, 0);
      assert.equal(postPayDash.metrics.paidCommission, 1000000);
      assert.equal(postPayDash.payments.length, 1);

      // CSV export escapes leading formula character (=MaliciousClientName -> "'=MaliciousClientName")
      const csvRes = await fetch(`${baseUrl}/api/admin/marketing/commissions/export`, {
        headers: adminHeaders,
      });
      assert.equal(csvRes.status, 200);
      const csvText = await csvRes.text();
      assert(csvText.includes("'=MaliciousClientName"), 'CSV export must neutralize formula injection');

      pass('9. Persetujuan komisi, pembayaran batch ke marketing, pembaruan dashboard, & sanitasi CSV lolos');
    } catch (err) {
      fail('9. Commission approval, payout & CSV sanitization', err);
      throw err;
    }
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    for (const f of BACKUP_FILES) {
      try {
        if (f.existed && f.content !== null) {
          fs.writeFileSync(f.fullPath, f.content, 'utf8');
        } else if (!f.existed && fs.existsSync(f.fullPath)) {
          fs.unlinkSync(f.fullPath);
        }
      } catch (_) {}
    }
    adminStore.reloadFromLocalDisk();
  }
}

function cliDataSafe(id: string) {
  return adminStore.getClientById(id);
}
function cliDataName(c: any) {
  return c?.name || 'PT Maju Bersama';
}

await runTests();

console.log('\n========================================');
console.log(`MARKETING REFERRAL SUMMARY: ${passed} passed, ${failed} failed`);
console.log('========================================\n');

if (failed > 0) {
  process.exit(1);
}
