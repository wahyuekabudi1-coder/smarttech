import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { ELANE_BRAND } from '../../data/elaneBoutique';

interface ElaneFooterProps {
  onNavigate: (path: string) => void;
  onExitToShowcase: () => void;
}

export const ElaneFooter: React.FC<ElaneFooterProps> = ({
  onNavigate,
  onExitToShowcase,
}) => {
  return (
    <footer className="bg-[#382B29] text-[#F8F5EF] border-t border-[#C7A46A]/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-5">
            <button
              type="button"
              onClick={() => onNavigate('/elane-boutique')}
              className="flex flex-col items-start text-left"
            >
              <span className="font-heading text-2xl tracking-[0.22em] text-white">
                {ELANE_BRAND.wordmark}
              </span>
              <span className="text-[10px] tracking-[0.34em] uppercase text-[#C7A46A] mt-1">
                {ELANE_BRAND.submark}
              </span>
            </button>
            <p className="text-sm leading-relaxed text-[#E8DFD2]/80 max-w-sm">
              A classic-modern fashion rental and online boutique destination
              curating bridal &amp; groom wedding attire, coordinated family
              party sets, and timeless Chinese traditional wear.
            </p>
            <p className="text-xs italic font-heading text-[#C7A46A] tracking-wide">
              “{ELANE_BRAND.tagline}”
            </p>
          </div>

          {/* Quick Navigation */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-[11px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
              Navigation
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E8DFD2]/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique')}
                  className="hover:text-white transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/shop')}
                  className="hover:text-white transition-colors"
                >
                  All Products
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/how-it-works')}
                  className="hover:text-white transition-colors"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/about')}
                  className="hover:text-white transition-colors"
                >
                  About Us
                </button>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-[11px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
              Collections
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E8DFD2]/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/wedding-collection')}
                  className="hover:text-white transition-colors"
                >
                  Wedding Collection
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/party-wear-family')}
                  className="hover:text-white transition-colors"
                >
                  Party Wear &amp; Family Collection
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/chinese-collection')}
                  className="hover:text-white transition-colors"
                >
                  Chinese Traditional Wear
                </button>
              </li>
            </ul>
          </div>

          {/* Rental & Shopping Info */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-[11px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
              Rental & Shopping Info
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E8DFD2]/80">
              <li>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('/elane-boutique/rental-appointment')
                  }
                  className="hover:text-white transition-colors"
                >
                  Schedule Rental Appointment
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/shop?mode=rent')}
                  className="hover:text-white transition-colors"
                >
                  Available for Rent
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/shop?mode=buy')}
                  className="hover:text-white transition-colors"
                >
                  Available for Purchase
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/elane-boutique/cart')}
                  className="hover:text-white transition-colors"
                >
                  Shopping Bag & Demo Checkout
                </button>
              </li>
            </ul>

            {/* Placeholder Social Links (non-fabricated editorial labels) */}
            <div className="pt-3 border-t border-white/10">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#E8DFD2]/55 mb-2">
                Social Channels (Demo Placeholders)
              </p>
              <div className="flex items-center gap-4 text-xs text-[#E8DFD2]/70">
                <span>Instagram</span>
                <span className="text-[#C7A46A]/50">·</span>
                <span>Pinterest</span>
                <span className="text-[#C7A46A]/50">·</span>
                <span>Editorial Journal</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Demo Simulation Notice */}
        <div className="mt-14 pt-8 border-t border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-[#E8DFD2]/65">
          <div className="space-y-1">
            <p>
              © {new Date().getFullYear()} {ELANE_BRAND.name}. Frontend Demo
              Showcase by Smart Tech Digital Indonesia.
            </p>
            <p className="text-[11px] text-[#E8DFD2]/50">
              All products, prices, checkout orders, and appointment slots shown
              are interactive frontend simulations. No real payment or booking
              is processed.
            </p>
          </div>
          <button
            type="button"
            onClick={onExitToShowcase}
            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#C7A46A] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Return to Smart Tech Portfolio</span>
          </button>
        </div>
      </div>
    </footer>
  );
};
