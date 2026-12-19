import React from 'react';
import { ArrowRight } from 'lucide-react';
import { type Language } from '../../i18n';
import { CircuitPattern } from './TechVisualMotifs';

interface ServicesSectionProps {
  currentLang: Language;
  onOpenDetail: (key: string) => void;
  onNavigate?: (path: string) => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({
  currentLang,
  onOpenDetail,
  onNavigate,
}) => {
  const isId = currentLang === 'id';

  const services = [
    {
      key: 'website',
      icon: 'language',
      pillar: isId ? 'Pengembangan Website' : 'Website Development',
      isMarketing: false,
      title: isId ? 'Website Company Profile' : 'Corporate & Company Profile Website',
      desc: isId
        ? 'Hadirkan citra perusahaan yang kredibel dengan desain modern, struktur informasi jelas, dan formulir prospek terintegrasi.'
        : 'Establish brand credibility with a crisp, fast corporate site structured for qualified inbound leads.',
    },
    {
      key: 'ecommerce',
      icon: 'shopping_bag',
      pillar: isId ? 'Pengembangan Website' : 'Website Development',
      isMarketing: false,
      title: isId ? 'E-Commerce & Toko Online' : 'E-Commerce & Marketplace',
      desc: isId
        ? 'Platform jualan mandiri lengkap dengan manajemen katalog, varian produk, keranjang belanja, dan integrasi pembayaran.'
        : 'Independent online storefront with catalog management, variants, cart, and integrated payment checkout.',
    },
    {
      key: 'marketplace',
      icon: 'calendar_month',
      pillar: isId ? 'Pengembangan Website' : 'Website Development',
      isMarketing: false,
      title: isId ? 'Sistem Booking & Reservasi' : 'Booking & Reservation System',
      desc: isId
        ? 'Otomatisasi pemesanan jadwal layanan, kamar, armada, atau ruang acara secara real-time tanpa bentrok.'
        : 'Real-time scheduling and booking workflows for clinics, hospitality, rentals, and service businesses.',
    },
    {
      key: 'webapp',
      icon: 'dashboard_customize',
      pillar: isId ? 'Pengembangan Website' : 'Website Development',
      isMarketing: false,
      title: isId ? 'Aplikasi Web Kustom' : 'Custom Web Application',
      desc: isId
        ? 'Aplikasi web kustom seperti ERP, CRM, inventaris, dan portal klien yang dibangun khusus mengikuti SOP perusahaan.'
        : 'Tailored internal systems—ERP, CRM, inventory, and client portals—engineered around your exact SOPs.',
    },
    {
      key: 'ai',
      icon: 'hub',
      pillar: isId ? 'Pengembangan Website' : 'Website Development',
      isMarketing: false,
      title: isId ? 'Digitalisasi Operasional Bisnis' : 'Business Digitalization',
      desc: isId
        ? 'Integrasikan alur kerja, persetujuan dokumen, dan pelaporan lintas divisi agar operasional lebih cepat dan terukur.'
        : 'Connect approval workflows, automated notifications, and unified reporting across your business teams.',
    },
    {
      key: 'maintenance',
      icon: 'campaign',
      pillar: 'Digital Marketing',
      isMarketing: true,
      title: 'SEO & Digital Marketing',
      desc: isId
        ? 'Pengelolaan Google Ads Management profesional, optimasi SEO, dan strategi akuisisi pelanggan terukur berbasis data.'
        : 'Professional Google Ads Management, SEO optimization, and measurable digital growth campaigns.',
    },
  ];

  return (
    <section
      id="layanan"
      className="relative overflow-hidden py-16 lg:py-20 bg-white border-t border-neutral-border"
    >
      <CircuitPattern variant="section" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Compact Section Header */}
        <div className="max-w-3xl mb-8">
          <p className="font-mono text-xs text-blue font-semibold tracking-wider mb-1.5">
            {isId ? 'Tiga Kompetensi Bisnis Utama' : 'Three Core Business Lines'}
          </p>
          <h2 className="type-h2 text-navy">
            {isId
              ? 'Tiga Pilar Layanan Teknologi & Pertumbuhan Digital'
              : 'Three Core Pillars for Software Engineering & Digital Growth'}
          </h2>
          <p className="text-neutral-muted text-sm sm:text-base mt-2 leading-relaxed">
            {isId
              ? 'Smart Tech Digital Indonesia menghadirkan jasa pembuatan website profesional, custom software development, pengembangan aplikasi mobile Android & iOS, serta digital marketing dan jasa SEO & Google Ads dengan struktur harga yang transparan.'
              : 'Smart Tech Digital Indonesia cleanly separates Website Development, Mobile Application Development, and Digital Marketing with dedicated specialists and transparent pricing.'}
          </p>
        </div>

        {/* Three Separated Core Pillar Cards */}
        {onNavigate && (
          <div className="mb-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Pillar 1: Website Development */}
              <div className="relative overflow-hidden rounded-2xl p-6 bg-[#F0F7FF] border border-slate-200 flex flex-col justify-between gap-5">
                <CircuitPattern variant="card-web" />
                <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-3 text-[11px] font-mono">
                  <span className="font-bold text-[#2F70F2]">
                    {isId ? '01 · Pengembangan Website' : '01 · Website Development'}
                  </span>
                  <span className="text-slate-500">
                    {isId ? 'Proyek Satu Kali' : 'One-Time Project'}
                  </span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[#171E24] leading-snug">
                  {isId
                    ? 'Pengembangan Website & Solusi Web Kustom'
                    : 'Website Development & Custom Web Solutions'}
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 mt-2 leading-relaxed">
                  {isId
                    ? 'Website company profile, e-commerce, sistem booking, dashboard admin, integrasi API, hingga aplikasi web enterprise kustom.'
                    : 'Corporate websites, e-commerce platforms, booking systems, admin dashboards, API integrations, and custom enterprise web apps.'}
                </p>
                <div className="mt-3 text-sm font-metric font-bold text-[#171E24]">
                  {isId ? 'Mulai Rp2.900.000' : 'Starting at IDR 2,900,000'}
                </div>
              </div>
              <div className="relative z-10 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-slate-200/80">
                <a
                  href="/services/website-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/services/website-development');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{isId ? 'Layanan' : 'Services'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="/pricing/website-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/website-development');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#171E24] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{isId ? 'Harga' : 'Pricing'}</span>
                </a>
              </div>
            </div>

            {/* Pillar 2: Mobile Application Development */}
            <div className="relative overflow-hidden rounded-2xl p-6 bg-[#171E24] text-white border border-slate-800 flex flex-col justify-between gap-5">
              <CircuitPattern variant="card-mobile" />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-3 text-[11px] font-mono">
                  <span className="font-bold text-[#00D2D3]">
                    {isId ? '02 · Aplikasi Mobile' : '02 · Mobile Application'}
                  </span>
                  <span className="text-slate-400">Android &amp; iOS</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-white leading-snug">
                  {isId ? 'Pengembangan Aplikasi Mobile' : 'Mobile Application Development'}
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-300 mt-2 leading-relaxed">
                  {isId
                    ? 'Pengembangan aplikasi Android & iOS kustom lengkap dengan UI/UX profesional, backend, database, dashboard admin, QA, dan publikasi store.'
                    : 'Custom Android & iOS app development complete with UI/UX design, backend APIs, database, admin dashboard, QA testing, and store publishing.'}
                </p>
                <div className="mt-3 text-sm font-metric font-bold text-[#00D2D3]">
                  {isId ? 'Mulai Rp25.000.000' : 'Starting at IDR 25,000,000'}
                </div>
              </div>
              <div className="relative z-10 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                <a
                  href="/services/mobile-application-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/services/mobile-application-development');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{isId ? 'Layanan' : 'Services'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="/pricing/mobile-application-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/mobile-application-development');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{isId ? 'Harga' : 'Pricing'}</span>
                </a>
              </div>
            </div>

            {/* Pillar 3: Digital Marketing */}
            <div className="relative overflow-hidden rounded-2xl p-6 bg-[#E8FBFB]/70 border border-slate-200 flex flex-col justify-between gap-5">
              <CircuitPattern variant="card-marketing" />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-3 text-[11px] font-mono">
                  <span className="font-bold text-[#00AEB0]">03 · Digital Marketing</span>
                  <span className="text-slate-500">
                    {isId ? 'Biaya Manajemen Bulanan' : 'Monthly Management Fee'}
                  </span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[#171E24] leading-snug">
                  {isId
                    ? 'Solusi Digital Marketing & Periklanan'
                    : 'Digital Marketing & Advertising Solutions'}
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 mt-2 leading-relaxed">
                  {isId
                    ? 'Pengelolaan Google Ads Management (Search, Display, YouTube), SEO Management, dan strategi digital marketing — anggaran iklan terpisah langsung ke Google.'
                    : 'Google Ads Management (Search, Display, YouTube), SEO management, and digital growth strategy — ad spend paid directly to Google.'}
                </p>
                <div className="mt-3 text-sm font-metric font-bold text-[#171E24]">
                  {isId ? 'Mulai Rp1.500.000 / bulan' : 'Starting at IDR 1,500,000 / month'}
                </div>
              </div>
              <div className="relative z-10 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-slate-200/80">
                <a
                  href="/services/digital-marketing"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/services/digital-marketing');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{isId ? 'Layanan' : 'Services'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="/pricing/digital-marketing"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/digital-marketing');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#171E24] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{isId ? 'Harga' : 'Pricing'}</span>
                </a>
              </div>
            </div>
            </div>
            <CircuitPattern variant="connector" />
          </div>
        )}

        {/* Clean 6-Item Solution Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((service) => (
            <div
              key={service.key}
              className="group rounded-xl p-6 bg-ice/50 hover:bg-white border border-neutral-border hover:border-blue/60 transition-all duration-200 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-lg bg-white border border-neutral-border flex items-center justify-center text-blue group-hover:bg-blue group-hover:text-white group-hover:border-blue transition-colors">
                    <span className="material-symbols-outlined text-xl" aria-hidden="true">
                      {service.icon}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-slate-500">
                    {service.pillar}
                  </span>
                </div>
                <h3 className="font-heading font-bold text-lg text-navy leading-snug">
                  {service.title}
                </h3>
                <p className="text-neutral-muted text-xs sm:text-[13px] leading-relaxed">
                  {service.desc}
                </p>
              </div>

              <div className="pt-3 border-t border-neutral-border/70">
                {service.isMarketing && onNavigate ? (
                  <a
                    href="/services/digital-marketing"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/services/digital-marketing');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-navy group-hover:text-blue transition-colors cursor-pointer"
                  >
                    <span>{isId ? 'Lihat Detail Layanan' : 'View Service Details'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(service.key)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-navy group-hover:text-blue transition-colors cursor-pointer"
                  >
                    <span>{isId ? 'Lihat Detail Layanan' : 'View Service Details'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
