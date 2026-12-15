import React, { useState, useEffect } from 'react';
import {
  Calendar,
  ShoppingBag,
  Check,
  Sparkles,
  ArrowLeft,
  Minus,
  Plus,
} from 'lucide-react';
import {
  ELANE_CATEGORIES,
  ElaneProduct,
  formatElanePrice,
  getElaneProductsByCategory,
} from '../../data/elaneBoutique';
import { ElaneProductCard } from './ElaneProductCard';
import { ElaneImage } from './ElaneImage';

interface ElaneProductDetailPageProps {
  product: ElaneProduct;
  onNavigate: (path: string) => void;
  onViewProduct: (slug: string) => void;
  onAddToCart: (
    product: ElaneProduct,
    size: string,
    color: string,
    quantity: number
  ) => void;
  onStartRental: (product: ElaneProduct, size: string) => void;
}

export const ElaneProductDetailPage: React.FC<ElaneProductDetailPageProps> = ({
  product,
  onNavigate,
  onViewProduct,
  onAddToCart,
  onStartRental,
}) => {
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'M');
  const [selectedColor, setSelectedColor] = useState(
    product.colors[0]?.name || 'Burgundy'
  );
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setActiveGalleryIndex(0);
    setSelectedSize(product.sizes[0] || 'M');
    setSelectedColor(product.colors[0]?.name || 'Burgundy');
    setQuantity(1);
    setAddedFeedback(false);
  }, [product]);

  const categoryMeta = ELANE_CATEGORIES[product.category];
  const activeView = product.gallery[activeGalleryIndex] || product.gallery[0];
  const relatedProducts = getElaneProductsByCategory(product.category).filter(
    (p) => p.id !== product.id
  );

  const handleBuyAddToCart = () => {
    if (!product.availableForBuy) return;
    onAddToCart(product, selectedSize, selectedColor, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 3500);
  };

  return (
    <div className="bg-[#F8F5EF] text-[#382B29]">
      {/* Breadcrumb Bar */}
      <div className="bg-white border-b border-[#E8DFD2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-4 flex flex-wrap items-center justify-between gap-4">
          <nav
            aria-label="Product breadcrumb"
            className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#382B29]/55"
          >
            <button
              type="button"
              onClick={() => onNavigate('/elane-boutique')}
              className="hover:text-[#6D263D] transition-colors"
            >
              Home
            </button>
            <span>/</span>
            <button
              type="button"
              onClick={() => onNavigate(categoryMeta.route)}
              className="hover:text-[#6D263D] transition-colors"
            >
              {categoryMeta.name}
            </button>
            <span>/</span>
            <span className="text-[#6D263D] font-medium">{product.name}</span>
          </nav>

          <button
            type="button"
            onClick={() => onNavigate(categoryMeta.route)}
            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#382B29]/70 hover:text-[#6D263D] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to {categoryMeta.navLabel}</span>
          </button>
        </div>
      </div>

      {/* Main Product Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Multi-View Editorial Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div className="aspect-[3/4] w-full overflow-hidden bg-[#E8DFD2] border border-[#E8DFD2] relative">
              <ElaneImage
                src={activeView.image}
                alt={`${product.name} — ${activeView.label}`}
                fallbackLabel={product.name}
                fallbackCode={product.code}
                priority
                sizes="(max-width: 1024px) 94vw, 48vw"
                className={`w-full h-full object-cover ${activeView.objectPosition} ${
                  activeView.scaleClass || ''
                } transition-transform duration-700 ease-out`}
              />
              <div className="absolute bottom-4 left-4 bg-[#382B29]/85 text-[#F8F5EF] px-3 py-1.5 text-[10px] uppercase tracking-[0.18em]">
                {activeView.label}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {product.gallery.map((view, idx) => (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => setActiveGalleryIndex(idx)}
                  className={`relative aspect-[3/4] overflow-hidden border transition-colors ${
                    idx === activeGalleryIndex
                      ? 'border-[#6D263D] ring-1 ring-[#6D263D]'
                      : 'border-[#E8DFD2] opacity-75 hover:opacity-100'
                  }`}
                >
                  <ElaneImage
                    src={view.image}
                    alt={`${product.name} ${view.label}`}
                    compactFallback
                    sizes="180px"
                    className={`w-full h-full object-cover ${view.objectPosition} ${
                      view.scaleClass || ''
                    }`}
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-[#382B29]/75 text-white text-[9px] uppercase tracking-[0.14em] py-1 px-1.5 truncate">
                    {view.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Product Details & Conditional Rent / Buy Options */}
          <div className="lg:col-span-6 space-y-7">
            <div className="space-y-3 border-b border-[#E8DFD2] pb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.18em]">
                <span className="text-[#C7A46A] font-medium">
                  {product.categoryLabel} · {product.subcategory}
                </span>
                <span className="text-[#382B29]/55 tabular-nums">
                  Code: {product.code}
                </span>
              </div>

              <h1 className="font-heading text-3xl sm:text-4xl text-[#382B29] leading-tight">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <span className="uppercase tracking-[0.14em] text-[#6D263D] font-medium">
                  Status: {product.availabilityStatus}
                </span>
                <span className="text-[#E8DFD2]">|</span>
                <span className="text-[#382B29]/65">{product.silhouette}</span>
              </div>

              <p className="text-sm sm:text-base text-[#382B29]/80 leading-relaxed pt-2">
                {product.description}
              </p>
              <p className="text-xs italic font-heading text-[#6D263D]">
                {product.editorialNote}
              </p>
            </div>

            {/* Size & Color Selectors */}
            <div className="space-y-5">
              {/* Size */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="uppercase tracking-[0.16em] text-[#382B29] font-medium">
                    Select Size
                  </span>
                  <span className="text-[#382B29]/60">
                    Selected: <strong className="text-[#382B29]">{selectedSize}</strong>
                  </span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[48px] px-4 py-2.5 text-xs uppercase tracking-[0.14em] border transition-colors ${
                        selectedSize === size
                          ? 'bg-[#382B29] text-white border-[#382B29]'
                          : 'bg-white text-[#382B29] border-[#E8DFD2] hover:border-[#6D263D]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="uppercase tracking-[0.16em] text-[#382B29] font-medium">
                    Colorway
                  </span>
                  <span className="text-[#382B29]/60">{selectedColor}</span>
                </div>
                <div className="flex flex-wrap gap-3">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c.name)}
                      className={`inline-flex items-center gap-2.5 px-3.5 py-2 border text-xs transition-colors ${
                        selectedColor === c.name
                          ? 'border-[#6D263D] bg-white text-[#382B29] font-medium'
                          : 'border-[#E8DFD2] bg-white/70 text-[#382B29]/75 hover:border-[#C7A46A]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-[#382B29]/20"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* TWO DISTINCT TRANSACTION OPTIONS (Conditionally Rendered per Product Flags) */}
            <div className="space-y-4 pt-2">
              {/* OPTION 1 — RENT THIS OUTFIT */}
              {product.availableForRent && product.rentalPrice !== null && (
                <div className="bg-white border border-[#6D263D]/35 p-6 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                        Option 1 — Rent This Outfit
                      </p>
                      <h2 className="font-heading text-xl text-[#382B29] mt-0.5">
                        Boutique Fitting &amp; Rental
                      </h2>
                    </div>
                    <p className="font-heading text-2xl text-[#6D263D] tabular-nums">
                      {formatElanePrice(product.rentalPrice)}
                    </p>
                  </div>
                  <p className="text-xs text-[#382B29]/70 leading-relaxed">
                    Schedule a private boutique fitting appointment directly.
                    Rental reservations follow our dedicated appointment flow
                    and are kept separate from shopping bag purchases.
                  </p>
                  <button
                    type="button"
                    onClick={() => onStartRental(product, selectedSize)}
                    className="w-full py-3.5 px-6 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center gap-2.5 transition-colors"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Rent Now — Schedule Appointment</span>
                  </button>
                </div>
              )}

              {/* OPTION 2 — BUY THIS OUTFIT */}
              {product.availableForBuy && product.purchasePrice !== null && (
                <div className="bg-white border border-[#E8DFD2] p-6 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                        Option {product.availableForRent ? '2' : '1'} — Buy This Outfit
                      </p>
                      <h2 className="font-heading text-xl text-[#382B29] mt-0.5">
                        Direct Boutique Purchase
                      </h2>
                    </div>
                    <p className="font-heading text-2xl text-[#382B29] tabular-nums">
                      {formatElanePrice(product.purchasePrice)}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    {/* Quantity Stepper */}
                    <div className="inline-flex items-center justify-between border border-[#E8DFD2] bg-[#F8F5EF] px-2 h-12 sm:w-32">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="p-2 text-[#382B29] hover:text-[#6D263D]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-sm font-medium tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(5, q + 1))}
                        className="p-2 text-[#382B29] hover:text-[#6D263D]"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleBuyAddToCart}
                      className="flex-1 h-12 px-6 bg-[#382B29] hover:bg-[#6D263D] text-white text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center gap-2.5 transition-colors"
                    >
                      {addedFeedback ? (
                        <>
                          <Check className="w-4 h-4 text-[#C7A46A]" />
                          <span>Added to Shopping Bag</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-4 h-4" />
                          <span>Add to Cart</span>
                        </>
                      )}
                    </button>
                  </div>

                  {addedFeedback && (
                    <div className="flex items-center justify-between bg-[#F8F5EF] border border-[#C7A46A]/50 px-4 py-2.5 text-xs">
                      <span className="text-[#382B29]">
                        Added ({selectedSize}, {selectedColor}) to your bag.
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('/elane-boutique/cart')}
                        className="text-[#6D263D] uppercase tracking-[0.14em] font-medium hover:underline"
                      >
                        View Bag →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Exclusive Notice when only one transaction flow applies */}
              {(!product.availableForRent || !product.availableForBuy) && (
                <div className="bg-[#E8DFD2]/45 border border-[#E8DFD2] px-5 py-3.5 text-xs text-[#382B29]/75 flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#C7A46A] shrink-0 mt-0.5" />
                  <span>
                    {product.availableForRent
                      ? 'This archival atelier silhouette is available exclusively for private boutique rental appointments.'
                      : 'This limited-edition couture silhouette is offered exclusively for direct purchase.'}
                  </span>
                </div>
              )}
            </div>

            {/* Craftsmanship, Material & Care */}
            <div className="border-t border-[#E8DFD2] pt-6 space-y-5 text-sm">
              <div>
                <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C7A46A] font-medium mb-1.5">
                  Material &amp; Craftsmanship
                </h3>
                <p className="text-[#382B29]/80 leading-relaxed">
                  {product.material}
                </p>
              </div>

              <div>
                <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C7A46A] font-medium mb-2">
                  Garment Care Instructions
                </h3>
                <ul className="space-y-1.5 text-xs text-[#382B29]/75">
                  {product.careInstructions.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="text-[#C7A46A]">—</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Pieces from the Same Collection */}
      {relatedProducts.length > 0 && (
        <section className="bg-white border-t border-[#E8DFD2] py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
            <div className="mb-10">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#C7A46A]">
                More from {categoryMeta.name}
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl text-[#382B29] mt-1">
                Complementary Silhouettes
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {relatedProducts.map((rel) => (
                <ElaneProductCard
                  key={rel.id}
                  product={rel}
                  onViewProduct={onViewProduct}
                  onRentProduct={(p) => onStartRental(p, p.sizes[0] || 'M')}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
