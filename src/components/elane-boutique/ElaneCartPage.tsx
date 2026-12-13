import React from 'react';
import { Minus, Plus, Trash2, ArrowRight, ShoppingBag, Calendar } from 'lucide-react';
import {
  ElaneCartItem,
  SIMULATED_SHIPPING_FEE,
  formatElanePrice,
} from '../../data/elaneBoutique';
import { ElaneImage } from './ElaneImage';

interface ElaneCartPageProps {
  items: ElaneCartItem[];
  onUpdateQuantity: (key: string, nextQty: number) => void;
  onRemoveItem: (key: string) => void;
  onNavigate: (path: string) => void;
}

export const ElaneCartPage: React.FC<ElaneCartPageProps> = ({
  items,
  onUpdateQuantity,
  onRemoveItem,
  onNavigate,
}) => {
  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const shippingCost = items.length > 0 ? SIMULATED_SHIPPING_FEE : 0;
  const grandTotal = subtotal + shippingCost;

  return (
    <div className="bg-[#F8F5EF] text-[#382B29] min-h-[75vh]">
      <section className="bg-white border-b border-[#E8DFD2] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
            Online Boutique Purchase
          </p>
          <h1 className="font-heading text-3xl sm:text-5xl text-[#382B29] mt-2">
            Shopping Bag
          </h1>
          <p className="text-sm text-[#382B29]/70 mt-2">
            Review items selected for purchase. Rental fitting appointments are
            scheduled separately through our Rental Appointment page.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        {items.length === 0 ? (
          <div className="bg-white border border-[#E8DFD2] p-12 sm:p-16 text-center max-w-2xl mx-auto space-y-6">
            <div className="w-14 h-14 mx-auto border border-[#E8DFD2] bg-[#F8F5EF] flex items-center justify-center text-[#6D263D]">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="font-heading text-2xl sm:text-3xl text-[#382B29]">
                Your Shopping Bag is Empty
              </h2>
              <p className="text-sm text-[#382B29]/70 max-w-md mx-auto leading-relaxed">
                Explore curated evening gowns, bridal silhouettes, and crimson
                qipaos available for boutique purchase, or schedule a private
                rental fitting.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/shop?mode=buy')}
                className="px-6 py-3.5 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                Shop Purchase Collection
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/rental-appointment')}
                className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#382B29] text-[#382B29] hover:bg-[#382B29] hover:text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Book Rental Appointment</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Cart Items List */}
            <div className="lg:col-span-8 space-y-4">
              {items.map((item) => (
                <article
                  key={item.key}
                  className="bg-white border border-[#E8DFD2] p-5 sm:p-6 flex flex-col sm:flex-row gap-6"
                >
                  <div className="w-full sm:w-28 aspect-[3/4] shrink-0 overflow-hidden bg-[#E8DFD2] border border-[#E8DFD2]">
                    <ElaneImage
                      src={item.image}
                      alt={item.name}
                      compactFallback
                      className="w-full h-full object-cover object-top"
                    />
                  </div>

                  <div className="flex-1 flex flex-col justify-between gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#C7A46A]">
                          {item.categoryLabel} · {item.code}
                        </p>
                        <h2 className="font-heading text-xl text-[#382B29]">
                          {item.name}
                        </h2>
                        <p className="text-xs text-[#382B29]/70">
                          Size: <strong className="text-[#382B29]">{item.size}</strong>{' '}
                          · Shade: <strong className="text-[#382B29]">{item.color}</strong>
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#382B29]/55">
                          Unit Price
                        </p>
                        <p className="text-sm font-medium text-[#382B29] tabular-nums">
                          {formatElanePrice(item.unitPrice)}
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#E8DFD2] flex flex-wrap items-center justify-between gap-4">
                      {/* Quantity Controls */}
                      <div className="inline-flex items-center border border-[#E8DFD2] bg-[#F8F5EF]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(item.key, item.quantity - 1)
                          }
                          className="p-2.5 text-[#382B29] hover:text-[#6D263D] transition-colors"
                          aria-label={`Decrease quantity for ${item.name}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-4 text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(item.key, item.quantity + 1)
                          }
                          className="p-2.5 text-[#382B29] hover:text-[#6D263D] transition-colors"
                          aria-label={`Increase quantity for ${item.name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <p className="text-[10px] uppercase tracking-[0.14em] text-[#382B29]/55">
                            Subtotal
                          </p>
                          <p className="font-medium text-[#6D263D] tabular-nums">
                            {formatElanePrice(item.unitPrice * item.quantity)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          className="inline-flex items-center gap-1.5 text-xs text-[#382B29]/60 hover:text-[#6D263D] transition-colors"
                          aria-label={`Remove ${item.name} from bag`}
                        >
                          <Trash2 className="w-4 h-4" />
                          <span className="hidden sm:inline">Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/shop')}
                  className="text-xs uppercase tracking-[0.16em] text-[#6D263D] hover:text-[#382B29] font-medium"
                >
                  ← Continue Browsing Collection
                </button>
              </div>
            </div>

            {/* Order Summary Card */}
            <aside className="lg:col-span-4 bg-white border border-[#E8DFD2] p-6 sm:p-8 space-y-6 sticky top-32">
              <h2 className="font-heading text-2xl text-[#382B29] pb-4 border-b border-[#E8DFD2]">
                Order Summary
              </h2>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#382B29]/70">
                    Items Subtotal ({items.reduce((s, i) => s + i.quantity, 0)})
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatElanePrice(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#382B29]/70">
                    Simulated Boutique Courier
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatElanePrice(shippingCost)}
                  </span>
                </div>
                <div className="pt-4 border-t border-[#E8DFD2] flex items-baseline justify-between">
                  <span className="text-xs uppercase tracking-[0.16em] font-medium text-[#382B29]">
                    Estimated Total
                  </span>
                  <span className="font-heading text-2xl text-[#6D263D] tabular-nums">
                    {formatElanePrice(grandTotal)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/checkout')}
                className="w-full py-4 px-6 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Proceed to Demo Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-[#382B29]/60 leading-relaxed border-t border-[#E8DFD2] pt-4">
                Frontend checkout simulation only — no payment gateway or real
                financial transaction is connected.
              </p>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
};
