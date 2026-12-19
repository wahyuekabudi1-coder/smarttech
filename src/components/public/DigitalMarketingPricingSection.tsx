import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { type Language } from '../../i18n';
import {
  DIGITAL_MARKETING_PACKAGES,
  GOOGLE_ADS_INVESTMENT_GUIDE,
  type DigitalMarketingPackageConfig,
  type DigitalMarketingTierId,
} from '../../data/pricingPackages';
import { DIGITAL_MARKETING_FAQ } from '../../data/servicesCatalog';
import { PageBreadcrumb } from '../common/PageBreadcrumb';
import {
  getLocalizedFaqs,
  getLocalizedGoogleAdsGuide,
  localizeDigitalMarketingPackage,
} from '../../data/bilingualCatalogs';
import { MinimalDigitalLines } from './TechVisualMotifs';

export interface SelectedDigitalMarketingPayload {
  packageId: DigitalMarketingTierId | 'custom';
  packageName: string;
  priceDisplay: string;
  billingPeriod: string;
  campaignQuota: string;
  monthlyFee?: number;
  subcategory: string;
  ctaLabel: string;
}

interface DigitalMarketingPricingSectionProps {
  currentLang: Language;
  onSelectPackage: (selection: SelectedDigitalMarketingPayload) => void;
  onNavigate?: (path: string) => void;
  asPage?: boolean;
}

export const DigitalMarketingPricingSection: React.FC<DigitalMarketingPricingSectionProps> = ({
  currentLang,
  onSelectPackage,
  onNavigate,
  asPage = false,
}) => {
  const isId = currentLang === 'id';
  const [packages, setPackages] = useState<DigitalMarketingPackageConfig[]>(DIGITAL_MARKETING_PACKAGES);
  const [activeMobileIndex, setActiveMobileIndex] = useState<number>(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  // Sync live pricing from Admin-managed backend store
  useEffect(() => {
    let cancelled = false;
    fetch('/api/pricing/digital-marketing')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && payload?.success && Array.isArray(payload.data) && payload.data.length > 0) {
          setPackages(payload.data);
        }
      })
      .catch(() => {
        // Fallback to static DIGITAL_MARKETING_PACKAGES
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visiblePackages = packages
    .filter((p) => p.isActive !== false)
    .map((p) => localizeDigitalMarketingPackage(p, currentLang));
  const investmentGuide = isId
    ? getLocalizedGoogleAdsGuide('id')
    : { ...GOOGLE_ADS_INVESTMENT_GUIDE, ...getLocalizedGoogleAdsGuide('en') };
  const faqItems = isId
    ? DIGITAL_MARKETING_FAQ
    : getLocalizedFaqs('digital-marketing', currentLang);

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const cards = el.querySelectorAll<HTMLElement>('[data-dm-pricing-card]');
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
    const targetCard = el.querySelectorAll<HTMLElement>('[data-dm-pricing-card]')[clamped];
    if (targetCard) {
      el.scrollTo({
        left: Math.max(0, targetCard.offsetLeft - 16),
        behavior: 'smooth',
      });
    }
  };

  const HeadingTag = asPage ? 'h1' : 'h2';

  return (
    <section
      id="harga-digital-marketing"
      className="relative py-16 lg:py-20 bg-[#F0F7FF] border-t border-slate-200 overflow-x-clip"
    >
      <MinimalDigitalLines variant="light" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
        {asPage && (
          <PageBreadcrumb
            items={[
              { label: isId ? 'Beranda' : 'Home', href: '/' },
              { label: isId ? 'Harga' : 'Pricing', href: '/pricing/website-development' },
              { label: isId ? 'Harga Digital Marketing' : 'Digital Marketing Pricing' },
            ]}
            onNavigate={onNavigate}
            className="mb-5"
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
                className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#171E24] transition-colors cursor-pointer text-center inline-flex items-center justify-center"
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
                className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2F70F2] text-white shadow-xs transition-colors cursor-pointer text-center inline-flex items-center justify-center"
              >
                {isId ? 'Harga Digital Marketing' : 'Digital Marketing Pricing'}
              </a>
            </div>
          </div>
        )}

        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 lg:mb-12">
          <div className="flex items-center justify-center gap-2 text-xs font-mono font-semibold text-[#2F70F2] tracking-wider mb-2.5">
            <span>{isId ? 'Harga Digital Marketing' : 'Digital Marketing Pricing'}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-[#171E24]/70">Smart Tech Digital Indonesia</span>
          </div>
          <HeadingTag className="type-display text-[#171E24]">
            {isId ? 'Harga Pengelolaan Google Ads' : 'Google Ads Management Pricing'}
          </HeadingTag>
          <p className="font-heading font-semibold text-base sm:text-lg text-[#2F70F2] mt-2">
            {isId
              ? 'Pengelolaan Kampanye Google Ads Profesional'
              : 'Professional Google Ads Campaign Management'}
          </p>
          <p className="text-slate-600 text-sm sm:text-base mt-2.5 leading-relaxed">
            {isId
              ? 'Biaya jasa pengelolaan kampanye Google Ads secara profesional setiap bulan untuk membantu bisnis membangun kampanye iklan yang terstruktur, efisien, dan terukur.'
              : 'Structured monthly Google Ads campaign management fees to help your business build targeted, efficient, and measurable advertising campaigns.'}
          </p>

          {/* Mandatory Global Clarity Notice */}
          <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-[#171E24]">
            <span className="font-mono font-bold text-[#2F70F2]">
              {isId ? 'Khusus Biaya Pengelolaan' : 'Management Fee Only'}
            </span>
            <span aria-hidden="true" className="text-slate-300">—</span>
            <span className="font-semibold text-slate-700">
              {isId ? 'Anggaran Iklan Tidak Termasuk' : 'Advertising Budget Not Included'}
            </span>
          </div>
          {onNavigate && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold">
              <a
                href="/services/digital-marketing"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/services/digital-marketing');
                }}
                className="inline-flex items-center gap-1 text-[#2F70F2] hover:underline"
              >
                <span>
                  {isId
                    ? 'Lihat Detail Layanan Digital Marketing, SEO & Google Ads'
                    : 'Explore Digital Marketing, SEO & Google Ads Services'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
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
            const isPopular = pkg.isPopular;
            const isEnterprise = pkg.id === 'dm-enterprise';

            return (
              <article
                key={pkg.id}
                data-dm-pricing-card={pkg.id}
                className={`w-[85vw] max-w-[340px] shrink-0 snap-center md:w-auto md:max-w-none md:shrink flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 relative ${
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
                  {/* Quiet Label + MOST POPULAR Tag */}
                  <div className="flex items-center justify-between gap-2 min-h-[24px]">
                    <span
                      className={`text-[11px] font-mono font-semibold tracking-wide ${
                        isPopular ? 'text-[#2F70F2]' : 'text-slate-500'
                      }`}
                    >
                      {pkg.subcategory}
                    </span>
                    {isPopular && pkg.badgeLabel && (
                      <span className="shrink-0 bg-[#2F70F2] text-white text-[10px] font-mono font-bold tracking-wider px-2.5 py-0.5 rounded-md">
                        {pkg.badgeLabel}
                      </span>
                    )}
                  </div>

                  {/* Package Name & Campaign Quota */}
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <h3 className="font-heading font-bold text-2xl text-[#171E24] tracking-tight">
                      {pkg.name}
                    </h3>
                    <span className="font-mono text-xs font-bold text-[#00AEB0] bg-[#E8FBFB] px-2.5 py-1 rounded-lg whitespace-nowrap">
                      {pkg.campaignQuota}
                    </span>
                  </div>

                  <p className="text-slate-600 text-[13px] mt-2 leading-relaxed min-h-[54px]">
                    {pkg.description}
                  </p>

                  {/* Monthly Management Fee Price Block */}
                  <div className="mt-4 pb-4 border-b border-slate-200">
                    <div className="flex items-baseline flex-wrap gap-x-1">
                      <span className="font-heading font-extrabold text-[24px] xl:text-[26px] text-[#171E24] tracking-tight tabular-nums whitespace-nowrap">
                        {pkg.priceDisplay}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {pkg.billingPeriod}
                      </span>
                    </div>

                    {/* MANDATORY TRANSPARENCY LABELS ON EVERY CARD */}
                    <div className="mt-2.5 p-2.5 rounded-lg bg-[#F0F7FF] border border-slate-200/80 space-y-0.5">
                      <div className="text-[11px] font-mono font-bold text-[#2F70F2]">
                        {pkg.managementFeeLabel}
                      </div>
                      <div className="text-[11px] font-medium text-slate-600">
                        {pkg.adBudgetNotice}
                      </div>
                    </div>
                  </div>

                  {/* Scope / Key Features */}
                  <ul className="mt-5 space-y-2.5">
                    {pkg.features.map((feature) => (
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
                </div>

                {/* CTA Action */}
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectPackage({
                        packageId: pkg.id,
                        packageName: pkg.name,
                        priceDisplay: `${pkg.priceDisplay} ${pkg.billingPeriod}`,
                        billingPeriod: pkg.billingPeriod,
                        campaignQuota: pkg.campaignQuota,
                        monthlyFee: pkg.startingPrice,
                        subcategory: pkg.subcategory,
                        ctaLabel: pkg.ctaLabel,
                      })
                    }
                    className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-center ${
                      isPopular
                        ? 'bg-[#2F70F2] hover:bg-[#255ED4] text-white shadow-xs'
                        : isEnterprise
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

        {/* Mobile Carousel Position Indicators (< md) */}
        <div className="flex md:hidden items-center justify-between mt-4 px-1">
          <button
            type="button"
            onClick={() => scrollToMobileCard(activeMobileIndex - 1)}
            disabled={activeMobileIndex === 0}
            aria-label={isId ? 'Paket sebelumnya' : 'Previous package'}
            className="w-10 h-10 rounded-lg border border-slate-200 bg-white text-[#171E24] flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div
            className="flex items-center gap-2"
            role="tablist"
            aria-label={isId ? 'Posisi paket Google Ads' : 'Google Ads package indicator'}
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
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* ====================================================================
            BAGIAN 6 — PENJELASAN TRANSPARANSI BIAYA IKLAN
            "Understanding Your Google Ads Investment"
        ==================================================================== */}
        <div className="mt-14 pt-12 border-t border-slate-200">
          <div className="max-w-3xl mb-7">
            <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
              {isId ? 'Transparansi Biaya Iklan' : 'Advertising Cost Transparency'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
              {investmentGuide.title}
            </h2>
            <p className="text-slate-600 text-xs sm:text-sm mt-1.5 leading-relaxed">
              {isId
                ? 'Pemisahan transparan antara biaya jasa pengelolaan bulanan dan anggaran iklan yang dibayarkan langsung oleh klien ke Google.'
                : 'A clear separation between our monthly management fee and your advertising budget paid directly to Google.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Two Clear Cost Pillars */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {investmentGuide.components.map((comp) => (
                <div
                  key={comp.number}
                  className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="font-mono text-xs font-bold text-[#2F70F2]">
                        {comp.number}.
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 bg-[#F0F7FF] px-2.5 py-0.5 rounded-md">
                        {comp.number === '01'
                          ? isId
                            ? 'Dibayar ke Smart Tech'
                            : 'Paid to Smart Tech'
                          : isId
                            ? 'Dibayar Langsung ke Google'
                            : 'Paid Directly to Google'}
                      </span>
                    </div>
                    <h3 className="font-heading font-bold text-lg text-[#171E24]">
                      {comp.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-600 mt-2.5 leading-relaxed">
                      {comp.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Excluded Items + Mandatory Statement */}
            <div className="lg:col-span-5 bg-[#171E24] text-white rounded-2xl p-6 flex flex-col justify-between space-y-5">
              <div>
                <div className="font-mono text-[11px] text-[#00D2D3] font-semibold tracking-wider uppercase mb-2">
                  {isId ? 'Ketentuan Pemisahan Biaya' : 'Fee Separation Policy'}
                </div>
                <p className="font-heading font-bold text-base text-white leading-snug">
                  &ldquo;{investmentGuide.headlineNotice}&rdquo;
                </p>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  {investmentGuide.explanation}
                </p>

                <div className="mt-4 pt-4 border-t border-white/10">
                  <div className="text-[11px] font-semibold text-slate-200 mb-2">
                    {investmentGuide.excludedCostsTitle}:
                  </div>
                  <ul className="space-y-1.5">
                    {investmentGuide.excludedCosts.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-slate-300">
                        <span className="material-symbols-outlined text-[#00D2D3] text-[15px] mt-0.5 shrink-0" aria-hidden="true">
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
                      ? 'Konsultasi Google Ads Management'
                      : 'Google Ads Management Consultation',
                    priceDisplay: isId ? 'Mulai Rp1.500.000 / bulan' : 'From Rp1,500,000 / month',
                    billingPeriod: isId ? '/ bulan' : '/ month',
                    campaignQuota: isId ? 'Sesuai Kebutuhan' : 'Tailored to Needs',
                    subcategory: 'Google Ads Management',
                    ctaLabel: isId
                      ? 'Diskusikan Strategi Pemasaran Anda'
                      : 'Discuss Your Marketing Strategy',
                  })
                }
                className="w-auto lg:w-full max-w-full self-start lg:self-stretch min-h-[44px] sm:min-h-[46px] py-2.5 sm:py-3 px-5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 text-center"
              >
                <span>
                  {isId
                    ? 'Diskusikan Strategi Pemasaran Anda'
                    : 'Discuss Your Marketing Strategy'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* ====================================================================
            BAGIAN 9 — DIGITAL MARKETING FAQ (7 Questions)
        ==================================================================== */}
        <div className="mt-14 pt-12 border-t border-slate-200">
          <div className="max-w-2xl mb-7">
            <p className="font-mono text-xs text-[#2F70F2] font-semibold tracking-wider mb-1.5">
              {isId ? 'Pertanyaan Umum Digital Marketing' : 'Digital Marketing FAQ'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#171E24] tracking-tight">
              {isId
                ? 'FAQ Google Ads Management & Digital Marketing'
                : 'Google Ads Management & Digital Marketing FAQ'}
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
  );
};
