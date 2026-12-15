import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { DemoWebsiteConfig } from '../../../../data/demoWebsites';
import type { SimulationSummary } from '../DemoPrimitives';
import {
  buildPaymentInstruction,
  generateTransactionNumber,
} from '../../transactions/paymentSimulator';
import {
  calculateCheckoutPricing,
  getIndustryPaymentProfile,
} from '../../transactions/pricingEngine';
import {
  saveDemoTransaction,
  updateDemoTransactionStatus,
} from '../../transactions/transactionStore';
import type {
  CustomerCheckoutInfo,
  DemoTransaction,
  EWalletProvider,
  PaymentMethodGroup,
  PaymentPlanId,
  VirtualAccountBank,
} from '../../transactions/transactionTypes';
import { CheckoutLayout } from './CheckoutLayout';
import { CustomerInformation } from './CustomerInformation';
import { InvoiceView } from './InvoiceView';
import { OrderSummary } from './OrderSummary';
import { PaymentInstruction } from './PaymentInstruction';
import { PaymentMethodSelector } from './PaymentMethodSelector';
import { PaymentResult } from './PaymentResult';
import { PaymentSimulator, StatusBadge } from './PaymentSimulator';

interface DemoCheckoutFlowProps {
  config: DemoWebsiteConfig;
  draftSummary: SimulationSummary | null;
  initialTransaction?: DemoTransaction | null;
  initialViewMode?: 'checkout' | 'result' | 'invoice';
  historyCount: number;
  onBackToDemo: () => void;
  onOpenHistory: () => void;
  onTransactionRecorded: (tx: DemoTransaction) => void;
  onPaidReached: (tx: DemoTransaction) => void;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  onNotify: (msg: string) => void;
}

export const DemoCheckoutFlow: React.FC<DemoCheckoutFlowProps> = ({
  config,
  draftSummary,
  initialTransaction = null,
  initialViewMode = 'checkout',
  historyCount,
  onBackToDemo,
  onOpenHistory,
  onTransactionRecorded,
  onPaidReached,
  onConsult,
  onNotify,
}) => {
  const profile = useMemo(() => getIndustryPaymentProfile(config.slug), [config.slug]);

  const [stage, setStage] = useState<'form' | 'payment' | 'result' | 'invoice'>(() => {
    if (initialTransaction) {
      if (initialViewMode === 'invoice') return 'invoice';
      if (initialTransaction.status === 'paid' || initialViewMode === 'result') return 'result';
      return 'payment';
    }
    return 'form';
  });

  const [customer, setCustomer] = useState<CustomerCheckoutInfo>({
    fullName: initialTransaction?.customer.fullName || draftSummary?.customerName || '',
    email: initialTransaction?.customer.email || 'pelanggan.simulasi@contoh.id',
    phone: initialTransaction?.customer.phone || '0812-0000-1234',
    address: initialTransaction?.customer.address || (profile.supportsShipping ? 'Jl. Sudirman No. 88, Blok B' : ''),
    city: initialTransaction?.customer.city || (profile.supportsShipping ? 'Jakarta Selatan 12190' : ''),
    notes: initialTransaction?.customer.notes || '',
  });

  const [selectedPlanId, setSelectedPlanId] = useState<PaymentPlanId>(
    initialTransaction?.pricing.selectedPlan.id || profile.paymentPlans[0].id
  );
  const [selectedShippingId, setSelectedShippingId] = useState<string>(
    profile.shippingOptions?.[0]?.id || ''
  );
  const [voucherCode, setVoucherCode] = useState<string>('');

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodGroup>(
    initialTransaction?.paymentMethodGroup || profile.allowedMethods[0]
  );
  const [selectedVaBank, setSelectedVaBank] = useState<VirtualAccountBank>('BCA');
  const [selectedEwallet, setSelectedEwallet] = useState<EWalletProvider>('GoPay');
  const [selectedTransferBank, setSelectedTransferBank] = useState<VirtualAccountBank>('BCA');

  const [activeTx, setActiveTx] = useState<DemoTransaction | null>(initialTransaction);
  const [secondsLeft, setSecondsLeft] = useState<number>(15 * 60);
  const [validationError, setValidationError] = useState<string>('');

  // Fallback subtotal if user landed directly on /demo/<slug>/checkout without selecting items
  const baseSubtotal = useMemo(() => {
    if (activeTx) return activeTx.pricing.subtotal;
    if (draftSummary && typeof draftSummary.totalAmount === 'number' && draftSummary.totalAmount > 0) {
      return draftSummary.totalAmount;
    }
    return config.items[0]?.price || 250000;
  }, [activeTx, draftSummary, config.items]);

  const draftLineItems = useMemo(() => {
    if (activeTx) return activeTx.lineItems;
    if (draftSummary?.lineItems && draftSummary.lineItems.length > 0) {
      return draftSummary.lineItems;
    }
    return [
      {
        name: draftSummary?.title || config.items[0]?.name || config.categoryTitle,
        quantity: 1,
        unitPrice: baseSubtotal,
        subtotal: baseSubtotal,
      },
    ];
  }, [activeTx, draftSummary, config.items, config.categoryTitle, baseSubtotal]);

  const draftDetails = useMemo(() => {
    if (activeTx) return activeTx.details;
    if (draftSummary?.details && draftSummary.details.length > 0) {
      return draftSummary.details;
    }
    return [
      { label: 'Paket / Layanan', value: config.items[0]?.name || config.categoryTitle },
      { label: 'Unit Bisnis Demo', value: config.businessName },
    ];
  }, [activeTx, draftSummary, config.items, config.categoryTitle, config.businessName]);

  const pricing = useMemo(
    () =>
      calculateCheckoutPricing({
        profile,
        baseSubtotal,
        planId: selectedPlanId,
        shippingId: selectedShippingId,
        voucherCode,
      }),
    [profile, baseSubtotal, selectedPlanId, selectedShippingId, voucherCode]
  );

  // Sync pay_on_location method when user picks an unpaid-on-location plan
  useEffect(() => {
    if (pricing.selectedPlan.isUnpaidOnLocation) {
      setSelectedMethod('pay_on_location');
    } else if (selectedMethod === 'pay_on_location' && !profile.allowedMethods.includes('pay_on_location')) {
      setSelectedMethod(profile.allowedMethods[0]);
    }
  }, [pricing.selectedPlan.isUnpaidOnLocation, profile.allowedMethods, selectedMethod]);

  // Countdown timer when waiting for payment
  useEffect(() => {
    if (stage !== 'payment' || !activeTx || activeTx.status !== 'waiting_payment') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, activeTx]);

  const countdownFormatted = useMemo(() => {
    const m = Math.floor(secondsLeft / 60);
    const s = secondsLeft % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, [secondsLeft]);

  const handleApplyVoucher = (code: string) => {
    setVoucherCode(code);
    const matched = profile.vouchers?.find((v) => v.code.toUpperCase() === code.trim().toUpperCase());
    if (matched) {
      onNotify(`Voucher ${matched.code} (${matched.label}) diterapkan!`);
    } else if (code.trim()) {
      onNotify('Kode voucher tidak ditemukan. Gunakan kode promo demo yang tertera.');
    }
  };

  const createTransactionAndProceed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer.fullName.trim() || !customer.email.trim() || !customer.phone.trim()) {
      setValidationError('Mohon lengkapi Nama Lengkap, Email, dan Nomor Telepon simulasi.');
      return;
    }
    if (profile.supportsShipping && (!customer.address?.trim() || !customer.city?.trim())) {
      setValidationError('Mohon lengkapi Alamat dan Kota pengiriman terlebih dahulu.');
      return;
    }
    setValidationError('');

    const txId = generateTransactionNumber(config.slug);
    const resolvedMethod: PaymentMethodGroup = pricing.selectedPlan.isUnpaidOnLocation
      ? 'pay_on_location'
      : selectedMethod;

    const instruction = buildPaymentInstruction({
      methodGroup: resolvedMethod,
      transactionId: txId,
      businessName: config.businessName,
      vaBank: selectedVaBank,
      ewallet: selectedEwallet,
      transferBank: selectedTransferBank,
      payOnLocationLabel: profile.payOnLocationLabel,
    });

    const nowIso = new Date().toISOString();
    const queuePrefix = config.slug.slice(0, 2).toUpperCase();
    const queueNumber =
      profile.postPaymentFeature === 'queue_ticket'
        ? `${queuePrefix}-${String(Math.floor(100 + Math.random() * 899))}`
        : undefined;

    const newTx: DemoTransaction = {
      id: txId,
      demoSlug: config.slug,
      demoNumber: config.demoNumber,
      businessName: config.businessName,
      categoryTitle: config.categoryTitle,
      industryLabel: config.industryLabel,
      accentColor: config.accentColor,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'waiting_payment',
      title: draftSummary?.title || `${config.categoryTitle} — ${config.businessName}`,
      receiptTitle: profile.receiptTitle,
      customer: { ...customer },
      details: draftDetails,
      lineItems: draftLineItems,
      pricing,
      paymentMethodGroup: resolvedMethod,
      paymentMethodLabel: instruction.methodLabel,
      paymentProvider: instruction.providerName,
      instruction,
      note: draftSummary?.note,
      estimationDisclaimer: profile.estimationDisclaimer,
      postPaymentFeature: profile.postPaymentFeature,
      queueNumber,
    };

    saveDemoTransaction(newTx);
    onTransactionRecorded(newTx);
    setActiveTx(newTx);
    setSecondsLeft(instruction.countdownSeconds);
    setStage('payment');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onNotify(`Instruksi pembayaran ${instruction.methodLabel} dibuat.`);
  };

  const handleSimulateSuccess = () => {
    if (!activeTx) return;
    const processingTx: DemoTransaction = { ...activeTx, status: 'processing' };
    setActiveTx(processingTx);
    updateDemoTransactionStatus(config.slug, activeTx.id, 'processing');

    window.setTimeout(() => {
      const paidAt = new Date().toISOString();
      const updated = updateDemoTransactionStatus(config.slug, activeTx.id, 'paid', { paidAt }) || {
        ...activeTx,
        status: 'paid' as const,
        paidAt,
      };
      setActiveTx(updated);
      onTransactionRecorded(updated);
      onPaidReached(updated);
      setStage('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onNotify(`Transaksi ${updated.id} berhasil disimulasikan!`);
    }, 650);
  };

  const handleSimulateFailed = () => {
    if (!activeTx) return;
    const updated = updateDemoTransactionStatus(config.slug, activeTx.id, 'failed') || {
      ...activeTx,
      status: 'failed' as const,
    };
    setActiveTx(updated);
    onTransactionRecorded(updated);
    onNotify('Status transaksi diubah menjadi FAILED (Simulasi).');
  };

  const handleSimulateExpired = () => {
    if (!activeTx) return;
    const updated = updateDemoTransactionStatus(config.slug, activeTx.id, 'expired') || {
      ...activeTx,
      status: 'expired' as const,
    };
    setActiveTx(updated);
    setSecondsLeft(0);
    onTransactionRecorded(updated);
    onNotify('Status transaksi diubah menjadi EXPIRED (Simulasi).');
  };

  const handleRetryPayment = () => {
    if (!activeTx) return;
    const freshTxId = generateTransactionNumber(config.slug);
    const freshInstruction = buildPaymentInstruction({
      methodGroup: activeTx.paymentMethodGroup,
      transactionId: freshTxId,
      businessName: config.businessName,
      vaBank: selectedVaBank,
      ewallet: selectedEwallet,
      transferBank: selectedTransferBank,
      payOnLocationLabel: profile.payOnLocationLabel,
    });
    const refreshed: DemoTransaction = {
      ...activeTx,
      id: freshTxId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'waiting_payment',
      instruction: freshInstruction,
    };
    saveDemoTransaction(refreshed);
    onTransactionRecorded(refreshed);
    setActiveTx(refreshed);
    setSecondsLeft(freshInstruction.countdownSeconds);
    onNotify(`Instruksi pembayaran baru ${freshTxId} siap dicoba kembali.`);
  };

  const handleAttachTransferProof = (fileName: string) => {
    if (!activeTx) return;
    const updated = updateDemoTransactionStatus(config.slug, activeTx.id, activeTx.status, {
      transferProofFileName: fileName,
    }) || { ...activeTx, transferProofFileName: fileName };
    setActiveTx(updated);
    onTransactionRecorded(updated);
  };

  const activeStep: 1 | 2 | 3 | 4 =
    stage === 'form' ? 2 : stage === 'payment' ? 3 : 4;

  return (
    <CheckoutLayout
      config={config}
      title={profile.checkoutTitle}
      activeStep={activeStep}
      onBackToDemo={onBackToDemo}
      onOpenHistory={onOpenHistory}
      historyCount={historyCount}
    >
      {stage === 'form' && (
        <form
          onSubmit={createTransactionAndProceed}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-7 space-y-6">
            {validationError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-base">error</span>
                <span>{validationError}</span>
              </div>
            )}

            <CustomerInformation
              profile={profile}
              customer={customer}
              onChangeCustomer={setCustomer}
              selectedPlanId={selectedPlanId}
              onChangePlan={setSelectedPlanId}
              selectedShippingId={selectedShippingId}
              onChangeShipping={setSelectedShippingId}
              voucherCode={voucherCode}
              appliedVoucher={pricing.voucherApplied}
              onApplyVoucher={handleApplyVoucher}
            />

            <PaymentMethodSelector
              profile={profile}
              selectedMethod={selectedMethod}
              onSelectMethod={setSelectedMethod}
              selectedVaBank={selectedVaBank}
              onSelectVaBank={setSelectedVaBank}
              selectedEwallet={selectedEwallet}
              onSelectEwallet={setSelectedEwallet}
              selectedTransferBank={selectedTransferBank}
              onSelectTransferBank={setSelectedTransferBank}
              isUnpaidOnLocationPlan={Boolean(pricing.selectedPlan.isUnpaidOnLocation)}
            />
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-16 space-y-4">
            <OrderSummary
              businessName={config.businessName}
              title={draftSummary?.title || config.categoryTitle}
              details={draftDetails}
              lineItems={draftLineItems}
              pricing={pricing}
              profile={profile}
            />

            <button
              type="submit"
              className="w-full py-4 px-6 rounded-2xl bg-blue hover:bg-blue-hover text-white font-extrabold text-sm shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <span>{profile.payNowButtonLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </form>
      )}

      {stage === 'payment' && activeTx && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <PaymentInstruction
              transaction={activeTx}
              countdownFormatted={countdownFormatted}
              onAttachTransferProof={handleAttachTransferProof}
              onNotify={onNotify}
            />
            <PaymentSimulator
              transaction={activeTx}
              onSimulateSuccess={handleSimulateSuccess}
              onSimulateFailed={handleSimulateFailed}
              onSimulateExpired={handleSimulateExpired}
              onRetryPayment={handleRetryPayment}
              onChangeMethod={() => setStage('form')}
            />
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-16">
            <OrderSummary
              businessName={config.businessName}
              title={activeTx.title}
              transactionId={activeTx.id}
              details={activeTx.details}
              lineItems={activeTx.lineItems}
              pricing={activeTx.pricing}
              profile={profile}
              paymentMethodLabel={activeTx.paymentMethodLabel}
              statusBadge={
                <StatusBadge
                  status={activeTx.status}
                  isPayOnLocation={activeTx.instruction.isPayOnLocation}
                />
              }
            />
          </div>
        </div>
      )}

      {stage === 'result' && activeTx && (
        <PaymentResult
          transaction={activeTx}
          onViewInvoice={() => {
            setStage('invoice');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenHistory={onOpenHistory}
          onBackToWebsite={onBackToDemo}
          onConsult={onConsult}
        />
      )}

      {stage === 'invoice' && activeTx && (
        <InvoiceView
          transaction={activeTx}
          onBack={() => setStage('result')}
          onBackToWebsite={onBackToDemo}
          onNotify={onNotify}
        />
      )}
    </CheckoutLayout>
  );
};
