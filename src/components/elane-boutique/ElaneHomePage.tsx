import React, { useState } from 'react';
import { ArrowRight, Calendar, ShoppingBag, Sparkles, Check } from 'lucide-react';
import {
  ELANE_CATEGORIES,
  ELANE_CATEGORY_ORDER,
  ELANE_IMAGES,
  ELANE_PRODUCTS,
  ElaneProduct,
} from '../../data/elaneBoutique';
import { ElaneProductCard } from './ElaneProductCard';
import { ElaneImage } from './ElaneImage';
import { resolveResponsiveImage } from '../../lib/imageOptimization';

interface ElaneHomePageProps {
  onNavigate: (path: string) => void;
  onViewProduct: (slug: string) => void;
  onRentProduct: (product: ElaneProduct) => void;
  onBuyQuickAdd: (product: ElaneProduct) => void;
}

export const ElaneHomePage: React.FC<ElaneHomePageProps> = ({
  onNavigate,
  onViewProduct,
  onRentProduct,
  onBuyQuickAdd,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Curated 6-piece editorial showcase spanning all three categories
  const featuredProducts = ELANE_PRODUCTS.filter((p) => p.featured).slice(0, 6);

  const heroResponsive = resolveResponsiveImage(ELANE_IMAGES.heroEditorial, '100vw');

  return (
    <div className="bg-[#F8F5EF] text-[#382B29]">
      {/* 1. EDITORIAL HERO SECTION */}
      <section className="relative min-h-[78vh] lg:min-h-[84vh] flex items-end lg:items-center overflow-hidden bg-[#382B29]">
        {!heroImgFailed && (
          <picture className="contents">
            {heroResponsive?.webpSrcSet && (
              <source
                type="image/webp"
                srcSet={heroResponsive.webpSrcSet}
                sizes={heroResponsive.sizes}
              />
            )}
            <img
              src={heroResponsive?.fallbackSrc || ELANE_IMAGES.heroEditorial}
              width={heroResponsive?.width}
              height={heroResponsive?.height}
              alt="ÉLANE BOUTIQUE luxury editorial collection"
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              onError={() => {
                console.warn(`[ÉLANE BOUTIQUE] Gagal memuat gambar hero: ${ELANE_IMAGES.heroEditorial}`);
                setHeroImgFailed(true);
              }}
              className="absolute inset-0 w-full h-full object-cover object-[50%_22%]"
            />
          </picture>
        )}
        {/* Refined Editorial Gradient Veil for Legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#241A18]/85 via-[#241A18]/55 to-[#241A18]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#241A18]/75 via-transparent to-transparent lg:hidden" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24 lg:py-28">
          <div className="max-w-2xl space-y-6">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#C7A46A] font-medium">
              ÉLANE BOUTIQUE · Premium Fashion Rental &amp; Couture
            </p>
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl text-white leading-[1.1] font-normal">
              Find the Perfect Look for Every Special Moment.
            </h1>
            <p className="text-base sm:text-lg text-[#F8F5EF]/85 leading-relaxed max-w-xl font-light">
              Three distinct wardrobe worlds — Bride &amp; Groom Wedding Attire,
              Coordinated Family Party Sets, and Authentic Chinese Traditional
              Wear — crafted for private boutique rental fittings or timeless
              ownership.
            </p>

            <div className="pt-3 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/shop')}
                className="inline-flex items-center gap-2.5 px-7 py-4 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.18em] font-medium transition-colors"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/rental-appointment')}
                className="inline-flex items-center gap-2.5 px-7 py-4 bg-white/10 hover:bg-white hover:text-[#382B29] text-white border border-white/60 text-xs uppercase tracking-[0.18em] font-medium backdrop-blur-sm transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Rent Your Look</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THREE INDEPENDENT FASHION CATEGORIES SHOWCASE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-20 lg:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="max-w-xl space-y-3">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
              Three Signature Worlds
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl text-[#382B29] leading-tight">
              Three Independent Collections, Curated for Distinct Celebrations
            </h2>
          </div>
          <p className="text-sm text-[#382B29]/70 max-w-md leading-relaxed">
            Each collection lives on its own dedicated page with tailored
            silhouettes, photography, and styling guidance — never blended or
            diluted.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {ELANE_CATEGORY_ORDER.map((slug) => {
            const cat = ELANE_CATEGORIES[slug];
            return (
              <article
                key={cat.slug}
                onClick={() => onNavigate(cat.route)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onNavigate(cat.route);
                  }
                }}
                className="group cursor-pointer bg-white border border-[#E8DFD2] hover:border-[#C7A46A] transition-colors flex flex-col"
              >
                <div className="relative aspect-[3/4] overflow-hidden bg-[#E8DFD2]">
                  <ElaneImage
                    src={cat.cardImage}
                    alt={cat.cardImageAlt}
                    fallbackLabel={cat.name}
                    sizes="(max-width: 1024px) 92vw, 31vw"
                    className={`w-full h-full object-cover ${cat.cardImagePosition} transition-transform duration-700 ease-out group-hover:scale-[1.04]`}
                  />
                  <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#241A18]/75 to-transparent" />
                  <div className="absolute bottom-5 left-5 right-5 text-white">
                    <p className="text-[10px] uppercase tracking-[0.22em] text-[#E8DFD2]">
                      {cat.eyebrow}
                    </p>
                    <h3 className="font-heading text-2xl mt-1">
                      {cat.name}
                    </h3>
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-2.5">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#C7A46A] font-medium">
                      For: {cat.targetAudience}
                    </p>
                    <p className="font-heading text-lg text-[#6D263D] italic">
                      “{cat.headline}”
                    </p>
                    <p className="text-sm text-[#382B29]/70 leading-relaxed">
                      {cat.subheadline}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E8DFD2] flex items-center justify-between text-xs uppercase tracking-[0.16em] text-[#382B29] group-hover:text-[#6D263D] font-medium transition-colors">
                    <span>{cat.editorialCta}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Clear Three-Category Distinction Guide */}
        <div className="mt-14 bg-white border border-[#E8DFD2] p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E8DFD2]">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#C7A46A] font-medium">
                Collection Distinction
              </p>
              <h3 className="font-heading text-2xl text-[#382B29] mt-1">
                Finding the Right Collection for Your Occasion
              </h3>
            </div>
            <p className="text-xs text-[#382B29]/65 max-w-md">
              Bridal &amp; groom attire is kept strictly separate from
              coordinated family matching wear and traditional Chinese heritage
              collections.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {ELANE_CATEGORY_ORDER.map((slug) => {
              const cat = ELANE_CATEGORIES[slug];
              return (
                <div
                  key={`guide-${cat.slug}`}
                  className="bg-[#F8F5EF]/70 border border-[#E8DFD2] p-5 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <h4 className="font-heading text-lg text-[#6D263D]">
                      {cat.name}
                    </h4>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#382B29] font-medium">
                      {cat.targetAudience}
                    </p>
                    <p className="text-xs text-[#382B29]/70 leading-relaxed">
                      {cat.attireSummary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(cat.route)}
                    className="pt-3 text-left text-[11px] uppercase tracking-[0.16em] text-[#6D263D] hover:text-[#382B29] font-medium"
                  >
                    {cat.editorialCta} →
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. CURATED COLLECTION PREVIEW */}
      <section className="bg-white border-y border-[#E8DFD2] py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-14">
            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
                Editorial Selection
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl text-[#382B29]">
                Curated Pieces from the Atelier
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/elane-boutique/shop')}
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#6D263D] hover:text-[#382B29] font-medium transition-colors"
            >
              <span>View Full Catalog</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredProducts.map((product) => (
              <ElaneProductCard
                key={product.id}
                product={product}
                onViewProduct={onViewProduct}
                onRentProduct={onRentProduct}
                onBuyQuickAdd={onBuyQuickAdd}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. RENT OR BUY SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-20 lg:py-28">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-14">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
            Tailored Experience
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl text-[#382B29]">
            Two Ways to Enjoy Your Favorite Outfit.
          </h2>
          <p className="text-sm sm:text-base text-[#382B29]/70 leading-relaxed">
            Whether you prefer an effortless couture rental with private fitting
            or an enduring piece to keep in your personal wardrobe, each pathway
            is thoughtfully designed.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Rent Card */}
          <div className="bg-[#6D263D] text-[#F8F5EF] p-8 sm:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#C7A46A]">
                <Calendar className="w-4 h-4" />
                <span>Option 01 · Boutique Rental</span>
              </div>
              <h3 className="font-heading text-3xl text-white">
                Rent for Your Special Occasion
              </h3>
              <p className="text-sm text-[#F8F5EF]/80 leading-relaxed">
                Reserve a private boutique fitting across three daily sessions
                (08:00–10:00, 12:00–14:00, or 18:00–20:00). Experience couture
                finishes without long-term storage or maintenance.
              </p>
              <ul className="space-y-3 pt-2 text-sm text-[#F8F5EF]/90">
                {[
                  'Dedicated private fitting session by date & time slot',
                  'Curated evening, bridal, and Chinese traditional pieces',
                  'Atelier steaming & specialist garment care included',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-[#C7A46A] shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/rental-appointment')}
                className="px-6 py-3.5 bg-[#F8F5EF] text-[#382B29] hover:bg-[#C7A46A] hover:text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                Schedule Appointment
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/shop?mode=rent')}
                className="text-xs uppercase tracking-[0.16em] text-[#E8DFD2] hover:text-white underline underline-offset-4 transition-colors"
              >
                Browse Rental Pieces
              </button>
            </div>
          </div>

          {/* Buy Card */}
          <div className="bg-white border border-[#E8DFD2] p-8 sm:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#C7A46A]">
                <ShoppingBag className="w-4 h-4" />
                <span>Option 02 · Online Boutique Purchase</span>
              </div>
              <h3 className="font-heading text-3xl text-[#382B29]">
                Purchase to Own Forever
              </h3>
              <p className="text-sm text-[#382B29]/70 leading-relaxed">
                Select your preferred size and shade directly online, add to
                your shopping bag, and complete a smooth boutique checkout
                experience for permanent wardrobe ownership.
              </p>
              <ul className="space-y-3 pt-2 text-sm text-[#382B29]/85">
                {[
                  'Direct online shopping bag & streamlined demo checkout',
                  'Select tailored sizes and signature boutique colorways',
                  'Delivered in protective breathable ÉLANE garment covers',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-[#6D263D] shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/shop?mode=buy')}
                className="px-6 py-3.5 bg-[#382B29] text-white hover:bg-[#6D263D] text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                Shop Purchase Collection
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/cart')}
                className="text-xs uppercase tracking-[0.16em] text-[#6D263D] hover:text-[#382B29] underline underline-offset-4 transition-colors"
              >
                View Shopping Bag
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS VISUAL OVERVIEW */}
      <section className="bg-[#E8DFD2]/45 border-y border-[#E8DFD2] py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#6D263D] font-medium">
                Effortless Guidance
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl text-[#382B29]">
                How ÉLANE Works
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/elane-boutique/how-it-works')}
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#6D263D] hover:text-[#382B29] font-medium transition-colors"
            >
              <span>Read Full Step-by-Step Guide</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="bg-[#F8F5EF] border border-[#E8DFD2] p-8 space-y-6">
              <h3 className="font-heading text-2xl text-[#6D263D] pb-4 border-b border-[#E8DFD2]">
                Rental Journey
              </h3>
              <ol className="space-y-4 text-sm text-[#382B29]/85">
                {[
                  ['01', 'Explore Collection', 'Choose from Party Wear, Wedding, or Chinese Traditional pieces.'],
                  ['02', 'Select Your Outfit & Size', 'Review silhouette details and choose Rent Now on eligible pieces.'],
                  ['03', 'Pick Date & Session', 'Choose an open date and one of 3 private daily appointment sessions.'],
                  ['04', 'Fit, Celebrate & Return', 'Enjoy your private fitting and celebrate effortlessly with atelier care.'],
                ].map(([num, title, desc]) => (
                  <li key={num} className="flex items-start gap-4">
                    <span className="font-heading text-lg text-[#C7A46A] leading-none pt-0.5 tabular-nums">
                      {num}
                    </span>
                    <div>
                      <p className="font-medium text-[#382B29]">{title}</p>
                      <p className="text-xs text-[#382B29]/65 mt-0.5 leading-relaxed">
                        {desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="bg-[#F8F5EF] border border-[#E8DFD2] p-8 space-y-6">
              <h3 className="font-heading text-2xl text-[#382B29] pb-4 border-b border-[#E8DFD2]">
                Online Purchase Journey
              </h3>
              <ol className="space-y-4 text-sm text-[#382B29]/85">
                {[
                  ['01', 'Discover Your Piece', 'Filter the catalog by collection, shade, size, or purchase availability.'],
                  ['02', 'Choose Size & Color', 'Review fabric craftsmanship and add eligible items to your shopping bag.'],
                  ['03', 'Review Shopping Bag', 'Adjust quantities or combine multiple boutique pieces seamlessly.'],
                  ['04', 'Complete Demo Checkout', 'Enter delivery preferences and receive an instant demo order confirmation.'],
                ].map(([num, title, desc]) => (
                  <li key={num} className="flex items-start gap-4">
                    <span className="font-heading text-lg text-[#C7A46A] leading-none pt-0.5 tabular-nums">
                      {num}
                    </span>
                    <div>
                      <p className="font-medium text-[#382B29]">{title}</p>
                      <p className="text-xs text-[#382B29]/65 mt-0.5 leading-relaxed">
                        {desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* 6. ABOUT THE BOUTIQUE SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              <span>About ÉLANE BOUTIQUE</span>
            </div>
            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[42px] text-[#382B29] leading-tight">
              A Boutique Experience Beyond Fashion.
            </h2>
            <p className="text-sm sm:text-base text-[#382B29]/75 leading-relaxed">
              ÉLANE BOUTIQUE is conceived as an intimate wardrobe atelier where
              every silhouette is selected for proportion, luminosity, and
              emotional resonance. Rather than overwhelming guests with endless
              racks, we curate focused collections that honor life’s defining
              gatherings.
            </p>
            <p className="text-sm sm:text-base text-[#382B29]/75 leading-relaxed">
              From bride &amp; groom wedding couture and coordinated family
              matching ensembles to crimson cheongsams rich with heritage
              motifs, our hybrid rental and boutique purchase model puts grace,
              ease, and personal confidence at the center of every celebration.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/about')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 border border-[#382B29] text-[#382B29] hover:bg-[#382B29] hover:text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                <span>Discover Our Philosophy</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4 sm:gap-6">
            <div className="aspect-[3/4] overflow-hidden bg-[#E8DFD2] border border-[#E8DFD2]">
              <ElaneImage
                src={ELANE_IMAGES.familyBurgundySet}
                alt="ÉLANE BOUTIQUE coordinated family matching formal outfits"
                fallbackLabel="Party Wear & Family Collection"
                className="w-full h-full object-cover object-[50%_15%]"
              />
            </div>
            <div className="aspect-[3/4] overflow-hidden bg-[#E8DFD2] border border-[#E8DFD2] mt-8 sm:mt-12">
              <ElaneImage
                src={ELANE_IMAGES.chineseImperialQipao}
                alt="ÉLANE BOUTIQUE imperial crimson cheongsam craftsmanship"
                fallbackLabel="Chinese Traditional Wear"
                className="w-full h-full object-cover object-[50%_15%]"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
