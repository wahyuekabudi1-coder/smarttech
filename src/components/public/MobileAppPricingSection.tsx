import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { type Language } from '../../i18n';
import {
  MOBILE_APP_PACKAGES,
  MOBILE_APP_PLATFORM_NOTE,
  MOBILE_APP_PROCESS_STEPS,
  MOBILE_APP_OPTIONAL_SERVICES,
  MOBILE_APP_OPTIONAL_SERVICES_NOTE,
  MOBILE_APP_THIRD_PARTY_COSTS,
  type MobileAppPackageConfig,
  type MobileAppTierId,
  type MobilePlatformOption,
} from '../../data/pricingPackages';
import { MOBILE_APPLICATION_FAQ } from '../../data/servicesCatalog';
import { PageBreadcrumb } from '../common/PageBreadcrumb';
import {
  getLocalizedFaqs,
  getLocalizedMobileNotes,
  getLocalizedMobileOptionalServices,
  getLocalizedMobileProcessSteps,
  getLocalizedMobileThirdPartyCosts,
  localizeMobilePackage,
} from '../../data/bilingualCatalogs';
import { MinimalDigitalLines } from './TechVisualMotifs';

export interface SelectedMobileAppPayload {
  packageId: MobileAppTierId | 'custom';
  packageName: string;
  selectedPlatform: MobilePlatformOption;
  priceDisplay: string;
  startingPrice?: number | null;
  budgetOption?: string;
  requestType: 'Minta Penawaran Harga' | 'Konsultasi Proyek';
  isEnterprise?: boolean;
  ctaLabel: string;
}

interface MobileAppPricingSectionProps {
  currentLang: Language;
  onSelectPackage: (selection: SelectedMobileAppPayload) => void;
  onNavigate?: (path: string) => void;
  asPage?: boolean;
}

const PLATFORM_OPTIONS: MobilePlatformOption[] = ['Android', 'iOS', 'Android + iOS'];

export const MobileAppPricingSection: React.FC<MobileAppPricingSectionProps> = ({
  currentLang,
  onSelectPackage,
  onNavigate,
  asPage = false,
}) => {
  const isId = currentLang === 'id';
  const [packages, setPackages] = useState<MobileAppPackageConfig[]>(MOBILE_APP_PACKAGES);
  const [selectedPlatforms, setSelectedPlatforms] = useState<
    Record<MobileAppTierId, MobilePlatformOption>
  >({
    'mobile-starter': 'Android',
    'mobile-professional': 'Android + iOS',
    'mobile-enterprise-pro': 'Android + iOS',
    'mobile-enterprise-custom': 'Android + iOS',
  });
  const [activeMobileIndex, setActiveMobileIndex] = useState<number>(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/pricing/mobile-application')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && payload?.success && Array.isArray(payload.data) && payload.data.length > 0) {
          const liveList = payload.data as MobileAppPackageConfig[];
          setPackages(liveList);
          setSelectedPlatforms((prev) => {
            const next = { ...prev };
            for (const p of liveList) {
              next[p.id] = p.defaultPlatform;
            }
            return next;
          });
        }
      })
      .catch(() => {
        // Fallback to static MOBILE_APP_PACKAGES
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visiblePackages = packages
    .filter((p) => p.isActive !== false)
    .map((p) => localizeMobilePackage(p, currentLang));
  const processSteps = isId
    ? MOBILE_APP_PROCESS_STEPS
    : getLocalizedMobileProcessSteps(currentLang);
  const optionalServices = isId
    ? MOBILE_APP_OPTIONAL_SERVICES
    : getLocalizedMobileOptionalServices(currentLang);
  const thirdPartyCosts = isId
    ? getLocalizedMobileThirdPartyCosts('id')
    : { ...MOBILE_APP_THIRD_PARTY_COSTS, ...getLocalizedMobileThirdPartyCosts('en') };
  const notes = isId
    ? {
        platformNote: getLocalizedMobileNotes('id').platformNote,
        optionalServicesNote: MOBILE_APP_OPTIONAL_SERVICES_NOTE,
      }
    : {
        platformNote: MOBILE_APP_PLATFORM_NOTE,
        optionalServicesNote: getLocalizedMobileNotes('en').optionalServicesNote,
      };
  const faqItems = isId
    ? MOBILE_APPLICATION_FAQ
    : getLocalizedFaqs('mobile-application', currentLang);

  const getActivePlatform = (pkg: MobileAppPackageConfig): MobilePlatformOption =>
    selectedPlatforms[pkg.id] || pkg.defaultPlatform;

  const handleSelectPlatformForPackage = (
    pkgId: MobileAppTierId,
    platform: MobilePlatformOption
  ) => {
    setSelectedPlatforms((prev) => ({ ...prev, [pkgId]: platform }));
  };

  const getPlatformPriceEntry = (
    pkg: MobileAppPackageConfig,
    platform: MobilePlatformOption
  ) => {
    return pkg.platformPrices?.[platform] || {
      price: pkg.startingPrice,
      display: pkg.priceDisplay,
    };
  };

  const emitSelection = (pkg: MobileAppPackageConfig, platformOverride?: MobilePlatformOption) => {
    const platform = platformOverride || getActivePlatform(pkg);
    const entry = getPlatformPriceEntry(pkg, platform);
    const isEnterpriseCustom = pkg.id === 'mobile-enterprise-custom';
    const budgetOpt =
      entry.price && entry.price >= 100_000_000
        ? 'Di atas Rp100 juta'
        : entry.price && entry.price >= 50_000_000
          ? 'Rp50–100 juta'
          : pkg.budgetOption;

    onSelectPackage({
      packageId: pkg.id,
      packageName: pkg.name,
      selectedPlatform: platform,
      priceDisplay: entry.display,
      startingPrice: entry.price,
      budgetOption: budgetOpt,
      requestType: isEnterpriseCustom ? 'Minta Penawaran Harga' : pkg.requestType,
      isEnterprise: isEnterpriseCustom || pkg.id === 'mobile-enterprise-pro',
      ctaLabel: pkg.ctaLabel,
    });
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const cards = el.querySelectorAll<HTMLElement>('[data-mobile-pricing-card]');
    if (!cards.length) return;

    const viewportCenter = el.scrollLeft + el.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Number.POSITIVE_INFINITY;

    cards.forEach((card, idx) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const dist = Math.abs(viewportCenter - cardCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    if (closestIdx !== activeMobileIndex) {
      setActiveMobileIndex(closestIdx);
    }
  };

  const scrollToMobileCard = (index: number) => {
    const clamped = Math.max(0, Math.min(visiblePackages.length - 1, index));
    setActiveMobileIndex(clamped);
    const el = carouselRef.current;
    if (!el) return;
    const targetCard = el.querySelectorAll<HTMLElement>('[data-mobile-pricing-card]')[clamped];
    if (targetCard) {
      el.scrollTo({
        left: Math.max(0, targetCard.offsetLeft - 16),
        behavior: 'smooth',
      });
    }
  };

  const HeadingTag = asPage ? 'h1' : 'h2';

  return (
    <div id="harga-mobile-application" className="bg-[#F0F7FF] text-[#171E24] overflow-x-clip">
      {/* ====================================================================
          HERO & VALUE PROPOSITION WITH SMARTPHONE + BACKEND VISUAL CHARACTER
      ==================================================================== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#2F70F2] text-white pt-12 pb-16 border-b border-white/10">
        <MinimalDigitalLines variant="dark" />
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
          {asPage && (
            <PageBreadcrumb
              items={[
                { label: isId ? 'Beranda' : 'Home', href: '/' },
                { label: isId ? 'Harga' : 'Pricing', href: '/pricing/website-development' },
                {
                  label: isId
                    ? 'Harga Pengembangan Aplikasi Mobile'
                    : 'Mobile Application Development Pricing',
                },
              ]}
              onNavigate={onNavigate}
              variant="dark"
              className="mb-5"
            />
          )}

          {/* 3-Line Pricing Switcher */}
          {onNavigate && (
            <div className="flex justify-center lg:justify-start mb-8">
              <div className="grid grid-cols-1 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 w-full sm:w-auto">
                <a
                  href="/pricing/website-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/website-development');
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold text-white/85 hover:text-white transition-colors cursor-pointer text-center inline-flex items-center justify-center"
                >
                  {isId ? 'Harga Pengembangan Website' : 'Website Development Pricing'}
                </a>
                <a
                  href="/pricing/mobile-application-development"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/mobile-application-development');
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-white text-[#171E24] shadow-xs transition-colors cursor-pointer text-center inline-flex items-center justify-center"
                >
                  {isId ? 'Harga Pengembangan Aplikasi Mobile' : 'Mobile Application Development Pricing'}
                </a>
                <a
                  href="/pricing/digital-marketing"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing/digital-marketing');
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold text-white/85 hover:text-white transition-colors cursor-pointer text-center inline-flex items-center justify-center"
                >
                  {isId ? 'Harga Digital Marketing' : 'Digital Marketing Pricing'}
                </a>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-2 text-xs font-mono text-[#00D2D3] font-semibold tracking-wider mb-3">
                <span>
                  {isId
                    ? 'Harga Pengembangan Aplikasi Mobile'
                    : 'Mobile Application Development Pricing'}
                </span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="text-white/80">Smart Tech Digital Indonesia</span>
              </div>
              <HeadingTag className="type-display text-white">
                {isId
                  ? 'Harga Pengembangan Aplikasi Mobile'
                  : 'Mobile Application Development Pricing'}
              </HeadingTag>
              <p className="font-heading font-semibold text-base sm:text-lg text-[#00D2D3] mt-2.5">
                {isId
                  ? 'Solusi Aplikasi Mobile Profesional untuk Bisnis Berkembang & Enterprise.'
                  : 'Professional Mobile Solutions for Growing Businesses and Enterprises.'}
              </p>
              <p className="text-sm sm:text-[15px] text-white/85 mt-3 leading-relaxed max-w-2xl">
                {isId
                  ? 'Pengembangan aplikasi Android dan iOS custom berstandar korporasi lengkap dengan UI/UX profesional, arsitektur backend & database, admin dashboard, pengujian QA, serta pendampingan publikasi store.'
                  : 'Corporate-grade custom Android and iOS application engineering complete with UI/UX design, backend & database architecture, admin dashboards, QA testing, and app store publication assistance.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/85 font-mono">
                <span>Android · iOS · Cross-Platform</span>
                <span aria-hidden="true" className="text-white/30">/</span>
                <span>
                  {isId
                    ? 'Termasuk Backend & Admin Dashboard'
                    : 'Backend & Admin Dashboard Included'}
                </span>
                <span aria-hidden="true" className="text-white/30">/</span>
                <span>
                  {isId ? 'Investasi Proyek Satu Kali' : 'One-Time Project Investment'}
                </span>
              </div>

              {onNavigate && (
                <div className="mt-5 flex flex-wrap items-center gap-4 text-xs font-semibold">
                  <a
                    href="/services/mobile-application-development"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/services/mobile-application-development');
                    }}
                    className="inline-flex items-center gap-1.5 text-[#00D2D3] hover:underline"
                  >
                    <span>
                      {isId
                        ? 'Lihat Detail Layanan Pengembangan Aplikasi Mobile'
                        : 'Explore Mobile Application Development Services'}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                  <a
                    href="/demos"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/demos');
                    }}
                    className="inline-flex items-center gap-1 text-white/85 hover:text-white hover:underline"
                  >
                    <span>{isId ? 'Lihat Demo Aplikasi Mobile' : 'View Mobile App Demos'}</span>
                  </a>
                </div>
              )}
            </div>

            {/* Mobile-Specific Visual Character: Android & iPhone Mockup + Backend Architecture */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-[#171E24]/85 border border-white/15 p-5 shadow-2xl">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pb-3 border-b border-white/10">
                  <span>Android &amp; iOS App Architecture</span>
                  <span className="text-[#00D2D3]">Production Ready</span>
                </div>

                <div className="mt-4 grid grid-cols-12 gap-3 items-stretch">
                  {/* iPhone Mockup */}
                  <div className="col-span-6 rounded-2xl bg-[#0F172A] border border-white/15 p-3 flex flex-col justify-between">
                    <div>
                      <div className="w-12 h-1.5 rounded-full bg-white/15 mx-auto mb-3" />
                      <div className="text-[10px] font-mono text-[#00D2D3] font-semibold">
                        iOS Client App
                      </div>
                      <div className="text-xs font-heading font-bold text-white mt-0.5">
                        Enterprise Mobile
                      </div>
                      <div className="mt-2.5 space-y-1.5">
                        <div className="h-7 rounded-lg bg-[#2F70F2]/25 border border-[#2F70F2]/40 px-2 flex items-center justify-between text-[10px] text-white">
                          <span>Orders Sync</span>
                          <span className="font-mono text-[#00D2D3]">Real-time</span>
                        </div>
                        <div className="h-7 rounded-lg bg-white/5 px-2 flex items-center justify-between text-[10px] text-slate-300">
                          <span>Payment API</span>
                          <span className="font-mono">Verified</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-400">
                      <span>App Store</span>
                      <span className="material-symbols-outlined text-xs text-[#00D2D3]" aria-hidden="true">
                        phone_iphone
                      </span>
                    </div>
                  </div>

                  {/* Android Mockup */}
                  <div className="col-span-6 rounded-2xl bg-[#0F172A] border border-white/15 p-3 flex flex-col justify-between">
                    <div>
                      <div className="w-2.5 h-2.5 rounded-full bg-white/15 mx-auto mb-2.5" />
                      <div className="text-[10px] font-mono text-[#2F70F2] font-semibold">
                        Android Client App
                      </div>
                      <div className="text-xs font-heading font-bold text-white mt-0.5">
                        Operations &amp; CRM
                      </div>
                      <div className="mt-2.5 space-y-1.5">
                        <div className="h-7 rounded-lg bg-[#00D2D3]/15 border border-[#00D2D3]/30 px-2 flex items-center justify-between text-[10px] text-white">
                          <span>Multi-Role</span>
                          <span className="font-mono text-[#00D2D3]">RBAC</span>
                        </div>
                        <div className="h-7 rounded-lg bg-white/5 px-2 flex items-center justify-between text-[10px] text-slate-300">
                          <span>Push Alerts</span>
                          <span className="font-mono">Active</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-400">
                      <span>Play Store</span>
                      <span className="material-symbols-outlined text-xs text-[#2F70F2]" aria-hidden="true">
                        android
                      </span>
                    </div>
                  </div>
                </div>

                {/* Connected Backend Layer */}
                <div className="mt-3 rounded-xl bg-white/6 border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 text-slate-200 font-medium">
                    <span className="material-symbols-outlined text-base text-[#00D2D3]" aria-hidden="true">
                      dns
                    </span>
                    <span>Custom Backend · Database · Admin Dashboard</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 whitespace-nowrap">REST API</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          4-COLUMN PRICING PACKAGES (DESKTOP) / 2-COL (TABLET) / CAROUSEL (MOBILE)
      ==================================================================== */}
      <section className="py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-10">
            <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
              {isId ? '4 Paket Pengembangan Aplikasi Mobile' : '4 Mobile Application Development Packages'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
              {isId
                ? 'Pilih Paket Sesuai Skala & Platform Bisnis Anda'
                : 'Choose a Package Aligned with Your Scale & Target Platform'}
            </h2>
            <p className="text-slate-600 text-xs sm:text-sm mt-2 leading-relaxed">
              {isId
                ? 'Setiap kartu menampilkan harga default sesuai konfigurasi platform utama. Anda dapat memilih platform alternatif langsung pada kartu atau melalui tabel perbandingan platform di bawah.'
                : 'Each card displays default pricing for its primary platform configuration. Switch platforms directly on any card or compare all options in the platform pricing table below.'}
            </p>
          </div>

          {/* Mobile Quick Tier Switcher (< md) */}
          <div className="flex md:hidden items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {visiblePackages.map((pkg, idx) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => scrollToMobileCard(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeMobileIndex === idx
                      ? 'bg-[#171E24] text-white'
                      : 'text-slate-600 hover:text-[#171E24]'
                  }`}
                >
                  {pkg.shortName}
                </button>
              ))}
            </div>
          </div>

          {/* 4-Column Horizontal Grid */}
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-3 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 md:mx-0 md:px-0 md:pb-0 md:overflow-visible items-stretch"
          >
            {visiblePackages.map((pkg) => {
              const isPopular = pkg.isPopular;
              const isEnterpriseCustom = pkg.id === 'mobile-enterprise-custom';
              const activePlatform = getActivePlatform(pkg);
              const priceEntry = getPlatformPriceEntry(pkg, activePlatform);

              return (
                <article
                  key={pkg.id}
                  data-mobile-pricing-card={pkg.id}
                  className={`w-[86vw] max-w-[350px] shrink-0 snap-center md:w-auto md:max-w-none md:shrink flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 relative ${
                    isPopular
                      ? 'bg-white border-2 border-[#2F70F2] shadow-lg shadow-[#2F70F2]/12'
                      : 'bg-white border border-slate-200 hover:border-[#2F70F2]/50 hover:shadow-md'
                  }`}
                >
                  {isPopular && (
                    <div
                      className="absolute top-0 left-6 right-6 h-1 rounded-b-full bg-gradient-to-r from-[#2F70F2] to-[#00D2D3]"
                      aria-hidden="true"
                    />
                  )}

                  <div>
                    {/* Quiet Label + Most Popular Tag */}
                    <div className="flex items-center justify-between gap-2 min-h-[24px]">
                      <span
                        className={`text-[11px] font-mono font-semibold tracking-wide ${
                          isPopular ? 'text-[#2F70F2]' : 'text-slate-500'
                        }`}
                      >
                        {activePlatform}
                      </span>
                      {isPopular && pkg.badgeLabel && (
                        <span className="shrink-0 bg-[#2F70F2] text-white text-[10px] font-mono font-bold tracking-wider px-2.5 py-0.5 rounded-md">
                          {pkg.badgeLabel}
                        </span>
                      )}
                    </div>

                    <h3 className="font-heading font-bold text-xl text-[#171E24] tracking-tight mt-2 leading-snug">
                      {pkg.name}
                    </h3>

                    <p className="text-slate-600 text-[12.5px] mt-1.5 leading-relaxed min-h-[56px]">
                      {pkg.description}
                    </p>

                    {/* Price Block */}
                    <div className="mt-4 pb-4 border-b border-slate-200">
                      <div className="font-heading font-extrabold text-[23px] xl:text-[25px] text-[#171E24] tracking-tight tabular-nums leading-tight">
                        {priceEntry.display}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1">
                        {isId ? 'Platform terpilih:' : 'Selected platform:'}{' '}
                        <strong className="text-[#2F70F2]">{activePlatform}</strong>
                        {' · '}
                        {isId ? 'Pengembangan Satu Kali' : 'One-Time Development'}
                      </div>

                      {/* Interactive Platform Selector synced with Comparison Table */}
                      <div
                        className="mt-3 grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F0F7FF] border border-slate-200/80"
                        role="group"
                        aria-label={
                          isId ? `Pilih platform untuk ${pkg.name}` : `Select platform for ${pkg.name}`
                        }
                      >
                        {PLATFORM_OPTIONS.map((plat) => {
                          const selected = activePlatform === plat;
                          return (
                            <button
                              key={plat}
                              type="button"
                              onClick={() => handleSelectPlatformForPackage(pkg.id, plat)}
                              className={`py-1 px-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                selected
                                  ? 'bg-[#2F70F2] text-white shadow-2xs'
                                  : 'text-slate-600 hover:text-[#171E24]'
                              }`}
                            >
                              {plat === 'Android + iOS' ? 'And + iOS' : plat}
                            </button>
                          );
                        })}
                      </div>

                      {pkg.commercialNote && (
                        <p className="text-[11px] text-slate-500 mt-2 leading-snug">
                          {pkg.commercialNote}
                        </p>
                      )}
                    </div>

                    {/* Features List */}
                    <ul className="mt-4 space-y-2">
                      {pkg.features.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2 text-[12.5px] text-[#171E24]/85 leading-snug"
                        >
                          <span
                            className={`material-symbols-outlined text-[15px] leading-none mt-0.5 shrink-0 ${
                              isPopular ? 'text-[#2F70F2]' : 'text-[#00AEB0]'
                            }`}
                            aria-hidden="true"
                          >
                            check
                          </span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* CTA Action */}
                  <div className="mt-6 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => emitSelection(pkg)}
                      className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                        isPopular
                          ? 'bg-[#2F70F2] hover:bg-[#255ED4] text-white shadow-xs'
                          : isEnterpriseCustom
                            ? 'bg-[#171E24] hover:bg-slate-800 text-white'
                            : 'bg-[#F0F7FF] hover:bg-[#2F70F2] text-[#171E24] hover:text-white border border-slate-200 hover:border-[#2F70F2]'
                      }`}
                    >
                      <span>{pkg.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Mobile Carousel Position Indicators */}
          <div className="flex md:hidden items-center justify-between mt-4 px-1">
            <button
              type="button"
              onClick={() => scrollToMobileCard(activeMobileIndex - 1)}
              disabled={activeMobileIndex === 0}
              aria-label={isId ? 'Paket sebelumnya' : 'Previous package'}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-slate-200 bg-white text-[#171E24] flex items-center justify-center disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div
              className="flex items-center gap-2"
              role="tablist"
              aria-label={isId ? 'Posisi paket aplikasi mobile' : 'Mobile app package indicator'}
            >
              {visiblePackages.map((pkg, idx) => (
                <button
                  key={pkg.id}
                  type="button"
                  role="tab"
                  aria-selected={activeMobileIndex === idx}
                  aria-label={isId ? `Lihat paket ${pkg.name}` : `View ${pkg.name} package`}
                  onClick={() => scrollToMobileCard(idx)}
                  className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                    activeMobileIndex === idx ? 'w-7 bg-[#2F70F2]' : 'w-2 bg-slate-300'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => scrollToMobileCard(activeMobileIndex + 1)}
              disabled={activeMobileIndex === visiblePackages.length - 1}
              aria-label={isId ? 'Paket berikutnya' : 'Next package'}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-slate-200 bg-white text-[#171E24] flex items-center justify-center disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* ====================================================================
          BAGIAN 5 — MOBILE APPLICATION PLATFORM PRICING COMPARISON TABLE
      ==================================================================== */}
      <section className="py-14 bg-white border-t border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="max-w-3xl mb-7">
            <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
              {isId ? 'Perbandingan Harga Berdasarkan Platform' : 'Platform Pricing Comparison'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
              {isId
                ? 'Perbandingan Harga Platform Aplikasi Mobile'
                : 'Mobile Application Platform Pricing'}
            </h2>
            <p className="text-slate-600 text-xs sm:text-sm mt-2 leading-relaxed">
              {notes.platformNote}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-[#171E24] text-white text-xs font-mono">
                    <th className="py-4 px-5 font-semibold">{isId ? 'Paket' : 'Package'}</th>
                    <th className="py-4 px-5 font-semibold text-right">Android</th>
                    <th className="py-4 px-5 font-semibold text-right">iOS</th>
                    <th className="py-4 px-5 font-semibold text-right">Android + iOS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {visiblePackages.map((pkg) => {
                    const currentPlat = getActivePlatform(pkg);
                    return (
                      <tr
                        key={pkg.id}
                        className={pkg.isPopular ? 'bg-[#F0F7FF]/60' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-4 px-5">
                          <div className="font-heading font-bold text-[#171E24] flex items-center gap-2">
                            <span>{pkg.shortName}</span>
                            {pkg.isPopular && (
                              <span className="text-[10px] font-mono font-bold text-[#2F70F2]">
                                {isId ? '· PALING POPULER' : '· MOST POPULAR'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                            {isId ? 'Default kartu:' : 'Card default:'} {pkg.defaultPlatform}
                          </div>
                        </td>
                        {PLATFORM_OPTIONS.map((plat) => {
                          const entry = getPlatformPriceEntry(pkg, plat);
                          const isSelected = currentPlat === plat;
                          return (
                            <td key={plat} className="py-4 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  handleSelectPlatformForPackage(pkg.id, plat);
                                  emitSelection(pkg, plat);
                                }}
                                title={
                                  isId
                                    ? `Konsultasi ${pkg.name} (${plat} — ${entry.display})`
                                    : `Consult on ${pkg.name} (${plat} — ${entry.display})`
                                }
                                className={`inline-flex flex-col items-end px-3 py-1.5 rounded-lg border transition-colors cursor-pointer font-mono tabular-nums ${
                                  isSelected
                                    ? 'bg-[#2F70F2] text-white border-[#2F70F2]'
                                    : 'bg-white hover:bg-[#F0F7FF] text-[#171E24] border-slate-200 hover:border-[#2F70F2]'
                                }`}
                              >
                                <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
                                  {entry.display}
                                </span>
                                <span
                                  className={`text-[10px] ${
                                    isSelected ? 'text-white/85' : 'text-slate-500'
                                  }`}
                                >
                                  {isId ? 'Pilih & Konsultasi' : 'Select & Consult'}
                                </span>
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-xs text-slate-500 mt-4 leading-relaxed">
            {isId
              ? 'Klik salah satu harga platform pada tabel di atas untuk langsung mengisi formulir konsultasi dengan paket, platform, dan harga yang sesuai.'
              : 'Click any platform price in the table above to prefill the consultation form with the corresponding package, platform, and estimate.'}
          </p>
        </div>
      </section>

      {/* ====================================================================
          BAGIAN 6 — OUR MOBILE APPLICATION DEVELOPMENT PROCESS (7 STEPS)
      ==================================================================== */}
      <section className="py-16 bg-[#F0F7FF] border-t border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="max-w-3xl mb-10">
            <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
              {isId ? 'Metodologi Pengembangan Terstruktur' : 'Structured Engineering Methodology'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
              {isId
                ? 'Proses Pengembangan Aplikasi Mobile Kami'
                : 'Our Mobile Application Development Process'}
            </h2>
            <p className="text-slate-600 text-xs sm:text-sm mt-2 leading-relaxed">
              {isId
                ? 'Tujuh tahapan pengembangan terukur mulai dari analisis kebutuhan hingga publikasi resmi dan dukungan pasca-peluncuran.'
                : 'Seven structured delivery phases from discovery and requirement analysis to official app store launch and post-launch support.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {processSteps.map((step) => (
              <div
                key={step.number}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono text-xs font-bold text-[#2F70F2]">
                      {step.number}.
                    </span>
                    <span
                      className="material-symbols-outlined text-[#00AEB0] text-xl"
                      aria-hidden="true"
                    >
                      {step.icon}
                    </span>
                  </div>
                  <h3 className="font-heading font-bold text-base text-[#171E24] leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ====================================================================
          BAGIAN 7 & 8 — OPTIONAL SERVICES + THIRD-PARTY COSTS TRANSPARENCY
      ==================================================================== */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Optional Services & Additional Support */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
                  {isId ? 'Layanan Opsional & Dukungan Lanjutan' : 'Optional Add-Ons & Ongoing Support'}
                </p>
                <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
                  {isId
                    ? 'Layanan Opsional & Dukungan Tambahan'
                    : 'Optional Services & Additional Support'}
                </h2>
                <p className="text-slate-600 text-xs sm:text-sm mt-2 leading-relaxed">
                  {notes.optionalServicesNote}
                </p>

                <div className="mt-6 rounded-2xl border border-slate-200 overflow-hidden bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F0F7FF] border-b border-slate-200 text-xs font-mono text-[#171E24]">
                          <th className="py-3.5 px-4 font-semibold">
                            {isId ? 'Layanan' : 'Service'}
                          </th>
                          <th className="py-3.5 px-4 font-semibold text-right">
                            {isId ? 'Harga' : 'Price'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                        {optionalServices.map((srv) => (
                          <tr key={srv.name} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-[#171E24]">{srv.name}</div>
                              <div className="text-[11.5px] text-slate-500 mt-0.5">{srv.note}</div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-[#2F70F2] whitespace-nowrap tabular-nums align-top">
                              {srv.price}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Development Fee Only — Third-Party Costs Not Included */}
            <div className="lg:col-span-5 bg-[#171E24] text-white rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div>
                <div className="font-mono text-[11px] text-[#00D2D3] font-semibold tracking-wider mb-2">
                  {isId ? 'Transparansi Biaya Pihak Ketiga' : 'Third-Party Cost Transparency'}
                </div>
                <h3 className="font-heading font-bold text-xl text-white leading-snug">
                  {thirdPartyCosts.title}
                </h3>
                <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
                  {thirdPartyCosts.ownershipNotice}
                </p>

                <div className="mt-5 pt-4 border-t border-white/10">
                  <div className="text-[11px] font-semibold text-slate-200 mb-2.5">
                    {isId
                      ? 'Harga pengembangan aplikasi tidak termasuk:'
                      : 'Application development fees exclude:'}
                  </div>
                  <ul className="space-y-2">
                    {thirdPartyCosts.excludedItems.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-slate-300 leading-snug">
                        <span
                          className="material-symbols-outlined text-[#00D2D3] text-[15px] mt-0.5 shrink-0"
                          aria-hidden="true"
                        >
                          info
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSelectPackage({
                    packageId: 'custom',
                    packageName: isId
                      ? 'Konsultasi Pengembangan Aplikasi Mobile'
                      : 'Mobile Application Development Consultation',
                    selectedPlatform: 'Android + iOS',
                    priceDisplay: isId ? 'Mulai Rp25.000.000' : 'From Rp25,000,000',
                    startingPrice: 25000000,
                    budgetOption: 'Rp20–50 juta',
                    requestType: 'Konsultasi Proyek',
                    isEnterprise: false,
                    ctaLabel: isId
                      ? 'Diskusikan Proyek Aplikasi Anda'
                      : 'Discuss Your Application Project',
                  })
                }
                className="w-auto lg:w-full max-w-full self-start lg:self-stretch min-h-[44px] sm:min-h-[46px] py-2.5 sm:py-3 px-5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 text-center"
              >
                <span>
                  {isId
                    ? 'Diskusikan Proyek Aplikasi Anda'
                    : 'Discuss Your Application Project'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          BAGIAN 13 — MOBILE APPLICATION DEVELOPMENT FAQ (10 QUESTIONS)
      ==================================================================== */}
      <section className="py-16 bg-[#F0F7FF] border-t border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-7">
            <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
              {isId ? 'Pertanyaan Umum Aplikasi Mobile' : 'Mobile Application FAQ'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
              {isId
                ? 'FAQ Pengembangan Aplikasi Mobile'
                : 'Mobile Application Development FAQ'}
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
      </section>
    </div>
  );
};
