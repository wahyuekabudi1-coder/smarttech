import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  ShoppingBag,
  ChevronDown,
  Menu,
  X,
  ArrowLeft,
  Calendar,
} from 'lucide-react';
import { ELANE_BRAND } from '../../data/elaneBoutique';

interface ElaneHeaderProps {
  currentPath: string;
  cartCount: number;
  bookingCount: number;
  onNavigate: (path: string) => void;
  onSearchSubmit: (query: string) => void;
  onExitToShowcase: () => void;
}

export const ElaneHeader: React.FC<ElaneHeaderProps> = ({
  currentPath,
  cartCount,
  bookingCount,
  onNavigate,
  onSearchSubmit,
  onExitToShowcase,
}) => {
  const [shopOpen, setShopOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const shopRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (shopRef.current && !shopRef.current.contains(e.target as Node)) {
        setShopOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  const isActive = (target: string) => {
    const clean = currentPath.split('?')[0];
    if (target === '/elane-boutique') {
      return clean === '/elane-boutique';
    }
    return clean === target || clean.startsWith(`${target}/`);
  };

  const handleLinkClick = (path: string) => {
    setShopOpen(false);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    onNavigate(path);
  };

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    onSearchSubmit(trimmed);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F8F5EF]/95 backdrop-blur-md border-b border-[#E8DFD2]">
      {/* Subtle Demo Portfolio Top Strip */}
      <div className="bg-[#382B29] text-[#F8F5EF] text-[11px] tracking-[0.12em]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-8 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onExitToShowcase}
            className="inline-flex items-center gap-1.5 text-[#E8DFD2] hover:text-white transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3 h-3" />
            <span className="uppercase tracking-[0.14em] text-[10px]">
              Back to Smart Tech Showcase
            </span>
          </button>
          <p className="hidden md:block text-[#E8DFD2]/85 text-[10px] uppercase tracking-[0.16em] truncate">
            {ELANE_BRAND.tagline} · Interactive Frontend Boutique Demo
          </p>
          <button
            type="button"
            onClick={() => handleLinkClick('/elane-boutique/rental-appointment')}
            className="inline-flex items-center gap-1.5 text-[#C7A46A] hover:text-white transition-colors whitespace-nowrap"
          >
            <Calendar className="w-3 h-3" />
            <span className="uppercase tracking-[0.14em] text-[10px]">
              Book Fitting{bookingCount > 0 ? ` (${bookingCount})` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Main Boutique Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        <div className="h-20 flex items-center justify-between gap-4">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleLinkClick('/elane-boutique')}
            className="flex flex-col items-start text-left group shrink-0"
            aria-label="ÉLANE BOUTIQUE Home"
          >
            <span className="font-heading text-xl sm:text-2xl tracking-[0.22em] text-[#382B29] group-hover:text-[#6D263D] transition-colors leading-none">
              {ELANE_BRAND.wordmark}
            </span>
            <span className="text-[9px] tracking-[0.34em] uppercase text-[#C7A46A] mt-1 font-medium">
              {ELANE_BRAND.submark}
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav
            className="hidden xl:flex items-center gap-7"
            aria-label="Primary Boutique Navigation"
          >
            <button
              type="button"
              onClick={() => handleLinkClick('/elane-boutique')}
              className={`text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors py-1 border-b ${
                isActive('/elane-boutique')
                  ? 'text-[#6D263D] border-[#6D263D] font-medium'
                  : 'text-[#382B29]/80 border-transparent hover:text-[#6D263D]'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => handleLinkClick('/elane-boutique/wedding-collection')}
              className={`text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors py-1 border-b ${
                isActive('/elane-boutique/wedding-collection')
                  ? 'text-[#6D263D] border-[#6D263D] font-medium'
                  : 'text-[#382B29]/80 border-transparent hover:text-[#6D263D]'
              }`}
            >
              Wedding Collection
            </button>

            <button
              type="button"
              onClick={() => handleLinkClick('/elane-boutique/party-wear-family')}
              className={`text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors py-1 border-b ${
                isActive('/elane-boutique/party-wear-family') ||
                isActive('/elane-boutique/party-wear')
                  ? 'text-[#6D263D] border-[#6D263D] font-medium'
                  : 'text-[#382B29]/80 border-transparent hover:text-[#6D263D]'
              }`}
            >
              Party Wear &amp; Family
            </button>

            <button
              type="button"
              onClick={() => handleLinkClick('/elane-boutique/chinese-collection')}
              className={`text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors py-1 border-b ${
                isActive('/elane-boutique/chinese-collection')
                  ? 'text-[#6D263D] border-[#6D263D] font-medium'
                  : 'text-[#382B29]/80 border-transparent hover:text-[#6D263D]'
              }`}
            >
              Chinese Collection
            </button>

            {/* Shop Dropdown */}
            <div className="relative" ref={shopRef}>
              <button
                type="button"
                onClick={() => setShopOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors py-1 border-b ${
                  isActive('/elane-boutique/shop')
                    ? 'text-[#6D263D] border-[#6D263D] font-medium'
                    : 'text-[#382B29]/80 border-transparent hover:text-[#6D263D]'
                }`}
                aria-expanded={shopOpen}
              >
                <span>Shop</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                    shopOpen ? 'rotate-180' : 'rotate-0'
                  }`}
                  aria-hidden="true"
                />
              </button>

              {shopOpen && (
                <div className="absolute left-0 top-full mt-3 w-56 bg-white border border-[#E8DFD2] shadow-[0_18px_40px_-20px_rgba(56,43,41,0.22)] py-2 z-50">
                  <button
                    type="button"
                    onClick={() => handleLinkClick('/elane-boutique/shop')}
                    className="w-full text-left px-5 py-2.5 text-xs uppercase tracking-[0.12em] text-[#382B29] hover:bg-[#F8F5EF] hover:text-[#6D263D] transition-colors"
                  >
                    All Products
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleLinkClick('/elane-boutique/shop?mode=rent')
                    }
                    className="w-full text-left px-5 py-2.5 text-xs uppercase tracking-[0.12em] text-[#382B29] hover:bg-[#F8F5EF] hover:text-[#6D263D] transition-colors"
                  >
                    Available for Rent
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleLinkClick('/elane-boutique/shop?mode=buy')
                    }
                    className="w-full text-left px-5 py-2.5 text-xs uppercase tracking-[0.12em] text-[#382B29] hover:bg-[#F8F5EF] hover:text-[#6D263D] transition-colors"
                  >
                    Available for Purchase
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleLinkClick('/elane-boutique/how-it-works')}
              className={`text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors py-1 border-b ${
                isActive('/elane-boutique/how-it-works')
                  ? 'text-[#6D263D] border-[#6D263D] font-medium'
                  : 'text-[#382B29]/80 border-transparent hover:text-[#6D263D]'
              }`}
            >
              How It Works
            </button>

            <button
              type="button"
              onClick={() => handleLinkClick('/elane-boutique/about')}
              className={`text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors py-1 border-b ${
                isActive('/elane-boutique/about')
                  ? 'text-[#6D263D] border-[#6D263D] font-medium'
                  : 'text-[#382B29]/80 border-transparent hover:text-[#6D263D]'
              }`}
            >
              About Us
            </button>
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Search Toggle */}
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              className="p-2.5 text-[#382B29] hover:text-[#6D263D] transition-colors"
              aria-label="Search collection"
            >
              {searchOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Search className="w-4 h-4" />
              )}
            </button>

            {/* Shopping Bag Icon */}
            <button
              type="button"
              onClick={() => handleLinkClick('/elane-boutique/cart')}
              className="relative p-2.5 text-[#382B29] hover:text-[#6D263D] transition-colors"
              aria-label={`Shopping bag with ${cartCount} items`}
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[16px] h-4 px-1 bg-[#6D263D] text-white text-[10px] font-medium flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Primary CTA Button */}
            <button
              type="button"
              onClick={() => handleLinkClick('/elane-boutique/shop')}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 bg-[#6D263D] hover:bg-[#531C2E] text-white text-[11px] uppercase tracking-[0.16em] font-medium transition-colors whitespace-nowrap"
            >
              Explore Collection
            </button>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="xl:hidden p-2.5 text-[#382B29] hover:text-[#6D263D] transition-colors"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E8DFD2] bg-white">
          <form
            onSubmit={handleSearchFormSubmit}
            className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3"
          >
            <Search className="w-4 h-4 text-[#C7A46A] shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search gowns, qipao, bridal dresses, or product codes..."
              className="flex-1 bg-transparent text-sm text-[#382B29] placeholder:text-[#382B29]/45 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#6D263D] text-white text-[11px] uppercase tracking-[0.14em] hover:bg-[#531C2E] transition-colors whitespace-nowrap"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[#E8DFD2] bg-[#F8F5EF] px-6 py-6 space-y-5">
          <div className="flex flex-col space-y-3">
            {[
              { label: 'Home', path: '/elane-boutique' },
              {
                label: 'Wedding Collection',
                path: '/elane-boutique/wedding-collection',
              },
              {
                label: 'Party Wear & Family',
                path: '/elane-boutique/party-wear-family',
              },
              {
                label: 'Chinese Collection',
                path: '/elane-boutique/chinese-collection',
              },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleLinkClick(item.path)}
                className={`text-left text-xs uppercase tracking-[0.16em] py-1.5 ${
                  isActive(item.path)
                    ? 'text-[#6D263D] font-semibold'
                    : 'text-[#382B29]'
                }`}
              >
                {item.label}
              </button>
            ))}

            <div className="pt-2 border-t border-[#E8DFD2]">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] mb-2">
                Shop
              </p>
              <div className="flex flex-col space-y-2 pl-2">
                <button
                  type="button"
                  onClick={() => handleLinkClick('/elane-boutique/shop')}
                  className="text-left text-xs uppercase tracking-[0.14em] text-[#382B29] py-1"
                >
                  All Products
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleLinkClick('/elane-boutique/shop?mode=rent')
                  }
                  className="text-left text-xs uppercase tracking-[0.14em] text-[#382B29] py-1"
                >
                  Available for Rent
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleLinkClick('/elane-boutique/shop?mode=buy')
                  }
                  className="text-left text-xs uppercase tracking-[0.14em] text-[#382B29] py-1"
                >
                  Available for Purchase
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E8DFD2] flex flex-col space-y-2">
              <button
                type="button"
                onClick={() => handleLinkClick('/elane-boutique/how-it-works')}
                className="text-left text-xs uppercase tracking-[0.16em] text-[#382B29] py-1.5"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => handleLinkClick('/elane-boutique/about')}
                className="text-left text-xs uppercase tracking-[0.16em] text-[#382B29] py-1.5"
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() =>
                  handleLinkClick('/elane-boutique/rental-appointment')
                }
                className="text-left text-xs uppercase tracking-[0.16em] text-[#6D263D] font-medium py-1.5"
              >
                Rental Appointment
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleLinkClick('/elane-boutique/shop')}
            className="w-full py-3 bg-[#6D263D] text-white text-xs uppercase tracking-[0.16em] font-medium"
          >
            Explore Collection
          </button>
        </div>
      )}
    </header>
  );
};
