import React, { useState } from 'react';
import {
  ElaneProduct,
  formatElanePrice,
} from '../../data/elaneBoutique';

interface ElaneProductCardProps {
  product: ElaneProduct;
  onViewProduct: (slug: string) => void;
  onRentProduct: (product: ElaneProduct) => void;
  onBuyQuickAdd?: (product: ElaneProduct) => void;
}

export const ElaneProductCard: React.FC<ElaneProductCardProps> = ({
  product,
  onViewProduct,
  onRentProduct,
  onBuyQuickAdd,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const transactionModeLabel =
    product.availableForRent && product.availableForBuy
      ? 'Rent & Buy'
      : product.availableForRent
      ? 'Rent Only'
      : 'Purchase Only';

  return (
    <article className="group flex flex-col bg-white border border-[#E8DFD2] transition-colors duration-300 hover:border-[#C7A46A]">
      {/* Portrait Editorial Photo (Consistent 3:4 Frame) */}
      <div
        onClick={() => onViewProduct(product.slug)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onViewProduct(product.slug);
          }
        }}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#E8DFD2]/50 cursor-pointer"
      >
        {!imgFailed ? (
          <img
            src={product.primaryImage}
            alt={`${product.name} — ${product.categoryLabel}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover ${product.primaryImagePosition} transition-transform duration-700 ease-out group-hover:scale-[1.04]`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#E8DFD2]/60 text-[#382B29]">
            <span className="font-heading text-lg">
              {product.name}
            </span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#6D263D] mt-1">
              {product.code}
            </span>
          </div>
        )}

        {/* Quiet Editorial Top Strip (No Pill Spam) */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <span className="bg-[#F8F5EF]/95 text-[#382B29] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] font-medium border border-[#E8DFD2]">
            {transactionModeLabel}
          </span>
          <span className="bg-[#382B29]/85 text-[#F8F5EF] px-2 py-1 text-[10px] tracking-[0.12em] uppercase">
            {product.availabilityStatus}
          </span>
        </div>
      </div>

      {/* Product Metadata & Actions */}
      <div className="flex-1 flex flex-col p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.18em] text-[#C7A46A] mb-1.5">
          <span className="truncate">{product.subcategory}</span>
          <span className="text-[#382B29]/45 tabular-nums shrink-0">
            {product.code}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onViewProduct(product.slug)}
          className="text-left font-heading text-xl text-[#382B29] group-hover:text-[#6D263D] transition-colors leading-snug"
        >
          {product.name}
        </button>

        <p className="text-xs text-[#382B29]/65 mt-2 leading-relaxed line-clamp-2">
          {product.shortDescription}
        </p>

        {/* Pricing Rows */}
        <div className="mt-5 pt-4 border-t border-[#E8DFD2] space-y-1.5 text-sm">
          {product.availableForRent && product.rentalPrice !== null && (
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                Rental
              </span>
              <span className="font-medium text-[#6D263D] tabular-nums">
                {formatElanePrice(product.rentalPrice)}
              </span>
            </div>
          )}

          {product.availableForBuy && product.purchasePrice !== null && (
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                Purchase
              </span>
              <span className="font-medium text-[#382B29] tabular-nums">
                {formatElanePrice(product.purchasePrice)}
              </span>
            </div>
          )}
        </div>

        {/* Distinct Rent & Buy Action Buttons (Respecting Product Flags) */}
        <div className="mt-5 pt-1 flex items-center gap-2.5">
          {product.availableForRent && (
            <button
              type="button"
              onClick={() => onRentProduct(product)}
              className="flex-1 py-2.5 px-3 bg-[#6D263D] hover:bg-[#531C2E] text-white text-[11px] uppercase tracking-[0.14em] font-medium transition-colors whitespace-nowrap"
            >
              Rent
            </button>
          )}

          {product.availableForBuy && (
            <button
              type="button"
              onClick={() =>
                onBuyQuickAdd
                  ? onBuyQuickAdd(product)
                  : onViewProduct(product.slug)
              }
              className={`flex-1 py-2.5 px-3 text-[11px] uppercase tracking-[0.14em] font-medium transition-colors whitespace-nowrap ${
                product.availableForRent
                  ? 'border border-[#382B29] text-[#382B29] hover:bg-[#382B29] hover:text-white'
                  : 'bg-[#382B29] text-white hover:bg-[#6D263D]'
              }`}
            >
              Buy
            </button>
          )}

          <button
            type="button"
            onClick={() => onViewProduct(product.slug)}
            className="py-2.5 px-3 border border-[#E8DFD2] hover:border-[#C7A46A] text-[#382B29] text-[11px] uppercase tracking-[0.14em] transition-colors whitespace-nowrap"
          >
            View
          </button>
        </div>
      </div>
    </article>
  );
};
