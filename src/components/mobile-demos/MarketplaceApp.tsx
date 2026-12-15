import React, { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  INITIAL_MARKETPLACE_PRODUCTS,
  INITIAL_MARKETPLACE_STORES,
  MOBILE_APP_IMAGES,
  formatIdr,
  type MarketplaceCategoryId,
  type MarketplaceProduct,
  type MarketplaceStore,
} from '../../data/mobileDemos';
import { DemoImage } from '../demo/shared/DemoPrimitives';

interface MarketplaceAppProps {
  onNavigate: (path: string) => void;
  onConsultMobileApp?: (appName: string) => void;
}

type RoleMode = 'buyer' | 'seller' | 'admin';
type BuyerTab = 'home' | 'categories' | 'cart' | 'orders' | 'profile';
type OrderStatus = 'Menunggu Diproses' | 'Diproses Penjual' | 'Dalam Pengiriman' | 'Selesai';

interface CartEntry {
  productId: string;
  variant: string;
  qty: number;
  selected: boolean;
}

interface MarketplaceOrder {
  id: string;
  buyerName: string;
  storeId: string;
  storeName: string;
  itemsSummary: string;
  subtotal: number;
  shippingFee: number;
  platformFee: number;
  total: number;
  paymentMethod: string;
  courier: string;
  trackingCode?: string;
  status: OrderStatus;
  createdAtLabel: string;
}

const CATEGORIES: MarketplaceCategoryId[] = [
  'Semua',
  'Elektronik',
  'Fashion',
  'Rumah Tangga',
  'Aksesoris Kerja',
  'Kesehatan',
];

export const MarketplaceApp: React.FC<MarketplaceAppProps> = ({
  onNavigate,
  onConsultMobileApp,
}) => {
  const [roleMode, setRoleMode] = useState<RoleMode>('buyer');
  const [buyerTab, setBuyerTab] = useState<BuyerTab>('home');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Shared Live State across Buyer App, Seller Dashboard, and Admin Dashboard
  const [stores, setStores] = useState<MarketplaceStore[]>(INITIAL_MARKETPLACE_STORES);
  const [products, setProducts] = useState<MarketplaceProduct[]>(INITIAL_MARKETPLACE_PRODUCTS);
  const [wishlistIds, setWishlistIds] = useState<string[]>(['mp-1', 'mp-2']);
  const [cart, setCart] = useState<CartEntry[]>([
    { productId: 'mp-3', variant: 'Oatmeal Speckled', qty: 1, selected: true },
  ]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([
    {
      id: 'MK-2026-4102',
      buyerName: 'Raka Pratama',
      storeId: 'st-1',
      storeName: 'Karya Audio Official',
      itemsSummary: '1× Studio ANC Wireless Headphone Matte Black (Matte Black)',
      subtotal: 1290000,
      shippingFee: 18000,
      platformFee: 64500,
      total: 1308000,
      paymentMethod: 'Virtual Account BCA (Simulasi)',
      courier: 'Next Day Express',
      trackingCode: 'SMRT-88412093',
      status: 'Dalam Pengiriman',
      createdAtLabel: 'Kemarin · 16:15 WIB',
    },
    {
      id: 'MK-2026-4088',
      buyerName: 'Raka Pratama',
      storeId: 'st-2',
      storeName: 'Atelier Kulit Nusantara',
      itemsSummary: '1× Executive Tech Organizer Pouch (Slate Black)',
      subtotal: 275000,
      shippingFee: 12000,
      platformFee: 13750,
      total: 287000,
      paymentMethod: 'QRIS Instan (Simulasi)',
      courier: 'Reguler',
      trackingCode: 'SMRT-88391004',
      status: 'Selesai',
      createdAtLabel: '3 hari lalu',
    },
  ]);

  // Buyer browsing & checkout state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MarketplaceCategoryId>('Semua');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc' | 'rating'>('popular');
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<string>('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [shippingAddress, setShippingAddress] = useState(
    'Jl. Kemang Raya No. 42, Jakarta Selatan 12730'
  );
  const [shippingMethod, setShippingMethod] = useState<'Reguler (Rp12.000)' | 'Next Day (Rp22.000)' | 'Instant (Rp35.000)'>(
    'Reguler (Rp12.000)'
  );
  const [paymentMethod, setPaymentMethod] = useState<'va' | 'qris' | 'ewallet'>('va');

  // Seller Dashboard state (default logged in as Karya Audio Official)
  const [sellerStoreId, setSellerStoreId] = useState<string>('st-1');
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] =
    useState<Exclude<MarketplaceCategoryId, 'Semua'>>('Elektronik');
  const [newProdPrice, setNewProdPrice] = useState('450000');
  const [newProdStock, setNewProdStock] = useState('20');

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (selectedCategory !== 'Semua' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.storeName.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'rating') return [...list].sort((a, b) => b.rating - a.rating);
    return [...list].sort((a, b) => b.sold - a.sold);
  }, [activeProducts, searchQuery, selectedCategory, sortBy]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === activeProductId) || null,
    [products, activeProductId]
  );

  const openProductDetail = (p: MarketplaceProduct) => {
    setActiveProductId(p.id);
    setSelectedVariant(p.variants[0] || 'Standar');
  };

  const addToCart = (p: MarketplaceProduct, variant: string, goToCheckout = false) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.productId === p.id && c.variant === variant);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + 1, selected: true } : c));
      }
      return [...prev, { productId: p.id, variant, qty: 1, selected: true }];
    });
    if (goToCheckout) {
      setActiveProductId(null);
      setBuyerTab('cart');
      setCheckoutOpen(true);
    } else {
      notify(`${p.name} masuk keranjang.`);
    }
  };

  const updateCartQty = (productId: string, variant: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.productId === productId && c.variant === variant ? { ...c, qty: c.qty + delta } : c
        )
        .filter((c) => c.qty > 0)
    );
  };

  const toggleCartSelect = (productId: string, variant: string) => {
    setCart((prev) =>
      prev.map((c) =>
        c.productId === productId && c.variant === variant ? { ...c, selected: !c.selected } : c
      )
    );
  };

  const cartTotalCount = cart.reduce((acc, c) => acc + c.qty, 0);
  const selectedCartItems = cart
    .filter((c) => c.selected)
    .map((c) => ({ ...c, product: products.find((p) => p.id === c.productId) }))
    .filter((c): c is CartEntry & { product: MarketplaceProduct } => Boolean(c.product));

  const cartSubtotal = selectedCartItems.reduce((acc, c) => acc + c.product.price * c.qty, 0);
  const shippingFee = shippingMethod.includes('35.000')
    ? 35000
    : shippingMethod.includes('22.000')
    ? 22000
    : 12000;
  const checkoutTotal = cartSubtotal + (selectedCartItems.length > 0 ? shippingFee : 0);

  const handlePlaceOrder = () => {
    if (selectedCartItems.length === 0) return;
    const primaryStore = selectedCartItems[0].product;
    const orderId = `MK-2026-${Math.floor(4200 + Math.random() * 5500)}`;
    const summary = selectedCartItems
      .map((c) => `${c.qty}× ${c.product.name} (${c.variant})`)
      .join(', ');
    const paymentLabel =
      paymentMethod === 'va'
        ? 'Virtual Account Bank (Simulasi)'
        : paymentMethod === 'qris'
        ? 'QRIS Instan (Simulasi)'
        : 'E-Wallet Terhubung (Simulasi)';

    const newOrder: MarketplaceOrder = {
      id: orderId,
      buyerName: 'Raka Pratama',
      storeId: primaryStore.storeId,
      storeName: primaryStore.storeName,
      itemsSummary: summary,
      subtotal: cartSubtotal,
      shippingFee,
      platformFee: Math.round(cartSubtotal * 0.05),
      total: checkoutTotal,
      paymentMethod: paymentLabel,
      courier: shippingMethod.split(' (')[0],
      status: 'Menunggu Diproses',
      createdAtLabel: 'Baru saja',
    };

    setOrders((prev) => [newOrder, ...prev]);
    setCart((prev) => prev.filter((c) => !c.selected));
    setCheckoutOpen(false);
    setBuyerTab('orders');
    notify(
      `Simulasi pembayaran ${orderId} berhasil! Pesanan langsung masuk ke Dashboard Penjual & Admin.`
    );
  };

  const handleSellerAdvanceOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (o.status === 'Menunggu Diproses') {
          return { ...o, status: 'Diproses Penjual' };
        }
        if (o.status === 'Diproses Penjual') {
          return {
            ...o,
            status: 'Dalam Pengiriman',
            trackingCode: `SMRT-${Math.floor(10000000 + Math.random() * 89999999)}`,
          };
        }
        return o;
      })
    );
    notify(`Status pesanan ${orderId} diperbarui oleh Penjual.`);
  };

  const handleBuyerConfirmReceived = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'Selesai' } : o))
    );
    notify(`Pesanan ${orderId} dikonfirmasi diterima.`);
  };

  const handleSellerAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const store = stores.find((s) => s.id === sellerStoreId) || stores[0];
    const cleanName = newProdName.trim();
    const priceNum = Number(newProdPrice);
    const stockNum = Number(newProdStock);
    if (cleanName.length < 3 || !Number.isFinite(priceNum) || priceNum < 1000) {
      notify('Lengkapi nama produk (min. 3 karakter) dan harga yang valid.');
      return;
    }
    const created: MarketplaceProduct = {
      id: `mp-new-${Date.now()}`,
      storeId: store.id,
      storeName: store.name,
      storeCity: store.city,
      name: cleanName,
      category: newProdCategory,
      price: priceNum,
      rating: 5.0,
      sold: 0,
      stock: Number.isFinite(stockNum) && stockNum > 0 ? stockNum : 10,
      image: MOBILE_APP_IMAGES.marketplaceShowcase,
      variants: ['Standar', 'Edisi Khusus'],
      description: `Produk baru ditambahkan langsung melalui Dashboard Penjual ${store.name} pada simulasi Marketplace Smart Tech.`,
      specs: ['Produk Baru Penjual', 'Siap Dikirim (Simulasi)'],
      active: true,
    };
    setProducts((prev) => [created, ...prev]);
    setNewProdName('');
    notify(`"${cleanName}" berhasil ditambahkan & langsung tampil di Aplikasi Pembeli!`);
  };

  const handleToggleProductActive = (prodId: string) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === prodId ? { ...p, active: !p.active } : p))
    );
  };

  const handleAdminToggleStoreStatus = (storeId: string) => {
    setStores((prev) =>
      prev.map((s) => {
        if (s.id !== storeId) return s;
        if (s.status === 'Menunggu Verifikasi' || s.status === 'Ditangguhkan') {
          return { ...s, status: 'Aktif', verified: true };
        }
        return { ...s, status: 'Ditangguhkan', verified: false };
      })
    );
    notify('Status verifikasi merchant diperbarui oleh Admin Platform.');
  };

  // Seller & Admin computed metrics
  const currentSeller = stores.find((s) => s.id === sellerStoreId) || stores[0];
  const sellerProducts = products.filter((p) => p.storeId === currentSeller.id);
  const sellerOrders = orders.filter((o) => o.storeId === currentSeller.id);
  const sellerRevenue = sellerOrders.reduce((acc, o) => acc + o.subtotal, 0);

  const platformGmv = orders.reduce((acc, o) => acc + o.total, 0);
  const platformCommission = orders.reduce((acc, o) => acc + o.platformFee, 0);
  const activeStoreCount = stores.filter((s) => s.status === 'Aktif').length;

  // ───────────────────────────────────────────────────────────────────────────
  // CONSUMER MOBILE APP SCREEN (Pembeli)
  // ───────────────────────────────────────────────────────────────────────────
  const renderBuyerScreen = () => (
    <div className="flex flex-col min-h-full bg-[#F8FAFC] text-slate-900">
      {/* Sticky Top App Bar */}
      <header className="sticky top-0 z-30 h-[54px] bg-[#111827] text-white px-4 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#2563EB] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              shopping_bag
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-heading font-bold text-sm leading-tight truncate">NusaMarket</p>
            <p className="text-[11px] text-slate-300 leading-tight truncate">
              Marketplace &amp; E-Commerce App
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/demos')}
          className="min-h-[38px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          Katalog Demo
        </button>
      </header>

      {toastMsg && (
        <div
          role="status"
          className="mx-3 mt-2.5 px-3.5 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-medium flex items-center justify-between gap-2"
        >
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Tutup pesan"
            className="text-blue-200 hover:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 px-4 pt-3.5 pb-24 space-y-4">
        {/* Product Detail View Overlay Inside Screen */}
        {activeProduct ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setActiveProductId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Katalog</span>
            </button>

            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="aspect-[4/3] bg-slate-100 relative">
                <DemoImage
                  src={activeProduct.image}
                  alt={activeProduct.name}
                  accentColor="#2563EB"
                  fallbackLabel={activeProduct.name}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setWishlistIds((prev) =>
                      prev.includes(activeProduct.id)
                        ? prev.filter((id) => id !== activeProduct.id)
                        : [...prev, activeProduct.id]
                    )
                  }
                  aria-label="Simpan ke wishlist"
                  className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {wishlistIds.includes(activeProduct.id) ? 'favorite' : 'favorite_border'}
                  </span>
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div className="text-[11px] text-slate-500">
                  {activeProduct.category} · {activeProduct.storeName} · {activeProduct.storeCity}
                </div>
                <h2 className="font-heading font-bold text-base text-slate-900 leading-snug">
                  {activeProduct.name}
                </h2>
                <div className="flex items-baseline gap-2">
                  <span className="font-heading font-bold text-xl text-[#2563EB] tabular-nums">
                    {formatIdr(activeProduct.price)}
                  </span>
                  {activeProduct.originalPrice && (
                    <span className="text-xs text-slate-400 line-through tabular-nums">
                      {formatIdr(activeProduct.originalPrice)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Rating {activeProduct.rating} · Terjual {activeProduct.sold} · Stok{' '}
                  {activeProduct.stock}
                </p>

                {/* Variant Picker */}
                <div className="pt-1 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Pilih Varian</p>
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.variants.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setSelectedVariant(v)}
                        className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          selectedVariant === v
                            ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed pt-1">
                  {activeProduct.description}
                </p>

                <ul className="space-y-1 text-xs text-slate-600 pt-1">
                  {activeProduct.specs.map((sp) => (
                    <li key={sp}>· {sp}</li>
                  ))}
                </ul>

                <div className="grid grid-cols-2 gap-2.5 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      addToCart(activeProduct, selectedVariant || activeProduct.variants[0], false)
                    }
                    className="min-h-[46px] rounded-xl border border-[#2563EB] text-[#2563EB] hover:bg-blue-50 text-xs font-semibold cursor-pointer"
                  >
                    + Keranjang
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addToCart(activeProduct, selectedVariant || activeProduct.variants[0], true)
                    }
                    className="min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                  >
                    Beli Langsung
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : buyerTab === 'home' ? (
          <>
            {/* Search Input */}
            <div className="relative">
              <span
                className="material-symbols-outlined text-slate-400 text-lg absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari headphone, tas kulit, mug, toko..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            {/* Clean Storefront Hero Card (Single Focal Anchor) */}
            {!searchQuery && (
              <div className="rounded-2xl bg-[#111827] text-white overflow-hidden">
                <div className="aspect-[16/9] relative bg-slate-800">
                  <DemoImage
                    src={MOBILE_APP_IMAGES.marketplaceShowcase}
                    alt="Kurasi produk marketplace modern"
                    accentColor="#2563EB"
                    fallbackLabel="NusaMarket Showcase"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-[#111827]/35 to-transparent" />
                  <div className="absolute bottom-3.5 left-4 right-4">
                    <p className="text-[11px] text-blue-300 font-medium">
                      Multi-Vendor Terkurasi · {activeStoreCount} Toko Aktif
                    </p>
                    <h2 className="font-heading font-bold text-lg leading-snug mt-0.5">
                      Belanja Produk Lokal &amp; Modern dalam Satu Aplikasi
                    </h2>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Category Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#2563EB] text-white font-semibold'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Product Grid Header & Sort */}
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800">
                Produk Pilihan ({filteredProducts.length})
              </p>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Urutkan produk"
                className="text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700"
              >
                <option value="popular">Terpopuler</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
                <option value="rating">Rating Tertinggi</option>
              </select>
            </div>

            {/* 2-Col Product Grid */}
            <div className="grid grid-cols-2 gap-3">
              {filteredProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openProductDetail(p)}
                  className="rounded-2xl bg-white border border-slate-200 hover:border-[#2563EB] overflow-hidden text-left flex flex-col transition-colors cursor-pointer"
                >
                  <div className="aspect-[4/3] bg-slate-100">
                    <DemoImage
                      src={p.image}
                      alt={p.name}
                      accentColor="#2563EB"
                      fallbackLabel={p.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <p className="text-[10px] text-slate-500 truncate">{p.storeName}</p>
                      <p className="font-heading font-semibold text-xs text-slate-900 line-clamp-2 mt-0.5">
                        {p.name}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#2563EB] tabular-nums">
                        {formatIdr(p.price)}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Rating {p.rating} · Terjual {p.sold}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <p className="text-[11px] text-slate-500 text-center pt-1">
              Simulasi Frontend Demo · Seluruh transaksi dan pembayaran bersifat simulasi.
            </p>
          </>
        ) : buyerTab === 'categories' ? (
          <div className="space-y-4">
            <div>
              <h2 className="font-heading font-bold text-base text-slate-900">
                Kategori Produk &amp; Pencarian
              </h2>
              <p className="text-xs text-slate-500">
                Pilih kategori untuk memfilter produk di seluruh merchant aktif.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {CATEGORIES.filter((c) => c !== 'Semua').map((cat) => {
                const count = activeProducts.filter((p) => p.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setBuyerTab('home');
                    }}
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#2563EB] text-left space-y-1 cursor-pointer"
                  >
                    <p className="font-heading font-bold text-sm text-slate-900">{cat}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{count} produk tersedia</p>
                    <span className="inline-block text-xs font-semibold text-[#2563EB] pt-1">
                      Lihat Kategori →
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : buyerTab === 'cart' ? (
          checkoutOpen ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                  aria-label="Kembali ke keranjang"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <div>
                  <h2 className="font-heading font-bold text-base text-slate-900">
                    Checkout &amp; Simulasi Pembayaran
                  </h2>
                  <p className="text-xs text-slate-500">{selectedCartItems.length} produk dipilih</p>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Alamat Pengiriman
                </label>
                <input
                  type="text"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#2563EB]"
                />

                <label className="block text-xs font-semibold text-slate-700 pt-1">
                  Pilihan Ekspedisi
                </label>
                <select
                  value={shippingMethod}
                  onChange={(e) => setShippingMethod(e.target.value as typeof shippingMethod)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Reguler (Rp12.000)">Reguler · 2–3 Hari (Rp12.000)</option>
                  <option value="Next Day (Rp22.000)">Next Day · Besok Sampai (Rp22.000)</option>
                  <option value="Instant (Rp35.000)">Instant · 3 Jam (Rp35.000)</option>
                </select>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
                <p className="text-xs font-semibold text-slate-700">Simulasi Metode Pembayaran</p>
                {[
                  { id: 'va' as const, label: 'Virtual Account Bank (Simulasi)' },
                  { id: 'qris' as const, label: 'QRIS Instan (Simulasi)' },
                  { id: 'ewallet' as const, label: 'E-Wallet Terhubung (Simulasi)' },
                ].map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`w-full min-h-[44px] px-3.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between cursor-pointer ${
                      paymentMethod === pm.id
                        ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{pm.label}</span>
                    <span className="material-symbols-outlined text-base">
                      {paymentMethod === pm.id ? 'radio_button_checked' : 'radio_button_unchecked'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal Produk</span>
                  <span className="tabular-nums">{formatIdr(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Biaya Pengiriman</span>
                  <span className="tabular-nums">{formatIdr(shippingFee)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-100">
                  <span>Total Bayar (Simulasi)</span>
                  <span className="tabular-nums text-[#2563EB]">{formatIdr(checkoutTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handlePlaceOrder}
                className="w-full min-h-[48px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm cursor-pointer"
              >
                Konfirmasi Simulasi Pembayaran
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              <h2 className="font-heading font-bold text-base text-slate-900">
                Keranjang Belanja ({cartTotalCount})
              </h2>
              {cart.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2">
                  <p className="font-heading font-semibold text-sm text-slate-900">
                    Keranjang masih kosong
                  </p>
                  <button
                    type="button"
                    onClick={() => setBuyerTab('home')}
                    className="mt-1 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                  >
                    Jelajahi Produk
                  </button>
                </div>
              ) : (
                <>
                  {cart.map((entry) => {
                    const p = products.find((item) => item.id === entry.productId);
                    if (!p) return null;
                    return (
                      <div
                        key={`${entry.productId}-${entry.variant}`}
                        className="rounded-2xl bg-white border border-slate-200 p-3.5 flex gap-3 items-start"
                      >
                        <input
                          type="checkbox"
                          checked={entry.selected}
                          onChange={() => toggleCartSelect(entry.productId, entry.variant)}
                          className="mt-1 w-4 h-4 accent-[#2563EB] cursor-pointer"
                          aria-label={`Pilih ${p.name}`}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-[11px] text-slate-500">{p.storeName}</p>
                          <p className="font-heading font-semibold text-xs text-slate-900">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-slate-500">Varian: {entry.variant}</p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-sm font-bold text-[#2563EB] tabular-nums">
                              {formatIdr(p.price * entry.qty)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateCartQty(entry.productId, entry.variant, -1)}
                                className="w-8 h-8 rounded-lg border border-slate-200 font-bold cursor-pointer"
                              >
                                −
                              </button>
                              <span className="text-xs font-bold tabular-nums w-5 text-center">
                                {entry.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(entry.productId, entry.variant, 1)}
                                className="w-8 h-8 rounded-lg bg-[#2563EB] text-white font-bold cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    disabled={selectedCartItems.length === 0}
                    onClick={() => setCheckoutOpen(true)}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#2563EB] disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-between cursor-pointer"
                  >
                    <span>Checkout ({selectedCartItems.length} item)</span>
                    <span className="tabular-nums">{formatIdr(cartSubtotal)} →</span>
                  </button>
                </>
              )}
            </div>
          )
        ) : buyerTab === 'orders' ? (
          <div className="space-y-3">
            <h2 className="font-heading font-bold text-base text-slate-900">
              Riwayat Pesanan ({orders.length})
            </h2>
            {orders.map((o) => (
              <div
                key={o.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono font-semibold text-slate-700">{o.id}</span>
                  <span className="font-semibold text-[#2563EB]">{o.status}</span>
                </div>
                <p className="font-heading font-bold text-xs text-slate-900">{o.storeName}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{o.itemsSummary}</p>
                {o.trackingCode && (
                  <p className="text-[11px] font-mono text-slate-500">
                    Resi ({o.courier}): {o.trackingCode}
                  </p>
                )}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tabular-nums text-slate-900">
                    {formatIdr(o.total)}
                  </span>
                  {o.status === 'Dalam Pengiriman' && (
                    <button
                      type="button"
                      onClick={() => handleBuyerConfirmReceived(o.id)}
                      className="min-h-[36px] px-3 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                    >
                      Pesanan Diterima
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Profile Tab */
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#111827] text-white p-4 space-y-1">
              <p className="text-xs text-blue-300 font-medium">Akun Pembeli Simulasi</p>
              <p className="font-heading font-bold text-lg">Raka Pratama</p>
              <p className="text-xs text-slate-300">raka.pratama@contoh.id · Jakarta Selatan</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Total Pesanan</p>
                <p className="font-heading font-bold text-xl tabular-nums mt-0.5">{orders.length}</p>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Wishlist Disimpan</p>
                <p className="font-heading font-bold text-xl tabular-nums mt-0.5">
                  {wishlistIds.length}
                </p>
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
              <p className="text-xs font-bold text-slate-800">Alamat Pengiriman Utama</p>
              <p className="text-xs text-slate-600 leading-relaxed">{shippingAddress}</p>
            </div>
            <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#1E3A8A]">Coba Peran Lain dalam Ekosistem</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRoleMode('seller')}
                  className="min-h-[42px] rounded-xl bg-white border border-blue-200 text-xs font-semibold text-[#1D4ED8] cursor-pointer"
                >
                  Dashboard Penjual
                </button>
                <button
                  type="button"
                  onClick={() => setRoleMode('admin')}
                  className="min-h-[42px] rounded-xl bg-[#2563EB] text-xs font-semibold text-white cursor-pointer"
                >
                  Dashboard Admin
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tab Bar (5 Consumer Tabs) */}
      <nav
        aria-label="Navigasi Aplikasi Marketplace"
        className="sticky bottom-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center px-1 shrink-0"
      >
        {[
          { id: 'home' as const, label: 'Beranda', icon: 'home' },
          { id: 'categories' as const, label: 'Kategori', icon: 'category' },
          { id: 'cart' as const, label: `Keranjang${cartTotalCount > 0 ? ` (${cartTotalCount})` : ''}`, icon: 'shopping_cart' },
          { id: 'orders' as const, label: 'Pesanan', icon: 'local_shipping' },
          { id: 'profile' as const, label: 'Profil', icon: 'person' },
        ].map((tab) => {
          const active = buyerTab === tab.id && !activeProduct;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveProductId(null);
                setCheckoutOpen(false);
                setBuyerTab(tab.id);
              }}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-[#2563EB]' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {tab.icon}
              </span>
              <span className="text-[10px] font-semibold tracking-tight leading-none truncate max-w-full px-0.5">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  // ───────────────────────────────────────────────────────────────────────────
  // SELLER DASHBOARD (Dashboard Penjual)
  // ───────────────────────────────────────────────────────────────────────────
  const renderSellerDashboard = () => (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-mono text-[#2563EB] font-semibold">Dashboard Penjual (Seller Center)</p>
          <h2 className="font-heading font-bold text-xl text-slate-900">
            {currentSeller.name} · {currentSeller.city}
          </h2>
        </div>
        <select
          value={sellerStoreId}
          onChange={(e) => setSellerStoreId(e.target.value)}
          aria-label="Pilih toko penjual"
          className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
        >
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              Toko: {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Seller KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Omzet Simulasi Toko</p>
          <p className="font-heading font-bold text-lg text-[#2563EB] tabular-nums mt-1">
            {formatIdr(sellerRevenue)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Pesanan Masuk</p>
          <p className="font-heading font-bold text-lg text-slate-900 tabular-nums mt-1">
            {sellerOrders.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Produk Terdaftar</p>
          <p className="font-heading font-bold text-lg text-slate-900 tabular-nums mt-1">
            {sellerProducts.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Rating Toko</p>
          <p className="font-heading font-bold text-lg text-slate-900 tabular-nums mt-1">
            {currentSeller.rating} / 5.0
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Incoming Orders Management */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <h3 className="font-heading font-bold text-base text-slate-900">
            Pesanan Masuk ({sellerOrders.length})
          </h3>
          {sellerOrders.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Belum ada pesanan untuk toko ini. Lakukan simulasi checkout dari mode Pembeli untuk
              melihat pesanan masuk secara langsung.
            </p>
          ) : (
            <div className="space-y-3">
              {sellerOrders.map((o) => (
                <div
                  key={o.id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-slate-800">{o.id}</span>
                    <span className="font-semibold text-[#2563EB]">{o.status}</span>
                  </div>
                  <p className="text-xs text-slate-700 font-medium">{o.itemsSummary}</p>
                  <p className="text-[11px] text-slate-500">
                    Pembeli: {o.buyerName} · {o.paymentMethod}
                  </p>
                  <div className="pt-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tabular-nums">{formatIdr(o.subtotal)}</span>
                    {(o.status === 'Menunggu Diproses' || o.status === 'Diproses Penjual') && (
                      <button
                        type="button"
                        onClick={() => handleSellerAdvanceOrder(o.id)}
                        className="min-h-[38px] px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                      >
                        {o.status === 'Menunggu Diproses'
                          ? 'Proses Pesanan'
                          : 'Kirim & Buat Resi Simulasi'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Product Form & Seller Catalog */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleSellerAddProduct}
            className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
          >
            <h3 className="font-heading font-bold text-base text-slate-900">
              Tambah Produk Baru (Sinkron Live)
            </h3>
            <input
              type="text"
              value={newProdName}
              onChange={(e) => setNewProdName(e.target.value)}
              placeholder="Nama produk baru (mis. Mechanical Keyboard 75%)"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#2563EB]"
              required
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={newProdCategory}
                onChange={(e) =>
                  setNewProdCategory(e.target.value as Exclude<MarketplaceCategoryId, 'Semua'>)
                }
                className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={newProdPrice}
                onChange={(e) => setNewProdPrice(e.target.value)}
                placeholder="Harga (Rp)"
                className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs tabular-nums"
                required
              />
            </div>
            <input
              type="number"
              value={newProdStock}
              onChange={(e) => setNewProdStock(e.target.value)}
              placeholder="Stok awal"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs tabular-nums"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Publikasikan ke Katalog Pembeli
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h3 className="font-heading font-bold text-sm text-slate-900">
              Daftar Produk Toko ({sellerProducts.length})
            </h3>
            {sellerProducts.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{p.name}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {formatIdr(p.price)} · Stok {p.stock}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleProductActive(p.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer ${
                    p.active
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}
                >
                  {p.active ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  // ───────────────────────────────────────────────────────────────────────────
  // ADMIN DASHBOARD (Dashboard Admin Platform)
  // ───────────────────────────────────────────────────────────────────────────
  const renderAdminDashboard = () => (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono text-[#2563EB] font-semibold">
          Dashboard Admin Marketplace
        </p>
        <h2 className="font-heading font-bold text-xl text-slate-900">
          Kontrol Merchant, Transaksi &amp; Komisi Platform
        </h2>
      </div>

      {/* Platform KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Total GMV Simulasi</p>
          <p className="font-heading font-bold text-lg text-slate-900 tabular-nums mt-1">
            {formatIdr(platformGmv)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Komisi Platform (5%)</p>
          <p className="font-heading font-bold text-lg text-[#2563EB] tabular-nums mt-1">
            {formatIdr(platformCommission)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Merchant Aktif</p>
          <p className="font-heading font-bold text-lg text-slate-900 tabular-nums mt-1">
            {activeStoreCount} / {stores.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Total Produk Live</p>
          <p className="font-heading font-bold text-lg text-slate-900 tabular-nums mt-1">
            {activeProducts.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Merchant Verification Table */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="font-heading font-bold text-base text-slate-900">
            Verifikasi &amp; Moderasi Penjual
          </h3>
          {stores.map((s) => (
            <div
              key={s.id}
              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{s.name}</p>
                <p className="text-[11px] text-slate-500">
                  {s.city} · {s.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleAdminToggleStoreStatus(s.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                  s.status === 'Aktif'
                    ? 'bg-white border border-slate-300 text-slate-700 hover:text-red-700'
                    : 'bg-[#2563EB] text-white'
                }`}
              >
                {s.status === 'Aktif' ? 'Tangguhkan' : 'Verifikasi'}
              </button>
            </div>
          ))}
        </div>

        {/* All Platform Transactions Monitoring */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-3 overflow-x-auto">
          <h3 className="font-heading font-bold text-base text-slate-900">
            Monitoring Transaksi Platform ({orders.length})
          </h3>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Order ID</th>
                <th className="py-2 pr-3 font-semibold">Toko</th>
                <th className="py-2 pr-3 font-semibold">Total</th>
                <th className="py-2 pr-3 font-semibold">Komisi 5%</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                    {o.id}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-700">{o.storeName}</td>
                  <td className="py-2.5 pr-3 tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {formatIdr(o.total)}
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums text-[#2563EB] font-semibold whitespace-nowrap">
                    {formatIdr(o.platformFee)}
                  </td>
                  <td className="py-2.5 text-slate-600 whitespace-nowrap">{o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EEF2F6] text-slate-900 font-body antialiased">
      {/* Top Role Switcher Strip (Compact on mobile & desktop) */}
      <div className="bg-white border-b border-slate-200 safe-top">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('/demos')}
              className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Showcase</span>
            </button>
            <span className="text-slate-300 shrink-0" aria-hidden="true">
              /
            </span>
            <span className="font-heading font-bold text-sm text-slate-900 truncate">
              Marketplace &amp; E-Commerce App
            </span>
          </div>

          {/* 3-Role Switcher: Aplikasi Pembeli · Dashboard Penjual · Dashboard Admin */}
          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-auto">
            {[
              { id: 'buyer' as const, label: 'Aplikasi Pembeli' },
              { id: 'seller' as const, label: 'Dashboard Penjual' },
              { id: 'admin' as const, label: 'Dashboard Admin' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRoleMode(r.id)}
                className={`min-h-[42px] px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight text-center transition-colors cursor-pointer ${
                  roleMode === r.id
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onConsultMobileApp
                ? onConsultMobileApp('Marketplace & E-Commerce Application')
                : onNavigate('/konsultasi')
            }
            className="hidden lg:inline-flex items-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Bangun Marketplace Serupa
          </button>
        </div>
      </div>

      {/* Role Views */}
      {roleMode === 'buyer' ? (
        <>
          {/* Smartphone: Full-bleed Native App */}
          <div className="md:hidden min-h-[calc(100vh-58px)] flex flex-col">
            {renderBuyerScreen()}
          </div>

          {/* Tablet & Desktop: Interactive Smartphone Preview + Companion Guide */}
          <div className="hidden md:block max-w-[1280px] mx-auto px-6 py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-[408px] h-[780px] rounded-[36px] bg-slate-900 p-3 shadow-2xl border border-slate-800 flex flex-col">
                  <div className="w-24 h-1.5 rounded-full bg-slate-700 mx-auto mb-2 shrink-0" />
                  <div className="flex-1 rounded-[26px] overflow-y-auto bg-[#F8FAFC] relative">
                    {renderBuyerScreen()}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                  <p className="text-xs font-mono text-[#2563EB] font-semibold">
                    End-to-End Multi-Vendor Commerce Architecture
                  </p>
                  <h1 className="font-heading font-bold text-2xl text-slate-900 [text-wrap:balance]">
                    Aplikasi Pembeli, Dashboard Penjual &amp; Dashboard Admin saling terhubung live.
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Lakukan simulasi pembelian di layar smartphone sebelah kiri, lalu pindah ke tab{' '}
                    <strong className="text-slate-900">Dashboard Penjual</strong> untuk memproses
                    pesanan atau menambah produk baru, dan pantau komisi platform 5% pada{' '}
                    <strong className="text-slate-900">Dashboard Admin</strong>.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setRoleMode('seller')}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#2563EB] text-left cursor-pointer"
                    >
                      <p className="font-heading font-bold text-sm text-slate-900">
                        Buka Dashboard Penjual
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        Kelola pesanan masuk, tambah produk baru, dan atur ketersediaan stok.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoleMode('admin')}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#2563EB] text-left cursor-pointer"
                    >
                      <p className="font-heading font-bold text-sm text-slate-900">
                        Buka Dashboard Admin
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        Verifikasi merchant, audit seluruh transaksi, dan pantau komisi platform.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-6">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-xs text-slate-500">Produk Live</p>
                      <p className="font-heading font-bold text-xl tabular-nums text-slate-900 mt-0.5">
                        {activeProducts.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Pesanan Tercatat</p>
                      <p className="font-heading font-bold text-xl tabular-nums text-[#2563EB] mt-0.5">
                        {orders.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">GMV Simulasi</p>
                      <p className="font-heading font-bold text-xl tabular-nums text-slate-900 mt-0.5">
                        {formatIdr(platformGmv)}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                    Seluruh data transaksi, pembayaran, dan resi merupakan simulasi frontend untuk
                    demonstrasi kemampuan pengembangan aplikasi Smart Tech Digital Indonesia.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {toastMsg && (
            <div
              role="status"
              className="mb-5 px-4 py-3 rounded-xl bg-[#1E3A8A] text-white text-xs font-medium flex items-center justify-between gap-2"
            >
              <span>{toastMsg}</span>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-blue-200 hover:text-white cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}
          {roleMode === 'seller' ? renderSellerDashboard() : renderAdminDashboard()}
        </div>
      )}
    </div>
  );
};
