import React from 'react';
import { type Language } from '../../i18n';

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
      pillar: 'Website Development',
      title: 'Website Company Profile',
      desc: isId
        ? 'Hadirkan citra perusahaan yang kredibel dengan desain modern, struktur informasi jelas, dan formulir prospek terintegrasi.'
        : 'Establish brand credibility with a crisp, fast corporate site structured for qualified inbound leads.',
    },
    {
      key: 'ecommerce',
      icon: 'shopping_bag',
      pillar: 'Website Development',
      title: 'E-Commerce & Marketplace',
      desc: isId
        ? 'Platform jualan mandiri lengkap dengan manajemen katalog, varian produk, keranjang belanja, dan integrasi pembayaran.'
        : 'Independent online storefront with catalog management, variants, cart, and integrated payment checkout.',
    },
    {
      key: 'marketplace',
      icon: 'calendar_month',
      pillar: 'Website Development',
      title: 'Booking & Reservation System',
      desc: isId
        ? 'Otomatisasi pemesanan jadwal layanan, kamar, armada, atau ruang acara secara real-time tanpa bentrok.'
        : 'Real-time scheduling and booking workflows for clinics, hospitality, rentals, and service businesses.',
    },
    {
      key: 'webapp',
      icon: 'dashboard_customize',
      pillar: 'Website Development',
      title: 'Custom Web Application',
      desc: isId
        ? 'Aplikasi web kustom seperti ERP, CRM, inventaris, dan portal klien yang dibangun khusus mengikuti SOP perusahaan.'
        : 'Tailored internal systems—ERP, CRM, inventory, and client portals—engineered around your exact SOPs.',
    },
    {
      key: 'ai',
      icon: 'hub',
      pillar: 'Website Development',
      title: 'Business Digitalization',
      desc: isId
        ? 'Integrasikan alur kerja, persetujuan dokumen, dan pelaporan lintas divisi agar operasional lebih cepat dan terukur.'
        : 'Connect approval workflows, automated notifications, and unified reporting across your business teams.',
    },
    {
      key: 'maintenance',
      icon: 'campaign',
      pillar: 'Digital Marketing',
      title: 'SEO & Digital Marketing',
      desc: isId
        ? 'Pengelolaan Google Ads Management profesional, optimasi SEO, dan strategi akuisisi pelanggan terukur berbasis data.'
        : 'Professional Google Ads Management, SEO optimization, and measurable digital growth campaigns.',
    },
  ];

  return (
    <section
      id="layanan"
      className="py-16 lg:py-20 bg-white border-t border-neutral-border"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-10">
            {/* Pillar 1: Website Development */}
            <div className="rounded-2xl p-6 bg-[#F0F7FF] border border-slate-200 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3 text-[11px] font-mono">
                  <span className="font-bold text-[#2F70F2]">01 · Website Development</span>
                  <span className="text-slate-500">One-Time Project</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[#171E24] leading-snug">
                  Website Development &amp; Custom Web Solutions
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 mt-2 leading-relaxed">
                  Website company profile, e-commerce, sistem booking, admin dashboard, integrasi API, hingga aplikasi web enterprise custom.
                </p>
                <div className="mt-3 text-sm font-metric font-bold text-[#171E24]">
                  Mulai Rp2.900.000
                </div>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-slate-200/80">
                <a
                  href="/services/website-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/services/website-development');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Services</span>
                  <span className="material-symbols-outlined text-sm shrink-0" aria-hidden="true">
                    arrow_forward
                  </span>
                </a>
                <a
                  href="/pricing/website-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/website-development');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#171E24] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Pricing</span>
                </a>
              </div>
            </div>

            {/* Pillar 2: Mobile Application Development */}
            <div className="rounded-2xl p-6 bg-[#171E24] text-white border border-slate-800 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3 text-[11px] font-mono">
                  <span className="font-bold text-[#00D2D3]">02 · Mobile Application</span>
                  <span className="text-slate-400">Android &amp; iOS</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-white leading-snug">
                  Mobile Application Development
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-300 mt-2 leading-relaxed">
                  Pengembangan aplikasi Android &amp; iOS custom lengkap dengan UI/UX profesional, backend, database, admin dashboard, QA, dan publikasi store.
                </p>
                <div className="mt-3 text-sm font-metric font-bold text-[#00D2D3]">
                  Mulai Rp25.000.000
                </div>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                <a
                  href="/services/mobile-application-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/services/mobile-application-development');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Services</span>
                  <span className="material-symbols-outlined text-sm shrink-0" aria-hidden="true">
                    arrow_forward
                  </span>
                </a>
                <a
                  href="/pricing/mobile-application-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/mobile-application-development');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Pricing</span>
                </a>
              </div>
            </div>

            {/* Pillar 3: Digital Marketing */}
            <div className="rounded-2xl p-6 bg-[#E8FBFB]/70 border border-slate-200 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3 text-[11px] font-mono">
                  <span className="font-bold text-[#00AEB0]">03 · Digital Marketing</span>
                  <span className="text-slate-500">Management Fee Bulanan</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[#171E24] leading-snug">
                  Digital Marketing &amp; Advertising Solutions
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 mt-2 leading-relaxed">
                  Pengelolaan Google Ads Management (Search, Display, YouTube), SEO Management, dan strategi digital marketing — budget iklan terpisah langsung ke Google.
                </p>
                <div className="mt-3 text-sm font-metric font-bold text-[#171E24]">
                  Mulai Rp1.500.000 / bulan
                </div>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-slate-200/80">
                <a
                  href="/services/digital-marketing"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/services/digital-marketing');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Services</span>
                  <span className="material-symbols-outlined text-sm shrink-0" aria-hidden="true">
                    arrow_forward
                  </span>
                </a>
                <a
                  href="/pricing/digital-marketing"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/digital-marketing');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#171E24] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Pricing</span>
                </a>
              </div>
            </div>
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
                {service.pillar === 'Digital Marketing' && onNavigate ? (
                  <a
                    href="/services/digital-marketing"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/services/digital-marketing');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-navy group-hover:text-blue transition-colors cursor-pointer"
                  >
                    <span>{isId ? 'Lihat Detail Layanan' : 'View Service Details'}</span>
                    <span className="material-symbols-outlined text-sm shrink-0" aria-hidden="true">
                      arrow_forward
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(service.key)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-navy group-hover:text-blue transition-colors cursor-pointer"
                  >
                    <span>{isId ? 'Lihat Detail Layanan' : 'View Service Details'}</span>
                    <span className="material-symbols-outlined text-sm shrink-0" aria-hidden="true">
                      arrow_forward
                    </span>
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
