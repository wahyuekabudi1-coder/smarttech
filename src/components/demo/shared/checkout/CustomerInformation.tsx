import React, { useState } from 'react';
import { formatIDR } from '../DemoPrimitives';
import type {
  CustomerCheckoutInfo,
  DemoIndustryPaymentProfile,
  PaymentPlanId,
} from '../../transactions/transactionTypes';

interface CustomerInformationProps {
  profile: DemoIndustryPaymentProfile;
  customer: CustomerCheckoutInfo;
  onChangeCustomer: (next: CustomerCheckoutInfo) => void;
  selectedPlanId: PaymentPlanId;
  onChangePlan: (planId: PaymentPlanId) => void;
  selectedShippingId: string;
  onChangeShipping: (shippingId: string) => void;
  voucherCode: string;
  appliedVoucher?: string;
  onApplyVoucher: (code: string) => void;
}

export const CustomerInformation: React.FC<CustomerInformationProps> = ({
  profile,
  customer,
  onChangeCustomer,
  selectedPlanId,
  onChangePlan,
  selectedShippingId,
  onChangeShipping,
  voucherCode,
  appliedVoucher,
  onApplyVoucher,
}) => {
  const [voucherInput, setVoucherInput] = useState(voucherCode);

  const updateField = (key: keyof CustomerCheckoutInfo, value: string) => {
    onChangeCustomer({ ...customer, [key]: value });
  };

  return (
    <div className="space-y-6">
      {/* 1. Customer Contact Info */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue">
            Langkah 1 · Informasi Pemesan
          </div>
          <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
            Data Kontak &amp; Konfirmasi Transaksi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Data ini hanya dipakai untuk menerbitkan invoice simulasi lokal pada demo ini.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-bold text-slate-700">Nama Lengkap *</span>
            <input
              type="text"
              required
              value={customer.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs focus:outline-none focus:border-blue"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-700">Email Penerima Invoice *</span>
            <input
              type="email"
              required
              value={customer.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="budi@contoh-simulasi.id"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs focus:outline-none focus:border-blue"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-bold text-slate-700">Nomor Telepon (Simulasi) *</span>
            <input
              type="tel"
              required
              value={customer.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="0812-0000-0000"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs focus:outline-none focus:border-blue"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-700">Catatan Tambahan (Opsional)</span>
            <input
              type="text"
              value={customer.notes || ''}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Permintaan khusus atau jam koordinasi..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs focus:outline-none focus:border-blue"
            />
          </label>
        </div>

        {/* Retail Shipping Address & Courier */}
        {profile.supportsShipping && (
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="text-xs font-bold text-slate-900">Alamat &amp; Metode Pengiriman</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 block">
                <span className="text-xs font-semibold text-slate-700">Alamat Pengiriman *</span>
                <input
                  type="text"
                  required
                  value={customer.address || ''}
                  onChange={(e) => updateField('address', e.target.value)}
                  placeholder="Jl. Merdeka No. 45, Kebayoran Baru"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs focus:outline-none focus:border-blue"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Kota / Kode Pos *</span>
                <input
                  type="text"
                  required
                  value={customer.city || ''}
                  onChange={(e) => updateField('city', e.target.value)}
                  placeholder="Jakarta Selatan 12180"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs focus:outline-none focus:border-blue"
                />
              </label>
            </div>

            {profile.shippingOptions && profile.shippingOptions.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {profile.shippingOptions.map((opt) => {
                  const active = opt.id === selectedShippingId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeShipping(opt.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        active
                          ? 'bg-blue-50 border-blue ring-2 ring-blue/15'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900">{opt.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{opt.eta}</div>
                      <div className="text-xs font-extrabold text-blue mt-1.5">
                        {opt.cost === 0 ? 'Gratis' : formatIDR(opt.cost)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Voucher Simulator (when available for this demo) */}
      {profile.vouchers && profile.vouchers.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="text-xs font-bold text-slate-900">Kode Voucher Promo Simulasi</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={voucherInput}
              onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
              placeholder="Masukkan kode promo..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-mono uppercase"
            />
            <button
              type="button"
              onClick={() => onApplyVoucher(voucherInput)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              Terapkan
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-slate-500">Klik untuk coba voucher:</span>
            {profile.vouchers.map((v) => (
              <button
                key={v.code}
                type="button"
                onClick={() => {
                  setVoucherInput(v.code);
                  onApplyVoucher(v.code);
                }}
                className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold hover:bg-emerald-100 cursor-pointer"
              >
                {v.code} · {v.label}
              </button>
            ))}
          </div>
          {appliedVoucher && (
            <div className="text-xs font-semibold text-emerald-700">
              ✓ Voucher aktif: {appliedVoucher}
            </div>
          )}
        </section>
      )}

      {/* 3. Payment Plan Selector (DP / Booking Fee / Full / Deposit / Pay on Location) */}
      {profile.paymentPlans.length > 1 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue">
              Skema Pembayaran Khusus Industri
            </div>
            <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
              Pilih Opsi Pembayaran yang Diinginkan
            </h3>
          </div>
          <div className="space-y-2.5">
            {profile.paymentPlans.map((plan) => {
              const active = plan.id === selectedPlanId;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => onChangePlan(plan.id)}
                  className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    active
                      ? 'bg-blue-50/80 border-blue ring-2 ring-blue/15'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900">{plan.label}</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{plan.description}</div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                      active ? 'border-blue bg-blue text-white' : 'border-slate-300'
                    }`}
                  >
                    {active && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
