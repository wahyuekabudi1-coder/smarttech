import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { type Language } from '../../i18n';
import { PageBreadcrumb } from '../common/PageBreadcrumb';
import {
  WEBSITE_DEVELOPMENT_HEADER,
  WEBSITE_DEVELOPMENT_SERVICES,
  MOBILE_APPLICATION_HEADER,
  MOBILE_APPLICATION_SERVICES,
  DIGITAL_MARKETING_HEADER,
  DIGITAL_MARKETING_SERVICES,
  WEBSITE_DEVELOPMENT_FAQ,
  MOBILE_APPLICATION_FAQ,
  DIGITAL_MARKETING_FAQ,
  SERVICE_CATEGORY_SEO_DETAILS,
  type ServiceCatalogItem,
  type ServiceLineCategory,
} from '../../data/servicesCatalog';
import {
  getLocalizedFaqs,
  getLocalizedServiceHeader,
  getLocalizedServiceSeoDetail,
  localizeServiceItem,
} from '../../data/bilingualCatalogs';
import { CircuitPattern, TechnologyWave } from './TechVisualMotifs';

export interface SelectedServicePayload {
  serviceLine:
    | 'Website Development'
    | 'Mobile Application Development'
    | 'Digital Marketing';
  serviceSubcategory: string;
  serviceInterestLabel: string;
  ctaLabel: string;
}

interface ServicesCategoryPageProps {
  category: ServiceLineCategory;
  currentLang: Language;
  onSelectService: (payload: SelectedServicePayload) => void;
  onNavigate: (path: string) => void;
}

export const ServicesCategoryPage: React.FC<ServicesCategoryPageProps> = ({
  category,
  currentLang,
  onSelectService,
  onNavigate,
}) => {
  const isId = currentLang === 'id';
  const isWebDev = category === 'website-development';
  const isMobileApp = category === 'mobile-application';
  const isDigitalMarketing = category === 'digital-marketing';

  const localizedHeader = getLocalizedServiceHeader(category, currentLang);
  const headerConfig = isWebDev
    ? { ...WEBSITE_DEVELOPMENT_HEADER, ...localizedHeader }
    : isMobileApp
      ? { ...MOBILE_APPLICATION_HEADER, ...localizedHeader }
      : { ...DIGITAL_MARKETING_HEADER, ...localizedHeader };

  const subtitleText =
    isMobileApp && 'subtitle' in localizedHeader
      ? (localizedHeader as { subtitle?: string }).subtitle
      : undefined;
  const scopeDisclaimer =
    isDigitalMarketing && 'scopeDisclaimer' in localizedHeader
      ? (localizedHeader as { scopeDisclaimer?: string }).scopeDisclaimer
      : undefined;
  const positioningHighlights =
    isMobileApp && 'positioningHighlights' in localizedHeader
      ? (localizedHeader as { positioningHighlights?: string[] }).positioningHighlights
      : undefined;

  const fallbackServices = isWebDev
    ? WEBSITE_DEVELOPMENT_SERVICES
    : isMobileApp
      ? MOBILE_APPLICATION_SERVICES
      : DIGITAL_MARKETING_SERVICES;

  const faqItems = isId
    ? isWebDev
      ? WEBSITE_DEVELOPMENT_FAQ
      : isMobileApp
        ? MOBILE_APPLICATION_FAQ
        : DIGITAL_MARKETING_FAQ
    : getLocalizedFaqs(category, currentLang);

  const seoDetail = isId
    ? SERVICE_CATEGORY_SEO_DETAILS[category]
    : getLocalizedServiceSeoDetail(category, currentLang);

  const [services, setServices] = useState<ServiceCatalogItem[]>(fallbackServices);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    setServices(fallbackServices);
    setOpenFaqIndex(0);
    let cancelled = false;
    fetch(`/api/services?category=${encodeURIComponent(category)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && payload?.success && Array.isArray(payload.data) && payload.data.length > 0) {
          setServices(payload.data);
        }
      })
      .catch(() => {
        // Keep static catalog fallback
      });
    return () => {
      cancelled = true;
    };
  }, [category, fallbackServices]);

  const visibleServices = services
    .filter((s) => s.isActive !== false)
    .map((s) => localizeServiceItem(s, currentLang));
  const serviceLineName: SelectedServicePayload['serviceLine'] = isWebDev
    ? 'Website Development'
    : isMobileApp
      ? 'Mobile Application Development'
      : 'Digital Marketing';
  const serviceLineDisplay = isWebDev
    ? isId
      ? 'Pengembangan Website'
      : 'Website Development'
    : isMobileApp
      ? isId
        ? 'Pengembangan Aplikasi Mobile'
        : 'Mobile Application Development'
      : 'Digital Marketing';

  const targetPricingRoute = isWebDev
    ? '/pricing/website-development'
    : isMobileApp
      ? '/pricing/mobile-application-development'
      : '/pricing/digital-marketing';

  return (
    <div className="bg-[#F0F7FF] text-[#171E24] min-h-screen">
      {/* Hero Banner with Distinct Visual Character per Service Line */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#2F70F2] text-white pt-24 pb-16 border-b border-white/10">
        <CircuitPattern variant="hero-dark" />
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
          <PageBreadcrumb
            variant="dark"
            className="mb-5"
            items={[
              { label: isId ? 'Beranda' : 'Home', href: '/' },
              { label: isId ? 'Layanan' : 'Services', href: '/services/website-development' },
              { label: serviceLineDisplay },
            ]}
            onNavigate={onNavigate}
          />

          {/* 3-Line Services Switcher Tabs (Crawlable Anchor Links) */}
          <div className="grid grid-cols-1 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 mb-7 w-full sm:w-auto">
            <a
              href="/services/website-development"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/services/website-development');
              }}
              aria-current={isWebDev ? 'page' : undefined}
              className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center inline-flex items-center justify-center ${
                isWebDev
                  ? 'bg-white text-[#171E24] shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              {isId ? 'Pengembangan Website' : 'Website Development'}
            </a>
            <a
              href="/services/mobile-application-development"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/services/mobile-application-development');
              }}
              aria-current={isMobileApp ? 'page' : undefined}
              className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center inline-flex items-center justify-center ${
                isMobileApp
                  ? 'bg-white text-[#171E24] shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              {isId ? 'Pengembangan Aplikasi Mobile' : 'Mobile Application Development'}
            </a>
            <a
              href="/services/digital-marketing"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/services/digital-marketing');
              }}
              aria-current={isDigitalMarketing ? 'page' : undefined}
              className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center inline-flex items-center justify-center ${
                isDigitalMarketing
                  ? 'bg-white text-[#171E24] shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              Digital Marketing
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-2 text-xs font-mono text-[#00D2D3] font-semibold tracking-wider mb-3">
                <span>{headerConfig.eyebrow}</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="text-white/80">Smart Tech Digital Indonesia</span>
              </div>
              <h1 className="type-display text-white">
                {headerConfig.title}
              </h1>
              {subtitleText && (
                <p className="font-heading font-semibold text-base sm:text-lg text-[#00D2D3] mt-2.5">
                  {subtitleText}
                </p>
              )}
              <p className="text-sm sm:text-base text-white/85 mt-3.5 leading-relaxed max-w-2xl">
                {headerConfig.description}
              </p>

              {/* Primary Hero Actions */}
              <div className="flex flex-wrap items-center gap-3 mt-6 sm:mt-7">
                <button
                  type="button"
                  onClick={() =>
                    onSelectService({
                      serviceLine: serviceLineName,
                      serviceSubcategory: isWebDev
                        ? 'Website Development'
                        : isMobileApp
                          ? 'Mobile Application Development'
                          : 'Google Ads Management',
                      serviceInterestLabel: isWebDev
                        ? 'Custom Website / Web Application'
                        : isMobileApp
                          ? 'Mobile Application Development'
                          : 'Digital Marketing',
                      ctaLabel: headerConfig.primaryCta,
                    })
                  }
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-[#2F70F2] font-semibold text-sm px-5 py-2.5 sm:py-3 rounded-xl transition-colors cursor-pointer shadow-sm text-center"
                >
                  <span>{headerConfig.primaryCta}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <a
                  href={targetPricingRoute}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(targetPricingRoute);
                  }}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/25 font-semibold text-sm px-5 py-2.5 sm:py-3 rounded-xl transition-colors cursor-pointer text-center"
                >
                  <span>
                    {isWebDev
                      ? isId
                        ? 'Harga Pengembangan Website'
                        : 'Website Development Pricing'
                      : isMobileApp
                        ? isId
                          ? 'Harga Aplikasi Mobile'
                          : 'Mobile Application Pricing'
                        : isId
                          ? 'Harga Google Ads Management'
                          : 'Google Ads Management Pricing'}
                  </span>
                </a>
              </div>
            </div>

            {/* Domain-Specific Visual Character (Bagian 11: Strict visual separation per service line) */}
            <div className="lg:col-span-5">
              {isWebDev && (
                <div className="rounded-2xl bg-[#171E24]/85 border border-white/15 p-5 shadow-2xl">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pb-3 border-b border-white/10">
                    <span>Business Web &amp; Dashboard Interface</span>
                    <span className="text-[#00D2D3]">Full-Stack Web</span>
                  </div>
                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl bg-[#0F172A] border border-white/10 p-3.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span className="font-semibold text-white">Company Portal &amp; CMS</span>
                        <span className="font-mono text-[#00D2D3]">Responsive UI</span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2">
                        <div className="rounded-lg bg-white/5 p-2 text-center">
                          <div className="text-[10px] text-slate-400">Frontend</div>
                          <div className="text-xs font-mono font-bold text-white mt-0.5">Web UI</div>
                        </div>
                        <div className="rounded-lg bg-white/5 p-2 text-center">
                          <div className="text-[10px] text-slate-400">Backend</div>
                          <div className="text-xs font-mono font-bold text-[#00D2D3] mt-0.5">REST API</div>
                        </div>
                        <div className="rounded-lg bg-white/5 p-2 text-center">
                          <div className="text-[10px] text-slate-400">Admin</div>
                          <div className="text-xs font-mono font-bold text-white mt-0.5">Dashboard</div>
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/6 border border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-200">
                      <span>E-Commerce · Booking · ERP/CRM</span>
                      <span className="font-mono text-[11px] text-[#00D2D3]">One-Time</span>
                    </div>
                  </div>
                </div>
              )}

              {isMobileApp && (
                <div className="rounded-2xl bg-[#171E24]/85 border border-white/15 p-5 shadow-2xl">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pb-3 border-b border-white/10">
                    <span>Android &amp; iOS Mobile Ecosystem</span>
                    <span className="text-[#00D2D3]">Enterprise Grade</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#0F172A] border border-white/15 p-3">
                      <div className="w-10 h-1.5 rounded-full bg-white/15 mx-auto mb-2.5" />
                      <div className="text-[10px] font-mono text-[#00D2D3]">iOS App</div>
                      <div className="text-xs font-heading font-bold text-white mt-0.5">
                        Native-Feel UI
                      </div>
                      <div className="mt-2 space-y-1.5 text-[10px] text-slate-300">
                        <div className="px-2 py-1.5 rounded-md bg-[#2F70F2]/25 text-white">
                          Auth &amp; Role Access
                        </div>
                        <div className="px-2 py-1.5 rounded-md bg-white/5">
                          App Store Ready
                        </div>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#0F172A] border border-white/15 p-3">
                      <div className="w-2.5 h-2.5 rounded-full bg-white/15 mx-auto mb-2" />
                      <div className="text-[10px] font-mono text-[#2F70F2]">Android App</div>
                      <div className="text-xs font-heading font-bold text-white mt-0.5">
                        Scalable Client
                      </div>
                      <div className="mt-2 space-y-1.5 text-[10px] text-slate-300">
                        <div className="px-2 py-1.5 rounded-md bg-[#00D2D3]/15 text-white">
                          Real-time Push
                        </div>
                        <div className="px-2 py-1.5 rounded-md bg-white/5">
                          Play Store Ready
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 rounded-xl bg-white/6 border border-white/10 px-3.5 py-2.5 flex items-center justify-between text-[11px] text-slate-200">
                    <span>Backend · Database · Admin Dashboard</span>
                    <span className="font-mono text-[#00D2D3]">QA Verified</span>
                  </div>
                </div>
              )}

              {isDigitalMarketing && (
                <div className="rounded-2xl bg-[#171E24]/85 border border-white/15 p-5 shadow-2xl">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pb-3 border-b border-white/10">
                    <span>Google Ads Campaign Analytics</span>
                    <span className="text-[#00D2D3]">Transparent Account</span>
                  </div>
                  <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-[#0F172A] border border-white/10 p-3">
                        <div className="text-[10px] font-mono text-slate-400">Channel</div>
                        <div className="text-xs font-bold text-white mt-1">Search Ads</div>
                      </div>
                      <div className="rounded-xl bg-[#0F172A] border border-white/10 p-3">
                        <div className="text-[10px] font-mono text-slate-400">Channel</div>
                        <div className="text-xs font-bold text-white mt-1">Display Ads</div>
                      </div>
                      <div className="rounded-xl bg-[#0F172A] border border-white/10 p-3">
                        <div className="text-[10px] font-mono text-slate-400">Channel</div>
                        <div className="text-xs font-bold text-white mt-1">YouTube Ads</div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/6 border border-white/10 px-3.5 py-2.5 text-[11px] text-slate-200 flex items-center justify-between gap-2">
                      <span>Management Fee Only</span>
                      <span className="font-mono text-[#00D2D3]">Ad Budget Direct to Google</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Transparent Scope Notice on Digital Marketing */}
          {scopeDisclaimer && (
            <div className="mt-8 p-4 rounded-xl bg-white/10 border border-white/15 max-w-3xl flex items-start gap-3">
              <span className="material-symbols-outlined text-[#00D2D3] text-xl shrink-0 mt-0.5" aria-hidden="true">
                verified_user
              </span>
              <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed">
                {scopeDisclaimer}
              </p>
            </div>
          )}

          {/* Corporate Software Engineering Positioning Strip for Mobile Application Development */}
          {positioningHighlights && (
            <div className="mt-8 pt-6 border-t border-white/15">
              <div className="text-[11px] font-mono font-semibold text-[#00D2D3] tracking-wider mb-3">
                {isId
                  ? 'Standar Rekayasa Aplikasi Smart Tech Digital Indonesia'
                  : 'Smart Tech Digital Indonesia Application Engineering Standards'}
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/90">
                {positioningHighlights.map((point) => (
                  <span key={point} className="inline-flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[#00D2D3] text-sm" aria-hidden="true">
                      check_circle
                    </span>
                    <span>{point}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Services Grid (8 Web Dev / 11 Mobile App / 8 Digital Marketing) */}
      <section className="py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
                {isWebDev
                  ? isId
                    ? '8 Solusi Pengembangan Web & Sistem'
                    : '8 Web & Custom System Solutions'
                  : isMobileApp
                    ? isId
                      ? '11 Kapabilitas Pengembangan Aplikasi Mobile'
                      : '11 Mobile Application Engineering Capabilities'
                    : isId
                      ? '8 Solusi Digital Marketing & Periklanan'
                      : '8 Digital Marketing & Advertising Solutions'}
              </p>
              <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
                {isWebDev
                  ? isId
                    ? 'Daftar Layanan Pengembangan Website'
                    : 'Website Development Services'
                  : isMobileApp
                    ? isId
                      ? 'Kapabilitas Pengembangan Aplikasi Mobile'
                      : 'Mobile Application Development Capabilities'
                    : isId
                      ? 'Daftar Layanan Digital Marketing'
                      : 'Digital Marketing Services'}
              </h2>
              <p className="text-slate-600 text-sm mt-2 leading-relaxed">
                {isWebDev
                  ? isId
                    ? 'Setiap layanan dirancang dengan arsitektur bersih, tampilan responsif, keamanan terukur, dan kepemilikan penuh oleh perusahaan Anda.'
                    : 'Every service is engineered with clean architecture, responsive interfaces, measurable security, and full client ownership.'
                  : isMobileApp
                    ? isId
                      ? 'Kami memposisikan pengembangan aplikasi sebagai investasi perangkat lunak jangka panjang yang mencakup desain UI/UX, backend, database, QA, hingga deployment resmi.'
                      : 'We approach mobile app development as a long-term software investment covering UI/UX design, backend, database, QA, and official store release.'
                    : isId
                      ? 'Pendekatan strategis berbasis data dengan transparansi penuh antara biaya pengelolaan bulanan dan anggaran iklan langsung ke platform iklan.'
                      : 'Data-driven strategic execution with complete transparency between monthly Management Fees and Advertising Budgets paid directly to ad platforms.'}
              </p>
            </div>
            <a
              href={targetPricingRoute}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(targetPricingRoute);
              }}
              className="w-auto max-w-full self-start md:self-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] transition-colors cursor-pointer text-center"
            >
              <span>
                {isWebDev
                  ? isId
                    ? 'Bandingkan Paket Website'
                    : 'Compare Website Packages'
                  : isMobileApp
                    ? isId
                      ? 'Lihat Paket & Harga Platform'
                      : 'View Packages & Platform Pricing'
                    : isId
                      ? 'Lihat Paket Google Ads'
                      : 'View Google Ads Packages'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>

          <div
            className={`grid grid-cols-1 md:grid-cols-2 ${
              isMobileApp ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
            } gap-5`}
          >
            {visibleServices.map((service, idx) => (
              <article
                key={service.id}
                data-service-card={service.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-[#2F70F2]/60 hover:shadow-md transition-all duration-200 p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="w-11 h-11 rounded-xl bg-[#F0F7FF] border border-slate-200/80 flex items-center justify-center text-[#2F70F2]">
                      <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                        {service.icon}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <h3 className="font-heading font-bold text-lg text-[#171E24] leading-snug">
                    {service.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 mt-2 leading-relaxed">
                    {service.description}
                  </p>

                  {/* Features / Scope */}
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <div className="text-[11px] font-mono font-semibold text-slate-500 uppercase tracking-wide mb-2">
                      {isDigitalMarketing
                        ? isId
                          ? 'Ruang Lingkup'
                          : 'Scope of Work'
                        : isId
                          ? 'Cakupan Utama'
                          : 'Key Capabilities'}
                    </div>
                    <ul className="space-y-2">
                      {service.features.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2 text-xs text-[#171E24]/85 leading-snug"
                        >
                          <span
                            className="material-symbols-outlined text-[#2F70F2] text-[15px] leading-none mt-0.5 shrink-0"
                            aria-hidden="true"
                          >
                            check
                          </span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Business Benefits */}
                  {service.benefits && service.benefits.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <div className="text-[11px] font-mono font-semibold text-[#00AEB0] uppercase tracking-wide mb-1.5">
                        {isId ? 'Manfaat Bisnis' : 'Business Benefits'}
                      </div>
                      <ul className="space-y-1.5">
                        {service.benefits.slice(0, 2).map((b) => (
                          <li key={b} className="text-[11.5px] text-slate-600 leading-snug">
                            • {b}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectService({
                        serviceLine: serviceLineName,
                        serviceSubcategory: service.title,
                        serviceInterestLabel: service.serviceInterestLabel,
                        ctaLabel: service.ctaLabel,
                      })
                    }
                    className="w-full min-h-[44px] py-2.5 px-3.5 rounded-xl bg-[#F0F7FF] hover:bg-[#2F70F2] text-[#171E24] hover:text-white border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-center"
                  >
                    <span>{service.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Masalah Bisnis yang Diselesaikan & Target Pelanggan */}
          <div className="mt-14 pt-12 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-5">
              <div>
                <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
                  {isId ? 'Solusi Nyata untuk Bisnis' : 'Practical Business Solutions'}
                </p>
                <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
                  {seoDetail.problemsHeading}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {seoDetail.problemsSolved.map((item) => (
                  <div
                    key={item.problem}
                    className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2"
                  >
                    <h3 className="font-heading font-bold text-sm text-[#171E24] leading-snug">
                      {item.problem}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.solution}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-6">
              <div>
                <p className="font-mono text-xs text-[#00AEB0] font-semibold tracking-wider mb-1.5">
                  {isId ? 'Segmen Pengguna' : 'Ideal Clients'}
                </p>
                <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#171E24] tracking-tight">
                  {seoDetail.audienceHeading}
                </h2>
                <ul className="mt-4 space-y-3">
                  {seoDetail.targetAudience.map((aud) => (
                    <li
                      key={aud}
                      className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed"
                    >
                      <span
                        className="material-symbols-outlined text-[#2F70F2] text-base shrink-0 mt-0.5"
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span>{aud}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs font-semibold">
                <a
                  href="/demos"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/demos');
                  }}
                  className="text-[#2F70F2] hover:underline inline-flex items-center gap-1"
                >
                  <span>{isId ? 'Coba Demo Interaktif' : 'Explore Interactive Demos'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <a
                  href="/portfolio"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/portfolio');
                  }}
                  className="text-[#171E24] hover:text-[#2F70F2] transition-colors"
                >
                  {isId ? 'Lihat Studi Kasus Portofolio' : 'View Portfolio Case Studies'}
                </a>
              </div>
            </div>
          </div>

          {/* Alur Pengerjaan Terstruktur */}
          <div className="mt-14 pt-12 border-t border-slate-200">
            <div className="max-w-2xl mb-7">
              <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
                {isId ? 'Metodologi Kerja' : 'Delivery Methodology'}
              </p>
              <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
                {seoDetail.workflowHeading}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {seoDetail.workflowSteps.map((wf) => (
                <div
                  key={wf.step}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2"
                >
                  <span className="font-mono text-xs font-bold text-[#2F70F2] block">
                    {wf.step}.
                  </span>
                  <h3 className="font-heading font-bold text-base text-[#171E24] leading-snug">
                    {wf.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{wf.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Pricing Cross-Link Banner */}
          <div className="relative overflow-hidden mt-14 rounded-2xl bg-[#171E24] text-white p-7 sm:p-9 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <TechnologyWave surface="dark" />
            <div className="relative z-10 max-w-2xl">
              <div className="font-mono text-xs text-[#00D2D3] font-semibold tracking-wider mb-1.5">
                {isWebDev
                  ? isId
                    ? 'TRANSPARANSI INVESTASI PROYEK WEB'
                    : 'TRANSPARENT WEB PROJECT INVESTMENT'
                  : isMobileApp
                    ? isId
                      ? 'TRANSPARANSI INVESTASI APLIKASI MOBILE'
                      : 'TRANSPARENT MOBILE APP INVESTMENT'
                    : isId
                      ? 'TRANSPARANSI BIAYA PENGELOLAAN'
                      : 'MANAGEMENT FEE TRANSPARENCY'}
              </div>
              <h2 className="font-heading font-bold text-2xl sm:text-3xl text-white tracking-tight">
                {isWebDev
                  ? isId
                    ? 'Lihat Struktur Paket Harga Pengembangan Website'
                    : 'Explore Website Development Pricing Packages'
                  : isMobileApp
                    ? isId
                      ? 'Lihat Paket & Perbandingan Harga Platform Mobile'
                      : 'Explore Mobile Platform Packages & Pricing Comparison'
                    : isId
                      ? 'Lihat Paket Harga Google Ads Management'
                      : 'Explore Google Ads Management Pricing Packages'}
              </h2>
              <p className="text-slate-300 text-sm mt-2 leading-relaxed">
                {isWebDev
                  ? isId
                    ? 'Empat pilihan paket terstruktur mulai dari Essential (Rp2.900.000) hingga Enterprise (Mulai Rp25.000.000) dengan biaya pengembangan satu kali.'
                    : 'Four structured tiers from Essential (Rp2,900,000) to Enterprise (From Rp25,000,000) with transparent one-time development fees.'
                  : isMobileApp
                    ? isId
                      ? 'Empat paket pengembangan aplikasi mobile mulai Business Starter (Rp25.000.000) hingga Enterprise Custom Solution (Mulai Rp125.000.000) lengkap dengan perbandingan Android, iOS, dan Android + iOS.'
                      : 'Four mobile application development tiers from Business Starter (Rp25,000,000) to Enterprise Custom Solution (From Rp125,000,000) with full Android, iOS, and Android + iOS comparisons.'
                    : isId
                      ? 'Empat paket pengelolaan Google Ads bulanan mulai Rp1.500.000/bulan (khusus biaya pengelolaan — anggaran iklan tidak termasuk dan dibayarkan langsung oleh klien ke Google).'
                      : 'Four monthly Google Ads management plans starting from Rp1,500,000/month (Management Fee Only — Advertising Budget Not Included, paid directly by the client to Google).'}
              </p>
            </div>
            <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
              <a
                href={targetPricingRoute}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(targetPricingRoute);
                }}
                className="w-auto max-w-full min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-sm font-semibold transition-colors cursor-pointer text-center"
              >
                <span>
                  {isWebDev
                    ? isId
                      ? 'Harga Pengembangan Website'
                      : 'Website Development Pricing'
                    : isMobileApp
                      ? isId
                        ? 'Harga Aplikasi Mobile'
                        : 'Mobile Application Pricing'
                      : isId
                        ? 'Harga Digital Marketing'
                        : 'Digital Marketing Pricing'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() =>
                  onSelectService({
                    serviceLine: serviceLineName,
                    serviceSubcategory: serviceLineName,
                    serviceInterestLabel: isWebDev
                      ? 'Custom Website / Web Application'
                      : isMobileApp
                        ? 'Mobile Application Development'
                        : 'Digital Marketing',
                    ctaLabel: headerConfig.primaryCta,
                  })
                }
                className="w-auto max-w-full min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-sm font-semibold transition-colors cursor-pointer text-center"
              >
                <span>{headerConfig.primaryCta}</span>
              </button>
            </div>
          </div>

          {/* Dedicated FAQ Section for this Service Line */}
          <div className="mt-16 pt-12 border-t border-slate-200">
            <div className="max-w-2xl mb-7">
              <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
                {isId ? 'Pertanyaan yang Sering Diajukan' : 'Frequently Asked Questions'}
              </p>
              <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
                {isWebDev
                  ? isId
                    ? 'FAQ Pengembangan Website'
                    : 'Website Development FAQ'
                  : isMobileApp
                    ? isId
                      ? 'FAQ Pengembangan Aplikasi Mobile'
                      : 'Mobile Application Development FAQ'
                    : isId
                      ? 'FAQ Digital Marketing & Google Ads'
                      : 'Digital Marketing & Google Ads FAQ'}
              </h2>
            </div>

            <div className="space-y-3 max-w-4xl">
              {faqItems.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={faq.question}
                    className="bg-white rounded-xl border border-slate-200 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/70 transition-colors"
                    >
                      <span className="font-heading font-semibold text-sm sm:text-[15px] text-[#171E24]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 transition-transform duration-200 shrink-0 ${
                          isOpen ? 'rotate-180 text-[#2F70F2]' : 'rotate-0 text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <div
                      className={
                        isOpen
                          ? 'px-5 pb-4 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100'
                          : 'hidden'
                      }
                    >
                      {faq.answer}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
