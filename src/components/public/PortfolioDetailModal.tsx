import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../../i18n';

interface PortfolioDetailModalProps {
  projectKey: string | null;
  onClose: () => void;
  onDiscussArchitecture: (projectTitle?: string, projectCategory?: string) => void;
}

export const PortfolioDetailModal: React.FC<PortfolioDetailModalProps> = ({
  projectKey,
  onClose,
  onDiscussArchitecture,
}) => {
  const { bi, isId } = useLanguage();
  if (!projectKey) return null;

  const projects: Record<
    string,
    {
      title: string;
      category: string;
      summary: string;
      metrics: Array<{ label: string; val: string }>;
      stack: string;
      outcome: string;
    }
  > = {
    omnicommerce: {
      title: 'OmniCommerce Engine',
      category: bi('Platform E-Commerce', 'E-Commerce Platform'),
      summary: bi(
        'Platform ritel berperforma tinggi dengan arsitektur headless yang melayani pencarian produk instan dalam waktu < 85ms.',
        'High-performance retail platform built on a headless architecture delivering instant product search in under 85ms.'
      ),
      metrics: isId
        ? [
            { label: 'Latensi', val: '< 85ms' },
            { label: 'Webhook Pembayaran', val: 'Zero-Loss' },
            { label: 'Core Vitals', val: '99/100' },
          ]
        : [
            { label: 'Latency', val: '< 85ms' },
            { label: 'Payment Hooks', val: 'Zero-Loss' },
            { label: 'Core Vitals', val: '99/100' },
          ],
      stack: 'Next.js 15, PostgreSQL, Redis Edge Cache, ArtoPay / Midtrans Webhook',
      outcome: bi(
        'Meningkatkan konversi checkout sebesar 38% dan memangkas waktu muat katalog belanja secara signifikan di perangkat mobile.',
        'Increased checkout conversion by 38% while significantly cutting mobile catalog load times.'
      ),
    },
    healthflow: {
      title: 'HealthFlow Clinic Platform',
      category: bi('Booking & Telemedisin', 'Booking & Telemedicine'),
      summary: bi(
        'Aplikasi manajemen reservasi medis dan rekam medis terpadu yang mematuhi standar privasi data kesehatan.',
        'Integrated medical reservation and patient records platform designed to meet healthcare data privacy standards.'
      ),
      metrics: isId
        ? [
            { label: 'Enkripsi Data', val: 'AES-256' },
            { label: 'Reservasi Sukses', val: '99,4%' },
            { label: 'Uptime', val: '99,99%' },
          ]
        : [
            { label: 'Data Encryption', val: 'AES-256' },
            { label: 'Booking Success', val: '99.4%' },
            { label: 'Uptime', val: '99.99%' },
          ],
      stack: 'React, Node.js Express, PostgreSQL, Twilio & WhatsApp Cloud API',
      outcome: bi(
        'Mengurangi antrean fisik hingga 65% serta mengotomatisasi pengiriman notifikasi jadwal kontrol dokter.',
        'Reduced physical waiting lines by 65% and automated doctor appointment reminder notifications.'
      ),
    },
    logix: {
      title: 'Logix ERP Core',
      category: bi('Aplikasi Bisnis / ERP', 'Business Application / ERP'),
      summary: bi(
        'Sistem enterprise resource planning untuk multi-gudang logistik dengan pencatatan mutasi barang real-time.',
        'Multi-warehouse logistics ERP system providing real-time inventory movement tracking across branches.'
      ),
      metrics: isId
        ? [
            { label: 'Sinkronisasi', val: '< 1 Detik' },
            { label: 'Audit Trail', val: '100% Immutable' },
            { label: 'Pengguna Aktif', val: '250+ Tim' },
          ]
        : [
            { label: 'Sync Speed', val: '< 1 Second' },
            { label: 'Audit Trail', val: '100% Immutable' },
            { label: 'Active Users', val: '250+ Staff' },
          ],
      stack: 'TypeScript, React 19, Node.js, Prisma ORM, PostgreSQL, Docker',
      outcome: bi(
        'Mempercepat rekonsiliasi stok harian dari 4 jam menjadi hanya 15 menit dengan akurasi 99,8%.',
        'Accelerated daily stock reconciliation from 4 hours down to 15 minutes with 99.8% accuracy.'
      ),
    },
    finpay: {
      title: 'FinPay Gateway Portal',
      category: bi('Infrastruktur Fintech', 'Fintech Infrastructure'),
      summary: bi(
        'Dashboard rekonsiliasi dan verifikasi signature kriptografis HMAC webhook untuk volume transaksi tinggi.',
        'Reconciliation dashboard and cryptographic HMAC webhook verification engine built for high transaction volumes.'
      ),
      metrics: isId
        ? [
            { label: 'Verifikasi Webhook', val: 'HMAC-SHA256' },
            { label: 'Kecepatan Proses', val: '12ms / trx' },
            { label: 'Penanganan Sengketa', val: 'Otomatis' },
          ]
        : [
            { label: 'Webhook Verification', val: 'HMAC-SHA256' },
            { label: 'Processing Speed', val: '12ms / tx' },
            { label: 'Dispute Handling', val: 'Automated' },
          ],
      stack: 'Node.js, TypeScript, PostgreSQL, ArtoPay SDK, Tailwind CSS',
      outcome: bi(
        'Mencegah kegagalan verifikasi status pembayaran ganda dan menjaga konsistensi mutasi keuangan bank.',
        'Prevented duplicate payment verification errors and ensured consistent bank ledger reconciliation.'
      ),
    },
  };

  const p = projects[projectKey];
  if (!p) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-navy/60 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-xl w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-7 shadow-2xl border border-neutral-border animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="space-y-4 sm:space-y-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-blue bg-blue-soft px-2.5 py-1 rounded border border-blue-border font-semibold">
              {p.category}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={bi('Tutup detail portofolio', 'Close portfolio details')}
              className="min-w-[44px] min-h-[44px] w-11 h-11 -mr-1.5 rounded-xl text-neutral-muted hover:text-navy hover:bg-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>

          <div>
            <h3 className="font-heading font-bold text-xl sm:text-2xl text-navy">{p.title}</h3>
            <p className="text-neutral-muted text-sm mt-1.5 leading-relaxed">{p.summary}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 py-3 border-t border-b border-neutral-border">
            {p.metrics.map((m, i) => (
              <div key={i} className="bg-ice p-3 rounded-xl border border-neutral-border text-center">
                <span className="block font-mono text-[10px] text-neutral-muted uppercase">
                  {m.label}
                </span>
                <span className="font-heading font-bold text-base sm:text-lg text-blue break-words">
                  {m.val}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-xs text-neutral-muted">
            <div>
              <strong className="text-navy">{bi('Arsitektur & Stack:', 'Architecture & Stack:')}</strong>{' '}
              <span className="font-mono text-blue break-words">{p.stack}</span>
            </div>
            <div>
              <strong className="text-navy">{bi('Dampak Bisnis:', 'Business Impact:')}</strong> {p.outcome}
            </div>
          </div>

          <div className="pt-3 sm:pt-4 flex flex-wrap items-center justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-auto max-w-full min-h-[44px] px-4 py-2.5 rounded-lg text-xs font-mono text-neutral-muted hover:text-navy hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {bi('Tutup', 'Close')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDiscussArchitecture(p.title, p.category);
              }}
              className="w-auto max-w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 bg-blue hover:bg-blue-hover text-white font-medium text-xs px-5 py-2.5 rounded-lg shadow-sm transition-all cursor-pointer"
            >
              <span>{bi('Diskusikan Kebutuhan Anda', 'Discuss Your Requirements')}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
