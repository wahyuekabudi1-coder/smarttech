import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { type Language } from '../../i18n';
import { PageBreadcrumb } from '../common/PageBreadcrumb';
import {
  PRICING_PACKAGES,
  PRICING_COMPARISON_ROWS,
  SOLUTION_GUIDE_ITEMS,
  COMMERCIAL_TERMS,
  type PricingPackageConfig,
  type PricingTierId,
} from '../../data/pricingPackages';
import { DEMO_WEBSITES, type DemoWebsiteConfig } from '../../data/demoWebsites';
import { WEBSITE_DEVELOPMENT_FAQ } from '../../data/servicesCatalog';
import {
  getLocalizedCommercialTerms,
  getLocalizedFaqs,
  getLocalizedPricingComparisonRows,
  getLocalizedSolutionGuides,
  localizeWebsitePackage,
} from '../../data/bilingualCatalogs';
import { MinimalDigitalLines } from './TechVisualMotifs';

export interface SelectedPricingPayload {
  packageId: PricingTierId | 'custom';
  packageName: string;
  priceDisplay: string;
  startingPrice?: number;
  category: string;
  serviceInterestLabel: string;
  budgetOption?: string;
  requestType: 'Minta Penawaran Harga' | 'Konsultasi Proyek';
  isEnterprise?: boolean;
}

interface PricingSectionProps {
  currentLang: Language;
  onSelectPackage: (selection: SelectedPricingPayload) => void;
  onNavigate?: (path: string) => void;
  asPage?: boolean;
}

function splitPriceParts(priceDisplay: string): { prefix: string; amount: string } {
  const parts = priceDisplay.trim().split(/\s+/);
  if (parts.length >= 2) {
    return { prefix: parts[0], amount: parts.slice(1).join(' ') };
  }
  return { prefix: '', amount: priceDisplay };
}

export const PricingSection: React.FC<PricingSectionProps> = ({
  currentLang,
  onSelectPackage,
  onNavigate,
  asPage = false,
}) => {
  const isId = currentLang === 'id';
  const [packages, setPackages] = useState<PricingPackageConfig[]>(PRICING_PACKAGES);
  const [activePackageId, setActivePackageId] = useState<PricingTierId | null>(null);
  const [activeMobileIndex, setActiveMobileIndex] = useState<number>(0);
  const [showComparison, setShowComparison] = useState<boolean>(true);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  // Sync live pricing from Admin-managed backend store (fallback gracefully to PRICING_PACKAGES)
  useEffect(() => {
    let cancelled = false;
    fetch('/api/pricing')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && payload?.success && Array.isArray(payload.data) && payload.data.length > 0) {
          setPackages(payload.data);
        }
      })
      .catch(() => {
        // Keep static PRICING_PACKAGES fallback seamlessly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visiblePackages = packages
    .filter((p) => p.isActive !== false)
    .map((p) => localizeWebsitePackage(p, currentLang));
  const comparisonRows = isId
    ? PRICING_COMPARISON_ROWS
    : getLocalizedPricingComparisonRows(currentLang);
  const solutionGuides = isId
    ? SOLUTION_GUIDE_ITEMS
    : getLocalizedSolutionGuides(currentLang);
  const commercialTerms = isId
    ? COMMERCIAL_TERMS
    : getLocalizedCommercialTerms(currentLang);
  const faqItems = isId
    ? WEBSITE_DEVELOPMENT_FAQ
    : getLocalizedFaqs('website-development', currentLang);
  const activePackage: PricingPackageConfig | null = activePackageId
    ? visiblePackages.find((p) => p.id === activePackageId) || null
    : null;

  useEffect(() => {
    if (!activePackageId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePackageId(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePackageId]);

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const cards = el.querySelectorAll<HTMLElement>('[data-pricing-card]');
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
    const targetCard = el.querySelectorAll<HTMLElement>('[data-pricing-card]')[clamped];
    if (targetCard) {
      el.scrollTo({
        left: Math.max(0, targetCard.offsetLeft - 16),
        behavior: 'smooth',
      });
    }
  };

  const emitPackageSelection = (pkg: PricingPackageConfig) => {
    onSelectPackage({
      packageId: pkg.id,
      packageName: pkg.name,
      priceDisplay: pkg.priceDisplay,
      startingPrice: pkg.startingPrice,
      category: pkg.category,
      serviceInterestLabel: pkg.serviceInterestLabel,
      budgetOption: pkg.budgetOption,
      requestType: pkg.requestType,
      isEnterprise: pkg.id === 'enterprise',
    });
  };

  const handleOpenDemo = (slug: string) => {
    setActivePackageId(null);
    if (onNavigate) {
      onNavigate(`/demo/${slug}`);
    } else {
      window.location.href = `/demo/${slug}`;
    }
  };

  const relevantDemos: DemoWebsiteConfig[] = activePackage
    ? activePackage.relevantDemoSlugs
        .map((slug) => DEMO_WEBSITES[slug])
        .filter((demo): demo is DemoWebsiteConfig => Boolean(demo))
    : [];

  const HeadingTag = asPage ? 'h1' : 'h2';

  return (
    <section
      id="harga"
      className="relative py-16 lg:py-20 bg-[#F0F7FF] border-t border-slate-200 overflow-x-clip"
    >
      <MinimalDigitalLines variant="light" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
        {asPage && (
          <PageBreadcrumb
            className="mb-6"
            items={[
              { label: isId ? 'Beranda' : 'Home', href: '/' },
              { label: isId ? 'Harga' : 'Pricing', href: '/pricing/website-development' },
              { label: isId ? 'Harga Pengembangan Website' : 'Website Development Pricing' },
            ]}
            onNavigate={onNavigate}
          />
        )}

        {/* Category Switcher Bar (Clean separation of all 3 business lines) */}
        {onNavigate && (
          <div className="flex justify-center mb-7">
            <div className="grid grid-cols-1 sm:inline-flex items-center justify-center gap-1 p-1 rounded-xl bg-white border border-slate-200 shadow-2xs w-full sm:w-auto">
              <a
                href="/pricing/website-development"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/pricing/website-development');
                }}
                className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2F70F2] text-white shadow-xs transition-colors cursor-pointer text-center inline-flex items-center justify-center"
              >
                {isId ? 'Harga Pengembangan Website' : 'Website Development Pricing'}
              </a>
              <a
                href="/pricing/mobile-application-development"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/pricing/mobile-application-development');
                }}
                className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#171E24] transition-colors cursor-pointer text-center inline-flex items-center justify-center"
              >
                {isId ? 'Harga Pengembangan Aplikasi Mobile' : 'Mobile Application Development Pricing'}
              </a>
              <a
                href="/pricing/digital-marketing"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/pricing/digital-marketing');
                }}
                className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#171E24] transition-colors cursor-pointer text-center inline-flex items-center justify-center"
              >
                {isId ? 'Harga Digital Marketing' : 'Digital Marketing Pricing'}
              </a>
            </div>
          </div>
        )}

        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 lg:mb-12">
          <div className="flex items-center justify-center gap-2 text-xs font-mono font-semibold text-[#2F70F2] tracking-wider mb-2.5">
            <span>{isId ? 'Harga Pengembangan Website' : 'Website Development Pricing'}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-[#171E24]/70">Smart Tech Digital Indonesia</span>
          </div>
          <HeadingTag className="type-display text-[#171E24]">
            {isId
              ? 'Harga Pengembangan Website — Paket Transparan untuk Bisnis Anda'
              : 'Website Development Pricing — Transparent Project Packages'}
          </HeadingTag>
          <p className="text-slate-600 text-sm sm:text-base mt-3 leading-relaxed">
            {isId
              ? 'Pilih paket jasa pembuatan website company profile, website bisnis operasional, hingga aplikasi web enterprise custom dengan ruang lingkup jelas dan biaya pengembangan satu kali.'
              : 'Choose from company profile websites, operational business platforms, and custom enterprise applications with clear scope and one-time development fees.'}
          </p>
          {onNavigate && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold">
              <a
                href="/services/website-development"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/services/website-development');
                }}
                className="inline-flex items-center gap-1 text-[#2F70F2] hover:underline"
              >
                <span>{isId ? 'Lihat Detail Layanan Website Development' : 'Explore Website Development Services'}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
              <a
                href="/demos"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/demos');
                }}
                className="inline-flex items-center gap-1 text-slate-600 hover:text-[#2F70F2] hover:underline"
              >
                <span>{isId ? 'Lihat Demo Website' : 'View Website Demos'}</span>
              </a>
            </div>
          )}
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
                {pkg.name}
              </button>
            ))}
          </div>
        </div>

        {/* 4-Column Horizontal Grid (Desktop) / 2-Column (Tablet) / Snap Carousel (Mobile) */}
        <div
          ref={carouselRef}
          onScroll={handleCarouselScroll}
          className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-3 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 md:mx-0 md:px-0 md:pb-0 md:overflow-visible items-stretch"
        >
          {visiblePackages.map((pkg) => {
            const { prefix, amount } = splitPriceParts(pkg.priceDisplay);
            const isPopular = pkg.isPopular;
            const isEnterprise = pkg.id === 'enterprise';

            return (
              <article
                key={pkg.id}
                data-pricing-card={pkg.id}
                className={`w-[85vw] max-w-[340px] shrink-0 snap-center md:w-auto md:max-w-none md:shrink flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 relative ${
                  isPopular
                    ? 'bg-white border-2 border-[#2F70F2] shadow-lg shadow-[#2F70F2]/12'
                    : 'bg-white border border-slate-200 hover:border-[#2F70F2]/50 hover:shadow-md'
                }`}
              >
                {/* Top subtle cyan highlight bar for Recommended tier */}
                {isPopular && (
                  <div
                    className="absolute top-0 left-6 right-6 h-1 rounded-b-full bg-gradient-to-r from-[#2F70F2] to-[#00D2D3]"
                    aria-hidden="true"
                  />
                )}

                <div>
                  {/* Quiet Label + Recommended Tag */}
                  <div className="flex items-center justify-between gap-2 min-h-[24px]">
                    <span
                      className={`text-[11px] font-mono font-semibold tracking-wide ${
                        isPopular ? 'text-[#2F70F2]' : 'text-slate-500'
                      }`}
                    >
                      {pkg.label}
                    </span>
                    {isPopular && pkg.badgeLabel && (
                      <span className="shrink-0 bg-[#2F70F2] text-white text-[10px] font-mono font-bold tracking-wider px-2.5 py-0.5 rounded-md">
                        {pkg.badgeLabel}
                      </span>
                    )}
                  </div>

                  {/* Package Name (H3) & Concise Business Description */}
                  <h3 className="font-heading font-bold text-2xl text-[#171E24] tracking-tight mt-2">
                    {pkg.name}
                  </h3>
                  <p className="text-slate-600 text-[13px] mt-1.5 leading-relaxed min-h-[60px]">
                    {pkg.description}
                  </p>

                  {/* Prominent Price Block */}
                  <div className="mt-4 pb-5 border-b border-slate-200">
                    <div
                      className="flex items-baseline flex-wrap gap-x-1.5"
                      aria-label={pkg.priceDisplay}
                    >
                      {prefix && (
                        <span className="text-xs font-semibold text-slate-500">
                          {prefix}
                        </span>
                      )}
                      <span className="font-metric font-extrabold text-[24px] xl:text-[26px] text-[#171E24] whitespace-nowrap">
                        {amount}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1.5">
                      <span>{isId ? 'Biaya satu kali' : 'One-time fee'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pkg.timeline}</span>
                    </div>
                  </div>

                  {/* Scannable Key Features */}
                  <ul className="mt-5 space-y-2.5">
                    {pkg.highlights.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-[13px] text-[#171E24]/85 leading-snug"
                      >
                        <span
                          className={`material-symbols-outlined text-[16px] leading-none mt-0.5 shrink-0 ${
                            isPopular ? 'text-[#2F70F2]' : 'text-[#00AEB0]'
                          }`}
                          aria-hidden="true"
                        >
                          check
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Enterprise transparent pricing note */}
                  {pkg.commercialNote && (
                    <p className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
                      {pkg.commercialNote}
                    </p>
                  )}
                </div>

                {/* Card Actions: Direct Consultation CTA + Full Feature Spec Modal */}
                <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                  <button
                    type="button"
                    onClick={() => emitPackageSelection(pkg)}
                    className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                      isPopular
                        ? 'bg-[#2F70F2] hover:bg-[#255ED4] text-white shadow-xs'
                        : isEnterprise
                        ? 'bg-[#171E24] hover:bg-slate-800 text-white'
                        : 'bg-[#F0F7FF] hover:bg-[#2F70F2] text-[#171E24] hover:text-white border border-slate-200 hover:border-[#2F70F2]'
                    }`}
                  >
                    <span>{pkg.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePackageId(pkg.id)}
                    className="w-full min-h-[40px] py-1.5 text-[12px] font-medium text-slate-500 hover:text-[#2F70F2] transition-colors cursor-pointer flex items-center justify-center gap-1"
                  >
                    <span>
                      {isId
                        ? `Lihat Semua Fitur (${pkg.allFeatures.length})`
                        : `View All Features (${pkg.allFeatures.length})`}
                    </span>
                    <span className="material-symbols-outlined text-[14px] shrink-0" aria-hidden="true">
                      open_in_new
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Mobile Carousel Position Indicators & Controls (< md) */}
        <div className="flex md:hidden items-center justify-between mt-4 px-1">
          <button
            type="button"
            onClick={() => scrollToMobileCard(activeMobileIndex - 1)}
            disabled={activeMobileIndex === 0}
            aria-label={isId ? 'Paket sebelumnya' : 'Previous package'}
            className="w-10 h-10 rounded-lg border border-slate-200 bg-white text-[#171E24] flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
          </button>

          <div
            className="flex items-center gap-2"
            role="tablist"
            aria-label={isId ? 'Posisi kartu paket' : 'Package card indicator'}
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
            className="w-10 h-10 rounded-lg border border-slate-200 bg-white text-[#171E24] flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {/* ====================================================================
            PERBANDINGAN FITUR PAKET LAYANAN (Truthful Feature Comparison Matrix)
        ==================================================================== */}
        <div className="mt-14 pt-12 border-t border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
                {isId ? 'Perbandingan Ruang Lingkup' : 'Scope Comparison'}
              </p>
              <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
                {isId
                  ? 'Perbandingan Fitur Empat Paket Layanan'
                  : 'Feature Comparison Across All Four Packages'}
              </h2>
              <p className="text-slate-600 text-xs sm:text-sm mt-1.5 leading-relaxed">
                {isId
                  ? 'Setiap fitur di bawah ini disesuaikan secara objektif dengan arsitektur dan ruang lingkup masing-masing paket tanpa klaim tanpa batas.'
                  : 'Every capability below is aligned objectively with each tier’s architecture and agreed project scope with transparent boundaries.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowComparison((prev) => !prev)}
              aria-expanded={showComparison}
              className="self-start sm:self-auto px-4 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#171E24] hover:border-[#2F70F2] hover:text-[#2F70F2] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <span>
                {showComparison
                  ? isId
                    ? 'Sembunyikan Tabel'
                    : 'Hide Table'
                  : isId
                    ? 'Tampilkan Tabel Perbandingan'
                    : 'Show Comparison Table'}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  showComparison ? 'rotate-180' : 'rotate-0'
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          {showComparison && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#171E24] text-white">
                      <th className="py-4 px-5 text-xs font-heading font-semibold w-[22%]">
                        {isId ? 'Aspek & Fitur' : 'Aspect & Feature'}
                      </th>
                      <th className="py-4 px-4 text-xs font-heading font-semibold w-[19.5%]">
                        <div>Essential</div>
                        <div className="font-mono text-[11px] font-normal text-slate-300 tabular-nums mt-0.5">
                          {visiblePackages.find((p) => p.id === 'essential')?.priceDisplay || 'Rp2.900.000'}
                        </div>
                      </th>
                      <th className="py-4 px-4 text-xs font-heading font-semibold w-[19.5%]">
                        <div>Professional</div>
                        <div className="font-mono text-[11px] font-normal text-slate-300 tabular-nums mt-0.5">
                          {visiblePackages.find((p) => p.id === 'professional')?.priceDisplay || 'Rp5.900.000'}
                        </div>
                      </th>
                      <th className="py-4 px-4 text-xs font-heading font-semibold w-[19.5%] bg-[#2F70F2]">
                        <div>{isId ? 'Business · PALING POPULER' : 'Business · MOST POPULAR'}</div>
                        <div className="font-mono text-[11px] font-normal text-white/90 tabular-nums mt-0.5">
                          {visiblePackages.find((p) => p.id === 'business')?.priceDisplay || 'Rp11.900.000'}
                        </div>
                      </th>
                      <th className="py-4 px-4 text-xs font-heading font-semibold w-[19.5%]">
                        <div>Enterprise</div>
                        <div className="font-mono text-[11px] font-normal text-[#00D2D3] tabular-nums mt-0.5">
                          {visiblePackages.find((p) => p.id === 'enterprise')?.priceDisplay ||
                            (isId ? 'Mulai Rp25.000.000' : 'From Rp25,000,000')}
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {comparisonRows.map((row) => (
                      <tr key={row.feature} className="hover:bg-[#F0F7FF]/50 transition-colors">
                        <td className="py-3.5 px-5 align-top">
                          <div className="font-semibold text-[#171E24]">{row.feature}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{row.category}</div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-slate-600 leading-relaxed">
                          {row.essential}
                        </td>
                        <td className="py-3.5 px-4 align-top text-slate-700 leading-relaxed">
                          {row.professional}
                        </td>
                        <td className="py-3.5 px-4 align-top bg-[#F0F7FF]/60 text-[#171E24] font-medium leading-relaxed">
                          {row.business}
                        </td>
                        <td className="py-3.5 px-4 align-top text-[#171E24] leading-relaxed">
                          {row.enterprise}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* ====================================================================
            SEO SOLUTION GUIDE (Website Company Profile vs Business vs Custom vs Enterprise)
        ==================================================================== */}
        <div className="mt-14 pt-12 border-t border-slate-200">
          <div className="max-w-3xl mb-7">
            <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
              {isId ? 'Panduan Memilih Layanan' : 'Solution Selection Guide'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
              {isId
                ? 'Perbedaan Website Company Profile, Website Bisnis, Sistem Custom & Enterprise'
                : 'Comparing Company Profile, Operational Business, Custom Web & Enterprise Solutions'}
            </h2>
            <p className="text-slate-600 text-xs sm:text-sm mt-1.5 leading-relaxed">
              {isId
                ? 'Memahami jenis arsitektur yang tepat membantu bisnis Anda berinvestasi secara efisien sesuai tahap pertumbuhan operasional.'
                : 'Choosing the right software architecture helps your organization invest efficiently at each stage of operational growth.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {solutionGuides.map((item, idx) => (
              <div
                key={item.title}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 mb-2">
                    <span>0{idx + 1}.</span>
                    <span className="text-[#2F70F2] font-semibold">{item.recommendedTier}</span>
                  </div>
                  <h3 className="font-heading font-bold text-base text-[#171E24] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{item.summary}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ====================================================================
            KETENTUAN KOMERSIAL & TRANSPARANSI HARGA
        ==================================================================== */}
        <div className="mt-14 pt-12 border-t border-slate-200">
          <div className="max-w-3xl mb-7">
            <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
              {isId ? 'Ketentuan Komersial' : 'Commercial Terms'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
              {isId
                ? 'Ketentuan Harga, Infrastruktur & Ruang Lingkup Proyek'
                : 'Pricing, Infrastructure & Project Scope Terms'}
            </h2>
            <p className="text-slate-600 text-xs sm:text-sm mt-1.5 leading-relaxed">
              {isId
                ? 'Seluruh biaya dan batasan layanan disampaikan di muka agar kerja sama berjalan jelas, profesional, dan tanpa biaya tersembunyi.'
                : 'All costs and scope boundaries are outlined upfront for clear, transparent engagement with zero hidden fees.'}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
              {commercialTerms.map((term, idx) => (
                <div key={term.title} className="space-y-1.5">
                  <h3 className="font-heading font-bold text-sm text-[#171E24] flex items-baseline gap-2">
                    <span className="font-mono text-xs text-[#2F70F2]">0{idx + 1}.</span>
                    <span>{term.title}</span>
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed pl-6">
                    {term.detail}
                  </p>
                </div>
              ))}
            </div>

            {/* Bottom Consultation Guidance Bar */}
            <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
              <p className="text-xs sm:text-sm text-slate-600">
                {isId
                  ? 'Belum yakin memilih paket yang paling sesuai? Diskusikan tujuan bisnis Anda bersama konsultan teknis kami.'
                  : 'Not sure which package fits best? Discuss your business objectives with our technical consultants.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  onSelectPackage({
                    packageId: 'custom',
                    packageName: isId ? 'Konsultasi Pemilihan Paket' : 'Package Selection Consultation',
                    priceDisplay: isId ? 'Menyesuaikan Kebutuhan' : 'Tailored to Scope',
                    category: 'website',
                    serviceInterestLabel: 'Belum tahu, ingin konsultasi',
                    requestType: 'Konsultasi Proyek',
                    isEnterprise: false,
                  })
                }
                className="px-5 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{isId ? 'Konsultasikan Proyek Anda' : 'Discuss Your Project'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* ====================================================================
            BAGIAN 9 — WEBSITE DEVELOPMENT FAQ (6 Questions)
        ==================================================================== */}
        <div className="mt-14 pt-12 border-t border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
                {isId ? 'Pertanyaan Umum Pengembangan Website' : 'Website Development FAQ'}
              </p>
              <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
                {isId ? 'FAQ Pengembangan Website' : 'Website Development FAQ'}
              </h2>
            </div>
            {onNavigate && (
              <a
                href="/pricing/digital-marketing"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/pricing/digital-marketing');
                }}
                className="w-auto max-w-full self-start sm:self-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] transition-colors cursor-pointer text-left"
              >
                <span>
                  {isId
                    ? 'Butuh Jasa Google Ads? Lihat Harga Digital Marketing'
                    : 'Need Google Ads Management? View Digital Marketing Pricing'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            )}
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

      {/* Package Detail Modal (View All Features) */}
      {activePackage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pricing-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#171E24]/70 backdrop-blur-xs"
          onClick={() => setActivePackageId(null)}
        >
          <div
            className="bg-white w-full max-w-4xl max-h-[90dvh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Bar with Quick Package Switcher */}
            <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-slate-200 bg-[#F0F7FF]/70">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {visiblePackages.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setActivePackageId(tier.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        tier.id === activePackage.id
                          ? 'bg-[#171E24] text-white'
                          : 'text-slate-600 hover:text-[#171E24]'
                      }`}
                    >
                      {tier.name}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setActivePackageId(null)}
                  aria-label={isId ? 'Tutup detail paket' : 'Close package details'}
                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[#171E24] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5 text-[11px] font-mono text-[#2F70F2] font-semibold tracking-wider">
                    <span>{activePackage.label}</span>
                    {activePackage.isPopular && activePackage.badgeLabel && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-[#171E24]">{activePackage.badgeLabel}</span>
                      </>
                    )}
                  </div>
                  <h3
                    id="pricing-detail-title"
                    className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight mt-1"
                  >
                    {isId ? `Paket ${activePackage.name}` : `${activePackage.name} Package`}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-xl">
                    {activePackage.description}
                  </p>
                </div>

                <div className="sm:text-right shrink-0">
                  <div className="font-heading font-extrabold text-2xl text-[#171E24] tracking-tight tabular-nums">
                    {activePackage.priceDisplay}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {isId ? 'Estimasi pengerjaan:' : 'Estimated delivery:'}{' '}
                    <strong className="text-[#171E24]">{activePackage.timeline}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Scrollable Detail Body */}
            <div className="p-5 sm:p-7 overflow-y-auto space-y-7">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
                <div>
                  <h4 className="font-heading font-bold text-sm text-[#171E24] mb-3">
                    {isId
                      ? `Seluruh Fitur Termasuk (${activePackage.allFeatures.length})`
                      : `All Included Features (${activePackage.allFeatures.length})`}
                  </h4>
                  <ul className="space-y-2.5">
                    {activePackage.allFeatures.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                        <span className="material-symbols-outlined text-[#2F70F2] text-[16px] mt-0.5 shrink-0">
                          check_circle
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  {activePackage.commercialNote && (
                    <p className="mt-4 p-3 rounded-xl bg-[#F0F7FF] border border-slate-200 text-xs text-slate-700 leading-relaxed">
                      <strong className="text-[#171E24]">
                        {isId ? 'Catatan Harga Enterprise:' : 'Enterprise Pricing Note:'}
                      </strong>{' '}
                      {activePackage.commercialNote}
                    </p>
                  )}
                </div>

                <div className="space-y-6">
                  <div>
                    <h4 className="font-heading font-bold text-sm text-[#171E24] mb-3">
                      {isId ? 'Deliverables Utama' : 'Key Deliverables'}
                    </h4>
                    <ul className="space-y-2">
                      {activePackage.deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                          <span className="material-symbols-outlined text-[#171E24]/70 text-[16px] mt-0.5 shrink-0">
                            inventory_2
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 border-t border-slate-200">
                    <h4 className="font-heading font-bold text-sm text-[#171E24] mb-3">
                      {isId ? 'Batasan Layanan & Ruang Lingkup' : 'Service Scope & Boundaries'}
                    </h4>
                    <ul className="space-y-2">
                      {activePackage.serviceBoundaries.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                          <span className="material-symbols-outlined text-slate-400 text-[16px] mt-0.5 shrink-0">
                            info
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Add-on Services */}
              <div className="pt-6 border-t border-slate-200">
                <h4 className="font-heading font-bold text-sm text-[#171E24] mb-3">
                  {isId ? 'Layanan Tambahan (Add-On)' : 'Optional Add-On Services'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5">
                  {activePackage.addOns.map((addon) => (
                    <div
                      key={addon.name}
                      className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 text-xs sm:text-[13px]"
                    >
                      <span className="text-slate-700">{addon.name}</span>
                      <span className="font-mono font-semibold text-[#171E24] whitespace-nowrap tabular-nums">
                        {addon.price}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Relevant Business Demos from the 24-Demo Catalog */}
              {relevantDemos.length > 0 && (
                <div className="pt-6 border-t border-slate-200">
                  <div className="flex items-baseline justify-between gap-2 mb-3.5">
                    <h4 className="font-heading font-bold text-sm text-[#171E24]">
                      {isId
                        ? `Demo Bisnis Relevan untuk Paket ${activePackage.name}`
                        : `Relevant Business Demos for ${activePackage.name}`}
                    </h4>
                    <span className="text-[11px] text-slate-500">
                      {isId
                        ? 'Coba langsung pengalaman interaktif'
                        : 'Try live interactive previews'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {relevantDemos.map((demo) => (
                      <button
                        key={demo.slug}
                        type="button"
                        onClick={() => handleOpenDemo(demo.slug)}
                        className="group text-left p-3.5 rounded-xl border border-slate-200 bg-[#F0F7FF]/50 hover:bg-white hover:border-[#2F70F2] transition-all cursor-pointer flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500 truncate">
                            {demo.categoryTitle}
                          </div>
                          <div className="font-heading font-bold text-sm text-[#171E24] group-hover:text-[#2F70F2] transition-colors truncate mt-0.5">
                            {demo.businessName}
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#2F70F2] transition-colors shrink-0" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Sticky Footer CTA */}
            <div className="px-4 sm:px-7 py-4 border-t border-slate-200 bg-[#F0F7FF]/70 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-600 text-center sm:text-left">
                {isId ? (
                  <>
                    Tertarik dengan{' '}
                    <strong className="text-[#171E24]">
                      Paket {activePackage.name} ({activePackage.priceDisplay})
                    </strong>
                    ? Lanjutkan ke formulir konsultasi.
                  </>
                ) : (
                  <>
                    Interested in{' '}
                    <strong className="text-[#171E24]">
                      {activePackage.name} ({activePackage.priceDisplay})
                    </strong>
                    ? Continue to the consultation form.
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActivePackageId(null)}
                  className="w-auto max-w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#171E24] transition-colors cursor-pointer"
                >
                  {isId ? 'Tutup' : 'Close'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const selected = activePackage;
                    setActivePackageId(null);
                    emitPackageSelection(selected);
                  }}
                  className="w-auto max-w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <span>{activePackage.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
