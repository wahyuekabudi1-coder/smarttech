import React, { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { type Language, useLanguage } from '../../i18n';
import { PageBreadcrumb } from '../common/PageBreadcrumb';
import { GeometricTechAccent, NetworkNodes, TechnologyWave } from './TechVisualMotifs';

interface AboutSectionProps {
  currentLang?: Language;
  onConsult?: (requestType?: string, interestContext?: string) => void;
  onNavigate?: (path: string) => void;
}

type EcosystemLayer = 'web' | 'mobile' | 'marketing';

const CORE_EXPERTISE = [
  {
    id: 'web' as const,
    index: '01',
    title: 'Website & Software Development',
    titleId: 'Pengembangan Website & Perangkat Lunak',
    description:
      'Professional websites and custom software solutions designed to improve business operations, digital presence, and customer experience.',
    descriptionId:
      'Website profesional dan perangkat lunak kustom yang dirancang untuk meningkatkan efisiensi operasional, kehadiran digital, serta pengalaman pelanggan bisnis Anda.',
    focus: [
      'Corporate Website',
      'E-Commerce',
      'Custom Web Application',
      'Business Management System',
      'Admin Dashboard',
      'API Integration',
    ],
    focusId: [
      'Website Perusahaan',
      'E-Commerce',
      'Aplikasi Web Kustom',
      'Sistem Manajemen Bisnis',
      'Dashboard Admin',
      'Integrasi API',
    ],
    ctaLabel: 'Explore Website Development',
    ctaLabelId: 'Jelajahi Pengembangan Website',
    href: '/services/website-development',
    accentColor: '#2F70F2',
  },
  {
    id: 'mobile' as const,
    index: '02',
    title: 'Mobile Application Development',
    titleId: 'Pengembangan Aplikasi Mobile',
    description:
      'Custom Android and iOS applications built to connect businesses with their customers through scalable and reliable digital experiences.',
    descriptionId:
      'Aplikasi Android dan iOS kustom yang menghubungkan bisnis dengan pelanggan melalui pengalaman digital yang andal dan mudah dikembangkan.',
    focus: [
      'Android Application',
      'iOS Application',
      'Cross-Platform Development',
      'UI/UX Design',
      'Backend & Database',
      'App Deployment',
    ],
    focusId: [
      'Aplikasi Android',
      'Aplikasi iOS',
      'Pengembangan Cross-Platform',
      'Desain UI/UX',
      'Backend & Basis Data',
      'Publikasi Aplikasi',
    ],
    ctaLabel: 'Explore Mobile Development',
    ctaLabelId: 'Jelajahi Aplikasi Mobile',
    href: '/services/mobile-application-development',
    accentColor: '#00AEB0',
  },
  {
    id: 'marketing' as const,
    index: '03',
    title: 'Digital Marketing',
    titleId: 'Digital Marketing',
    description:
      'Strategic digital marketing and advertising management designed to improve brand visibility, reach relevant audiences, and generate business opportunities.',
    descriptionId:
      'Strategi pemasaran digital dan pengelolaan iklan terstruktur untuk meningkatkan visibilitas merek, menjangkau audiens potensial, dan membuka peluang bisnis baru.',
    focus: [
      'Google Ads Management',
      'Search Advertising',
      'Display Advertising',
      'YouTube Ads',
      'SEO Strategy',
      'Campaign Optimization',
    ],
    focusId: [
      'Manajemen Google Ads',
      'Iklan Pencarian (Search Ads)',
      'Iklan Display',
      'Iklan YouTube',
      'Strategi SEO',
      'Optimasi Kampanye',
    ],
    ctaLabel: 'Explore Digital Marketing',
    ctaLabelId: 'Jelajahi Digital Marketing',
    href: '/services/digital-marketing',
    accentColor: '#2F70F2',
  },
];

const APPROACH_PRINCIPLES = [
  {
    number: '01',
    title: 'Business Understanding',
    titleId: 'Pemahaman Bisnis',
    description:
      'Memahami tujuan, kebutuhan, tantangan, dan proses bisnis klien sebelum menentukan solusi.',
    descriptionEn:
      'Understanding your business goals, challenges, and operational workflows before architecting any technical solution.',
  },
  {
    number: '02',
    title: 'Strategic Planning',
    titleId: 'Perencanaan Strategis',
    description:
      'Menyusun pendekatan dan ruang lingkup pekerjaan yang sesuai dengan kebutuhan proyek.',
    descriptionEn:
      'Structuring a clear technical roadmap and project scope aligned with your real business priorities.',
  },
  {
    number: '03',
    title: 'Quality Development',
    titleId: 'Pengembangan Berkualitas',
    description:
      'Mengutamakan kualitas desain, struktur sistem, performa, keamanan, dan pengalaman pengguna.',
    descriptionEn:
      'Prioritizing clean architecture, UI/UX craftsmanship, speed, security, and long-term maintainability.',
  },
  {
    number: '04',
    title: 'Continuous Improvement',
    titleId: 'Peningkatan Berkelanjutan',
    description:
      'Mendorong pengembangan berkelanjutan melalui evaluasi, dukungan teknis, dan peningkatan solusi sesuai kesepakatan.',
    descriptionEn:
      'Supporting sustained digital growth through ongoing evaluation, technical support, and iterative enhancements.',
  },
];

const WORKING_PROCESS = [
  {
    step: '01',
    title: 'Discovery & Consultation',
    titleId: 'Discovery & Konsultasi',
    description:
      'Menggali konteks bisnis, target pengguna, serta permasalahan utama yang ingin diselesaikan melalui teknologi.',
    descriptionEn:
      'Exploring your business context, target audience, and core operational challenges to solve through technology.',
  },
  {
    step: '02',
    title: 'Requirement Analysis',
    titleId: 'Analisis Kebutuhan',
    description:
      'Memetakan kebutuhan fungsional, alur operasional, integrasi sistem, dan batasan teknis secara rinci.',
    descriptionEn:
      'Mapping functional requirements, operational workflows, system integrations, and technical specifications in detail.',
  },
  {
    step: '03',
    title: 'Strategy & Planning',
    titleId: 'Strategi & Perencanaan',
    description:
      'Menyusun arsitektur solusi, struktur ruang lingkup pekerjaan, serta tahapan pengerjaan yang terukur.',
    descriptionEn:
      'Defining solution architecture, project deliverables, milestones, and a realistic execution plan.',
  },
  {
    step: '04',
    title: 'Design & Development',
    titleId: 'Desain & Pengembangan',
    description:
      'Merancang antarmuka profesional sekaligus mengembangkan sistem website, aplikasi mobile, atau struktur kampanye secara terstandar.',
    descriptionEn:
      'Designing intuitive interfaces while engineering websites, mobile applications, or structured digital campaigns.',
  },
  {
    step: '05',
    title: 'Testing & Quality Assurance',
    titleId: 'Pengujian & Quality Assurance',
    description:
      'Melakukan pengujian fungsional, keamanan akses, stabilitas performa, dan kesesuaian tampilan lintas perangkat.',
    descriptionEn:
      'Validating core functionality, access security, performance stability, and responsiveness across devices.',
  },
  {
    step: '06',
    title: 'Deployment & Delivery',
    titleId: 'Deployment & Serah Terima',
    description:
      'Menyiapkan lingkungan produksi, publikasi aplikasi atau peluncuran sistem, disertai dokumentasi dan serah terima terstruktur.',
    descriptionEn:
      'Preparing production environments, publishing apps or launching web systems, with structured documentation and handover.',
  },
  {
    step: '07',
    title: 'Support & Improvement',
    titleId: 'Dukungan & Pengembangan Lanjutan',
    description:
      'Memberikan pendampingan pasca-rilis, evaluasi berkala, serta pengembangan lanjutan sesuai kesepakatan layanan.',
    descriptionEn:
      'Providing post-launch support, periodic evaluations, and continuous enhancements per service agreement.',
  },
];

const WHY_CHOOSE_REASONS = [
  {
    number: '01',
    title: 'Integrated Digital Capabilities',
    titleId: 'Kapabilitas Digital Terpadu',
    description:
      'Menyatukan pengembangan website, aplikasi mobile Android & iOS, serta manajemen digital marketing dalam satu visi teknologi yang saling mendukung.',
    descriptionEn:
      'Unifying web development, Android & iOS mobile apps, and digital marketing under one cohesive technology vision.',
  },
  {
    number: '02',
    title: 'Business-Oriented Solutions',
    titleId: 'Solusi Berorientasi Bisnis',
    description:
      'Setiap arsitektur sistem dan strategi pemasaran dirancang berangkat dari kebutuhan operasional dan arah pertumbuhan bisnis klien.',
    descriptionEn:
      'Every system architecture and marketing strategy is engineered around practical operational needs and sustainable growth.',
  },
  {
    number: '03',
    title: 'Custom Development Approach',
    titleId: 'Pendekatan Pengembangan Kustom',
    description:
      'Solusi disusun sesuai alur kerja, struktur data, dan karakter masing-masing perusahaan, bukan dipaksakan ke dalam pola seragam.',
    descriptionEn:
      'Solutions are built around your company workflows, data models, and brand identity rather than rigid templates.',
  },
  {
    number: '04',
    title: 'Professional UI/UX Focus',
    titleId: 'Fokus UI/UX Profesional',
    description:
      'Memprioritaskan kejelasan navigasi, hierarki informasi, dan kenyamanan interaksi agar produk digital mudah diadopsi oleh pengguna.',
    descriptionEn:
      'Prioritizing clear navigation, strong information hierarchy, and effortless usability for rapid user adoption.',
  },
  {
    number: '05',
    title: 'Scalable Technology Solutions',
    titleId: 'Solusi Teknologi yang Skalabel',
    description:
      'Struktur kode, database, dan integrasi API disiapkan secara modular agar sistem siap berkembang mengikuti ekspansi bisnis.',
    descriptionEn:
      'Modular codebases, structured databases, and clean API integrations prepared to scale alongside your expansion.',
  },
  {
    number: '06',
    title: 'Transparent Project Scope',
    titleId: 'Ruang Lingkup Proyek Transparan',
    description:
      'Ruang lingkup pekerjaan, deliverables, batas tanggung jawab, dan komponen biaya disepakati secara terbuka sejak tahap awal.',
    descriptionEn:
      'Deliverables, responsibilities, and investment components are clearly agreed upon upfront with zero hidden terms.',
  },
  {
    number: '07',
    title: 'Dedicated Project Communication',
    titleId: 'Komunikasi Proyek yang Terarah',
    description:
      'Komunikasi proyek dilakukan secara terarah dan terdokumentasi di setiap tahap untuk menjaga keselarasan antara tim teknis dan pemangku kepentingan bisnis.',
    descriptionEn:
      'Structured, documented communication at every milestone keeps technical teams and business stakeholders aligned.',
  },
];

export const AboutSection: React.FC<AboutSectionProps> = ({
  currentLang: propLang,
  onConsult,
  onNavigate,
}) => {
  const { lang: contextLang } = useLanguage();
  const activeLang = propLang ?? contextLang;
  const isId = activeLang === 'id';
  const [activeLayer, setActiveLayer] = useState<EcosystemLayer>('web');
  const [activeProcessIndex, setActiveProcessIndex] = useState<number>(0);

  const handleNavigate = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  const handleConsultAction = (
    requestType = 'Konsultasi Proyek',
    context = 'Halaman About Us — Smart Tech Digital Indonesia'
  ) => {
    if (onConsult) {
      onConsult(requestType, context);
    } else {
      handleNavigate('/konsultasi');
    }
  };

  return (
    <div id="about" className="bg-white text-[#171E24] overflow-x-hidden">
      {/* =====================================================================
          A. HERO — WHO WE ARE
      ===================================================================== */}
      <section className="relative bg-gradient-to-br from-[#171E24] via-[#172554] to-[#2F70F2] text-white overflow-hidden">
        {/* Architectural grid lines & subtle cyan atmosphere */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #FFFFFF 1px, transparent 1px), linear-gradient(to bottom, #FFFFFF 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 w-[520px] h-[520px] rounded-full bg-[#00D2D3]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/4 w-[380px] h-[380px] rounded-full bg-[#2F70F2]/25 blur-3xl"
        />

        <GeometricTechAccent variant="dark" placement="right" />

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20 lg:pt-14 lg:pb-28">
          <PageBreadcrumb
            items={[
              { label: isId ? 'Beranda' : 'Home', href: '/' },
              { label: isId ? 'Tentang Kami' : 'About Us' },
            ]}
            onNavigate={handleNavigate}
            variant="dark"
            className="mb-8"
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left: Corporate Narrative & CTAs */}
            <div className="lg:col-span-6 space-y-6">
              <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#00D2D3]">
                {isId ? 'TENTANG SMART TECH' : 'ABOUT SMART TECH'}
              </p>
              <h1 className="type-hero text-white">
                {isId
                  ? 'Membangun Solusi Digital yang Mendorong Kemajuan Bisnis.'
                  : 'Building Digital Solutions That Move Businesses Forward.'}
              </h1>
              <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-xl">
                {isId
                  ? 'Smart Tech Digital Indonesia adalah perusahaan teknologi dan solusi digital yang berfokus membantu pertumbuhan bisnis melalui pengembangan perangkat lunak inovatif, aplikasi mobile, dan pemasaran digital yang strategis.'
                  : 'Smart Tech Digital Indonesia is a technology and digital solutions company focused on helping businesses grow through innovative software development, mobile applications, and strategic digital marketing.'}
              </p>

              {/* Unboxed corporate business line summary */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/75 pt-1">
                <span>
                  {isId ? 'Pengembangan Website & Perangkat Lunak' : 'Website & Software Development'}
                </span>
                <span aria-hidden="true" className="text-[#00D2D3]">·</span>
                <span>
                  {isId ? 'Pengembangan Aplikasi Mobile' : 'Mobile Application Development'}
                </span>
                <span aria-hidden="true" className="text-[#00D2D3]">·</span>
                <span>Digital Marketing</span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-3">
                <a
                  href="/services/website-development"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavigate('/services/website-development');
                  }}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-xl bg-white text-[#2F70F2] hover:bg-[#F0F7FF] font-semibold text-sm transition-colors duration-200 shadow-sm cursor-pointer text-center"
                >
                  <span>{isId ? 'Jelajahi Layanan Kami' : 'Explore Our Services'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="/konsultasi"
                  onClick={(e) => {
                    e.preventDefault();
                    handleConsultAction('Konsultasi Proyek', 'About Hero — Contact Our Team');
                  }}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-xl bg-transparent border border-white/40 hover:border-white hover:bg-white/10 text-white font-semibold text-sm transition-colors duration-200 cursor-pointer text-center"
                >
                  <span>{isId ? 'Hubungi Tim Kami' : 'Contact Our Team'}</span>
                </a>
              </div>
            </div>

            {/* Right: Bespoke Interactive Digital Ecosystem Composition */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl bg-[#0F172A]/75 border border-white/15 p-4 sm:p-6 shadow-2xl backdrop-blur-sm">
                {/* Interactive layer switcher */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-white/10">
                  <span className="text-xs font-medium text-white/75">
                    {isId ? 'Ekosistem Digital Smart Tech' : 'Smart Tech Digital Ecosystem'}
                  </span>
                  <div
                    role="tablist"
                    aria-label={isId ? 'Tampilan ekosistem digital' : 'Digital ecosystem views'}
                    className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-lg bg-white/10 w-full sm:w-auto"
                  >
                    {(
                      [
                        { id: 'web', label: isId ? 'Web & Sistem' : 'Web & Systems' },
                        { id: 'mobile', label: isId ? 'Aplikasi Mobile' : 'Mobile Apps' },
                        { id: 'marketing', label: isId ? 'Pertumbuhan Digital' : 'Digital Growth' },
                      ] as const
                    ).map((tab) => {
                      const isSelected = activeLayer === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => setActiveLayer(tab.id)}
                          className={`min-h-[38px] px-2 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-colors duration-200 cursor-pointer text-center leading-tight ${
                            isSelected
                              ? 'bg-white text-[#171E24]'
                              : 'text-white/75 hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Multi-device visual stage */}
                <div className="grid grid-cols-12 gap-4 items-stretch">
                  {/* Main Desktop Web & Dashboard Interface */}
                  <div
                    className={`col-span-12 sm:col-span-8 rounded-xl bg-[#171E24] border transition-all duration-200 p-4 flex flex-col justify-between ${
                      activeLayer === 'web'
                        ? 'border-[#00D2D3] ring-1 ring-[#00D2D3]/40'
                        : 'border-white/10 opacity-90'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                        <div className="flex items-center gap-1.5" aria-hidden="true">
                          <span className="w-2 h-2 rounded-full bg-white/30" />
                          <span className="w-2 h-2 rounded-full bg-white/30" />
                          <span className="w-2 h-2 rounded-full bg-white/30" />
                        </div>
                        <span className="font-mono text-[11px] text-white/60">
                          Web Platform &amp; Admin System
                        </span>
                      </div>

                      <div className="grid grid-cols-12 gap-3">
                        {/* Sidebar structure */}
                        <div className="col-span-4 space-y-2 pr-2 border-r border-white/10">
                          <div className="h-2.5 w-4/5 rounded bg-[#2F70F2]" />
                          <div className="h-2 w-full rounded bg-white/15" />
                          <div className="h-2 w-3/4 rounded bg-white/15" />
                          <div className="h-2 w-5/6 rounded bg-white/10" />
                          <div className="h-2 w-2/3 rounded bg-white/10" />
                        </div>

                        {/* Main operational workspace */}
                        <div className="col-span-8 space-y-3">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="rounded-lg bg-white/5 border border-white/10 p-2.5">
                              <span className="block text-[10px] text-white/60">
                                Operations Module
                              </span>
                              <div className="mt-2 h-1.5 w-full rounded bg-[#2F70F2]/80" />
                              <div className="mt-1.5 h-1.5 w-2/3 rounded bg-white/20" />
                            </div>
                            <div className="rounded-lg bg-white/5 border border-white/10 p-2.5">
                              <span className="block text-[10px] text-white/60">
                                API &amp; Database
                              </span>
                              <div className="mt-2 h-1.5 w-4/5 rounded bg-[#00D2D3]/80" />
                              <div className="mt-1.5 h-1.5 w-1/2 rounded bg-white/20" />
                            </div>
                          </div>

                          {/* Growth & Analytics SVG curve */}
                          <div
                            className={`rounded-lg bg-white/[0.04] border p-2.5 transition-colors duration-200 ${
                              activeLayer === 'marketing'
                                ? 'border-[#00D2D3]'
                                : 'border-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[10px] font-medium text-white/75">
                                Campaign &amp; Traffic Performance
                              </span>
                              <span className="text-[10px] font-mono text-[#00D2D3]">
                                Search · Display · SEO
                              </span>
                            </div>
                            <svg
                              viewBox="0 0 220 56"
                              className="w-full h-12"
                              role="img"
                              aria-label="Digital performance analytics illustration"
                            >
                              <defs>
                                <linearGradient id="aboutHeroCurve" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#00D2D3" stopOpacity="0.38" />
                                  <stop offset="100%" stopColor="#00D2D3" stopOpacity="0" />
                                </linearGradient>
                              </defs>
                              <path
                                d="M0 46 C 32 42, 54 34, 84 30 C 118 25, 146 18, 178 12 C 194 9, 208 6, 220 4 L 220 56 L 0 56 Z"
                                fill="url(#aboutHeroCurve)"
                              />
                              <path
                                d="M0 46 C 32 42, 54 34, 84 30 C 118 25, 146 18, 178 12 C 194 9, 208 6, 220 4"
                                fill="none"
                                stroke="#00D2D3"
                                strokeWidth="2"
                              />
                            </svg>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/65">
                      <span>Corporate Web · Custom Software</span>
                      <span className="text-[#00D2D3] font-medium">Modular Architecture</span>
                    </div>
                  </div>

                  {/* Mobile Application Frame (Android & iOS) */}
                  <div
                    className={`col-span-12 sm:col-span-4 rounded-xl bg-[#171E24] border transition-all duration-200 p-3.5 flex flex-col justify-between ${
                      activeLayer === 'mobile'
                        ? 'border-[#00D2D3] ring-1 ring-[#00D2D3]/40'
                        : 'border-white/10 opacity-90'
                    }`}
                  >
                    <div>
                      <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
                      <span className="block font-mono text-[10px] text-[#00D2D3] text-center mb-3">
                        Android &amp; iOS
                      </span>

                      <div className="space-y-2.5">
                        <div className="rounded-lg bg-gradient-to-br from-[#2F70F2] to-[#1D4ED8] p-2.5">
                          <span className="block text-[10px] font-semibold text-white">
                            Customer App
                          </span>
                          <div className="mt-2 h-1.5 w-3/4 rounded bg-white/40" />
                        </div>
                        <div className="rounded-lg bg-white/5 border border-white/10 p-2 space-y-1.5">
                          <div className="h-1.5 w-2/3 rounded bg-white/30" />
                          <div className="h-1.5 w-full rounded bg-white/15" />
                        </div>
                        <div className="rounded-lg bg-white/5 border border-white/10 p-2 space-y-1.5">
                          <div className="h-1.5 w-1/2 rounded bg-[#00D2D3]/70" />
                          <div className="h-1.5 w-4/5 rounded bg-white/15" />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-white/10 text-center text-[10px] text-white/65">
                      Push · API · Store Release
                    </div>
                  </div>
                </div>

                {/* Contextual layer note */}
                <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-white/80">
                    {activeLayer === 'web' &&
                      (isId
                        ? 'Website perusahaan, platform e-commerce, dashboard admin, dan aplikasi web kustom.'
                        : 'Corporate websites, e-commerce platforms, admin dashboards, and custom web software.')}
                    {activeLayer === 'mobile' &&
                      (isId
                        ? 'Aplikasi Android & iOS kustom yang terintegrasi dengan layanan backend skalabel.'
                        : 'Custom Android & iOS applications integrated with scalable backend services.')}
                    {activeLayer === 'marketing' &&
                      (isId
                        ? 'Manajemen Google Ads terstruktur, strategi SEO, dan optimasi kampanye berkelanjutan.'
                        : 'Structured Google Ads management, SEO strategy, and continuous campaign optimization.')}
                  </span>
                  <span className="font-mono text-[11px] text-[#00D2D3] shrink-0">
                    Smart Tech Digital Indonesia
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          B. COMPANY INTRODUCTION (Editorial 2-Column)
      ===================================================================== */}
      <section className="relative overflow-hidden py-20 lg:py-24 bg-white border-b border-slate-200/80">
        <GeometricTechAccent variant="light" placement="corners" />
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
            {/* Left Column: Corporate Narrative */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div>
                <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[#2F70F2] mb-3">
                  {isId ? 'Profil Perusahaan' : 'Company Introduction'}
                </p>
                <h2 className="font-heading font-bold text-3xl sm:text-4xl text-[#171E24] tracking-tight leading-tight text-balance">
                  {isId ? (
                    <>Teknologi, Strategi &amp; Inovasi.</>
                  ) : (
                    <>Technology, Strategy &amp; Innovation.</>
                  )}
                </h2>
              </div>

              <div className="space-y-4 text-[#475569] text-base leading-[1.75] max-w-[65ch]">
                {isId ? (
                  <>
                    <p>
                      Di Smart Tech Digital Indonesia, kami meyakini bahwa teknologi seharusnya melakukan lebih dari sekadar mendukung operasional — teknologi harus membuka peluang baru, meningkatkan efisiensi, dan mendorong pertumbuhan yang berkelanjutan.
                    </p>
                    <p>
                      Kami memadukan keahlian pengembangan teknologi, pemahaman bisnis yang praktis, dan strategi digital untuk menghadirkan solusi yang selaras dengan tujuan setiap klien.
                    </p>
                    <p>
                      Mulai dari website profesional dan aplikasi bisnis kustom hingga platform mobile dan periklanan digital, kami mendampingi perusahaan menjalani transformasi digital dengan percaya diri.
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      At Smart Tech Digital Indonesia, we believe technology should do more than simply support a business — it should create opportunities, improve efficiency, and drive sustainable growth.
                    </p>
                    <p>
                      We combine technology development, practical business understanding, and digital strategy to deliver solutions aligned with each client&apos;s goals.
                    </p>
                    <p>
                      From professional websites and custom business applications to mobile platforms and digital advertising, we help businesses navigate their digital transformation with confidence.
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Right Column: Corporate Technology Interface & Ecosystem Visual */}
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl bg-[#F0F7FF] border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div>
                    <span className="block font-heading font-bold text-sm text-[#171E24]">
                      {isId ? 'Mitra Teknologi Bisnis Terpadu' : 'Integrated Business Technology Partner'}
                    </span>
                    <span className="block text-xs text-slate-500 mt-0.5">
                      Smart Tech Digital Indonesia
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#2F70F2] font-semibold">
                    {isId ? 'Eksekusi Menyeluruh' : 'End-to-End Delivery'}
                  </span>
                </div>

                {/* Structured Architecture Map (Clean layered software interface) */}
                <div className="space-y-3">
                  <div className="rounded-xl bg-white border border-slate-200/90 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#F0F7FF] text-[#2F70F2] flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-lg" aria-hidden="true">
                            language
                          </span>
                        </div>
                        <div>
                          <span className="block text-sm font-semibold text-[#171E24]">
                            {isId ? 'Sistem Web & Perangkat Lunak Kustom' : 'Web & Custom Software Systems'}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {isId
                              ? 'Website perusahaan, sistem operasional, dashboard & integrasi API'
                              : 'Corporate presence, operational systems, dashboards & API integration'}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-400 shrink-0">01</span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200/90 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#E8FBFB] text-[#008E90] flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-lg" aria-hidden="true">
                            smartphone
                          </span>
                        </div>
                        <div>
                          <span className="block text-sm font-semibold text-[#171E24]">
                            {isId ? 'Aplikasi Mobile (Android & iOS)' : 'Mobile Applications (Android & iOS)'}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {isId
                              ? 'Aplikasi pelanggan & operasional terhubung ke backend terdedikasi'
                              : 'Scalable customer & enterprise apps connected to dedicated backends'}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-400 shrink-0">02</span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200/90 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#F0F7FF] text-[#2F70F2] flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-lg" aria-hidden="true">
                            campaign
                          </span>
                        </div>
                        <div>
                          <span className="block text-sm font-semibold text-[#171E24]">
                            {isId ? 'Digital Marketing & Manajemen Iklan' : 'Digital Marketing & Advertising Management'}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {isId
                              ? 'Pengelolaan Google Ads, visibilitas pencarian & akuisisi audiens'
                              : 'Google Ads management, search visibility & audience acquisition'}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-400 shrink-0">03</span>
                    </div>
                  </div>
                </div>

                {/* Verified official studio collaboration context (no fabricated metrics) */}
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="font-medium text-[#171E24]">
                    {isId ? 'Malang, Jawa Timur, Indonesia' : 'Malang, East Java, Indonesia'}
                  </span>
                  <span>
                    {isId
                      ? 'Kolaborasi Online & Strategis di Seluruh Indonesia'
                      : 'Online & Strategic Business Collaboration Nationwide'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          C. OUR CORE EXPERTISE — WHAT WE DO
      ===================================================================== */}
      <section id="about-expertise" className="py-20 lg:py-24 bg-[#F0F7FF] border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12 lg:mb-14">
            <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[#2F70F2] mb-3">
              {isId ? 'Kompetensi Utama Kami' : 'Our Core Expertise'}
            </p>
            <h2 className="font-heading font-bold text-3xl sm:text-4xl text-[#171E24] tracking-tight text-balance">
              {isId ? 'Apa yang Kami Kerjakan' : 'What We Do'}
            </h2>
            <p className="mt-3 text-base text-[#475569] leading-relaxed">
              {isId
                ? 'Tiga lini kompetensi inti yang saling melengkapi untuk membantu perusahaan membangun fondasi digital, memperluas jangkauan pelanggan, dan meningkatkan efektivitas operasional.'
                : 'Three complementary core practice areas built to strengthen your digital foundation, expand customer reach, and elevate operational efficiency.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-7">
            {CORE_EXPERTISE.map((pillar) => (
              <article
                key={pillar.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-7 flex flex-col justify-between transition-all duration-200 hover:border-[#2F70F2]/50 hover:shadow-md"
              >
                <div>
                  {/* Domain Visual Header Strip */}
                  <div className="flex items-center justify-between pb-5 mb-6 border-b border-slate-100">
                    <span className="font-mono text-sm font-bold text-[#2F70F2] tabular-nums">
                      {pillar.index}.
                    </span>
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        pillar.id === 'mobile'
                          ? 'bg-[#E8FBFB] text-[#008E90]'
                          : 'bg-[#F0F7FF] text-[#2F70F2]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-xl" aria-hidden="true">
                        {pillar.id === 'web'
                          ? 'devices'
                          : pillar.id === 'mobile'
                            ? 'smartphone'
                            : 'monitoring'}
                      </span>
                    </div>
                  </div>

                  <h3 className="font-heading font-bold text-xl text-[#171E24] tracking-tight leading-snug">
                    {isId ? pillar.titleId : pillar.title}
                  </h3>
                  <p className="mt-3 text-sm text-[#475569] leading-relaxed">
                    {isId ? pillar.descriptionId : pillar.description}
                  </p>

                  {/* Capability Focus List */}
                  <div className="mt-6 pt-5 border-t border-slate-100">
                    <span className="block text-xs font-semibold text-[#171E24] mb-3">
                      {isId ? 'Kapabilitas Utama' : 'Key Capabilities'}
                    </span>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                      {(isId ? pillar.focusId : pillar.focus).map((item) => (
                        <li
                          key={item}
                          className="flex items-center gap-2.5 text-sm text-slate-700"
                        >
                          <span
                            aria-hidden="true"
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: pillar.accentColor }}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-8 pt-5 border-t border-slate-100">
                  <a
                    href={pillar.href}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavigate(pillar.href);
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#F0F7FF] hover:bg-[#2F70F2] text-[#2F70F2] hover:text-white font-semibold text-sm transition-colors duration-200 cursor-pointer text-left"
                  >
                    <span>{isId ? pillar.ctaLabelId : pillar.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          D. OUR APPROACH — HOW WE CREATE VALUE
      ===================================================================== */}
      <section className="relative overflow-hidden py-20 lg:py-24 bg-white border-b border-slate-200/80">
        <GeometricTechAccent variant="light" placement="right" />
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left Intro */}
            <div className="lg:col-span-4 space-y-4">
              <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[#2F70F2]">
                {isId ? 'Pendekatan Kami' : 'Our Approach'}
              </p>
              <h2 className="font-heading font-bold text-3xl sm:text-4xl text-[#171E24] tracking-tight leading-tight text-balance">
                {isId ? 'Bagaimana Kami Menciptakan Nilai' : 'How We Create Value'}
              </h2>
              <p className="text-base text-[#475569] leading-relaxed">
                {isId
                  ? 'Kami menangani setiap proyek dengan fokus memahami kebutuhan bisnis, memilih teknologi yang tepat, serta menghadirkan solusi yang memberikan nilai nyata.'
                  : 'We approach every project with a focus on understanding business needs, selecting the right technology, and delivering solutions that create measurable value.'}
              </p>
            </div>

            {/* Right 2x2 Editorial Grid */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8">
              {APPROACH_PRINCIPLES.map((principle) => (
                <div
                  key={principle.number}
                  className="pt-6 border-t border-slate-200 space-y-2.5"
                >
                  <span className="font-mono text-xs font-bold text-[#2F70F2] tabular-nums block">
                    {principle.number}.
                  </span>
                  <h3 className="font-heading font-bold text-lg text-[#171E24] tracking-tight">
                    {isId ? principle.titleId : principle.title}
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    {isId ? principle.description : principle.descriptionEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          E. OUR WORKING PROCESS — FROM IDEAS TO DIGITAL SOLUTIONS
      ===================================================================== */}
      <section className="py-20 lg:py-24 bg-[#E8FBFB]/55 border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[#008E90] mb-3">
                {isId ? 'Alur Kerja Kami' : 'Our Working Process'}
              </p>
              <h2 className="font-heading font-bold text-3xl sm:text-4xl text-[#171E24] tracking-tight text-balance">
                {isId ? 'Dari Ide Menjadi Solusi Digital' : 'From Ideas to Digital Solutions'}
              </h2>
              <p className="mt-3 text-base text-[#475569] leading-relaxed">
                {isId
                  ? 'Tahapan kerja yang terstruktur dari eksplorasi kebutuhan hingga dukungan pasca-rilis, dengan penjadwalan yang ditetapkan secara realistis sesuai kompleksitas masing-masing proyek.'
                  : 'A structured workflow from initial discovery to post-launch support, scheduled realistically based on each project complexity.'}
              </p>
            </div>
            <p className="text-xs font-mono text-slate-600 tabular-nums shrink-0">
              {isId ? '7 Tahapan Eksekusi Terstruktur' : '7 Structured Execution Stages'}
            </p>
          </div>

          {/* Interactive Timeline Step Bar (Desktop) */}
          <div className="hidden lg:grid grid-cols-7 gap-3 mb-6">
            {WORKING_PROCESS.map((stage, idx) => {
              const isActive = activeProcessIndex === idx;
              return (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => setActiveProcessIndex(idx)}
                  className={`text-left p-3.5 rounded-xl border transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-[#171E24] border-[#171E24] text-white shadow-sm'
                      : 'bg-white border-slate-200/90 text-[#171E24] hover:border-[#2F70F2]/50'
                  }`}
                >
                  <span
                    className={`font-mono text-xs font-bold tabular-nums block mb-1.5 ${
                      isActive ? 'text-[#00D2D3]' : 'text-[#2F70F2]'
                    }`}
                  >
                    {stage.step}
                  </span>
                  <span className="font-heading font-semibold text-xs leading-snug block">
                    {isId ? stage.titleId : stage.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Stage Focus Readout (Desktop) */}
          <div className="hidden lg:flex items-center justify-between gap-8 rounded-2xl bg-white border border-slate-200/90 px-7 py-5 mb-8">
            <div className="flex items-start gap-5">
              <span className="font-mono text-2xl font-bold text-[#2F70F2] tabular-nums leading-none mt-0.5">
                {WORKING_PROCESS[activeProcessIndex].step}
              </span>
              <div>
                <h3 className="font-heading font-bold text-lg text-[#171E24]">
                  {isId
                    ? WORKING_PROCESS[activeProcessIndex].titleId
                    : WORKING_PROCESS[activeProcessIndex].title}
                </h3>
                <p className="text-sm text-[#475569] mt-1 leading-relaxed max-w-3xl">
                  {isId
                    ? WORKING_PROCESS[activeProcessIndex].description
                    : WORKING_PROCESS[activeProcessIndex].descriptionEn}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label={isId ? 'Tahap proses sebelumnya' : 'Previous process stage'}
                onClick={() =>
                  setActiveProcessIndex((prev) =>
                    prev === 0 ? WORKING_PROCESS.length - 1 : prev - 1
                  )
                }
                className="w-10 h-10 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-[#171E24] hover:text-[#2F70F2] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={isId ? 'Tahap proses berikutnya' : 'Next process stage'}
                onClick={() =>
                  setActiveProcessIndex((prev) =>
                    prev === WORKING_PROCESS.length - 1 ? 0 : prev + 1
                  )
                }
                className="w-10 h-10 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-[#171E24] hover:text-[#2F70F2] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Complete Accessible 7-Step Vertical Flow (Always visible on Mobile/Tablet & overview grid on Desktop) */}
          <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-4">
            {WORKING_PROCESS.map((stage, idx) => (
              <li
                key={stage.step}
                onClick={() => setActiveProcessIndex(idx)}
                className={`rounded-xl bg-white border p-5 transition-colors duration-200 cursor-pointer ${
                  activeProcessIndex === idx
                    ? 'border-[#2F70F2]'
                    : 'border-slate-200/80 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs font-bold text-[#2F70F2] tabular-nums">
                    {isId ? `Tahap ${stage.step}` : `Stage ${stage.step}`}
                  </span>
                </div>
                <h3 className="font-heading font-bold text-sm text-[#171E24] leading-snug">
                  {isId ? stage.titleId : stage.title}
                </h3>
                <p className="mt-2 text-xs text-[#475569] leading-relaxed">
                  {isId ? stage.description : stage.descriptionEn}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* =====================================================================
          F. WHY CHOOSE SMART TECH
      ===================================================================== */}
      <section className="relative overflow-hidden py-20 lg:py-24 bg-white border-b border-slate-200/80">
        <NetworkNodes variant="editorial" />
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Editorial Column */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
              <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[#2F70F2]">
                {isId ? 'Mengapa Memilih Smart Tech' : 'Why Choose Smart Tech'}
              </p>
              <h2 className="font-heading font-bold text-3xl sm:text-4xl text-[#171E24] tracking-tight leading-tight text-balance">
                {isId ? 'Mengapa Bisnis Memilih Smart Tech' : 'Why Businesses Choose Smart Tech'}
              </h2>
              <p className="text-base text-[#475569] leading-relaxed">
                {isId
                  ? 'Kepercayaan klien dibangun melalui kejelasan ruang lingkup, standar rekayasa yang bertanggung jawab, dan keselarasan solusi dengan tujuan bisnis nyata.'
                  : 'Client trust is built on transparent scope, disciplined engineering standards, and digital solutions aligned with real business goals.'}
              </p>

              <div className="pt-4 border-t border-slate-200 space-y-2 text-sm text-slate-600">
                <p className="font-semibold text-[#171E24]">Smart Tech Digital Indonesia</p>
                <p>
                  {isId
                    ? 'Berkedudukan di Malang, Jawa Timur, melayani kolaborasi proyek secara online maupun pertemuan strategis bagi bisnis di seluruh Indonesia.'
                    : 'Headquartered in Malang, East Java, supporting remote collaboration and strategic engagements for businesses across Indonesia and beyond.'}
                </p>
                <a
                  href="mailto:info@smarttechindo.com"
                  className="inline-flex items-center gap-2 text-[#2F70F2] hover:underline font-medium pt-1"
                >
                  <span className="material-symbols-outlined text-base" aria-hidden="true">
                    mail
                  </span>
                  <span>info@smarttechindo.com</span>
                </a>
              </div>
            </div>

            {/* Right Clean Hairline-Divided 7-Reason List */}
            <div className="lg:col-span-7 divide-y divide-slate-200 border-t border-b border-slate-200">
              {WHY_CHOOSE_REASONS.map((reason) => (
                <div
                  key={reason.number}
                  className="py-5 sm:py-6 grid grid-cols-12 gap-4 items-start"
                >
                  <span className="col-span-2 sm:col-span-1 font-mono text-xs font-bold text-[#2F70F2] tabular-nums pt-1">
                    {reason.number}
                  </span>
                  <div className="col-span-10 sm:col-span-11 space-y-1.5">
                    <h3 className="font-heading font-bold text-base sm:text-lg text-[#171E24]">
                      {isId ? reason.titleId : reason.title}
                    </h3>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {isId ? reason.description : reason.descriptionEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          G. OUR COMMITMENT & FINAL CTA
      ===================================================================== */}
      <section className="py-20 lg:py-24 bg-[#F0F7FF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-3xl bg-gradient-to-br from-[#171E24] via-[#172554] to-[#1E3A8A] text-white p-8 sm:p-12 lg:p-16 overflow-hidden shadow-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#00D2D3]/15 blur-3xl"
            />
            <TechnologyWave surface="dark" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
              {/* Left: Commitment Statement */}
              <div className="lg:col-span-7 space-y-6">
                <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#00D2D3]">
                  {isId ? 'Komitmen Kami' : 'Our Commitment'}
                </p>
                <h2 className="font-heading font-bold text-3xl sm:text-4xl text-white tracking-tight leading-tight text-balance">
                  {isId
                    ? 'Berkomitmen Membangun Pengalaman Digital yang Lebih Baik.'
                    : 'Committed to Building Better Digital Experiences.'}
                </h2>
                <div className="space-y-4 text-sm sm:text-base text-white/85 leading-relaxed max-w-2xl">
                  {isId ? (
                    <>
                      <p>
                        Komitmen kami adalah menghadirkan solusi digital yang dirancang dengan matang, dikembangkan secara teliti, dan selaras dengan kebutuhan setiap bisnis yang bermitra bersama kami.
                      </p>
                      <p>
                        Kami menjunjung komunikasi yang jelas, eksekusi yang bertanggung jawab, serta hubungan kemitraan bisnis jangka panjang.
                      </p>
                      <p>
                        Di Smart Tech Digital Indonesia, setiap proyek adalah peluang untuk menciptakan kemajuan digital yang bermakna.
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        Our commitment is to deliver digital solutions that are thoughtfully designed, carefully developed, and aligned with the needs of every business we work with.
                      </p>
                      <p>
                        We value clear communication, responsible execution, and long-term business relationships.
                      </p>
                      <p>
                        At Smart Tech Digital Indonesia, every project is an opportunity to create meaningful digital progress.
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Right: Closing CTA Box */}
              <div className="lg:col-span-5 rounded-2xl bg-white/[0.07] border border-white/15 p-6 sm:p-8 space-y-5 backdrop-blur-sm">
                <div>
                  <span className="font-mono text-xs text-[#00D2D3] font-semibold block mb-2">
                    {isId ? 'Mulai Diskusi' : 'Start a Conversation'}
                  </span>
                  <h3 className="font-heading font-bold text-xl sm:text-2xl text-white tracking-tight">
                    {isId ? (
                      <>Mari Membangun Solusi Hebat Bersama.</>
                    ) : (
                      <>Let&apos;s Build Something Great Together.</>
                    )}
                  </h3>
                  <p className="text-xs sm:text-sm text-white/75 mt-2 leading-relaxed">
                    {isId
                      ? 'Diskusikan rencana pengembangan website, aplikasi mobile Android & iOS, atau strategi digital marketing perusahaan Anda bersama tim kami.'
                      : 'Discuss your website development, Android & iOS mobile app, or digital marketing plans with our team.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="/konsultasi"
                    onClick={(e) => {
                      e.preventDefault();
                      handleConsultAction(
                        'Konsultasi Proyek',
                        'About Commitment — Discuss Your Project'
                      );
                    }}
                    className="w-auto max-w-full min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#F0F7FF] text-[#2F70F2] font-semibold text-sm transition-colors duration-200 cursor-pointer text-center"
                  >
                    <span>{isId ? 'Diskusikan Proyek Anda' : 'Discuss Your Project'}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                  <a
                    href="/konsultasi"
                    onClick={(e) => {
                      e.preventDefault();
                      handleConsultAction('Informasi Layanan', 'About Commitment — Contact Us');
                    }}
                    className="w-auto max-w-full min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-transparent border border-white/35 hover:border-white hover:bg-white/10 text-white font-semibold text-sm transition-colors duration-200 cursor-pointer text-center"
                  >
                    <span>{isId ? 'Hubungi Kami' : 'Contact Us'}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
