import React, { useState, useMemo } from 'react';
import { ArrowRight, Calendar, Check } from 'lucide-react';
import {
  ELANE_CATEGORIES,
  ELANE_CATEGORY_ORDER,
  ElaneCategorySlug,
  ElaneProduct,
  getElaneProductsByCategory,
} from '../../data/elaneBoutique';
import { ElaneProductCard } from './ElaneProductCard';
import { ElaneImage } from './ElaneImage';

interface ElaneCategoryPageProps {
  categorySlug: ElaneCategorySlug;
  onNavigate: (path: string) => void;
  onViewProduct: (slug: string) => void;
  onRentProduct: (product: ElaneProduct) => void;
  onBuyQuickAdd: (product: ElaneProduct) => void;
}

export const ElaneCategoryPage: React.FC<ElaneCategoryPageProps> = ({
  categorySlug,
  onNavigate,
  onViewProduct,
  onRentProduct,
  onBuyQuickAdd,
}) => {
  const category = ELANE_CATEGORIES[categorySlug];
  const allCategoryProducts = useMemo(
    () => getElaneProductsByCategory(categorySlug),
    [categorySlug]
  );

  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [modeFilter, setModeFilter] = useState<'all' | 'rent' | 'buy'>('all');

  const filteredProducts = useMemo(() => {
    return allCategoryProducts.filter((product) => {
      if (
        selectedSubcategory !== 'All' &&
        product.subcategory !== selectedSubcategory
      ) {
        return false;
      }
      if (modeFilter === 'rent' && !product.availableForRent) return false;
      if (modeFilter === 'buy' && !product.availableForBuy) return false;
      return true;
    });
  }, [allCategoryProducts, selectedSubcategory, modeFilter]);

  const otherCategories = ELANE_CATEGORY_ORDER.filter(
    (slug) => slug !== categorySlug
  ).map((slug) => ELANE_CATEGORIES[slug]);

  return (
    <div className="bg-[#F8F5EF] text-[#382B29]">
      {/* Dedicated SEM-Ready Editorial Category Hero */}
      <section className="border-b border-[#E8DFD2] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#382B29]/55 mb-10"
          >
            <button
              type="button"
              onClick={() => onNavigate('/elane-boutique')}
              className="hover:text-[#6D263D] transition-colors"
            >
              Home
            </button>
            <span>/</span>
            <span className="text-[#6D263D] font-medium">{category.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
                {category.eyebrow}
              </p>
              <h1 className="font-heading text-4xl sm:text-5xl text-[#382B29] leading-[1.12]">
                {category.headline}
              </h1>
              <p className="text-xs uppercase tracking-[0.16em] text-[#6D263D] font-medium">
                Curated For: {category.targetAudience}
              </p>
              <p className="text-base text-[#382B29]/75 leading-relaxed max-w-2xl">
                {category.description}
              </p>

              {/* SEM Value Highlights */}
              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E8DFD2]">
                {category.semHighlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs text-[#382B29]/80 pt-3"
                  >
                    <Check className="w-3.5 h-3.5 text-[#6D263D] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-3 flex flex-wrap items-center gap-4">
                <a
                  href="#collection-grid"
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
                >
                  <span>Explore Pieces</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('/elane-boutique/rental-appointment')
                  }
                  className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#382B29] text-[#382B29] hover:bg-[#382B29] hover:text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book Private Fitting</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="aspect-[3/4] max-w-md mx-auto overflow-hidden border border-[#E8DFD2] bg-[#E8DFD2]">
                <ElaneImage
                  src={category.heroImage}
                  alt={category.heroImageAlt}
                  fallbackLabel={category.name}
                  priority
                  sizes="(max-width: 1024px) 92vw, 448px"
                  className={`w-full h-full object-cover ${category.heroImagePosition}`}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Subcategory & Mode Filter Bar */}
      <section
        id="collection-grid"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-20"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E8DFD2]">
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C7A46A]">
              Curated Styles in {category.name}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedSubcategory('All')}
                className={`px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] border transition-colors ${
                  selectedSubcategory === 'All'
                    ? 'bg-[#382B29] text-white border-[#382B29]'
                    : 'bg-white text-[#382B29]/80 border-[#E8DFD2] hover:border-[#C7A46A]'
                }`}
              >
                All Styles
              </button>
              {category.subcategories.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubcategory(sub)}
                  className={`px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] border transition-colors ${
                    selectedSubcategory === sub
                      ? 'bg-[#382B29] text-white border-[#382B29]'
                      : 'bg-white text-[#382B29]/80 border-[#E8DFD2] hover:border-[#C7A46A]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(
              [
                { id: 'all', label: 'All Options' },
                { id: 'rent', label: 'For Rent' },
                { id: 'buy', label: 'For Purchase' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModeFilter(opt.id)}
                className={`px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] border transition-colors whitespace-nowrap ${
                  modeFilter === opt.id
                    ? 'bg-[#6D263D] text-white border-[#6D263D]'
                    : 'bg-white text-[#382B29]/80 border-[#E8DFD2] hover:border-[#6D263D]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category-Exclusive Product Grid */}
        {filteredProducts.length > 0 ? (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProducts.map((product) => (
              <ElaneProductCard
                key={product.id}
                product={product}
                onViewProduct={onViewProduct}
                onRentProduct={onRentProduct}
                onBuyQuickAdd={onBuyQuickAdd}
              />
            ))}
          </div>
        ) : (
          <div className="mt-10 bg-white border border-[#E8DFD2] p-12 text-center space-y-4">
            <p className="font-heading text-2xl text-[#382B29]">
              Curated Pieces Coming to This Style Filter
            </p>
            <p className="text-sm text-[#382B29]/65 max-w-md mx-auto">
              In this frontend showcase, our featured {category.name} silhouettes
              can be viewed by resetting to All Styles.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedSubcategory('All');
                setModeFilter('all');
              }}
              className="px-6 py-3 bg-[#6D263D] text-white text-xs uppercase tracking-[0.16em] hover:bg-[#531C2E] transition-colors"
            >
              Show All {category.name}
            </button>
          </div>
        )}
      </section>

      {/* Internal SEO Links to the Other 2 Independent Collections */}
      <section className="bg-white border-t border-[#E8DFD2] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="mb-8">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#C7A46A]">
              Continue Exploring
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl text-[#382B29] mt-1">
              Other Independent Collections
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {otherCategories.map((other) => (
              <button
                key={other.slug}
                type="button"
                onClick={() => onNavigate(other.route)}
                className="group text-left bg-[#F8F5EF] border border-[#E8DFD2] hover:border-[#C7A46A] p-6 sm:p-8 flex items-center justify-between gap-6 transition-colors"
              >
                <div className="space-y-1.5">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A]">
                    {other.eyebrow}
                  </p>
                  <h3 className="font-heading text-2xl text-[#382B29] group-hover:text-[#6D263D] transition-colors">
                    {other.name}
                  </h3>
                  <p className="text-xs text-[#382B29]/65 line-clamp-2">
                    {other.subheadline}
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-[#6D263D] shrink-0 transition-transform group-hover:translate-x-1" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
