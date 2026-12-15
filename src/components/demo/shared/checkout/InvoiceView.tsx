import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { formatIDR } from '../DemoPrimitives';
import type { DemoTransaction } from '../../transactions/transactionTypes';
import { getIndustryBrand } from '../../../../data/industryBrandConfig';
import { DemoBrandMark } from '../DemoBrandMark';

interface InvoiceViewProps {
  transaction: DemoTransaction;
  onBack: () => void;
  onBackToWebsite: () => void;
  onNotify: (msg: string) => void;
}

function buildPrintableInvoiceHtml(tx: DemoTransaction): string {
  const brand = getIndustryBrand(tx.demoSlug);
  const isPayOnLoc = Boolean(tx.instruction.isPayOnLocation);
  const statusLabel = isPayOnLoc ? 'CONFIRMED – PAY ON LOCATION' : 'PAID – SIMULATION';
  const rows = tx.details
    .map(
      (d) =>
        `<tr><td style="padding:8px 0;color:#64748b;border-bottom:1px solid #e2e8f0;">${d.label}</td><td style="padding:8px 0;text-align:right;font-weight:600;color:#0f172a;border-bottom:1px solid #e2e8f0;">${d.value}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"/><title>Invoice ${tx.id} - ${tx.businessName}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:740px;margin:32px auto;padding:24px;color:#0f172a}
.brand-bar{height:6px;background:${brand.palette.primary};border-radius:4px;margin-bottom:16px}
.badge{display:inline-block;padding:4px 10px;border-radius:6px;background:#ecfdf5;color:#065f46;font-weight:700;font-size:12px;border:1px solid #a7f3d0}
.warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e;padding:10px 14px;border-radius:8px;font-size:12px;font-weight:700;margin-bottom:20px}
table{width:100%;border-collapse:collapse;font-size:13px}</style></head>
<body>
<div class="brand-bar"></div>
<div class="warn">DEMO TRANSACTION – NO REAL PAYMENT · Dokumen ini adalah bukti transaksi simulasi lokal Smart Tech Digital Indonesia.</div>
<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid ${brand.palette.primary};padding-bottom:16px;margin-bottom:20px;">
<div><div style="font-size:22px;font-weight:800;color:${brand.palette.primary};">${tx.businessName}</div><div style="font-size:12px;color:#64748b;">${tx.categoryTitle} · ${tx.industryLabel}</div></div>
<div style="text-align:right;"><div style="font-size:14px;font-weight:800;">${tx.receiptTitle}</div><div style="font-family:monospace;font-size:12px;color:#475569;">${tx.id}</div><div style="margin-top:6px;"><span class="badge">${statusLabel}</span></div></div>
</div>
<p style="font-size:13px;"><strong>Pelanggan:</strong> ${tx.customer.fullName} (${tx.customer.email})<br/>
<strong>Tanggal:</strong> ${new Date(tx.paidAt || tx.createdAt).toLocaleString('id-ID')}<br/>
<strong>Metode Pembayaran:</strong> ${tx.paymentMethodLabel}</p>
<h3 style="font-size:14px;margin-top:20px;color:${brand.palette.primary};">Detail Pesanan &amp; Layanan</h3>
<table>${rows}</table>
<h3 style="font-size:14px;margin-top:20px;color:${brand.palette.primary};">Rincian Pembayaran</h3>
<table>
<tr><td style="padding:6px 0;">Subtotal</td><td style="text-align:right;">${formatIDR(tx.pricing.subtotal)}</td></tr>
${tx.pricing.discount > 0 ? `<tr><td style="padding:6px 0;color:#059669;">Diskon</td><td style="text-align:right;color:#059669;">-${formatIDR(tx.pricing.discount)}</td></tr>` : ''}
${tx.pricing.shippingCost > 0 ? `<tr><td style="padding:6px 0;">Ongkos Kirim</td><td style="text-align:right;">${formatIDR(tx.pricing.shippingCost)}</td></tr>` : ''}
${tx.pricing.taxAmount > 0 ? `<tr><td style="padding:6px 0;">${tx.pricing.taxLabel || 'Pajak'}</td><td style="text-align:right;">${formatIDR(tx.pricing.taxAmount)}</td></tr>` : ''}
${tx.pricing.serviceFee > 0 ? `<tr><td style="padding:6px 0;">${tx.pricing.serviceFeeLabel || 'Biaya Layanan'}</td><td style="text-align:right;">${formatIDR(tx.pricing.serviceFee)}</td></tr>` : ''}
${tx.pricing.depositAmount > 0 ? `<tr><td style="padding:6px 0;">Deposit</td><td style="text-align:right;">${formatIDR(tx.pricing.depositAmount)}</td></tr>` : ''}
<tr style="font-weight:800;font-size:16px;"><td style="padding:12px 0;border-top:2px solid ${brand.palette.primary};">Total Dibayar Sekarang</td><td style="text-align:right;border-top:2px solid ${brand.palette.primary};">${isPayOnLoc ? 'Rp 0 (Bayar di Lokasi)' : formatIDR(tx.pricing.payableNow)}</td></tr>
</table>
</body></html>`;
}

export const InvoiceView: React.FC<InvoiceViewProps> = ({
  transaction,
  onBack,
  onBackToWebsite,
  onNotify,
}) => {
  const brand = getIndustryBrand(transaction.demoSlug);
  const isPayOnLocation = Boolean(transaction.instruction.isPayOnLocation);
  const formattedDate = new Date(transaction.paidAt || transaction.createdAt).toLocaleString(
    'id-ID',
    {
      dateStyle: 'long',
      timeStyle: 'short',
    }
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadDigitalInvoice = () => {
    try {
      const html = buildPrintableInvoiceHtml(transaction);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Invoice-${transaction.id}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotify(`Invoice digital Invoice-${transaction.id}.html berhasil diunduh.`);
    } catch {
      onNotify('Gunakan tombol Cetak / Save as PDF untuk menyimpan invoice.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5" style={{ fontFamily: brand.typography.bodyFont }}>
      {/* Top Action Toolbar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
          style={{ borderRadius: brand.shape.buttonRadius }}
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Kembali</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
            style={{
              borderRadius: brand.shape.buttonRadius,
              backgroundColor: brand.palette.primary,
              color: brand.palette.primaryInk,
            }}
          >
            <span className="material-symbols-outlined text-sm">print</span>
            <span>Cetak / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadDigitalInvoice}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
            style={{
              borderRadius: brand.shape.buttonRadius,
              backgroundColor: brand.palette.accent,
              color: brand.palette.accentInk,
            }}
          >
            <span className="material-symbols-outlined text-sm">download</span>
            <span>Download Invoice</span>
          </button>
          <button
            type="button"
            onClick={onBackToWebsite}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
            style={{ borderRadius: brand.shape.buttonRadius }}
          >
            <span>Kembali ke Website</span>
          </button>
        </div>
      </div>

      {/* Branded Digital Invoice Sheet */}
      <article
        className="bg-white border border-slate-200 shadow-sm overflow-hidden"
        style={{ borderRadius: brand.shape.cardRadius }}
      >
        {/* Top Brand Signature Stripe */}
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg, ${brand.palette.primary} 0%, ${brand.palette.accent} 100%)`,
          }}
        />

        {/* Top Demo Watermark Bar */}
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-amber-900">
          <span>DEMO TRANSACTION – NO REAL PAYMENT</span>
          <span className="font-mono">SIMULATION INVOICE DOCUMENT</span>
        </div>

        <div className="p-6 sm:p-10 space-y-8">
          {/* Business Identity & Status Stamp */}
          <div
            className="flex flex-wrap items-start justify-between gap-6 border-b pb-6"
            style={{ borderColor: brand.palette.border }}
          >
            <DemoBrandMark
              slug={transaction.demoSlug}
              businessName={transaction.businessName}
              subtitle={`${transaction.categoryTitle} · ${transaction.industryLabel}`}
              size="lg"
              tone="on-light"
            />

            <div className="text-left sm:text-right space-y-1.5">
              <div
                className="text-sm font-extrabold uppercase tracking-wider text-slate-900"
                style={{ fontFamily: brand.typography.headingFont }}
              >
                {transaction.receiptTitle}
              </div>
              <div className="font-mono text-xs text-slate-600">{transaction.id}</div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-extrabold">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <span>
                  {isPayOnLocation
                    ? 'CONFIRMED – BAYAR DI LOKASI'
                    : transaction.status === 'paid'
                      ? 'PAID – SIMULATION'
                      : transaction.status.toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          {/* Billing & Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ditagihkan Kepada
              </div>
              <div className="text-sm font-bold text-slate-900">{transaction.customer.fullName}</div>
              <div className="text-slate-600">{transaction.customer.email}</div>
              <div className="text-slate-600">{transaction.customer.phone}</div>
              {transaction.customer.address && (
                <div className="text-slate-600">
                  {transaction.customer.address}
                  {transaction.customer.city ? `, ${transaction.customer.city}` : ''}
                </div>
              )}
            </div>

            <div className="sm:text-right space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Informasi Transaksi
              </div>
              <div className="text-slate-700">
                Tanggal: <strong>{formattedDate}</strong>
              </div>
              <div className="text-slate-700">
                Metode: <strong>{transaction.paymentMethodLabel}</strong>
              </div>
              <div className="text-slate-700">
                Skema: <strong>{transaction.pricing.selectedPlan.label}</strong>
              </div>
              {transaction.queueNumber && (
                <div className="text-emerald-700 font-bold">
                  No. Antrean / Tiket: {transaction.queueNumber}
                </div>
              )}
            </div>
          </div>

          {/* Order Details Table */}
          <div className="space-y-3">
            <div
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: brand.palette.isDarkCanvas ? '#334155' : brand.palette.primary }}
            >
              Detail Pesanan / Reservasi
            </div>
            <div
              className="border border-slate-200 overflow-hidden"
              style={{ borderRadius: brand.shape.cardRadius }}
            >
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">Keterangan</th>
                    <th className="py-2.5 px-4 font-bold text-right">Detail / Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transaction.lineItems.map((item, idx) => (
                    <tr key={`${item.name}-${idx}`}>
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {item.quantity}x {formatIDR(item.unitPrice)}
                          {item.meta ? ` · ${item.meta}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-900">
                        {formatIDR(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                  {transaction.details.map((d) => (
                    <tr key={d.label}>
                      <td className="py-2.5 px-4 text-slate-600">{d.label}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-slate-900">
                        {d.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals Breakdown */}
          <div className="flex justify-end">
            <div className="w-full sm:w-80 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatIDR(transaction.pricing.subtotal)}</span>
              </div>
              {transaction.pricing.discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Diskon Voucher</span>
                  <span>-{formatIDR(transaction.pricing.discount)}</span>
                </div>
              )}
              {transaction.pricing.shippingCost > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Ongkos Kirim</span>
                  <span>{formatIDR(transaction.pricing.shippingCost)}</span>
                </div>
              )}
              {transaction.pricing.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>{transaction.pricing.taxLabel || 'Pajak'}</span>
                  <span>{formatIDR(transaction.pricing.taxAmount)}</span>
                </div>
              )}
              {transaction.pricing.serviceFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>{transaction.pricing.serviceFeeLabel || 'Biaya Layanan'}</span>
                  <span>{formatIDR(transaction.pricing.serviceFee)}</span>
                </div>
              )}
              {transaction.pricing.depositAmount > 0 && (
                <div className="flex justify-between text-amber-800">
                  <span>{transaction.pricing.depositLabel || 'Deposit'}</span>
                  <span>{formatIDR(transaction.pricing.depositAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-800 font-bold pt-2 border-t border-slate-200">
                <span>Total Nilai Transaksi</span>
                <span>{formatIDR(transaction.pricing.grossTotal)}</span>
              </div>
              <div
                className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t-2"
                style={{ borderColor: brand.palette.primary }}
              >
                <span>{isPayOnLocation ? 'Dibayar di Lokasi' : 'Total Dibayar'}</span>
                <span className="text-emerald-700">
                  {isPayOnLocation
                    ? formatIDR(transaction.pricing.grossTotal)
                    : formatIDR(transaction.pricing.payableNow)}
                </span>
              </div>
              {transaction.pricing.remainingBalance > 0 && !isPayOnLocation && (
                <div className="flex justify-between text-amber-800 font-semibold">
                  <span>Sisa Pelunasan</span>
                  <span>{formatIDR(transaction.pricing.remainingBalance)}</span>
                </div>
              )}
            </div>
          </div>

          {transaction.estimationDisclaimer && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-[11px] text-amber-950 leading-relaxed">
              {transaction.estimationDisclaimer}
            </div>
          )}

          {/* Footer Note */}
          <div className="border-t border-slate-200 pt-5 text-center text-[11px] text-slate-400 space-y-1">
            <div className="font-mono font-bold text-slate-500">
              DEMO TRANSACTION – NO REAL PAYMENT
            </div>
            <p>
              Dokumen ini dihasilkan oleh simulator transaksi lokal Smart Tech Digital Indonesia untuk demo{' '}
              <strong>{transaction.businessName}</strong> dan tidak memiliki kekuatan tagihan hukum nyata.
            </p>
          </div>
        </div>
      </article>
    </div>
  );
};
