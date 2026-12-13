import React, { useState, useMemo, useEffect } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import {
  ELANE_CATEGORIES,
  ELANE_CATEGORY_ORDER,
  ELANE_PRODUCTS,
  ElaneCategorySlug,
  ElaneColorTone,
  ElaneProduct,
} from '../../data/elaneBoutique';
import { ElaneProductCard } from './ElaneProductCard';

interface ElaneCatalogPageProps {
  initialMode?: 'all' | 'rent' | 'buy';
  initialSearch?: string;
  onViewProduct: (slug: string) => void;
  onRentProduct: (product: ElaneProduct) => void;
  onBuyQuickAdd: (product: ElaneProduct) => void;
}

type SortOption = 'featured' | 'newest' | 'price-asc' | 'price-desc';
type PriceRangeOption = 'all' | 'under-3m' | '3m-10m' | 'above-10m';

const ALL_SIZES = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'Family S',
  'Family M',
  'Family L',
];
const ALL_COLORS: ElaneColorTone[] = [
  'Warm Ivory',
  'Midnight Black',
  'Pearl Champagne',
  'Burgundy',
  'Champagne Gold',
  'Soft Sage',
  'Imperial Crimson',
];

function getComparablePrice(product: ElaneProduct, mode: 'all' | 'rent' | 'buy'): number {
  if (mode === 'rent' && product.rentalPrice !== null) return product.rentalPrice;
  if (mode === 'buy' && product.purchasePrice !== null) return product.purchasePrice;
  return product.rentalPrice ?? product.purchasePrice ?? 0;
}

export const ElaneCatalogPage: React.FC<ElaneCatalogPageProps> = ({
  initialMode = 'all',
  initialSearch = '',
  onViewProduct,
  onRentProduct,
  onBuyQuickAdd,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ElaneCategorySlug>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'rent' | 'buy'>(initialMode);
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [priceRange, setPriceRange] = useState<PriceRangeOption>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);

  useEffect(() => {
    setModeFilter(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setSearchQuery(initialSearch);
  }, [initialSearch]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = ELANE_PRODUCTS.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (modeFilter === 'rent' && !p.availableForRent) return false;
      if (modeFilter === 'buy' && !p.availableForBuy) return false;
      if (selectedSize !== 'all' && !p.sizes.includes(selectedSize)) return false;
      if (
        selectedColor !== 'all' &&
        !p.colors.some((c) => c.name === selectedColor)
      ) {
        return false;
      }
      if (
        availabilityFilter !== 'all' &&
        p.availabilityStatus !== availabilityFilter
      ) {
        return false;
      }

      if (priceRange !== 'all') {
        const price = getComparablePrice(p, modeFilter);
        if (priceRange === 'under-3m' && price >= 3000000) return false;
        if (
          priceRange === '3m-10m' &&
          (price < 3000000 || price > 10000000)
        ) {
          return false;
        }
        if (priceRange === 'above-10m' && price <= 10000000) return false;
      }

      if (q) {
        const haystack = [
          p.name,
          p.code,
          p.categoryLabel,
          p.subcategory,
          p.shortDescription,
          p.material,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'featured') {
        return Number(b.featured) - Number(a.featured);
      }
      if (sortBy === 'newest') {
        return Number(b.newArrival) - Number(a.newArrival);
      }
      const priceA = getComparablePrice(a, modeFilter);
      const priceB = getComparablePrice(b, modeFilter);
      return sortBy === 'price-asc' ? priceA - priceB : priceB - priceA;
    });
  }, [
    selectedCategory,
    modeFilter,
    selectedSize,
    selectedColor,
    priceRange,
    availabilityFilter,
    searchQuery,
    sortBy,
  ]);

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    modeFilter !== 'all' ||
    selectedSize !== 'all' ||
    selectedColor !== 'all' ||
    priceRange !== 'all' ||
    availabilityFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const resetAllFilters = () => {
    setSelectedCategory('all');
    setModeFilter('all');
    setSelectedSize('all');
    setSelectedColor('all');
    setPriceRange('all');
    setAvailabilityFilter('all');
    setSearchQuery('');
    setSortBy('featured');
  };

  const pageTitle =
    modeFilter === 'rent'
      ? 'Available for Boutique Rental'
      : modeFilter === 'buy'
      ? 'Available for Boutique Purchase'
      : 'Complete Atelier Catalog';

  return (
    <div className="bg-[#F8F5EF] text-[#382B29] min-h-[75vh]">
      {/* Header Banner */}
      <section className="bg-white border-b border-[#E8DFD2] py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
            ÉLANE BOUTIQUE · Shop &amp; Curated Rental
          </p>
          <div className="mt-2 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <h1 className="font-heading text-3xl sm:text-5xl text-[#382B29]">
                {pageTitle}
              </h1>
              <p className="text-sm text-[#382B29]/70 mt-3 max-w-xl">
                Filter across our three independent collections by rental or
                purchase availability, tailored sizing, shade, and occasion.
              </p>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#C7A46A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pieces or codes..."
                  className="w-full sm:w-64 pl-10 pr-4 py-2.5 bg-[#F8F5EF] border border-[#E8DFD2] text-xs text-[#382B29] placeholder:text-[#382B29]/45 focus:outline-none focus:border-[#6D263D]"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort products"
                className="px-4 py-2.5 bg-white border border-[#E8DFD2] text-xs uppercase tracking-[0.12em] text-[#382B29] focus:outline-none focus:border-[#6D263D]"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: New Arrivals</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>

              <button
                type="button"
                onClick={() => setFiltersOpenMobile((prev) => !prev)}
                className="lg:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#382B29] text-xs uppercase tracking-[0.14em]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Catalog Layout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Sidebar Filters */}
          <aside
            className={`lg:col-span-3 space-y-7 ${
              filtersOpenMobile ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="bg-white border border-[#E8DFD2] p-6 space-y-7">
              <div className="flex items-center justify-between pb-4 border-b border-[#E8DFD2]">
                <span className="text-[11px] uppercase tracking-[0.2em] text-[#382B29] font-medium">
                  Refine Selection
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-[#6D263D] hover:underline"
                  >
                    <X className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>

              {/* Collection Filter */}
              <div className="space-y-2.5">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Collection
                </p>
                <div className="flex flex-col space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`text-left text-xs py-1.5 px-2.5 transition-colors ${
                      selectedCategory === 'all'
                        ? 'bg-[#F8F5EF] text-[#6D263D] font-medium border-l-2 border-[#6D263D]'
                        : 'text-[#382B29]/75 hover:text-[#6D263D]'
                    }`}
                  >
                    All Collections
                  </button>
                  {ELANE_CATEGORY_ORDER.map((slug) => (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => setSelectedCategory(slug)}
                      className={`text-left text-xs py-1.5 px-2.5 transition-colors ${
                        selectedCategory === slug
                          ? 'bg-[#F8F5EF] text-[#6D263D] font-medium border-l-2 border-[#6D263D]'
                          : 'text-[#382B29]/75 hover:text-[#6D263D]'
                      }`}
                    >
                      {ELANE_CATEGORIES[slug].name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rent / Purchase Availability */}
              <div className="space-y-2.5 pt-5 border-t border-[#E8DFD2]">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Option
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      { id: 'all', label: 'All Pieces' },
                      { id: 'rent', label: 'Rental Available' },
                      { id: 'buy', label: 'Purchase Available' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setModeFilter(item.id)}
                      className={`text-left text-xs py-2 px-3 border transition-colors ${
                        modeFilter === item.id
                          ? 'bg-[#6D263D] text-white border-[#6D263D]'
                          : 'bg-[#F8F5EF]/50 text-[#382B29]/80 border-[#E8DFD2] hover:border-[#6D263D]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Size Filter */}
              <div className="space-y-2.5 pt-5 border-t border-[#E8DFD2]">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Size
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSize('all')}
                    className={`px-3 py-1.5 text-[11px] border transition-colors ${
                      selectedSize === 'all'
                        ? 'bg-[#382B29] text-white border-[#382B29]'
                        : 'border-[#E8DFD2] text-[#382B29]/75 hover:border-[#382B29]'
                    }`}
                  >
                    All
                  </button>
                  {ALL_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`px-3 py-1.5 text-[11px] border transition-colors ${
                        selectedSize === sz
                          ? 'bg-[#382B29] text-white border-[#382B29]'
                          : 'border-[#E8DFD2] text-[#382B29]/75 hover:border-[#382B29]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Filter */}
              <div className="space-y-2.5 pt-5 border-t border-[#E8DFD2]">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Color Palette
                </p>
                <select
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  aria-label="Filter by color"
                  className="w-full px-3 py-2 bg-[#F8F5EF] border border-[#E8DFD2] text-xs text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                >
                  <option value="all">All Shades</option>
                  {ALL_COLORS.map((color) => (
                    <option key={color} value={color}>
                      {color}
                    </option>
                  ))}
                </select>
              </div>

              {/* Price Range */}
              <div className="space-y-2.5 pt-5 border-t border-[#E8DFD2]">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Price Range
                </p>
                <select
                  value={priceRange}
                  onChange={(e) =>
                    setPriceRange(e.target.value as PriceRangeOption)
                  }
                  aria-label="Filter by price range"
                  className="w-full px-3 py-2 bg-[#F8F5EF] border border-[#E8DFD2] text-xs text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                >
                  <option value="all">All Price Ranges</option>
                  <option value="under-3m">Under Rp 3.000.000</option>
                  <option value="3m-10m">Rp 3.000.000 – Rp 10.000.000</option>
                  <option value="above-10m">Above Rp 10.000.000</option>
                </select>
              </div>

              {/* Availability Status */}
              <div className="space-y-2.5 pt-5 border-t border-[#E8DFD2]">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Availability
                </p>
                <select
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value)}
                  aria-label="Filter by availability"
                  className="w-full px-3 py-2 bg-[#F8F5EF] border border-[#E8DFD2] text-xs text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                >
                  <option value="all">All Statuses</option>
                  <option value="Available">Available</option>
                  <option value="Limited Stock">Limited Stock</option>
                  <option value="By Appointment">By Appointment</option>
                </select>
              </div>
            </div>
          </aside>

          {/* Product Results */}
          <div className="lg:col-span-9">
            <div className="flex items-center justify-between mb-6 text-xs text-[#382B29]/65">
              <span>
                Showing <strong className="text-[#382B29]">{filteredProducts.length}</strong>{' '}
                {filteredProducts.length === 1 ? 'piece' : 'pieces'}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[#6D263D] hover:underline uppercase tracking-[0.14em] text-[11px]"
                >
                  Clear All Filters
                </button>
              )}
            </div>

            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-7">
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
              <div className="bg-white border border-[#E8DFD2] p-14 text-center space-y-4">
                <p className="font-heading text-2xl text-[#382B29]">
                  No Pieces Match Your Current Selection
                </p>
                <p className="text-sm text-[#382B29]/65 max-w-md mx-auto">
                  Try widening your size, color, or price range filters to
                  explore all curated pieces in our atelier catalog.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-6 py-3 bg-[#6D263D] text-white text-xs uppercase tracking-[0.16em] hover:bg-[#531C2E] transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
