import React, { useState, useEffect, useCallback } from 'react';
import { Check } from 'lucide-react';
import {
  AppointmentSessionId,
  ELANE_BRAND,
  ELANE_CATEGORIES,
  ElaneCartItem,
  ElaneDemoBooking,
  ElaneDemoOrder,
  ElaneProduct,
  getElaneProductBySlug,
} from '../../data/elaneBoutique';
import { ElaneHeader } from './ElaneHeader';
import { ElaneFooter } from './ElaneFooter';
import { ElaneHomePage } from './ElaneHomePage';
import { ElaneCategoryPage } from './ElaneCategoryPage';
import { ElaneCatalogPage } from './ElaneCatalogPage';
import { ElaneProductDetailPage } from './ElaneProductDetailPage';
import { ElaneCartPage } from './ElaneCartPage';
import { ElaneCheckoutPage } from './ElaneCheckoutPage';
import { ElaneRentalAppointmentPage } from './ElaneRentalAppointmentPage';
import { ElaneAboutPage, ElaneHowItWorksPage } from './ElaneStaticPages';

interface ElaneBoutiqueAppProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

function updateMetaDescription(content: string) {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'description';
    document.head.appendChild(meta);
  }
  meta.content = content;
}

export const ElaneBoutiqueApp: React.FC<ElaneBoutiqueAppProps> = ({
  currentPath,
  onNavigate,
}) => {
  // Purely in-memory React state for frontend showcase simulation only
  const [cartItems, setCartItems] = useState<ElaneCartItem[]>([]);
  const [bookedSlotsByDate, setBookedSlotsByDate] = useState<
    Record<string, AppointmentSessionId[]>
  >({});
  const [demoBookings, setDemoBookings] = useState<ElaneDemoBooking[]>([]);
  const [lastDemoOrder, setLastDemoOrder] = useState<ElaneDemoOrder | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [rentalPreselect, setRentalPreselect] = useState<{
    productId?: string;
    size?: string;
  }>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Parse path and query parameters safely
  const [rawPathname, rawSearch] = currentPath.split('?');
  const pathname = rawPathname.replace(/\/$/, '') || '/elane-boutique';
  const queryParams = new URLSearchParams(
    rawSearch || (typeof window !== 'undefined' ? window.location.search : '')
  );

  // Route-level SEO metadata (distinct title & meta description per collection and page)
  useEffect(() => {
    if (pathname === '/elane-boutique') {
      document.title = `${ELANE_BRAND.name} — ${ELANE_BRAND.tagline}`;
      updateMetaDescription(
        'ÉLANE BOUTIQUE — Premium fashion rental and online boutique featuring Wedding Collection (bridal & groom), Party Wear & Family Collection (coordinated family outfits), and Chinese Traditional Wear.'
      );
      return;
    }

    if (pathname === '/elane-boutique/wedding-collection') {
      document.title = ELANE_CATEGORIES['wedding-collection'].seoTitle;
      updateMetaDescription(
        ELANE_CATEGORIES['wedding-collection'].seoDescription
      );
      return;
    }

    if (
      pathname === '/elane-boutique/party-wear-family' ||
      pathname === '/elane-boutique/party-wear'
    ) {
      document.title = ELANE_CATEGORIES['party-wear-family'].seoTitle;
      updateMetaDescription(
        ELANE_CATEGORIES['party-wear-family'].seoDescription
      );
      return;
    }

    if (pathname === '/elane-boutique/chinese-collection') {
      document.title = ELANE_CATEGORIES['chinese-collection'].seoTitle;
      updateMetaDescription(
        ELANE_CATEGORIES['chinese-collection'].seoDescription
      );
      return;
    }

    if (pathname.startsWith('/elane-boutique/product/')) {
      const slug = pathname.replace('/elane-boutique/product/', '');
      const prod = getElaneProductBySlug(slug);
      if (prod) {
        document.title = `${prod.name} — ${prod.categoryLabel} | ${ELANE_BRAND.name}`;
        updateMetaDescription(prod.shortDescription);
        return;
      }
    }

    if (pathname === '/elane-boutique/rental-appointment') {
      document.title = `Rental Appointment Scheduling | ${ELANE_BRAND.name}`;
      updateMetaDescription(
        'Schedule a private boutique fitting across three daily sessions (08:00–10:00, 12:00–14:00, 18:00–20:00) at ÉLANE BOUTIQUE.'
      );
      return;
    }

    if (pathname === '/elane-boutique/shop') {
      document.title = `Shop & Curated Rental Catalog | ${ELANE_BRAND.name}`;
      updateMetaDescription(
        'Browse and filter luxury evening gowns, wedding dresses, and crimson Chinese traditional qipaos for rent or purchase.'
      );
      return;
    }

    if (pathname === '/elane-boutique/cart') {
      document.title = `Shopping Bag | ${ELANE_BRAND.name}`;
      updateMetaDescription('Review your selected ÉLANE BOUTIQUE purchase items.');
      return;
    }

    if (pathname === '/elane-boutique/checkout') {
      document.title = `Demo Checkout | ${ELANE_BRAND.name}`;
      updateMetaDescription(
        'Frontend demo checkout simulation for ÉLANE BOUTIQUE.'
      );
      return;
    }

    if (pathname === '/elane-boutique/how-it-works') {
      document.title = `How It Works — Rental & Buying Guide | ${ELANE_BRAND.name}`;
      updateMetaDescription(
        'Learn how private boutique rental appointments and online purchases work at ÉLANE BOUTIQUE.'
      );
      return;
    }

    if (pathname === '/elane-boutique/about') {
      document.title = `About Us | ${ELANE_BRAND.name}`;
      updateMetaDescription(
        'A Boutique Experience Beyond Fashion — Discover the philosophy behind ÉLANE BOUTIQUE.'
      );
    }
  }, [pathname]);

  // Cart Handlers (BUY FLOW ONLY — rental never touches cart)
  const handleAddToCart = useCallback(
    (product: ElaneProduct, size: string, color: string, quantity: number) => {
      if (!product.availableForBuy || product.purchasePrice === null) return;
      const key = `${product.id}__${size}__${color}`;
      setCartItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) =>
            i.key === key ? { ...i, quantity: i.quantity + quantity } : i
          );
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            name: product.name,
            code: product.code,
            categoryLabel: product.categoryLabel,
            image: product.primaryImage,
            size,
            color,
            unitPrice: product.purchasePrice!,
            quantity,
          },
        ];
      });
      showToast(`Added ${product.name} (Size ${size}) to Shopping Bag`);
    },
    [showToast]
  );

  const handleQuickBuyAdd = useCallback(
    (product: ElaneProduct) => {
      if (!product.availableForBuy) {
        onNavigate(`/elane-boutique/product/${product.slug}`);
        return;
      }
      handleAddToCart(
        product,
        product.sizes[0] || 'M',
        product.colors[0]?.name || 'Burgundy',
        1
      );
    },
    [handleAddToCart, onNavigate]
  );

  const handleUpdateCartQuantity = useCallback((key: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCartItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: nextQty } : item))
    );
  }, []);

  const handleRemoveCartItem = useCallback((key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const handlePlaceDemoOrder = useCallback((order: ElaneDemoOrder) => {
    setLastDemoOrder(order);
    setCartItems([]);
  }, []);

  // Rental Flow Handlers (Distinct from Cart)
  const handleStartRental = useCallback(
    (product: ElaneProduct, size?: string) => {
      setRentalPreselect({
        productId: product.id,
        size: size || product.sizes[0] || 'M',
      });
      onNavigate('/elane-boutique/rental-appointment');
    },
    [onNavigate]
  );

  const handleConfirmBooking = useCallback((booking: ElaneDemoBooking) => {
    setDemoBookings((prev) => [booking, ...prev]);
    setBookedSlotsByDate((prev) => {
      const existing = prev[booking.appointmentDate] || [];
      if (existing.includes(booking.sessionId)) return prev;
      return {
        ...prev,
        [booking.appointmentDate]: [...existing, booking.sessionId],
      };
    });
  }, []);

  const handleViewProduct = useCallback(
    (slug: string) => {
      onNavigate(`/elane-boutique/product/${slug}`);
    },
    [onNavigate]
  );

  const handleHeaderSearch = useCallback(
    (q: string) => {
      setSearchQuery(q);
      onNavigate('/elane-boutique/shop');
    },
    [onNavigate]
  );

  const handleExitToShowcase = useCallback(() => {
    onNavigate('/demos');
  }, [onNavigate]);

  const totalCartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  // Resolve current sub-view
  const renderView = () => {
    if (pathname === '/elane-boutique/wedding-collection') {
      return (
        <ElaneCategoryPage
          key="wedding-collection"
          categorySlug="wedding-collection"
          onNavigate={onNavigate}
          onViewProduct={handleViewProduct}
          onRentProduct={(p) => handleStartRental(p)}
          onBuyQuickAdd={handleQuickBuyAdd}
        />
      );
    }

    if (
      pathname === '/elane-boutique/party-wear-family' ||
      pathname === '/elane-boutique/party-wear'
    ) {
      return (
        <ElaneCategoryPage
          key="party-wear-family"
          categorySlug="party-wear-family"
          onNavigate={onNavigate}
          onViewProduct={handleViewProduct}
          onRentProduct={(p) => handleStartRental(p)}
          onBuyQuickAdd={handleQuickBuyAdd}
        />
      );
    }

    if (pathname === '/elane-boutique/chinese-collection') {
      return (
        <ElaneCategoryPage
          key="chinese-collection"
          categorySlug="chinese-collection"
          onNavigate={onNavigate}
          onViewProduct={handleViewProduct}
          onRentProduct={(p) => handleStartRental(p)}
          onBuyQuickAdd={handleQuickBuyAdd}
        />
      );
    }

    if (pathname === '/elane-boutique/shop') {
      const modeParam = queryParams.get('mode');
      const initialMode =
        modeParam === 'rent' || modeParam === 'buy' ? modeParam : 'all';
      return (
        <ElaneCatalogPage
          initialMode={initialMode}
          initialSearch={searchQuery}
          onViewProduct={handleViewProduct}
          onRentProduct={(p) => handleStartRental(p)}
          onBuyQuickAdd={handleQuickBuyAdd}
        />
      );
    }

    if (pathname.startsWith('/elane-boutique/product/')) {
      const slug = pathname.replace('/elane-boutique/product/', '');
      const product = getElaneProductBySlug(slug);
      if (product) {
        return (
          <ElaneProductDetailPage
            product={product}
            onNavigate={onNavigate}
            onViewProduct={handleViewProduct}
            onAddToCart={handleAddToCart}
            onStartRental={(p, sz) => handleStartRental(p, sz)}
          />
        );
      }
    }

    if (pathname === '/elane-boutique/cart') {
      return (
        <ElaneCartPage
          items={cartItems}
          onUpdateQuantity={handleUpdateCartQuantity}
          onRemoveItem={handleRemoveCartItem}
          onNavigate={onNavigate}
        />
      );
    }

    if (pathname === '/elane-boutique/checkout') {
      return (
        <ElaneCheckoutPage
          items={cartItems}
          lastOrder={lastDemoOrder}
          onPlaceDemoOrder={handlePlaceDemoOrder}
          onNavigate={onNavigate}
        />
      );
    }

    if (pathname === '/elane-boutique/rental-appointment') {
      return (
        <ElaneRentalAppointmentPage
          initialProductId={rentalPreselect.productId}
          initialSize={rentalPreselect.size}
          bookedSlotsByDate={bookedSlotsByDate}
          recentBookings={demoBookings}
          onConfirmBooking={handleConfirmBooking}
          onNavigate={onNavigate}
        />
      );
    }

    if (pathname === '/elane-boutique/how-it-works') {
      return <ElaneHowItWorksPage onNavigate={onNavigate} />;
    }

    if (pathname === '/elane-boutique/about') {
      return <ElaneAboutPage onNavigate={onNavigate} />;
    }

    return (
      <ElaneHomePage
        onNavigate={onNavigate}
        onViewProduct={handleViewProduct}
        onRentProduct={(p) => handleStartRental(p)}
        onBuyQuickAdd={handleQuickBuyAdd}
      />
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5EF] text-[#382B29] font-body selection:bg-[#6D263D] selection:text-white">
      <ElaneHeader
        currentPath={currentPath}
        cartCount={totalCartCount}
        bookingCount={demoBookings.length}
        onNavigate={onNavigate}
        onSearchSubmit={handleHeaderSearch}
        onExitToShowcase={handleExitToShowcase}
      />

      <main className="flex-1">{renderView()}</main>

      <ElaneFooter
        onNavigate={onNavigate}
        onExitToShowcase={handleExitToShowcase}
      />

      {/* Quiet Editorial Bag Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-[#382B29] text-[#F8F5EF] border border-[#C7A46A] px-5 py-3.5 shadow-xl flex items-center gap-3 text-xs"
        >
          <Check className="w-4 h-4 text-[#C7A46A] shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => onNavigate('/elane-boutique/cart')}
            className="text-[#C7A46A] hover:text-white uppercase tracking-[0.14em] font-medium ml-2 whitespace-nowrap"
          >
            View Bag
          </button>
        </div>
      )}
    </div>
  );
};
