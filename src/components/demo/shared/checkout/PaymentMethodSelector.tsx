import React from 'react';
import {
  BANK_TRANSFER_ACCOUNTS,
  EWALLET_PROVIDERS,
  VA_BANKS,
} from '../../transactions/paymentSimulator';
import type {
  DemoIndustryPaymentProfile,
  EWalletProvider,
  PaymentMethodGroup,
  VirtualAccountBank,
} from '../../transactions/transactionTypes';

interface PaymentMethodSelectorProps {
  profile: DemoIndustryPaymentProfile;
  selectedMethod: PaymentMethodGroup;
  onSelectMethod: (method: PaymentMethodGroup) => void;
  selectedVaBank: VirtualAccountBank;
  onSelectVaBank: (bank: VirtualAccountBank) => void;
  selectedEwallet: EWalletProvider;
  onSelectEwallet: (wallet: EWalletProvider) => void;
  selectedTransferBank: VirtualAccountBank;
  onSelectTransferBank: (bank: VirtualAccountBank) => void;
  isUnpaidOnLocationPlan: boolean;
}

const METHOD_META: Record<
  PaymentMethodGroup,
  { title: string; subtitle: string; icon: string; badge: string }
> = {
  qris: {
    title: 'QRIS (Simulasi Instan)',
    subtitle: 'Scan QR simulasi — kompatibel semua bank & e-wallet Indonesia',
    icon: 'qr_code_2',
    badge: 'Paling Populer',
  },
  virtual_account: {
    title: 'Virtual Account Bank',
    subtitle: 'BCA, Mandiri, BNI, BRI, Permata — nomor VA dummy otomatis',
    icon: 'account_balance',
    badge: 'Verifikasi Otomatis',
  },
  ewallet: {
    title: 'E-Wallet Digital',
    subtitle: 'GoPay, OVO, DANA, ShopeePay, LinkAja — simulasi push approval',
    icon: 'account_balance_wallet',
    badge: 'Instan',
  },
  bank_transfer: {
    title: 'Transfer Bank Manual',
    subtitle: 'Rekening dummy perusahaan + simulasi unggah bukti transfer',
    icon: 'sync_alt',
    badge: 'Manual Check',
  },
  card: {
    title: 'Kartu Kredit / Debit (Sandbox)',
    subtitle: 'Form kartu dummy terisi otomatis — jangan gunakan kartu asli',
    icon: 'credit_card',
    badge: 'Sandbox 3DS',
  },
  pay_on_location: {
    title: 'Bayar di Lokasi / Cash',
    subtitle: 'Status terkonfirmasi belum lunas — dibayar langsung di tempat',
    icon: 'storefront',
    badge: 'Bayar di Tempat',
  },
};

export const PaymentMethodSelector: React.FC<PaymentMethodSelectorProps> = ({
  profile,
  selectedMethod,
  onSelectMethod,
  selectedVaBank,
  onSelectVaBank,
  selectedEwallet,
  onSelectEwallet,
  selectedTransferBank,
  onSelectTransferBank,
  isUnpaidOnLocationPlan,
}) => {
  const methodsToRender: PaymentMethodGroup[] = isUnpaidOnLocationPlan
    ? ['pay_on_location']
    : profile.allowedMethods;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-wider text-blue">
          Langkah 2 · Metode Pembayaran Indonesia
        </div>
        <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
          Pilih Kanal Pembayaran Simulasi
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Kanal yang tampil disesuaikan dengan karakteristik bisnis {profile.checkoutTitle.split('—')[1]?.trim() || 'ini'}.
        </p>
      </div>

      <div className="space-y-3">
        {methodsToRender.map((method) => {
          const meta = METHOD_META[method];
          const active = selectedMethod === method;
          const title =
            method === 'pay_on_location' && profile.payOnLocationLabel
              ? profile.payOnLocationLabel
              : meta.title;
          const subtitle =
            method === 'pay_on_location' && profile.payOnLocationNote
              ? profile.payOnLocationNote
              : meta.subtitle;

          return (
            <div
              key={method}
              className={`rounded-2xl border transition-all overflow-hidden ${
                active
                  ? 'border-blue bg-blue-50/40 ring-2 ring-blue/15'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectMethod(method)}
                className="w-full p-4 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'bg-blue text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <span className="material-symbols-outlined text-xl">{meta.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold text-slate-900">{title}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        {meta.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    active ? 'border-blue bg-blue' : 'border-slate-300'
                  }`}
                >
                  {active && <span className="w-2 h-2 rounded-full bg-white" />}
                </span>
              </button>

              {/* Sub-provider selector: Virtual Account Banks */}
              {active && method === 'virtual_account' && (
                <div className="px-4 pb-4 pt-1 border-t border-blue/10">
                  <div className="text-[11px] font-bold text-slate-700 mb-2">
                    Pilih Bank Virtual Account:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {VA_BANKS.map((bank) => (
                      <button
                        key={bank.id}
                        type="button"
                        onClick={() => onSelectVaBank(bank.id)}
                        className={`p-2.5 rounded-xl border text-center cursor-pointer transition-colors ${
                          selectedVaBank === bank.id
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-800 hover:border-blue'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{bank.id}</div>
                        <div className="text-[9px] opacity-75 mt-0.5">{bank.badge}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Sub-provider selector: E-Wallet */}
              {active && method === 'ewallet' && (
                <div className="px-4 pb-4 pt-1 border-t border-blue/10">
                  <div className="text-[11px] font-bold text-slate-700 mb-2">
                    Pilih Dompet Digital:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {EWALLET_PROVIDERS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onSelectEwallet(w.id)}
                        className={`p-2.5 rounded-xl border text-center cursor-pointer transition-colors ${
                          selectedEwallet === w.id
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-800 hover:border-blue'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{w.name}</div>
                        <div className="text-[9px] opacity-75 mt-0.5 truncate">{w.note}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Sub-provider selector: Manual Bank Transfer */}
              {active && method === 'bank_transfer' && (
                <div className="px-4 pb-4 pt-1 border-t border-blue/10">
                  <div className="text-[11px] font-bold text-slate-700 mb-2">
                    Pilih Bank Rekening Tujuan (Dummy):
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {BANK_TRANSFER_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onSelectTransferBank(acc.id)}
                        className={`p-2.5 rounded-xl border text-center cursor-pointer transition-colors ${
                          selectedTransferBank === acc.id
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-800 hover:border-blue'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{acc.id}</div>
                        <div className="text-[9px] opacity-75 mt-0.5">Rek. Dummy</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
