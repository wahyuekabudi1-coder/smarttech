import React from 'react';
import { formatIDR } from '../DemoPrimitives';
import type {
  DemoIndustryPaymentProfile,
  PricingBreakdown,
  TransactionLineItem,
} from '../../transactions/transactionTypes';

interface OrderSummaryProps {
  businessName: string;
  title: string;
  transactionId?: string;
  details: { label: string; value: string }[];
  lineItems: TransactionLineItem[];
  pricing: PricingBreakdown;
  profile: DemoIndustryPaymentProfile;
  paymentMethodLabel?: string;
  statusBadge?: React.ReactNode;
}

export const OrderSummary: React.FC<OrderSummaryProps> = ({
  businessName,
  title,
  transactionId,
  details,
  lineItems,
  pricing,
  profile,
  paymentMethodLabel,
  statusBadge,
}) => {
  return (
    <aside className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Ringkasan Transaksi · {businessName}
          </div>
          <h2 className="text-base font-extrabold text-slate-900 mt-0.5">{title}</h2>
          {transactionId && (
            <div className="font-mono text-[11px] text-slate-500 mt-1">
              No. Transaksi: <strong>{transactionId}</strong>
            </div>
          )}
        </div>
        {statusBadge}
      </div>

      {/* Line Items if available */}
      {lineItems.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Rincian Item / Layanan
          </div>
          <div className="space-y-2">
            {lineItems.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900">{item.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {item.quantity}x {formatIDR(item.unitPrice)}
                    {item.meta ? ` · ${item.meta}` : ''}
                  </div>
                </div>
                <div className="font-bold text-slate-900 whitespace-nowrap">
                  {formatIDR(item.subtotal)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Booking / Order Context Details */}
      {details.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Detail Pemesanan
          </div>
          <div className="space-y-1.5 text-xs">
            {details.map((d) => (
              <div key={d.label} className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">{d.label}</span>
                <span className="font-semibold text-slate-900 text-right">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pricing Breakdown */}
      <div className="border-t border-slate-200 pt-4 space-y-2 text-xs">
        <div className="flex justify-between text-slate-600">
          <span>Subtotal</span>
          <span className="font-semibold text-slate-900">{formatIDR(pricing.subtotal)}</span>
        </div>

        {pricing.discount > 0 && (
          <div className="flex justify-between text-emerald-700 font-semibold">
            <span>Diskon {pricing.voucherApplied ? `(${pricing.voucherApplied})` : ''}</span>
            <span>-{formatIDR(pricing.discount)}</span>
          </div>
        )}

        {pricing.shippingCost > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>Ongkos Kirim</span>
            <span className="font-semibold text-slate-900">{formatIDR(pricing.shippingCost)}</span>
          </div>
        )}

        {pricing.taxAmount > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>{pricing.taxLabel || 'Pajak'}</span>
            <span className="font-semibold text-slate-900">{formatIDR(pricing.taxAmount)}</span>
          </div>
        )}

        {pricing.serviceFee > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>{pricing.serviceFeeLabel || 'Biaya Layanan'}</span>
            <span className="font-semibold text-slate-900">{formatIDR(pricing.serviceFee)}</span>
          </div>
        )}

        {pricing.depositAmount > 0 && (
          <div className="flex justify-between text-amber-800">
            <span>{pricing.depositLabel || 'Deposit (Refundable)'}</span>
            <span className="font-semibold">{formatIDR(pricing.depositAmount)}</span>
          </div>
        )}

        <div className="flex justify-between text-xs text-slate-700 pt-2 border-t border-slate-100">
          <span>Total Nilai Transaksi</span>
          <span className="font-bold">{formatIDR(pricing.grossTotal)}</span>
        </div>

        <div className="rounded-xl bg-slate-900 text-white p-3.5 mt-2 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">
            {pricing.selectedPlan.label}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs text-slate-300">Dibayar Sekarang</span>
            <span className="text-xl font-extrabold text-white">
              {pricing.selectedPlan.isUnpaidOnLocation
                ? 'Rp 0 (Bayar di Lokasi)'
                : formatIDR(pricing.payableNow)}
            </span>
          </div>
          {pricing.remainingBalance > 0 && (
            <div className="flex justify-between text-[11px] text-amber-300 pt-1 border-t border-slate-700">
              <span>Sisa Pelunasan</span>
              <span className="font-semibold">{formatIDR(pricing.remainingBalance)}</span>
            </div>
          )}
        </div>

        {paymentMethodLabel && (
          <div className="flex justify-between text-xs text-slate-600 pt-1">
            <span>Metode Pembayaran</span>
            <span className="font-bold text-slate-900">{paymentMethodLabel}</span>
          </div>
        )}
      </div>

      {/* Industry Estimation / Illustration Disclaimer */}
      {profile.estimationDisclaimer && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-[11px] text-amber-950 leading-relaxed">
          <strong className="block mb-0.5">Catatan Penting Industri:</strong>
          {profile.estimationDisclaimer}
        </div>
      )}

      <div className="text-[10px] text-center font-mono uppercase tracking-wider text-slate-400 pt-1">
        DEMO TRANSACTION – NO REAL PAYMENT
      </div>
    </aside>
  );
};
