import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { type Language } from '../../i18n';
import {
  DEMO_CATEGORIES,
  DEMO_LIST,
  type DemoCategoryId,
  type DemoWebsiteConfig,
} from '../../data/demoWebsites';
import {
  MOBILE_APP_SHOWCASE_ITEMS,
  type MobileAppShowcaseItem,
} from '../../data/mobileDemos';
import { recordLeadTouchpoint } from '../../lib/leadTracking';
import { DemoImage } from '../demo/shared/DemoPrimitives';
import { ELANE_IMAGES } from '../../data/elaneBoutique';
import { PageBreadcrumb } from '../common/PageBreadcrumb';
import {
  localizeDemoCategory,
  localizeMobileShowcaseItem,
} from '../../data/bilingualCatalogs';
import { PrecisionCircuitFrame, TechnologyWave } from './TechVisualMotifs';

interface DemoShowcaseSectionProps {
  currentLang: Language;
  onNavigate: (path: string) => void;
  onConsultSimilar?: (demo: DemoWebsiteConfig) => void;
  onConsultMobileApp?: (app: MobileAppShowcaseItem) => void;
  onRequestCustomDemo?: () => void;
  /** When true (Homepage default), displays curated featured website demos + 2 flagship mobile app demos */
  compactHomepage?: boolean;
  /** When true (/demos page), renders H1 instead of H2 for proper single-H1 document hierarchy */
  asPage?: boolean;
}

type PrimaryShowcaseCategory = 'both' | 'website' | 'app';

const FEATURED_HOMEPAGE_SLUGS = [
  'toko-baju',
  'bengkel',
  'hotel-resort',
  'restoran',
  'klinik-medis',
  'developer-properti',
];

export const DemoShowcaseSection: React.FC<DemoShowcaseSectionProps> = ({
  currentLang,
  onNavigate,
  onConsultSimilar,
  onConsultMobileApp,
  onRequestCustomDemo,
  compactHomepage = true,
  asPage = false,
}) => {
  const isId = currentLang === 'id';
  const [primaryCategory, setPrimaryCategory] = useState<PrimaryShowcaseCategory>('both');
  const [activeIndustry, setActiveIndustry] = useState<DemoCategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const localizedCategories = useMemo(
    () => DEMO_CATEGORIES.map((cat) => localizeDemoCategory(cat, currentLang)),
    [currentLang]
  );

  const localizedMobileApps = useMemo(
    () => MOBILE_APP_SHOWCASE_ITEMS.map((app) => localizeMobileShowcaseItem(app, currentLang)),
    [currentLang]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: DEMO_LIST.length };
    for (const cat of DEMO_CATEGORIES) {
      counts[cat.id] = DEMO_LIST.filter((d) => d.categoryId === cat.id).length;
    }
    return counts;
  }, []);

  const filteredDemos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DEMO_LIST.filter((demo) => {
      if (activeIndustry !== 'all' && demo.categoryId !== activeIndustry) return false;
      if (!q) return true;
      return (
        demo.businessName.toLowerCase().includes(q) ||
        demo.categoryTitle.toLowerCase().includes(q) ||
        demo.industryLabel.toLowerCase().includes(q) ||
        demo.shortDescription.toLowerCase().includes(q) ||
        demo.features.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [activeIndustry, searchQuery]);

  const filteredMobileApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return localizedMobileApps;
    return localizedMobileApps.filter(
      (app) =>
        app.name.toLowerCase().includes(q) ||
        app.subtitle.toLowerCase().includes(q) ||
        app.categoryLabel.toLowerCase().includes(q) ||
        app.shortDescription.toLowerCase().includes(q) ||
        app.highlights.some((h) => h.toLowerCase().includes(q))
    );
  }, [localizedMobileApps, searchQuery]);

  const isCompactView =
    compactHomepage && activeIndustry === 'all' && searchQuery.trim().length === 0;

  const displayedDemos = useMemo(() => {
    if (!isCompactView) return filteredDemos;
    const featured = FEATURED_HOMEPAGE_SLUGS.map((slug) =>
      DEMO_LIST.find((d) => d.slug === slug)
    ).filter((d): d is DemoWebsiteConfig => Boolean(d));
    return featured.length > 0 ? featured : filteredDemos.slice(0, 6);
  }, [filteredDemos, isCompactView]);

  const showWebsiteSection = primaryCategory === 'both' || primaryCategory === 'website';
  const showAppSection = primaryCategory === 'both' || primaryCategory === 'app';

  const handleConsultWebsite = (demo: DemoWebsiteConfig) => {
    recordLeadTouchpoint('Demo Showcase', `Demo: ${demo.categoryTitle} (${demo.businessName})`);
    if (onConsultSimilar) {
      onConsultSimilar(demo);
    } else {
      onNavigate('/konsultasi');
    }
  };

  const handleConsultApp = (app: MobileAppShowcaseItem) => {
    recordLeadTouchpoint('Demo Showcase', `Demo Aplikasi: ${app.name}`);
    if (onConsultMobileApp) {
      onConsultMobileApp(app);
    } else {
      onNavigate('/konsultasi');
    }
  };

  const togglePrimaryTab = (tab: 'website' | 'app') => {
    setPrimaryCategory((prev) => (prev === tab ? 'both' : tab));
  };

  return (
    <section
      id="inspirasi"
      className="relative py-16 lg:py-20 bg-ice overflow-x-clip"
    >
      <PrecisionCircuitFrame variant="section" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
        {asPage && (
          <PageBreadcrumb
            items={[
              { label: isId ? 'Beranda' : 'Home', href: '/' },
              { label: isId ? 'Demo Website & Aplikasi' : 'Website & App Demos' },
            ]}
            onNavigate={onNavigate}
            className="mb-5"
          />
        )}

        {/* Top Showcase Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-blue font-semibold tracking-wider mb-1.5">
              {currentLang === 'id'
                ? 'Smart Tech Demo Showcase · Demo Website & Demo Aplikasi'
                : 'Smart Tech Demo Showcase · Website & Mobile App Demos'}
            </p>
            {asPage ? (
              <h1 className="type-h2 text-navy">
                {currentLang === 'id'
                  ? 'Eksplorasi Demo Website & Demo Aplikasi Mobile Interaktif'
                  : 'Explore Interactive Website & Mobile Application Demos'}
              </h1>
            ) : (
              <h2 className="type-h2 text-navy">
                {currentLang === 'id'
                  ? 'Eksplorasi Demo Website & Demo Aplikasi Mobile Interaktif'
                  : 'Explore Interactive Website & Mobile Application Demos'}
              </h2>
            )}
            <p className="text-neutral-muted text-sm sm:text-base mt-2 leading-relaxed">
              {currentLang === 'id'
                ? 'Lihat Demo kemampuan pengembangan Smart Tech Digital Indonesia dalam dua kategori utama: Demo Website lintas industri dan Demo Aplikasi Mobile siap uji coba dengan akses registrasi 7 hari.'
                : 'Preview Smart Tech Digital Indonesia capabilities across two clear categories: industry Website Demos and Mobile Application Demos protected by 7-day registered access.'}
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full lg:w-72 shrink-0">
            <label htmlFor="demo-search" className="sr-only">
              {isId ? 'Cari demo website atau demo aplikasi' : 'Search website or mobile app demos'}
            </label>
            <div className="relative">
              <span
                className="material-symbols-outlined text-slate-400 text-lg absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                id="demo-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isId
                    ? 'Cari website, SmartPOS, TumpangGo, marketplace...'
                    : 'Search websites, SmartPOS, TumpangGo, marketplace...'
                }
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-white border border-neutral-border text-sm text-navy placeholder:text-slate-400 focus:outline-none focus:border-blue transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy p-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Exact Two Main Showcase Category Controls: Demo Website & Demo Aplikasi */}
        <div className="mb-10 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3 pb-4 border-b border-neutral-border">
          <div
            role="tablist"
            aria-label={isId ? 'Kategori Utama Showcase Demo' : 'Primary Demo Showcase Categories'}
            className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1 bg-white border border-neutral-border rounded-xl w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={primaryCategory === 'website'}
              onClick={() => togglePrimaryTab('website')}
              className={`min-h-[44px] px-2.5 sm:px-5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 text-center ${
                primaryCategory === 'website'
                  ? 'bg-navy text-white'
                  : 'text-slate-700 hover:text-navy hover:bg-slate-50'
              }`}
            >
              <span className="material-symbols-outlined text-[17px] shrink-0" aria-hidden="true">
                language
              </span>
              <span className="truncate">{isId ? 'Demo Website' : 'Website Demos'}</span>
              <span className="text-[11px] opacity-75 tabular-nums shrink-0">({DEMO_LIST.length + 1})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={primaryCategory === 'app'}
              onClick={() => togglePrimaryTab('app')}
              className={`min-h-[44px] px-2.5 sm:px-5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 text-center ${
                primaryCategory === 'app'
                  ? 'bg-navy text-white'
                  : 'text-slate-700 hover:text-navy hover:bg-slate-50'
              }`}
            >
              <span className="material-symbols-outlined text-[17px] shrink-0" aria-hidden="true">
                smartphone
              </span>
              <span className="truncate">{isId ? 'Demo Aplikasi' : 'Mobile App Demos'}</span>
              <span className="text-[11px] opacity-75 tabular-nums shrink-0">
                ({MOBILE_APP_SHOWCASE_ITEMS.length})
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-neutral-muted">
            {primaryCategory !== 'both' ? (
              <button
                type="button"
                onClick={() => setPrimaryCategory('both')}
                className="min-h-[36px] font-semibold text-blue hover:text-blue-hover transition-colors cursor-pointer"
              >
                {isId ? 'Tampilkan Kedua Kategori' : 'Show Both Categories'}
              </button>
            ) : (
              <span>
                {isId
                  ? 'Akses demo berlaku 7 × 24 jam setelah registrasi singkat'
                  : 'Demo access remains active for 7 × 24 hours after brief registration'}
              </span>
            )}
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* KATEGORI 1: DEMO WEBSITE                                               */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {showWebsiteSection && (
          <div id="demo-website" className="mb-14">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <p className="text-xs font-mono text-blue font-semibold">
                  {isId
                    ? '01. Kategori Utama · Koleksi Website Bisnis'
                    : '01. Primary Category · Business Website Collection'}
                </p>
                <h3 className="font-heading font-bold text-xl sm:text-2xl text-navy mt-0.5">
                  {isId ? 'Demo Website' : 'Website Demos'}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-muted mt-1">
                  {isId
                    ? 'Seluruh koleksi demo website industri (E-Commerce, Fashion Rental, F&B, Hotel, Klinik, Properti, hingga Otomotif).'
                    : 'Complete industry website demo showcase covering E-Commerce, Fashion Rental, F&B, Hospitality, Clinics, Real Estate, and Automotive.'}
                </p>
              </div>
            </div>

            {/* Industry Sub-Filter inside Demo Website */}
            <div className="mb-6">
              <div className="md:hidden">
                <label htmlFor="mobile-demo-cat" className="sr-only">
                  {isId ? 'Filter Bisnis Demo Website' : 'Filter Website Demo Industry'}
                </label>
                <select
                  id="mobile-demo-cat"
                  value={activeIndustry}
                  onChange={(e) => setActiveIndustry(e.target.value as DemoCategoryId | 'all')}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-neutral-border text-sm font-medium text-navy focus:outline-none focus:border-blue"
                >
                  <option value="all">
                    {compactHomepage
                      ? isId
                        ? `Pilihan Utama (6 dari ${categoryCounts.all})`
                        : `Featured Picks (6 of ${categoryCounts.all})`
                      : isId
                        ? `Semua Bidang Usaha (${categoryCounts.all})`
                        : `All Industries (${categoryCounts.all})`}
                  </option>
                  {localizedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({categoryCounts[cat.id]})
                    </option>
                  ))}
                </select>
              </div>

              <div className="hidden md:flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() => setActiveIndustry('all')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeIndustry === 'all'
                      ? 'bg-navy text-white'
                      : 'bg-white border border-neutral-border text-slate-600 hover:text-navy hover:border-slate-300'
                  }`}
                >
                  {compactHomepage
                    ? isId
                      ? 'Unggulan'
                      : 'Featured'
                    : isId
                      ? `Semua (${categoryCounts.all})`
                      : `All (${categoryCounts.all})`}
                </button>
                {localizedCategories.map((cat) => {
                  const isActive = activeIndustry === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveIndustry(cat.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-navy text-white font-semibold'
                          : 'bg-white border border-neutral-border text-slate-600 hover:text-navy hover:border-slate-300'
                      }`}
                    >
                      {cat.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Featured Website Demo: ÉLANE BOUTIQUE (Preserved) */}
            {(activeIndustry === 'all' ||
              activeIndustry === 'retail-ecommerce' ||
              searchQuery.trim().length > 0) &&
              (() => {
                const q = searchQuery.trim().toLowerCase();
                const matchesElane =
                  !q ||
                  [
                    'fashion',
                    'rental',
                    'boutique',
                    'elane',
                    'e-commerce',
                    'wedding',
                    'party',
                    'qipao',
                    'cheongsam',
                    'chinese',
                    'gaun',
                    'baju',
                  ].some((kw) => kw.includes(q) || q.includes(kw));

                if (!matchesElane) return null;

                return (
                  <article className="mb-7 bg-white rounded-2xl border border-[#C7A46A]/55 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 group">
                    <div className="lg:col-span-5 relative aspect-[16/10] lg:aspect-auto lg:min-h-[260px] overflow-hidden bg-[#382B29]">
                      <DemoImage
                        src={ELANE_IMAGES.heroEditorial}
                        alt="Fashion Rental & Boutique Website — ÉLANE BOUTIQUE"
                        accentColor="#6D263D"
                        fallbackLabel="ÉLANE BOUTIQUE"
                        sizes="(max-width: 1024px) 94vw, 42vw"
                        className="w-full h-full object-cover object-[50%_20%] group-hover:scale-[1.03] transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#241A18]/75 via-[#241A18]/20 to-transparent" />
                      <PrecisionCircuitFrame variant="card-corners" />
                      <div className="absolute bottom-4 left-5 right-5 text-white">
                        <span className="text-[10px] uppercase tracking-[0.22em] text-[#C7A46A] font-medium block">
                          ÉLANE BOUTIQUE · Custom Showcase
                        </span>
                        <p className="font-heading text-xl mt-0.5">
                          Dress Beautifully. Celebrate Every Moment.
                        </p>
                      </div>
                    </div>

                    <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-muted">
                          <span className="font-semibold text-[#6D263D]">
                            E-Commerce &amp; Fashion Rental
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>3 Independent Collections</span>
                          <span aria-hidden="true">·</span>
                          <span>Shopping Cart &amp; 3-Session Rental Booking</span>
                        </div>
                        <h4 className="font-heading font-bold text-xl sm:text-2xl text-navy">
                          Fashion Rental &amp; Boutique Website
                        </h4>
                        <p className="text-neutral-muted text-sm leading-relaxed">
                          {isId
                            ? 'Website butik fashion kustom dengan tiga koleksi terpisah (Wedding Collection, Party Wear & Family, Chinese Traditional Wear), pembelian online, dan sistem jadwal fitting penyewaan.'
                            : 'Custom luxury fashion boutique website featuring three independent collections (Wedding Collection, Party Wear & Family, Chinese Traditional Wear), online checkout, and 3-session fitting booking.'}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-neutral-border/70 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3.5 sm:gap-4">
                        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                          <button
                            type="button"
                            onClick={() => onNavigate('/demo/fashion-boutique')}
                            aria-label={
                              isId
                                ? 'Lihat Demo Fashion Rental & Boutique Website'
                                : 'View Fashion Rental & Boutique Website Demo'
                            }
                            className="w-auto max-w-full inline-flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-5 rounded-lg bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                          >
                            <span>{isId ? 'Lihat Demo' : 'View Demo'}</span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onNavigate('/demo/fashion-boutique')}
                            className="w-auto max-w-full min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center px-3.5 sm:px-0 rounded-lg border border-[#6D263D]/25 sm:border-0 text-xs font-semibold text-[#6D263D] hover:underline cursor-pointer"
                          >
                            {isId ? 'Ajukan Akses Demo' : 'Request Demo Access'}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 text-xs text-neutral-muted">
                          <button
                            type="button"
                            onClick={() => onNavigate('/elane-boutique/wedding-collection')}
                            className="hover:text-[#6D263D] transition-colors cursor-pointer"
                          >
                            Wedding Collection
                          </button>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onNavigate('/elane-boutique/party-wear-family')}
                            className="hover:text-[#6D263D] transition-colors cursor-pointer"
                          >
                            Party Wear &amp; Family
                          </button>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onNavigate('/elane-boutique/chinese-collection')}
                            className="hover:text-[#6D263D] transition-colors cursor-pointer"
                          >
                            Chinese Collection
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })()}

            {/* Existing 24 Industry Website Demo Cards (Preserved) */}
            {displayedDemos.length === 0 ? (
              <div className="bg-white rounded-2xl border border-neutral-border p-10 text-center space-y-2.5">
                <h4 className="font-heading font-bold text-base text-navy">
                  {isId
                    ? `Tidak ditemukan demo website untuk "${searchQuery}"`
                    : `No website demos found for "${searchQuery}"`}
                </h4>
                <p className="text-xs text-neutral-muted">
                  {isId
                    ? 'Coba kata kunci seperti hotel, bengkel, klinik, kopi, properti, atau reset filter.'
                    : 'Try keywords like hotel, workshop, clinic, coffee, property, or reset the filter.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveIndustry('all');
                  }}
                  className="mt-2 px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-blue transition-colors cursor-pointer"
                >
                  {isId ? 'Atur Ulang Filter' : 'Reset Filter'}
                </button>
              </div>
            ) : (
              <div
                className={
                  compactHomepage
                    ? 'flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-5 sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible'
                    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
                }
              >
                {displayedDemos.map((demo) => (
                  <article
                    key={demo.slug}
                    className={`bg-white rounded-xl border border-neutral-border hover:border-blue/60 overflow-hidden transition-all duration-200 flex flex-col group ${
                      compactHomepage
                        ? 'w-[84vw] max-w-[335px] shrink-0 snap-center sm:w-auto sm:max-w-none sm:shrink'
                        : ''
                    }`}
                  >
                    {/* 16:10 Preview Thumbnail */}
                    <div className="aspect-[16/10] overflow-hidden relative bg-slate-100">
                      <DemoImage
                        src={demo.heroImage}
                        alt={`${demo.businessName} — ${demo.categoryTitle}`}
                        accentColor={demo.accentColor}
                        fallbackLabel={demo.businessName}
                        sizes="(max-width: 640px) 84vw, (max-width: 1024px) 48vw, 400px"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/20 to-transparent" />
                      <PrecisionCircuitFrame variant="card-corners" />
                      <div className="absolute bottom-3 left-4 right-4 text-white">
                        <div className="text-[11px] text-white/85 truncate">
                          {demo.industryLabel} · {demo.categoryTitle}
                        </div>
                        <h4 className="font-heading font-bold text-base leading-snug truncate">
                          {demo.businessName}
                        </h4>
                      </div>
                    </div>

                    {/* Card Body with Description + Featured Capabilities + Access CTA */}
                    <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 gap-4">
                      <div className="space-y-3">
                        <p className="text-neutral-muted text-xs sm:text-[13px] leading-relaxed line-clamp-2">
                          {demo.shortDescription}
                        </p>

                        {/* Fitur Unggulan (Clean Unboxed List) */}
                        <ul className="space-y-1 text-[11px] text-slate-600">
                          {demo.features.slice(0, 3).map((feat) => (
                            <li key={feat} className="truncate">
                              · {feat}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-3 border-t border-neutral-border/70 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/demo/${demo.slug}`)}
                            aria-label={
                              isId
                                ? `Lihat Demo ${demo.businessName}`
                                : `View Demo ${demo.businessName}`
                            }
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] py-2 px-4 rounded-lg bg-navy hover:bg-blue text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <span>{isId ? 'Lihat Demo' : 'View Demo'}</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleConsultWebsite(demo)}
                            className="min-h-[44px] text-xs font-medium text-neutral-muted hover:text-blue transition-colors cursor-pointer py-2 px-2"
                          >
                            {isId ? 'Konsultasikan' : 'Consult Us'}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigate(`/demo/${demo.slug}`)}
                          className="min-h-[36px] text-[11px] font-medium text-blue hover:text-blue-hover transition-colors cursor-pointer inline-flex items-center gap-1 text-left"
                        >
                          <span>
                            {isId
                              ? 'Ajukan Akses Demo (7 Hari)'
                              : 'Request Demo Access (7 Days)'}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* KATEGORI 2: DEMO APLIKASI (TUMPANGGO, MARKETPLACE, SMARTPOS)          */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {showAppSection && (
          <div id="demo-aplikasi" className="mb-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <p className="text-xs font-mono text-blue font-semibold">
                  {isId
                    ? '02. Kategori Utama · Contoh Aplikasi Mobile Android & iOS'
                    : '02. Primary Category · Android & iOS Mobile Application Demos'}
                </p>
                <h3 className="font-heading font-bold text-xl sm:text-2xl text-navy mt-0.5">
                  {isId ? 'Demo Aplikasi' : 'Mobile App Demos'}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-muted mt-1 max-w-2xl">
                  {isId
                    ? 'Simulasi aplikasi mobile interaktif yang nyaman dicoba langsung melalui smartphone maupun komputer, terhubung penuh dengan sistem registrasi akses demo 7 hari.'
                    : 'Interactive mobile app simulations built for smooth preview on both smartphones and desktop browsers, protected by our 7-day registered demo access system.'}
                </p>
              </div>
            </div>

            {filteredMobileApps.length === 0 ? (
              <div className="bg-white rounded-2xl border border-neutral-border p-8 text-center">
                <p className="text-sm font-semibold text-navy">
                  {isId
                    ? `Tidak ditemukan demo aplikasi untuk "${searchQuery}"`
                    : `No mobile app demos found for "${searchQuery}"`}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredMobileApps.map((app) => (
                  <article
                    key={app.id}
                    className="bg-white rounded-2xl border border-neutral-border hover:border-blue/60 overflow-hidden shadow-xs transition-all duration-200 flex flex-col group"
                  >
                    {/* 4:3 High-Fidelity Mobile Product Preview Image */}
                    <div className="aspect-[16/10] overflow-hidden relative bg-slate-100">
                      <DemoImage
                        src={app.thumbnail}
                        alt={app.name}
                        accentColor={app.accentColor}
                        fallbackLabel={app.name}
                        sizes="(max-width: 1024px) 94vw, 600px"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/25 to-transparent" />
                      <PrecisionCircuitFrame variant="card-corners" />
                      <div className="absolute bottom-4 left-5 right-5 text-white">
                        <p className="text-[11px] text-white/85 font-medium">
                          {app.categoryLabel} · {app.platformLabel}
                        </p>
                        <h4 className="font-heading font-bold text-lg sm:text-xl leading-snug mt-0.5">
                          {app.name}
                        </h4>
                      </div>
                    </div>

                    {/* Card Details */}
                    <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
                      <div className="space-y-3">
                        <p className="text-xs font-semibold text-navy">{app.subtitle}</p>
                        <p className="text-neutral-muted text-xs sm:text-sm leading-relaxed">
                          {app.shortDescription}
                        </p>

                        {/* Core Modules / Highlights */}
                        <ul className="space-y-1.5 pt-1 text-xs text-slate-700">
                          {app.highlights.map((item) => (
                            <li key={item} className="leading-relaxed">
                              · {item}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-4 border-t border-neutral-border/70 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/demo/${app.slug}`)}
                            aria-label={
                              isId ? `Lihat Demo ${app.name}` : `View Demo ${app.name}`
                            }
                            className="w-auto max-w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-navy hover:bg-blue text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                          >
                            <span>{isId ? 'Lihat Demo' : 'View Demo'}</span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onNavigate(`/demo/${app.slug}`)}
                            className="w-auto max-w-full min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1 px-3.5 sm:px-0 rounded-xl border border-blue/25 sm:border-0 text-xs font-semibold text-blue hover:text-blue-hover transition-colors cursor-pointer"
                          >
                            <span>{isId ? 'Ajukan Akses Demo' : 'Request Demo Access'}</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleConsultApp(app)}
                          className="w-auto self-start sm:self-auto min-h-[40px] sm:min-h-[36px] text-xs font-medium text-neutral-muted hover:text-navy transition-colors cursor-pointer text-left sm:text-right"
                        >
                          {isId ? 'Konsultasikan' : 'Consult Us'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Streamlined Footer Bar */}
        <div className="relative overflow-hidden mt-8 rounded-2xl bg-white/75 border border-neutral-border px-5 py-4 sm:px-6 sm:py-5">
          <TechnologyWave surface="light" />
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 sm:gap-4">
            {compactHomepage ? (
              <a
                href="/demos"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/demos');
                }}
                className="w-auto max-w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-white hover:bg-navy hover:text-white text-navy border border-neutral-border text-xs sm:text-sm font-semibold transition-colors cursor-pointer text-left sm:text-center"
              >
                <span>
                  {isId
                    ? `Lihat Semua Demo (${DEMO_LIST.length + 1} Website & ${MOBILE_APP_SHOWCASE_ITEMS.length} Aplikasi)`
                    : `View All Demos (${DEMO_LIST.length + 1} Websites & ${MOBILE_APP_SHOWCASE_ITEMS.length} Mobile Apps)`}
                </span>
                <span className="material-symbols-outlined text-base shrink-0" aria-hidden="true">
                  grid_view
                </span>
              </a>
            ) : (
              <div className="text-xs text-neutral-muted">
                {isId ? 'Menampilkan ' : 'Showing '}
                <strong className="text-navy tabular-nums">
                  {(showWebsiteSection ? displayedDemos.length + 1 : 0) +
                    (showAppSection ? filteredMobileApps.length : 0)}
                </strong>{' '}
                {isId
                  ? 'demo interaktif dalam 2 kategori utama (Demo Website & Demo Aplikasi).'
                  : 'interactive demos across 2 primary categories (Website Demos & Mobile App Demos).'}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                recordLeadTouchpoint('Demo Showcase', 'Permintaan Demo Khusus — Demo Showcase');
                if (onRequestCustomDemo) {
                  onRequestCustomDemo();
                } else {
                  onNavigate('/konsultasi');
                }
              }}
              className="w-auto max-w-full min-h-[44px] text-xs sm:text-sm font-semibold text-blue hover:text-blue-hover transition-colors inline-flex items-center justify-start sm:justify-end gap-1.5 cursor-pointer text-left sm:text-right"
            >
              <span>
                {isId
                  ? 'Butuh demo khusus sesuai alur bisnis? Minta Demo Khusus'
                  : 'Need a custom demo tailored to your workflow? Request Custom Demo'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
