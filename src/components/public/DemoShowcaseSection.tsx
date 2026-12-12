import React, { useMemo, useState } from 'react';
import { type Language } from '../../i18n';
import {
  DEMO_CATEGORIES,
  DEMO_LIST,
  type DemoCategoryId,
  type DemoWebsiteConfig,
} from '../../data/demoWebsites';
import { recordLeadTouchpoint } from '../../lib/leadTracking';
import { DemoImage } from '../demo/shared/DemoPrimitives';

interface DemoShowcaseSectionProps {
  currentLang: Language;
  onNavigate: (path: string) => void;
  onConsultSimilar?: (demo: DemoWebsiteConfig) => void;
  onRequestCustomDemo?: () => void;
  /** When true (Homepage default), displays 6 curated featured demos on "All" until filtered or expanded */
  compactHomepage?: boolean;
}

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
  onRequestCustomDemo,
  compactHomepage = true,
}) => {
  const [activeCategory, setActiveCategory] = useState<DemoCategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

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
      if (activeCategory !== 'all' && demo.categoryId !== activeCategory) return false;
      if (!q) return true;
      return (
        demo.businessName.toLowerCase().includes(q) ||
        demo.categoryTitle.toLowerCase().includes(q) ||
        demo.industryLabel.toLowerCase().includes(q) ||
        demo.shortDescription.toLowerCase().includes(q) ||
        demo.features.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

  const isCompactView =
    compactHomepage && activeCategory === 'all' && searchQuery.trim().length === 0;

  const displayedDemos = useMemo(() => {
    if (!isCompactView) return filteredDemos;
    const featured = FEATURED_HOMEPAGE_SLUGS.map((slug) =>
      DEMO_LIST.find((d) => d.slug === slug)
    ).filter((d): d is DemoWebsiteConfig => Boolean(d));
    return featured.length > 0 ? featured : filteredDemos.slice(0, 6);
  }, [filteredDemos, isCompactView]);

  const handleConsultClick = (demo: DemoWebsiteConfig) => {
    recordLeadTouchpoint('Demo Showcase', `Demo: ${demo.categoryTitle} (${demo.businessName})`);
    if (onConsultSimilar) {
      onConsultSimilar(demo);
    } else {
      onNavigate('/konsultasi');
    }
  };

  return (
    <section
      id="inspirasi"
      className="py-16 lg:py-20 bg-ice overflow-x-clip"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Compact Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-blue font-semibold tracking-wider mb-1.5">
              {currentLang === 'id'
                ? 'Demo Website Interaktif · 10 Industri'
                : 'Interactive Website Demos · 10 Industries'}
            </p>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl lg:text-[34px] text-navy tracking-tight [text-wrap:balance]">
              {currentLang === 'id'
                ? 'Contoh Website Bisnis yang Bisa Langsung Anda Coba'
                : 'Interactive Business Websites Ready to Explore'}
            </h2>
            <p className="text-neutral-muted text-sm sm:text-base mt-2 leading-relaxed">
              {currentLang === 'id'
                ? 'Eksplorasi 24 demo website sesuai alur industri—mulai dari e-commerce, booking layanan, reservasi hotel, hingga portal properti.'
                : 'Explore 24 industry-tailored demos—from e-commerce and booking systems to hospitality and property portals.'}
            </p>
          </div>

          {/* Compact Search Input */}
          <div className="w-full lg:w-72 shrink-0">
            <label htmlFor="demo-search" className="sr-only">
              Cari demo website berdasarkan industri atau fitur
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
                placeholder="Cari industri atau fitur..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-neutral-border text-sm text-navy placeholder:text-slate-400 focus:outline-none focus:border-blue transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy p-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category Filter Controls */}
        <div className="mb-7">
          {/* Mobile Dropdown */}
          <div className="md:hidden">
            <label htmlFor="mobile-demo-cat" className="sr-only">
              Filter Kategori Industri
            </label>
            <select
              id="mobile-demo-cat"
              value={activeCategory}
              onChange={(e) => setActiveCategory(e.target.value as DemoCategoryId | 'all')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-neutral-border text-sm font-medium text-navy focus:outline-none focus:border-blue"
            >
              <option value="all">
                {compactHomepage ? `Pilihan Utama (6 dari ${categoryCounts.all})` : `Semua Industri (${categoryCounts.all})`}
              </option>
              {DEMO_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({categoryCounts[cat.id]})
                </option>
              ))}
            </select>
          </div>

          {/* Desktop & Tablet Horizontal Category Filter */}
          <div className="hidden md:flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeCategory === 'all'
                  ? 'bg-navy text-white'
                  : 'bg-white border border-neutral-border text-slate-600 hover:text-navy hover:border-slate-300'
              }`}
            >
              {compactHomepage ? 'Unggulan' : `Semua (${categoryCounts.all})`}
            </button>
            {DEMO_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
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

        {/* Empty State */}
        {displayedDemos.length === 0 ? (
          <div className="bg-white rounded-2xl border border-neutral-border p-10 text-center space-y-2.5">
            <h3 className="font-heading font-bold text-base text-navy">
              Tidak ditemukan demo untuk "{searchQuery}"
            </h3>
            <p className="text-xs text-neutral-muted">
              Coba kata kunci seperti hotel, bengkel, klinik, kopi, properti, atau reset filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="mt-2 px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-blue transition-colors cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          /* Clean 3-Col Desktop / 2-Col Tablet / Horizontal Snap Carousel on Mobile (Compact Mode) */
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
                    ? 'w-[82vw] max-w-[330px] shrink-0 snap-center sm:w-auto sm:max-w-none sm:shrink'
                    : ''
                }`}
              >
                {/* Clean 16:10 Preview Thumbnail */}
                <div className="aspect-[16/10] overflow-hidden relative bg-slate-100">
                  <DemoImage
                    src={demo.heroImage}
                    alt={`${demo.businessName} — ${demo.categoryTitle}`}
                    accentColor={demo.accentColor}
                    fallbackLabel={demo.businessName}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy/75 via-navy/15 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <div className="text-[11px] font-mono text-white/80 truncate">
                      {demo.categoryTitle}
                    </div>
                    <h3 className="font-heading font-bold text-base leading-snug truncate">
                      {demo.businessName}
                    </h3>
                  </div>
                </div>

                {/* Concise Card Body */}
                <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 gap-4">
                  <p className="text-neutral-muted text-xs sm:text-[13px] leading-relaxed line-clamp-2">
                    {demo.shortDescription}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-neutral-border/70">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/demo/${demo.slug}`)}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-lg bg-navy hover:bg-blue text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Lihat Demo</span>
                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleConsultClick(demo)}
                      className="text-xs font-medium text-neutral-muted hover:text-blue transition-colors cursor-pointer whitespace-nowrap py-1.5 px-1"
                    >
                      Konsultasikan
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Streamlined Footer Bar: View All Demos + Custom Demo Link */}
        <div className="mt-8 pt-6 border-t border-neutral-border flex flex-col sm:flex-row items-center justify-between gap-4">
          {compactHomepage ? (
            <button
              type="button"
              onClick={() => onNavigate('/demos')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-navy hover:text-white text-navy border border-neutral-border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Lihat Semua Demo ({DEMO_LIST.length})</span>
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                grid_view
              </span>
            </button>
          ) : (
            <div className="text-xs text-neutral-muted">
              Menampilkan <strong className="text-navy tabular-nums">{displayedDemos.length}</strong> dari{' '}
              <strong className="text-navy tabular-nums">{DEMO_LIST.length}</strong> demo website interaktif.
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
            className="text-xs sm:text-sm font-semibold text-blue hover:text-blue-hover transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>Butuh demo khusus sesuai alur bisnis? Minta Demo Khusus</span>
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
