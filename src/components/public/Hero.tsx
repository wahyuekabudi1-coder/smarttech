import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Code2,
  Globe,
  Headphones,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { type Language } from '../../i18n';
import {
  applyBrandLogoFallback,
  getBrandLogoSrc,
  getInitialLogoVersion,
} from '../../lib/imageOptimization';
import { recordLeadTouchpoint } from '../../lib/leadTracking';

interface HeroProps {
  currentLang: Language;
  onNavigate?: (path: string) => void;
}

type PreviewTab = 'commerce' | 'booking';

const HERO_STRIP_SEGMENTS = [
  { id: 'eb', grow: 24, bg: 'from-[#1D4ED8] to-[#2563EB]', clip: 'polygon(0 0, 100% 0, calc(100% - 7px) 100%, 0 100%)' },
  { id: 'ib', grow: 12, bg: 'from-[#38BDF8] to-[#06B6D4]', clip: 'polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%)' },
  { id: 'ct', grow: 22, bg: 'from-[#06B6D4] to-[#0D9488]', clip: 'polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%)' },
  { id: 'ti', grow: 14, bg: 'from-[#0D9488] to-[#6366F1]', clip: 'polygon(7px 0, calc(100% - 7px) 0, 100% 100%, 0 100%)' },
  { id: 'in', grow: 18, bg: 'from-[#6366F1] to-[#2563EB]', clip: 'polygon(0 0, 100% 0, calc(100% - 7px) 100%, 7px 100%)' },
  { id: 'vi', grow: 14, bg: 'from-[#2563EB] to-[#7C3AED]', clip: 'polygon(7px 0, 100% 0, 100% 100%, 0 100%)' },
] as const;

export const Hero: React.FC<HeroProps> = ({ currentLang, onNavigate }) => {
  const [previewTab, setPreviewTab] = useState<PreviewTab>('commerce');
  const logoVersion = getInitialLogoVersion();
  const brandLogoSrc = getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png');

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
          url: 'smarttechindo.com/commerce-suite',
          title: isId ? 'Platform Website & E-Commerce' : 'Website & E-Commerce Platform',
          period: isId
            ? 'Integrasi QRIS · Inventaris · Checkout'
            : 'QRIS Integration · Inventory · Checkout',
          mobileSubtitle: isId ? 'Toko Mobile & Alur Pesanan' : 'Mobile Storefront & Order Flow',
          metrics: isId
            ? [
                { label: 'Transaksi Web', value: 'Rp148,5 Jt', delta: '+18,4%' },
                { label: 'Pesanan Selesai', value: '642', delta: 'Terkirim' },
                { label: 'Konversi', value: '4,6%', delta: 'Responsif' },
              ]
            : [
                { label: 'Web Revenue', value: 'IDR 148.5M', delta: '+18.4%' },
                { label: 'Completed Orders', value: '642', delta: 'Delivered' },
                { label: 'Conversion', value: '4.6%', delta: 'Responsive' },
              ],
          bars: [44, 58, 50, 72, 66, 84, 95],
          days: isId
            ? ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
            : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          rows: isId
            ? [
                { code: 'ORD-2408', item: 'Katalog Fashion · QRIS', amount: 'Rp890.000', status: 'Lunas' },
                { code: 'ORD-2409', item: 'Furnitur Kustom · VA BCA', amount: 'Rp4.250.000', status: 'Diproses' },
              ]
            : [
                { code: 'ORD-2408', item: 'Fashion Catalog · QRIS', amount: 'IDR 890K', status: 'Paid' },
                { code: 'ORD-2409', item: 'Custom Furniture · VA BCA', amount: 'IDR 4.25M', status: 'Processing' },
              ],
          demoSlug: 'toko-baju',
          demoLabel: isId ? 'Coba Demo E-Commerce' : 'Try E-Commerce Demo',
        }
      : {
          url: 'smarttechindo.com/booking-system',
          title: isId ? 'Sistem Reservasi & Portal Bisnis' : 'Booking System & Client Portal',
          period: isId
            ? 'Jadwal Real-Time · Notifikasi Otomatis'
            : 'Real-Time Schedule · Automated Alerts',
          mobileSubtitle: isId ? 'Booking Mobile & Portal Klien' : 'Mobile Booking & Client Portal',
          metrics: isId
            ? [
                { label: 'Reservasi Aktif', value: '128', delta: '+24%' },
                { label: 'Slot Terjadwal', value: '89%', delta: 'Real-Time' },
                { label: 'DP Terkonfirmasi', value: 'Rp64,2 Jt', delta: 'Otomatis' },
              ]
            : [
                { label: 'Active Bookings', value: '128', delta: '+24%' },
                { label: 'Scheduled Slots', value: '89%', delta: 'Real-Time' },
                { label: 'Confirmed Deposits', value: 'IDR 64.2M', delta: 'Automated' },
              ],
          bars: [52, 62, 76, 68, 86, 94, 88],
          days: isId
            ? ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
            : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          rows: isId
            ? [
                { code: 'BKG-1104', item: 'Suite Deluxe · 2 Malam', amount: 'Rp3.400.000', status: 'Terkonfirmasi' },
                { code: 'BKG-1105', item: 'Servis Berkala · Bay 2', amount: 'Rp1.150.000', status: 'Terjadwal' },
              ]
            : [
                { code: 'BKG-1104', item: 'Deluxe Suite · 2 Nights', amount: 'IDR 3.4M', status: 'Confirmed' },
                { code: 'BKG-1105', item: 'Periodic Service · Bay 2', amount: 'IDR 1.15M', status: 'Scheduled' },
              ],
          demoSlug: 'hotel-resort',
          demoLabel: isId ? 'Coba Demo Booking' : 'Try Booking Demo',
        };

  const trustHighlights = isId
    ? [
        { icon: Code2, label: 'Hak Kepemilikan Penuh' },
        { icon: ShieldCheck, label: 'Privasi & NDA Resmi' },
        { icon: Headphones, label: 'Dukungan Pasca-Rilis' },
      ]
    : [
        { icon: Code2, label: '100% Code Ownership' },
        { icon: ShieldCheck, label: 'Official NDA & Privacy' },
        { icon: Headphones, label: 'Post-Launch Support' },
      ];

  return (
    <section
      id="home"
      className="relative pt-24 pb-16 sm:pb-20 lg:pt-28 lg:pb-24 overflow-x-clip bg-gradient-to-br from-[#FFFFFF] via-[#EFF6FF] via-55% to-[#E0F7FF]"
    >
      {/* Bright Futuristic Atmospheric & Geometric Technology Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Soft left white-to-ice luminance halo for optimal copy legibility */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 18% 30%, rgba(255, 255, 255, 0.96) 0%, rgba(239, 246, 255, 0.55) 48%, transparent 74%)',
          }}
        />

        {/* Right-side luminous Ice Blue & Soft Cyan atmospheric field behind hardware stage */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 78% 44%, rgba(56, 189, 248, 0.22) 0%, rgba(219, 234, 254, 0.72) 38%, rgba(224, 247, 255, 0.28) 62%, transparent 80%)',
          }}
        />

        {/* Subtle digital dot-matrix grid with radial fade */}
        <div
          className="absolute inset-0 opacity-75"
          style={{
            backgroundImage: 'radial-gradient(rgba(37, 99, 235, 0.16) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            maskImage: 'radial-gradient(ellipse at 65% 42%, black 22%, transparent 78%)',
            WebkitMaskImage: 'radial-gradient(ellipse at 65% 42%, black 22%, transparent 78%)',
          }}
        />

        {/* Translucent slanted futuristic glass panes */}
        <div
          className="hidden md:block absolute -top-20 right-[12%] h-[420px] w-[260px] bg-gradient-to-b from-[#DBEAFE]/55 via-[#E0F7FF]/30 to-transparent -rotate-[22deg] rounded-3xl border border-white/60"
        />
        <div
          className="hidden lg:block absolute top-14 -right-12 h-[340px] w-[220px] bg-gradient-to-b from-[#EFF6FF]/75 via-[#DBEAFE]/40 to-transparent -rotate-[22deg] rounded-3xl border border-[#BFDBFE]/45"
        />

        {/* Subtle circuit-inspired architectural SVG traces */}
        <svg
          viewBox="0 0 1440 640"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-60"
          fill="none"
        >
          <defs>
            <linearGradient id="heroCircuitLeft" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#2563EB" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="heroCircuitRight" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.1" />
              <stop offset="55%" stopColor="#2563EB" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.24" />
            </linearGradient>
          </defs>

          {/* Left subtle trace framing */}
          <path d="M-20 130H110L150 170H265" stroke="url(#heroCircuitLeft)" strokeWidth="1.2" />
          <circle cx="265" cy="170" r="2.8" fill="#60A5FA" fillOpacity="0.55" />
          <path d="M-20 470H90L135 425H230" stroke="url(#heroCircuitLeft)" strokeWidth="1.1" />
          <circle cx="230" cy="425" r="2.5" fill="#38BDF8" fillOpacity="0.5" />

          {/* Right luminous circuit matrix framing laptop & smartphone */}
          <path d="M840 92H1015L1060 137H1450" stroke="url(#heroCircuitRight)" strokeWidth="1.3" />
          <circle cx="840" cy="92" r="3" fill="#2563EB" fillOpacity="0.48" />
          <circle cx="1060" cy="137" r="3" fill="#06B6D4" fillOpacity="0.6" />

          <path d="M1190 500H1310L1350 460H1450" stroke="url(#heroCircuitRight)" strokeWidth="1.2" />
          <circle cx="1190" cy="500" r="2.8" fill="#38BDF8" fillOpacity="0.55" />

          {/* Abstract light-blue diagonal beam highlights */}
          <line x1="760" y1="0" x2="1080" y2="520" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.5" />
          <line x1="980" y1="0" x2="1320" y2="540" stroke="#BAE6FD" strokeOpacity="0.45" strokeWidth="1.2" />
        </svg>

        {/* Bottom Abstract Smooth Blue Technology Waves transitioning cleanly into white Trust Bar */}
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="absolute bottom-0 inset-x-0 w-full h-14 sm:h-20"
          fill="none"
        >
          <path
            d="M0 54C260 16 490 92 780 62C1050 34 1250 14 1440 46V120H0V54Z"
            fill="#DBEAFE"
            fillOpacity="0.48"
          />
          <path
            d="M0 78C290 108 570 42 890 66C1130 84 1300 68 1440 48V120H0V78Z"
            fill="#EFF6FF"
            fillOpacity="0.75"
          />
          <path
            d="M0 96C350 74 710 112 1080 86C1245 74 1365 82 1440 90V120H0V96Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 xl:gap-12 items-center">
          {/* Left Column: Brand Value Proposition, Dual CTAs & Authentic Trust Commitments */}
          <div className="lg:col-span-6 space-y-5 relative z-10">
            <div className="inline-flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-2 w-2 rounded-xs bg-[#2563EB] shadow-[0_0_8px_rgba(37,99,235,0.65)] shrink-0"
              />
              <p className="font-mono text-xs text-[#2563EB] font-semibold tracking-wider">
                {isId
                  ? 'Smart Tech Digital Indonesia · Partner Solusi Digital Bisnis'
                  : 'Smart Tech Digital Indonesia · Business Digital Solutions'}
              </p>
            </div>

            <h1 className="type-hero text-[#172554]">
              {isId ? (
                <>
                  Solusi Website &amp; Sistem Digital Profesional dari{' '}
                  <span className="bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#0284C7] bg-clip-text text-transparent">
                    Smart Tech Digital Indonesia
                  </span>
                </>
              ) : (
                <>
                  Professional Websites &amp; Digital Systems by{' '}
                  <span className="bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#0284C7] bg-clip-text text-transparent">
                    Smart Tech Digital Indonesia
                  </span>
                </>
              )}
            </h1>

            <p className="text-slate-600 text-base sm:text-[17px] leading-relaxed max-w-xl">
              {isId
                ? 'Jasa pembuatan website perusahaan, e-commerce, sistem booking, aplikasi web kustom, aplikasi mobile Android & iOS, serta digital marketing & SEO untuk pertumbuhan bisnis Anda.'
                : 'Custom website development, e-commerce platforms, booking systems, mobile applications, and SEO & digital marketing solutions tailored to accelerate your business operations.'}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3.5 pt-2">
              <a
                href="/konsultasi"
                onClick={(e) => {
                  e.preventDefault();
                  handleConsultClick();
                }}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#2563EB] via-[#2563EB] to-[#1D4ED8] hover:from-[#3B82F6] hover:via-[#2563EB] hover:to-[#1D4ED8] text-white font-semibold text-sm sm:text-base px-6 py-3 rounded-xl border border-[#60A5FA]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_24px_-6px_rgba(37,99,235,0.45)] transition-all cursor-pointer text-center"
              >
                <span>{isId ? 'Mulai Konsultasi' : 'Start Consultation'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={handleDemoScroll}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 bg-white/95 hover:bg-[#EFF6FF] text-[#172554] font-semibold text-sm sm:text-base px-6 py-3 rounded-xl border border-[#BFDBFE] hover:border-[#2563EB]/60 shadow-[0_6px_18px_-6px_rgba(23,37,84,0.12)] transition-all cursor-pointer text-center"
              >
                <span>{isId ? 'Lihat Demo Website' : 'Explore Website Demos'}</span>
                <ArrowUpRight className="w-4 h-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
              </button>
            </div>

            {/* Authentic Company Advantage Indicators (verified site commitments, zero fabricated metrics) */}
            <div className="pt-4 border-t border-[#DBEAFE] grid grid-cols-1 sm:grid-cols-3 gap-3">
              {trustHighlights.map((item) => {
                const IconComp = item.icon;
                return (
                  <div key={item.label} className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]/80 flex items-center justify-center shrink-0">
                      <IconComp className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                    </div>
                    <span className="text-xs sm:text-[13px] font-medium text-[#172554] leading-snug truncate">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Realistic 3D-Perspective Laptop + Smartphone Showcase on Glowing Blue Tech Platform */}
          <div className="lg:col-span-6 relative">
            <div className="relative mx-auto max-w-[600px] pb-8 sm:pb-12 pt-2">
              {/* Subtle Radial Ambient Halo behind Hardware */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 sm:-inset-6 rounded-full opacity-85"
                style={{
                  background:
                    'radial-gradient(ellipse at 54% 52%, rgba(37, 99, 235, 0.2) 0%, rgba(6, 182, 212, 0.14) 38%, rgba(219, 234, 254, 0.35) 60%, transparent 76%)',
                }}
              />

              {/* Subtle Glowing Blue Futuristic Platform Stage at Base */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 sm:inset-x-4 bottom-0 h-20 sm:h-24 z-0"
              >
                <svg
                  viewBox="0 0 600 110"
                  className="w-full h-full overflow-visible"
                  fill="none"
                >
                  <defs>
                    <radialGradient id="platformSurfaceGrad" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
                      <stop offset="55%" stopColor="#2563EB" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="platformRingStroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.08" />
                      <stop offset="30%" stopColor="#2563EB" stopOpacity="0.55" />
                      <stop offset="65%" stopColor="#06B6D4" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#6366F1" stopOpacity="0.1" />
                    </linearGradient>
                  </defs>
                  {/* Soft ambient pedestal glow */}
                  <ellipse cx="300" cy="68" rx="285" ry="38" fill="url(#platformSurfaceGrad)" />
                  {/* Concentric glowing holographic deck ellipses */}
                  <ellipse
                    cx="300"
                    cy="66"
                    rx="270"
                    ry="30"
                    stroke="url(#platformRingStroke)"
                    strokeWidth="1.3"
                  />
                  <ellipse
                    cx="300"
                    cy="66"
                    rx="222"
                    ry="21"
                    stroke="#38BDF8"
                    strokeOpacity="0.35"
                    strokeWidth="1"
                    strokeDasharray="6 6"
                  />
                  {/* Contact cast shadows beneath laptop & right smartphone */}
                  <ellipse cx="268" cy="60" rx="188" ry="13" fill="#0B1433" fillOpacity="0.22" />
                  <ellipse cx="478" cy="70" rx="68" ry="10" fill="#0B1433" fillOpacity="0.28" />
                  {/* Futuristic circuit nodes on platform edge */}
                  <circle cx="88" cy="72" r="2.5" fill="#38BDF8" fillOpacity="0.75" />
                  <circle cx="516" cy="62" r="2.5" fill="#2563EB" fillOpacity="0.75" />
                </svg>
              </div>

              {/* 3D Laptop Chassis Container (left/center stage, clear space on right for Smartphone) */}
              <div className="relative z-10 sm:pr-14 lg:pr-12">
                <div className="transition-transform duration-500 ease-out sm:[transform:perspective(1450px)_rotateY(-7deg)_rotateX(3deg)]">
                  {/* Anodized Dark-Slate Laptop Lid & Precision Bezel */}
                  <div className="relative rounded-t-[15px] sm:rounded-t-[18px] bg-gradient-to-b from-[#334155] via-[#0F172A] to-[#020617] p-[5px] sm:p-[8px] ring-1 ring-white/30 shadow-[0_24px_50px_-14px_rgba(11,20,51,0.45),0_8px_22px_-6px_rgba(37,99,235,0.22)]">
                    {/* Top Metallic Specular Rim */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
                    />
                    {/* Centered Laptop Webcam Housing */}
                    <div
                      aria-hidden="true"
                      className="mx-auto mb-1 sm:mb-1.5 flex items-center justify-center gap-1.5"
                    >
                      <span className="h-[3px] w-[3px] rounded-full bg-slate-600" />
                      <span className="h-[4px] w-[4px] rounded-full bg-slate-800 ring-1 ring-[#38BDF8]/30" />
                      <span className="h-[3px] w-[3px] rounded-full bg-slate-600" />
                    </div>

                    {/* Laptop Display Viewport — Authentic Smart Tech Digital Indonesia Interface */}
                    <div className="relative rounded-[9px] sm:rounded-[11px] bg-[#F8FAFC] overflow-hidden border border-slate-800/80 shadow-inner">
                      {/* Diagonal Glass Reflection Overlay */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-tr from-transparent via-white/[0.04] to-white/[0.16]"
                      />

                      {/* Mini Deep Navy Header inside Laptop Screen featuring real untouched logo */}
                      <div className="bg-gradient-to-r from-[#0B1433] via-[#172554] to-[#111D47] px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                          <div className="h-5 w-5 sm:h-6 sm:w-6 rounded-md bg-[#172554] p-0.5 flex items-center justify-center ring-1 ring-[#38BDF8]/35 shrink-0">
                            <img
                              src={brandLogoSrc}
                              alt="Smart Tech Digital Indonesia"
                              className="w-full h-full object-contain block"
                              width="24"
                              height="24"
                              onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
                            />
                          </div>
                          <span className="font-heading font-bold text-[10px] sm:text-[11px] text-white tracking-tight truncate">
                            Smart Tech Digital Indonesia
                          </span>
                        </div>

                        {/* Interactive Screen Mode Switcher inside Laptop Bar */}
                        <div className="flex items-center gap-1 p-0.5 bg-[#0B1433]/80 border border-white/10 rounded-md shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewTab('commerce')}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              previewTab === 'commerce'
                                ? 'bg-[#2563EB] text-white shadow-2xs'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            E-Commerce
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewTab('booking')}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              previewTab === 'booking'
                                ? 'bg-[#2563EB] text-white shadow-2xs'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            Booking
                          </button>
                        </div>
                      </div>

                      {/* Mini Diagonal Technology Accent Strip inside Laptop Screen */}
                      <div aria-hidden="true" className="h-[3px] w-full flex overflow-hidden bg-[#070E26]">
                        {HERO_STRIP_SEGMENTS.map((seg, idx) => (
                          <div
                            key={seg.id}
                            style={{
                              flex: `${seg.grow} 1 0%`,
                              clipPath: seg.clip,
                              marginLeft: idx > 0 ? '-5px' : undefined,
                            }}
                            className={`h-full bg-gradient-to-r ${seg.bg}`}
                          />
                        ))}
                      </div>

                      {/* Bright Futuristic Screen Body */}
                      <div className="p-3 sm:p-4 bg-gradient-to-br from-[#FFFFFF] via-[#F0F7FF] to-[#E0F7FF] space-y-3">
                        {/* URL & Live Demo Link Bar */}
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DBEAFE]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Globe className="w-3 h-3 text-[#2563EB] shrink-0" aria-hidden="true" />
                            <span className="font-mono text-[10px] text-slate-500 truncate">
                              {previewData.url}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onNavigate?.(`/demo/${previewData.demoSlug}`)}
                            className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer shrink-0"
                          >
                            <span>{previewData.demoLabel}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </button>
                        </div>

                        {/* Screen Title */}
                        <div>
                          <h2 className="font-heading font-bold text-xs sm:text-sm text-[#172554] leading-snug">
                            {previewData.title}
                          </h2>
                          <p className="text-[10px] text-slate-500">{previewData.period}</p>
                        </div>

                        {/* 3 Crisp KPI Cards in Dominant Blue Tech Styling */}
                        <div className="grid grid-cols-3 gap-2">
                          {previewData.metrics.map((m) => (
                            <div
                              key={m.label}
                              className="rounded-lg bg-white/90 border border-[#DBEAFE] px-2 sm:px-2.5 py-2 shadow-2xs min-w-0"
                            >
                              <div className="text-[9px] sm:text-[10px] text-slate-500 truncate">
                                {m.label}
                              </div>
                              <div className="font-metric font-bold text-xs sm:text-sm text-[#172554] mt-0.5 truncate">
                                {m.value}
                              </div>
                              <div className="font-mono text-[9px] text-[#2563EB] font-semibold tabular-nums truncate">
                                {m.delta}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Clean Bar Visualization */}
                        <div className="rounded-lg bg-white/85 border border-[#DBEAFE] p-2.5">
                          <div className="h-14 sm:h-16 flex items-end justify-between gap-1.5 sm:gap-2">
                            {previewData.bars.map((heightPct, idx) => (
                              <div
                                key={previewData.days[idx]}
                                className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                              >
                                <div className="w-full bg-[#EFF6FF] rounded-sm h-full flex items-end overflow-hidden">
                                  <div
                                    className={`w-full rounded-sm transition-all duration-300 ${
                                      idx === previewData.bars.length - 1
                                        ? 'bg-gradient-to-t from-[#2563EB] to-[#06B6D4]'
                                        : 'bg-[#172554]/85'
                                    }`}
                                    style={{ height: `${heightPct}%` }}
                                  />
                                </div>
                                <span className="font-mono text-[8px] sm:text-[9px] text-slate-500">
                                  {previewData.days[idx]}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Operational Activity List */}
                        <div className="space-y-1.5 pr-0 sm:pr-20">
                          {previewData.rows.map((row) => (
                            <div
                              key={row.code}
                              className="flex items-center justify-between gap-2 rounded-md bg-white/80 border border-[#E2E8F0] px-2.5 py-1.5 text-[10px] sm:text-[11px]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[9px] text-slate-400 shrink-0">
                                  {row.code}
                                </span>
                                <span className="text-[#172554] font-medium truncate">
                                  {row.item}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono font-semibold text-[#172554] tabular-nums">
                                  {row.amount}
                                </span>
                                <span className="text-[9px] text-[#2563EB] font-semibold hidden sm:inline">
                                  {row.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Precision Tapered Metallic Aluminum Lower Deck & Hinge */}
                  <div aria-hidden="true" className="relative">
                    {/* Dark hinge bar */}
                    <div className="mx-3 h-[3px] bg-gradient-to-r from-[#0F172A] via-[#334155] to-[#0F172A]" />
                    {/* Aluminum upper deck lip */}
                    <div className="relative -mx-[3%] h-3 sm:h-3.5 rounded-t-[2px] rounded-b-[10px] bg-gradient-to-b from-[#E2E8F0] via-[#F8FAFC] to-[#CBD5E1] border-t border-white shadow-[0_12px_22px_-8px_rgba(11,20,51,0.35)] flex items-start justify-center">
                      {/* Ergonomic thumb-notch indent */}
                      <div className="h-[5px] w-14 sm:w-20 rounded-b-md bg-gradient-to-b from-[#94A3B8] to-[#CBD5E1] border-x border-b border-white/60" />
                    </div>
                    {/* Brushed underside rim */}
                    <div className="mx-[2%] h-[3px] rounded-b-full bg-gradient-to-b from-[#94A3B8] to-[#475569]/80" />
                  </div>
                </div>
              </div>

              {/* 3D Modern Smartphone Showcase — Cleanly Overlapping Bottom-Right */}
              <div className="relative z-20 mx-auto mt-5 sm:mt-0 sm:mx-0 sm:absolute sm:right-0 lg:-right-2 sm:bottom-3 w-[200px] sm:w-[168px] xl:w-[186px]">
                <div className="relative transition-transform duration-500 ease-out sm:[transform:perspective(1100px)_rotateY(-11deg)_rotateX(3deg)]">
                  {/* Smartphone Titanium / Dark-Slate Frame */}
                  <div className="relative rounded-[24px] bg-gradient-to-br from-[#334155] via-[#0F172A] to-[#020617] p-[5px] ring-1 ring-white/30 shadow-[0_22px_42px_-10px_rgba(11,20,51,0.55),0_0_24px_rgba(37,99,235,0.24)]">
                    {/* Subtle side button highlights */}
                    <div
                      aria-hidden="true"
                      className="absolute -right-[2px] top-12 h-8 w-[2px] rounded-r bg-slate-400/60"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute -left-[2px] top-10 h-5 w-[2px] rounded-l bg-slate-400/50"
                    />

                    {/* Inner Phone Display */}
                    <div className="relative rounded-[19px] bg-gradient-to-b from-[#EFF6FF] via-[#FFFFFF] to-[#E0F7FF] overflow-hidden border border-slate-800/70">
                      {/* Glass glare highlight */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-tr from-transparent via-white/[0.06] to-white/[0.2]"
                      />

                      {/* Dynamic Island / Speaker Notch + Mini Deep Navy Brand Bar */}
                      <div className="bg-gradient-to-r from-[#0B1433] via-[#172554] to-[#111D47] px-2.5 pt-1.5 pb-2">
                        <div
                          aria-hidden="true"
                          className="mx-auto mb-1.5 h-2.5 w-11 rounded-full bg-[#020617] ring-1 ring-white/10 flex items-center justify-end pr-1"
                        >
                          <span className="h-1 w-1 rounded-full bg-[#2563EB]/70" />
                        </div>

                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="h-4 w-4 rounded bg-[#172554] p-[1.5px] ring-1 ring-[#38BDF8]/35 flex items-center justify-center shrink-0">
                              <img
                                src={brandLogoSrc}
                                alt="Logo Mobile Smart Tech"
                                className="w-full h-full object-contain block"
                                width="16"
                                height="16"
                                onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
                              />
                            </div>
                            <span className="font-heading font-bold text-[9px] text-white truncate">
                              Smart Tech
                            </span>
                          </div>
                          <Smartphone className="w-3 h-3 text-[#38BDF8] shrink-0" aria-hidden="true" />
                        </div>
                      </div>

                      {/* Mini Diagonal Technology Strip inside Phone */}
                      <div aria-hidden="true" className="h-[2.5px] w-full flex overflow-hidden bg-[#070E26]">
                        {HERO_STRIP_SEGMENTS.map((seg, idx) => (
                          <div
                            key={seg.id}
                            style={{
                              flex: `${seg.grow} 1 0%`,
                              clipPath: seg.clip,
                              marginLeft: idx > 0 ? '-4px' : undefined,
                            }}
                            className={`h-full bg-gradient-to-r ${seg.bg}`}
                          />
                        ))}
                      </div>

                      {/* Phone Mobile Screen Content in Dominant Blue Tech Theme */}
                      <div className="p-2.5 space-y-2">
                        <div className="rounded-lg bg-gradient-to-br from-[#2563EB] to-[#0284C7] p-2 text-white shadow-xs">
                          <div className="text-[8px] font-mono text-[#BAE6FD] uppercase tracking-wider">
                            {isId ? 'Siap Mobile' : 'Mobile Ready'}
                          </div>
                          <div className="font-heading font-bold text-[10px] leading-tight mt-0.5">
                            {previewData.mobileSubtitle}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {previewData.metrics.slice(0, 2).map((m) => (
                            <div
                              key={m.label}
                              className="rounded-md bg-white border border-[#DBEAFE] p-1.5 min-w-0"
                            >
                              <div className="text-[8px] text-slate-500 truncate">{m.label}</div>
                              <div className="font-metric font-bold text-[11px] text-[#172554] truncate">
                                {m.value}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="rounded-md bg-[#EFF6FF] border border-[#BFDBFE]/80 p-1.5 space-y-1">
                          <div className="flex items-center justify-between text-[8px] font-semibold text-[#172554]">
                            <span>Android &amp; iOS</span>
                            <span className="text-[#2563EB]">{isId ? 'Aktif' : 'Active'}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#DBEAFE] overflow-hidden">
                            <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4]" />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleConsultClick}
                          className="w-full py-1.5 rounded-md bg-[#172554] hover:bg-[#2563EB] text-white font-semibold text-[9px] transition-colors cursor-pointer flex items-center justify-center gap-1"
                        >
                          <span>{isId ? 'Konsultasi' : 'Consult'}</span>
                          <ArrowRight className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
