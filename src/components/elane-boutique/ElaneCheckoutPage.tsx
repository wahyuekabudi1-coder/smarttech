import React, { useState } from 'react';
import { CheckCircle2, ArrowLeft, ShieldCheck } from 'lucide-react';
import {
  ElaneCartItem,
  ElaneDemoOrder,
  SIMULATED_SHIPPING_FEE,
  formatElanePrice,
} from '../../data/elaneBoutique';
import { ElaneImage } from './ElaneImage';

interface ElaneCheckoutPageProps {
  items: ElaneCartItem[];
  lastOrder: ElaneDemoOrder | null;
  onPlaceDemoOrder: (order: ElaneDemoOrder) => void;
  onNavigate: (path: string) => void;
}

export const ElaneCheckoutPage: React.FC<ElaneCheckoutPageProps> = ({
  items,
  lastOrder,
  onPlaceDemoOrder,
  onNavigate,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<ElaneDemoOrder | null>(
    items.length === 0 ? lastOrder : null
  );

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const shippingCost = items.length > 0 ? SIMULATED_SHIPPING_FEE : 0;
  const grandTotal = subtotal + shippingCost;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (
      !fullName.trim() ||
      !email.trim() ||
      !whatsapp.trim() ||
      !address.trim() ||
      !city.trim() ||
      !postalCode.trim()
    ) {
      setErrorMessage(
        'Please complete all required customer and delivery fields before placing your demo order.'
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    const refCode = `ELN-ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const demoOrder: ElaneDemoOrder = {
      orderReference: refCode,
      customerName: fullName.trim(),
      email: email.trim(),
      whatsapp: whatsapp.trim(),
      address: address.trim(),
      city: city.trim(),
      postalCode: postalCode.trim(),
      notes: notes.trim(),
      items: [...items],
      subtotal,
      shippingCost,
      grandTotal,
      createdAt: new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    };

    onPlaceDemoOrder(demoOrder);
    setConfirmedOrder(demoOrder);
  };

  // DEMO ORDER CONFIRMATION STATE
  if (confirmedOrder) {
    return (
      <div className="bg-[#F8F5EF] text-[#382B29] min-h-[75vh] py-14 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="bg-white border border-[#C7A46A] p-8 sm:p-12 space-y-8">
            <div className="text-center space-y-3 pb-6 border-b border-[#E8DFD2]">
              <div className="w-14 h-14 mx-auto bg-[#F8F5EF] border border-[#C7A46A] flex items-center justify-center text-[#6D263D]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
                Demo Order Confirmation
              </p>
              <h1 className="font-heading text-3xl sm:text-4xl text-[#382B29]">
                Thank You, {confirmedOrder.customerName}
              </h1>
              <p className="text-xs uppercase tracking-[0.16em] text-[#6D263D] font-medium">
                Status: Demo Order Confirmed · Ref {confirmedOrder.orderReference}
              </p>
            </div>

            {/* Explicit Simulation Disclaimer */}
            <div className="bg-[#F8F5EF] border-l-2 border-[#6D263D] px-5 py-4 text-xs text-[#382B29]/85 leading-relaxed">
              <strong>Demo Simulation Notice:</strong> This is a frontend demo
              order simulation created for showcase purposes. No real payment
              was processed and no shipment has been dispatched.
            </div>

            {/* Customer & Delivery Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#C7A46A]">
                  Customer Information
                </p>
                <p className="font-medium text-[#382B29]">
                  {confirmedOrder.customerName}
                </p>
                <p className="text-xs text-[#382B29]/70">{confirmedOrder.email}</p>
                <p className="text-xs text-[#382B29]/70">
                  WhatsApp: {confirmedOrder.whatsapp}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#C7A46A]">
                  Delivery Destination
                </p>
                <p className="text-xs text-[#382B29]/80 leading-relaxed">
                  {confirmedOrder.address}
                </p>
                <p className="text-xs text-[#382B29]/80">
                  {confirmedOrder.city}, {confirmedOrder.postalCode}
                </p>
                {confirmedOrder.notes && (
                  <p className="text-xs italic text-[#382B29]/65 pt-1">
                    Note: {confirmedOrder.notes}
                  </p>
                )}
              </div>
            </div>

            {/* Ordered Items */}
            <div className="border-t border-[#E8DFD2] pt-6 space-y-4">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A]">
                Simulated Order Summary
              </p>
              <div className="space-y-3">
                {confirmedOrder.items.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-4 text-sm pb-3 border-b border-[#E8DFD2]/70"
                  >
                    <div>
                      <p className="font-medium text-[#382B29]">
                        {item.name} × {item.quantity}
                      </p>
                      <p className="text-xs text-[#382B29]/60">
                        Size {item.size} · {item.color} · {item.code}
                      </p>
                    </div>
                    <p className="font-medium tabular-nums">
                      {formatElanePrice(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-sm pt-2">
                <div className="flex justify-between text-[#382B29]/70">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {formatElanePrice(confirmedOrder.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#382B29]/70">
                  <span>Simulated Shipping Cost</span>
                  <span className="tabular-nums">
                    {formatElanePrice(confirmedOrder.shippingCost)}
                  </span>
                </div>
                <div className="flex justify-between items-baseline pt-3 border-t border-[#E8DFD2]">
                  <span className="text-xs uppercase tracking-[0.16em] font-medium">
                    Grand Total
                  </span>
                  <span className="font-heading text-2xl text-[#6D263D] tabular-nums">
                    {formatElanePrice(confirmedOrder.grandTotal)}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique')}
                className="px-7 py-3.5 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                Return to Boutique Home
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/rental-appointment')}
                className="px-7 py-3.5 border border-[#382B29] text-[#382B29] hover:bg-[#382B29] hover:text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                Try Rental Appointment Flow
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // EMPTY CART GUARD
  if (items.length === 0) {
    return (
      <div className="bg-[#F8F5EF] text-[#382B29] min-h-[70vh] py-16">
        <div className="max-w-xl mx-auto px-4 text-center bg-white border border-[#E8DFD2] p-12 space-y-5">
          <h1 className="font-heading text-3xl text-[#382B29]">
            No Items Ready for Checkout
          </h1>
          <p className="text-sm text-[#382B29]/70">
            Add at least one purchase-eligible outfit to your shopping bag to
            preview the boutique checkout flow.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/elane-boutique/shop?mode=buy')}
            className="px-6 py-3.5 bg-[#6D263D] text-white text-xs uppercase tracking-[0.16em] hover:bg-[#531C2E] transition-colors"
          >
            Browse Purchase Collection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F5EF] text-[#382B29] min-h-[75vh]">
      <section className="bg-white border-b border-[#E8DFD2] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => onNavigate('/elane-boutique/cart')}
            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#382B29]/65 hover:text-[#6D263D] mb-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Shopping Bag</span>
          </button>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
            Frontend Purchase Simulation
          </p>
          <h1 className="font-heading text-3xl sm:text-5xl text-[#382B29] mt-1">
            Demo Checkout
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
          noValidate
        >
          {/* Customer & Delivery Information */}
          <div className="lg:col-span-7 bg-white border border-[#E8DFD2] p-6 sm:p-10 space-y-6">
            <div className="pb-4 border-b border-[#E8DFD2]">
              <h2 className="font-heading text-2xl text-[#382B29]">
                Customer &amp; Delivery Details
              </h2>
              <p className="text-xs text-[#382B29]/65 mt-1">
                Enter sample details to test the interactive checkout flow. No
                data is saved to a server.
              </p>
            </div>

            {errorMessage && (
              <div className="bg-[#6D263D]/10 border border-[#6D263D] px-4 py-3 text-xs text-[#6D263D]">
                {errorMessage}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="elane-checkout-name"
                  className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                >
                  Full Name *
                </label>
                <input
                  id="elane-checkout-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Clarissa Wijaya"
                  className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="elane-checkout-email"
                  className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                >
                  Email *
                </label>
                <input
                  id="elane-checkout-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="elane-checkout-wa"
                  className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                >
                  WhatsApp Number *
                </label>
                <input
                  id="elane-checkout-wa"
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="e.g. 0812-0000-0000"
                  className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="elane-checkout-address"
                  className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                >
                  Delivery Address *
                </label>
                <textarea
                  id="elane-checkout-address"
                  rows={3}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street name, residence / building number"
                  className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="elane-checkout-city"
                  className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                >
                  City *
                </label>
                <input
                  id="elane-checkout-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Jakarta Selatan"
                  className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="elane-checkout-postal"
                  className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                >
                  Postal Code *
                </label>
                <input
                  id="elane-checkout-postal"
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g. 12190"
                  className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="elane-checkout-notes"
                  className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                >
                  Order Notes (Optional)
                </label>
                <textarea
                  id="elane-checkout-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred delivery window or gift wrapping request"
                  className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary & Demo Submit */}
          <aside className="lg:col-span-5 bg-white border border-[#E8DFD2] p-6 sm:p-8 space-y-6 sticky top-32">
            <h2 className="font-heading text-2xl text-[#382B29] pb-4 border-b border-[#E8DFD2]">
              Order Summary
            </h2>

            <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={item.key}
                  className="flex items-start justify-between gap-4 text-sm pb-3 border-b border-[#E8DFD2]/70"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-16 border border-[#E8DFD2] shrink-0 overflow-hidden bg-[#E8DFD2]">
                      <ElaneImage
                        src={item.image}
                        alt={item.name}
                        compactFallback
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div>
                      <p className="font-medium text-[#382B29] leading-snug">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#382B29]/60 mt-0.5">
                        Size {item.size} · {item.color} · Qty {item.quantity}
                      </p>
                    </div>
                  </div>
                  <p className="font-medium text-[#382B29] tabular-nums shrink-0">
                    {formatElanePrice(item.unitPrice * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-[#382B29]/70">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatElanePrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#382B29]/70">
                <span>Simulated Shipping Cost</span>
                <span className="tabular-nums">
                  {formatElanePrice(shippingCost)}
                </span>
              </div>
              <div className="flex justify-between items-baseline pt-4 border-t border-[#E8DFD2]">
                <span className="text-xs uppercase tracking-[0.16em] font-medium">
                  Grand Total
                </span>
                <span className="font-heading text-2xl text-[#6D263D] tabular-nums">
                  {formatElanePrice(grandTotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-4 px-6 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.18em] font-medium transition-colors"
            >
              Place Demo Order
            </button>

            <div className="flex items-start gap-2.5 bg-[#F8F5EF] border border-[#E8DFD2] p-3.5 text-[11px] text-[#382B29]/70 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#C7A46A] shrink-0 mt-0.5" />
              <span>
                Demo Checkout Mode: No real payment gateway is triggered. Your
                confirmation displays immediately as a frontend simulation.
              </span>
            </div>
          </aside>
        </form>
      </section>
    </div>
  );
};
