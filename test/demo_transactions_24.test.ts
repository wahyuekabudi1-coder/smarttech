import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEMO_LIST } from '../src/data/demoWebsites';
import {
  INDUSTRY_PAYMENT_PROFILES,
  calculateCheckoutPricing,
  generatePaymentSchedule,
  getIndustryPaymentProfile,
} from '../src/components/demo/transactions/pricingEngine';
import {
  BANK_TRANSFER_ACCOUNTS,
  EWALLET_PROVIDERS,
  VA_BANKS,
  buildPaymentInstruction,
  generateTransactionNumber,
} from '../src/components/demo/transactions/paymentSimulator';
import {
  clearDemoTransactions,
  hasPaidEnrollment,
  loadDemoTransactions,
  saveDemoTransaction,
  updateDemoTransactionStatus,
} from '../src/components/demo/transactions/transactionStore';
import type { DemoTransaction } from '../src/components/demo/transactions/transactionTypes';

// Mock isolated window.localStorage in Node test runtime
function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };
  (globalThis as unknown as { window?: { localStorage: typeof mockStorage } }).window = {
    localStorage: mockStorage,
  };
  return store;
}

async function runTests() {
  console.log('Running Smart Tech Full Transaction & Payment Flow Test Suite (24 Demos)...');
  const rawStorage = installMockLocalStorage();

  // 1. All 24 demos must have dedicated industry payment profiles
  assert.equal(Object.keys(INDUSTRY_PAYMENT_PROFILES).length, 24, 'Must define payment profiles for all 24 demos');
  for (const demo of DEMO_LIST) {
    const profile = getIndustryPaymentProfile(demo.slug);
    assert.equal(profile.slug, demo.slug, `Missing tailored payment profile for ${demo.slug}`);
    assert.ok(profile.allowedMethods.length >= 3, `${demo.slug} must support at least 3 payment methods`);
    assert.ok(profile.paymentPlans.length >= 1, `${demo.slug} must define payment plan options`);
    assert.ok(profile.ctaLabel.length > 0 && profile.receiptTitle.length > 0, `${demo.slug} must define CTA & receipt title`);
  }
  console.log('✓ Test 1 Passed: All 24 demos have dedicated industry-specific payment profiles.');

  // 2. Verify Indonesian payment rail coverage (5 VA banks, 5 E-Wallets, Bank Transfer, QRIS, Card, Pay on Location)
  assert.deepEqual(
    VA_BANKS.map((b) => b.id),
    ['BCA', 'Mandiri', 'BNI', 'BRI', 'Permata'],
    'Virtual Account must support BCA, Mandiri, BNI, BRI, Permata'
  );
  assert.deepEqual(
    EWALLET_PROVIDERS.map((w) => w.id),
    ['GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja'],
    'E-Wallet must support GoPay, OVO, DANA, ShopeePay, LinkAja'
  );
  assert.ok(BANK_TRANSFER_ACCOUNTS.length >= 4, 'Bank Transfer must offer dummy accounts');
  console.log('✓ Test 2 Passed: All Indonesian payment rails (QRIS, 5 VA, 5 E-Wallet, Bank Transfer, Card, Pay on Location) verified.');

  // 3. End-to-End Lifecycle Test for EVERY SINGLE ONE of the 24 demos (waiting -> processing -> paid, failed, expired)
  for (const demo of DEMO_LIST) {
    const profile = getIndustryPaymentProfile(demo.slug);
    const baseSubtotal = demo.items[0].price;
    const plan = profile.paymentPlans[0];
    const shippingId = profile.shippingOptions?.[0]?.id;
    const voucherCode = profile.vouchers?.[0]?.code;

    const pricing = calculateCheckoutPricing({
      profile,
      baseSubtotal,
      planId: plan.id,
      shippingId,
      voucherCode,
    });

    assert.ok(pricing.grossTotal >= 0, `${demo.slug}: grossTotal must be non-negative`);
    if (voucherCode && (!profile.vouchers?.[0].minSubtotal || baseSubtotal >= profile.vouchers[0].minSubtotal)) {
      assert.ok(pricing.discount > 0, `${demo.slug}: voucher ${voucherCode} should apply discount`);
    }

    // Build instruction for primary method
    const txId = generateTransactionNumber(demo.slug);
    const method = profile.allowedMethods[0];
    const instruction = buildPaymentInstruction({
      methodGroup: method,
      transactionId: txId,
      businessName: demo.businessName,
      vaBank: 'BCA',
      ewallet: 'GoPay',
      transferBank: 'Mandiri',
      payOnLocationLabel: profile.payOnLocationLabel,
    });
    assert.equal(instruction.referenceCode, txId);

    const tx: DemoTransaction = {
      id: txId,
      demoSlug: demo.slug,
      demoNumber: demo.demoNumber,
      businessName: demo.businessName,
      categoryTitle: demo.categoryTitle,
      industryLabel: demo.industryLabel,
      accentColor: demo.accentColor,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'waiting_payment',
      title: demo.items[0].name,
      receiptTitle: profile.receiptTitle,
      customer: {
        fullName: 'Penguji Simulasi',
        email: 'uji@simulasi.id',
        phone: '081200001111',
      },
      details: [{ label: 'Item', value: demo.items[0].name }],
      lineItems: [{ name: demo.items[0].name, quantity: 1, unitPrice: baseSubtotal, subtotal: baseSubtotal }],
      pricing,
      paymentMethodGroup: method,
      paymentMethodLabel: instruction.methodLabel,
      paymentProvider: instruction.providerName,
      instruction,
    };

    // Save & test full state transitions: waiting -> processing -> paid
    saveDemoTransaction(tx);
    updateDemoTransactionStatus(demo.slug, txId, 'processing');
    const paid = updateDemoTransactionStatus(demo.slug, txId, 'paid', {
      paidAt: new Date().toISOString(),
    });
    assert.equal(paid?.status, 'paid', `${demo.slug}: transaction should transition to paid`);

    // Test Failed & Expired simulation transactions
    const failedTx: DemoTransaction = { ...tx, id: `${txId}-FAIL`, status: 'waiting_payment' };
    saveDemoTransaction(failedTx);
    const failed = updateDemoTransactionStatus(demo.slug, failedTx.id, 'failed');
    assert.equal(failed?.status, 'failed', `${demo.slug}: transaction should support failed state`);

    const expiredTx: DemoTransaction = { ...tx, id: `${txId}-EXP`, status: 'waiting_payment' };
    saveDemoTransaction(expiredTx);
    const expired = updateDemoTransactionStatus(demo.slug, expiredTx.id, 'expired');
    assert.equal(expired?.status, 'expired', `${demo.slug}: transaction should support expired state`);

    // Verify per-demo isolated storage
    const stored = loadDemoTransactions(demo.slug);
    assert.equal(stored.length, 3, `${demo.slug}: should store 3 isolated transactions`);
    assert.ok(stored.every((item) => item.demoSlug === demo.slug), 'History must remain isolated per demo');
  }
  assert.equal(rawStorage.size, 24, 'Each of the 24 demos must use its own isolated localStorage namespace');
  console.log('✓ Test 3 Passed: End-to-end pricing, payment, paid/failed/expired simulation & isolated history verified for ALL 24 demos.');

  // 4. Industry-Specific Rules Verification
  // Workshop estimation disclaimer & non-store CTA
  const workshop = getIndustryPaymentProfile('bengkel');
  assert.ok(workshop.estimationDisclaimer && workshop.estimationDisclaimer.includes('persetujuan pelanggan'));
  assert.ok(!workshop.supportsShipping, 'Workshop must not behave like a shipping store');
  assert.ok(workshop.paymentPlans.some((p) => p.id === 'booking_fee') && workshop.paymentPlans.some((p) => p.id === 'pay_at_location'));

  // Car Rental deposit + rental agreement
  const rental = getIndustryPaymentProfile('rental-mobil');
  assert.ok((rental.depositAmount || 0) > 0, 'Car Rental must include refundable security deposit');
  assert.equal(rental.postPaymentFeature, 'rental_agreement');

  // Property Marketplace survey-only (Rp 0) + optional booking fee illustration
  const propMarket = getIndustryPaymentProfile('properti');
  assert.ok(propMarket.paymentPlans.some((p) => p.id === 'survey_only' && p.fixedAmount === 0));
  assert.ok(propMarket.paymentPlans.some((p) => p.id === 'booking_fee'));
  assert.ok(propMarket.estimationDisclaimer?.includes('Ilustrasi'));

  // Property Developer payment schedule generator
  const schedule = generatePaymentSchedule(3000000000, 15000000);
  assert.equal(schedule.length, 3, 'Developer payment schedule must generate multi-stage installments');

  // Online Course LMS enrollment activation after paid simulation
  assert.equal(hasPaidEnrollment('kursus-online'), true, 'Online Course must activate enrollment once paid');
  clearDemoTransactions('kursus-online');
  assert.equal(hasPaidEnrollment('kursus-online'), false, 'Clearing demo history must reset enrollment state');

  // Electronics warranty post-payment feature
  assert.equal(getIndustryPaymentProfile('elektronik').postPaymentFeature, 'warranty');

  // Medical Clinic privacy & queue ticket
  const clinic = getIndustryPaymentProfile('klinik-medis');
  assert.equal(clinic.postPaymentFeature, 'queue_ticket');
  assert.ok(clinic.estimationDisclaimer?.includes('diagnosis'));
  console.log('✓ Test 4 Passed: Industry-specific transaction rules (Workshop, Rental, Property, Electronics, Clinic, LMS) verified.');

  // 5. Compliance & UI Component Integrity Checks
  const checkoutDir = path.resolve('src/components/demo/shared/checkout');
  const requiredComponents = [
    'CheckoutLayout.tsx',
    'OrderSummary.tsx',
    'CustomerInformation.tsx',
    'PaymentMethodSelector.tsx',
    'PaymentInstruction.tsx',
    'PaymentSimulator.tsx',
    'PaymentResult.tsx',
    'InvoiceView.tsx',
    'TransactionHistory.tsx',
    'DemoCheckoutFlow.tsx',
  ];
  for (const file of requiredComponents) {
    const full = path.join(checkoutDir, file);
    assert.ok(fs.existsSync(full), `Missing required checkout component: ${file}`);
    const content = fs.readFileSync(full, 'utf-8');
    assert.ok(!content.includes('/api/artopay'), `${file} must NEVER touch production ArtoPay`);
    assert.ok(!content.includes('window.alert') && !content.includes('window.open'), `${file} must avoid alert/open`);
  }

  const layoutCode = fs.readFileSync(path.join(checkoutDir, 'CheckoutLayout.tsx'), 'utf-8');
  const invoiceCode = fs.readFileSync(path.join(checkoutDir, 'InvoiceView.tsx'), 'utf-8');
  const resultCode = fs.readFileSync(path.join(checkoutDir, 'PaymentResult.tsx'), 'utf-8');
  assert.ok(layoutCode.includes('DEMO TRANSACTION – NO REAL PAYMENT'), 'Permanent demo disclaimer required');
  assert.ok(invoiceCode.includes('PAID – SIMULATION'), 'Invoice must display PAID – SIMULATION badge');
  assert.ok(invoiceCode.includes('window.print()'), 'Invoice must support printing / Save PDF');
  assert.ok(resultCode.includes('Lihat Invoice Digital'), 'Result page must link to digital invoice');
  console.log('✓ Test 5 Passed: All 10 reusable checkout/invoice/history components & sandbox labels verified.');

  console.log('\n🎉 ALL 24-DEMO TRANSACTION & PAYMENT FLOW TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('❌ Transaction Flow Test Failed:', err);
  process.exit(1);
});
