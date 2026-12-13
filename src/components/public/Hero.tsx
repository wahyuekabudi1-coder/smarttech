import React, { useState } from 'react';
import { type Language } from '../../i18n';
import { recordLeadTouchpoint } from '../../lib/leadTracking';

interface HeroProps {
  currentLang: Language;
  onNavigate?: (path: string) => void;
}

type PreviewTab = 'commerce' | 'booking';

export const Hero: React.FC<HeroProps> = ({ currentLang, onNavigate }) => {
  const [previewTab, setPreviewTab] = useState<PreviewTab>('commerce');

  const handleConsultClick = () => {
    recordLeadTouchpoint('Homepage', 'Hero CTA — Mulai Konsultasi');
    if (onNavigate) {
      onNavigate('/konsultasi');
    } else {
      window.location.href = '/konsultasi';
    }
  };

  const handleDemoScroll = () => {
    const el = document.querySelector('#inspirasi');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else if (onNavigate) {
      onNavigate('/#inspirasi');
    }
  };

  const isId = currentLang === 'id';

  const previewData =
    previewTab === 'commerce'
      ? {
          url: 'store.bisnisanda.id/dashboard',
          title: 'Ringkasan Penjualan & Pesanan',
          period: '30 Hari Terakhir',
          metrics: [
            { label: 'Total Transaksi', value: 'Rp148,5 Jt', delta: '+18,4%' },
            { label: 'Pesanan Selesai', value: '642', delta: '98,2%' },
            { label: 'Konversi Web', value: '4,6%', delta: '+1,2%' },
          ],
          bars: [42, 56, 48, 68, 62, 82, 94],
          days: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
          rows: [
            { code: 'ORD-2408', item: 'Katalog Fashion · QRIS', amount: 'Rp890.000', status: 'Lunas' },
            { code: 'ORD-2409', item: 'Furniture Custom · VA BCA', amount: 'Rp4.250.000', status: 'Diproses' },
          ],
          demoSlug: 'toko-baju',
          demoLabel: 'Coba Demo E-Commerce',
        }
      : {
          url: 'booking.bisnisanda.id/schedule',
          title: 'Manajemen Reservasi & Jadwal',
          period: 'Jadwal Minggu Ini',
          metrics: [
            { label: 'Reservasi Aktif', value: '128', delta: '+24%' },
            { label: 'Okupansi Slot', value: '89%', delta: 'Optimal' },
            { label: 'DP Terkonfirmasi', value: 'Rp64,2 Jt', delta: 'Otomatis' },
          ],
          bars: [54, 60, 74, 66, 88, 96, 84],
          days: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
          rows: [
            { code: 'BKG-1104', item: 'Suite Deluxe · 2 Malam', amount: 'Rp3.400.000', status: 'Terkonfirmasi' },
            { code: 'BKG-1105', item: 'Servis Berkala · Bay 2', amount: 'Rp1.150.000', status: 'Terjadwal' },
          ],
          demoSlug: 'hotel-resort',
          demoLabel: 'Coba Demo Booking',
        };

  return (
    <section
      id="home"
      className="pt-24 pb-12 lg:pt-28 lg:pb-16 bg-ice overflow-x-clip"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Crisp Value Proposition & Dual CTAs */}
          <div className="lg:col-span-6 space-y-5">
            <p className="font-mono text-xs text-blue font-semibold tracking-wider">
              {isId
                ? 'Smart Tech Digital Indonesia · Partner Solusi Digital Bisnis'
                : 'Smart Tech Digital Indonesia · Business Digital Solutions'}
            </p>

            <h1 className="type-hero text-navy">
              {isId ? (
                <>
                  Solusi Website &amp; Sistem Digital Profesional dari{' '}
                  <span className="text-blue">Smart Tech Digital Indonesia</span>
                </>
              ) : (
                <>
                  Professional Websites &amp; Digital Systems by{' '}
                  <span className="text-blue">Smart Tech Digital Indonesia</span>
                </>
              )}
            </h1>

            <p className="text-neutral-muted text-base sm:text-[17px] leading-relaxed max-w-xl">
              {isId
                ? 'Jasa pembuatan website perusahaan, e-commerce, sistem booking, aplikasi web kustom, aplikasi mobile Android & iOS, serta digital marketing & SEO untuk pertumbuhan bisnis Anda.'
                : 'Custom website development, e-commerce platforms, booking systems, mobile applications, and SEO & digital marketing solutions tailored to accelerate your business operations.'}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
              <a
                href="/konsultasi"
                onClick={(e) => {
                  e.preventDefault();
                  handleConsultClick();
                }}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-sm sm:text-base px-6 py-3 rounded-xl shadow-xs transition-colors cursor-pointer text-center"
              >
                <span>{isId ? 'Mulai Konsultasi' : 'Start Consultation'}</span>
                <span className="material-symbols-outlined text-lg shrink-0" aria-hidden="true">
                  arrow_forward
                </span>
              </a>

              <button
                type="button"
                onClick={handleDemoScroll}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 bg-white hover:bg-neutral-subtle text-navy font-semibold text-sm sm:text-base px-6 py-3 rounded-xl border border-neutral-border transition-colors cursor-pointer text-center"
              >
                <span>{isId ? 'Lihat Demo Website' : 'Explore Website Demos'}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Clean Interactive Website & Dashboard Mockup */}
          <div className="lg:col-span-6">
            <div className="bg-white rounded-2xl border border-neutral-border shadow-lg shadow-navy/5 overflow-hidden">
              {/* Minimal Browser Bar + Mode Switcher */}
              <div className="px-3.5 sm:px-4 py-3 bg-slate-50 border-b border-neutral-border flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                  </div>
                  <span className="ml-1 font-mono text-[11px] text-neutral-muted truncate">
                    {previewData.url}
                  </span>
                </div>

                {/* Interactive Segmented Switcher */}
                <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('commerce')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      previewTab === 'commerce'
                        ? 'bg-white text-navy shadow-2xs'
                        : 'text-slate-600 hover:text-navy'
                    }`}
                  >
                    E-Commerce
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('booking')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      previewTab === 'booking'
                        ? 'bg-white text-navy shadow-2xs'
                        : 'text-slate-600 hover:text-navy'
                    }`}
                  >
                    Booking
                  </button>
                </div>
              </div>

              {/* Clean Executive Interface Preview */}
              <div className="p-4 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-heading font-bold text-sm sm:text-base text-navy">
                      {previewData.title}
                    </h2>
                    <p className="text-[11px] text-neutral-muted">{previewData.period}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate?.(`/demo/${previewData.demoSlug}`)}
                    className="min-h-[36px] text-xs font-semibold text-blue hover:text-blue-hover inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>{previewData.demoLabel}</span>
                    <span className="material-symbols-outlined text-sm shrink-0" aria-hidden="true">
                      arrow_outward
                    </span>
                  </button>
                </div>

                {/* 3 Crisp KPI Figures (Tabular Numerals, Hairline Dividers) */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-4 py-3.5 border-y border-neutral-border">
                  {previewData.metrics.map((m) => (
                    <div key={m.label} className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] text-neutral-muted truncate">{m.label}</div>
                      <div className="font-metric font-bold text-sm sm:text-lg text-navy mt-0.5 truncate">
                        {m.value}
                      </div>
                      <div className="font-mono text-[10px] text-blue font-semibold tabular-nums">
                        {m.delta}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Minimalist Bar Chart Visualization */}
                <div className="space-y-2">
                  <div className="h-24 flex items-end justify-between gap-2.5 pt-2">
                    {previewData.bars.map((heightPct, idx) => (
                      <div key={previewData.days[idx]} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="w-full bg-slate-100 rounded-md h-full flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-md transition-all duration-300 ${
                              idx === previewData.bars.length - 1
                                ? 'bg-blue'
                                : 'bg-navy/80'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-neutral-muted">
                          {previewData.days[idx]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Activity Rows (Clean Hairline List) */}
                <div className="pt-3 border-t border-neutral-border space-y-2">
                  {previewData.rows.map((row) => (
                    <div
                      key={row.code}
                      className="flex items-center justify-between gap-3 text-xs py-1"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-[11px] text-neutral-muted shrink-0">
                          {row.code}
                        </span>
                        <span className="text-navy font-medium truncate">{row.item}</span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono font-semibold text-navy tabular-nums">
                          {row.amount}
                        </span>
                        <span className="text-[11px] text-blue font-medium hidden sm:inline">
                          {row.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
