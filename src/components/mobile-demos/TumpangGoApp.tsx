import React, { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  MOBILE_APP_IMAGES,
  TUMPANG_FOOD_MERCHANTS,
  TUMPANG_NIAGA_PRODUCTS,
  TUMPANG_NIAGA_SELLERS,
  TUMPANG_PAY_OPTIONS,
  formatIdr,
  type PpobOption,
  type TumpangFoodMerchant,
  type TumpangFoodMenuItem,
  type TumpangNiagaProduct,
} from '../../data/mobileDemos';
import { DemoImage } from '../demo/shared/DemoPrimitives';

interface TumpangGoAppProps {
  onNavigate: (path: string) => void;
  onConsultMobileApp?: (appName: string) => void;
}

type MainTab = 'home' | 'food' | 'pay' | 'niaga' | 'orders';
type FoodOrderStage = 'Pesanan Diterima' | 'Sedang Dimasak' | 'Kurir Menuju Lokasi' | 'Pesanan Selesai';
type NiagaOrderStage = 'Menunggu Konfirmasi' | 'Diproses UMKM' | 'Dikirim' | 'Selesai';

interface FoodCartEntry {
  item: TumpangFoodMenuItem;
  merchantName: string;
  deliveryFee: number;
  qty: number;
}

interface UnifiedOrder {
  id: string;
  service: 'Tumpang Food' | 'Tumpang Pay' | 'Tumpang Niaga';
  title: string;
  subtitle: string;
  total: number;
  paymentMethod: string;
  createdAtLabel: string;
  stage: string;
  tokenCode?: string;
  sellerName?: string;
}

const FOOD_STAGES: FoodOrderStage[] = [
  'Pesanan Diterima',
  'Sedang Dimasak',
  'Kurir Menuju Lokasi',
  'Pesanan Selesai',
];

const NIAGA_STAGES: NiagaOrderStage[] = [
  'Menunggu Konfirmasi',
  'Diproses UMKM',
  'Dikirim',
  'Selesai',
];

export const TumpangGoApp: React.FC<TumpangGoAppProps> = ({
  onNavigate,
  onConsultMobileApp,
}) => {
  // Shared Super-App Ecosystem State (Connected across Tumpang Food, Tumpang Pay, Tumpang Niaga)
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [walletBalance, setWalletBalance] = useState<number>(485000);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const [orders, setOrders] = useState<UnifiedOrder[]>([
    {
      id: 'TG-FD-8821',
      service: 'Tumpang Food',
      title: 'Warung Bakso Cak Slamet',
      subtitle: '2× Bakso Komplit Urat & Telur · Jl. Raya Tumpang',
      total: 49000,
      paymentMethod: 'Saldo TumpangGo (Simulasi)',
      createdAtLabel: 'Hari ini · 11:20 WIB',
      stage: 'Kurir Menuju Lokasi',
    },
    {
      id: 'TG-PY-5410',
      service: 'Tumpang Pay',
      title: 'Token PLN 50.000',
      subtitle: 'ID Pel 512048192011 · Prabayar',
      total: 52500,
      paymentMethod: 'Saldo TumpangGo (Simulasi)',
      createdAtLabel: 'Kemarin · 19:05 WIB',
      stage: 'Berhasil (Simulasi)',
      tokenCode: '4819-2038-7741-5509-1284',
    },
    {
      id: 'TG-NG-3094',
      service: 'Tumpang Niaga',
      title: 'Keripik Apel Manalagi Vakum 150g',
      subtitle: 'Dapur Oleh-Oleh Sari Apel Tumpang · 2× Original 150g',
      total: 60000,
      paymentMethod: 'QRIS (Simulasi)',
      createdAtLabel: 'Kemarin · 14:42 WIB',
      stage: 'Diproses UMKM',
      sellerName: 'Dapur Oleh-Oleh Sari Apel Tumpang',
    },
  ]);

  // ── Tumpang Food State ────────────────────────────────────────────────────
  const [foodSearch, setFoodSearch] = useState('');
  const [foodCategory, setFoodCategory] = useState('Semua');
  const [selectedMerchant, setSelectedMerchant] = useState<TumpangFoodMerchant | null>(null);
  const [foodCart, setFoodCart] = useState<FoodCartEntry[]>([]);
  const [foodCheckoutOpen, setFoodCheckoutOpen] = useState(false);
  const [foodAddress, setFoodAddress] = useState('Jl. Diponegoro No. 18, Tumpang, Malang');
  const [foodNotes, setFoodNotes] = useState('Sambal dipisah ya');
  const [foodPayMethod, setFoodPayMethod] = useState<'wallet' | 'qris' | 'cod'>('wallet');

  // ── Tumpang Pay (PPOB) State ──────────────────────────────────────────────
  const [ppobType, setPpobType] = useState<'pulsa' | 'data' | 'pln' | 'tagihan'>('pulsa');
  const [ppobTarget, setPpobTarget] = useState('081234567890');
  const [selectedPpob, setSelectedPpob] = useState<PpobOption | null>(TUMPANG_PAY_OPTIONS[1]);
  const [lastPpobReceipt, setLastPpobReceipt] = useState<UnifiedOrder | null>(null);

  // ── Tumpang Niaga State ───────────────────────────────────────────────────
  const [niagaMode, setNiagaMode] = useState<'catalog' | 'seller_orders'>('catalog');
  const [niagaCategory, setNiagaCategory] = useState<string>('Semua');
  const [selectedNiagaProduct, setSelectedNiagaProduct] = useState<TumpangNiagaProduct | null>(null);
  const [selectedSellerId, setSelectedSellerId] = useState<string | null>(null);
  const [niagaVariant, setNiagaVariant] = useState<string>('');
  const [niagaQty, setNiagaQty] = useState<number>(1);
  const [niagaPayMethod, setNiagaPayMethod] = useState<'wallet' | 'qris' | 'va'>('wallet');
  const [niagaCourier, setNiagaCourier] = useState<'Kurir Lokal Tumpang (Rp8.000)' | 'Ekspedisi Reguler (Rp14.000)'>(
    'Kurir Lokal Tumpang (Rp8.000)'
  );

  const notify = (msg: string) => {
    setStatusFeedback(msg);
    setTimeout(() => {
      setStatusFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  // Filtered Food Merchants
  const filteredMerchants = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    return TUMPANG_FOOD_MERCHANTS.filter((m) => {
      if (foodCategory !== 'Semua' && m.category !== foodCategory) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.menu.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [foodSearch, foodCategory]);

  const foodCartCount = foodCart.reduce((acc, c) => acc + c.qty, 0);
  const foodSubtotal = foodCart.reduce((acc, c) => acc + c.item.price * c.qty, 0);
  const foodDeliveryFee = foodCart.length > 0 ? foodCart[0].deliveryFee : 0;
  const foodGrandTotal = foodSubtotal + foodDeliveryFee;

  const addToFoodCart = (merchant: TumpangFoodMerchant, item: TumpangFoodMenuItem) => {
    setFoodCart((prev) => {
      // Keep single-merchant cart cleanly
      const sameMerchant = prev.length === 0 || prev[0].item.merchantId === merchant.id;
      const base = sameMerchant ? prev : [];
      const existing = base.find((c) => c.item.id === item.id);
      if (existing) {
        return base.map((c) => (c.item.id === item.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...base, { item, merchantName: merchant.name, deliveryFee: merchant.deliveryFee, qty: 1 }];
    });
    notify(`${item.name} ditambahkan ke keranjang Tumpang Food.`);
  };

  const updateFoodQty = (itemId: string, delta: number) => {
    setFoodCart((prev) =>
      prev
        .map((c) => (c.item.id === itemId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const handleCompleteFoodCheckout = () => {
    if (foodCart.length === 0) return;
    if (foodPayMethod === 'wallet' && walletBalance < foodGrandTotal) {
      notify('Saldo TumpangGo simulasi tidak mencukupi. Gunakan Top-Up Simulasi atau metode QRIS/COD.');
      return;
    }
    if (foodPayMethod === 'wallet') {
      setWalletBalance((prev) => prev - foodGrandTotal);
    }
    const orderId = `TG-FD-${Math.floor(1000 + Math.random() * 9000)}`;
    const summaryItems = foodCart.map((c) => `${c.qty}× ${c.item.name}`).join(', ');
    const paymentLabel =
      foodPayMethod === 'wallet'
        ? 'Saldo TumpangGo (Simulasi)'
        : foodPayMethod === 'qris'
        ? 'QRIS (Simulasi)'
        : 'Tunai / COD (Simulasi)';

    const newOrder: UnifiedOrder = {
      id: orderId,
      service: 'Tumpang Food',
      title: foodCart[0].merchantName,
      subtitle: `${summaryItems} · ${foodAddress}`,
      total: foodGrandTotal,
      paymentMethod: paymentLabel,
      createdAtLabel: 'Baru saja',
      stage: 'Pesanan Diterima',
    };
    setOrders((prev) => [newOrder, ...prev]);
    setFoodCart([]);
    setFoodCheckoutOpen(false);
    setSelectedMerchant(null);
    setActiveTab('orders');
    notify(`Simulasi pesanan ${orderId} berhasil dibuat!`);
  };

  // Filtered PPOB options
  const currentPpobOptions = useMemo(
    () => TUMPANG_PAY_OPTIONS.filter((o) => o.serviceType === ppobType),
    [ppobType]
  );

  const handlePpobTypeSwitch = (nextType: 'pulsa' | 'data' | 'pln' | 'tagihan') => {
    setPpobType(nextType);
    const first = TUMPANG_PAY_OPTIONS.find((o) => o.serviceType === nextType) || null;
    setSelectedPpob(first);
    if (nextType === 'pln') setPpobTarget('512048192011');
    else if (nextType === 'tagihan') setPpobTarget('PDAM-350701928');
    else setPpobTarget('081234567890');
  };

  const handlePayPpob = () => {
    if (!selectedPpob) return;
    if (!ppobTarget.trim() || ppobTarget.trim().length < 6) {
      notify('Masukkan nomor HP / ID Pelanggan simulasi yang valid terlebih dahulu.');
      return;
    }
    const total = selectedPpob.price + selectedPpob.adminFee;
    if (walletBalance < total) {
      notify('Saldo TumpangGo simulasi tidak cukup. Klik + Top-Up Simulasi di Beranda.');
      return;
    }
    setWalletBalance((prev) => prev - total);
    const txId = `TG-PY-${Math.floor(1000 + Math.random() * 9000)}`;
    const randomToken =
      selectedPpob.serviceType === 'pln'
        ? `${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`
        : undefined;

    const newTx: UnifiedOrder = {
      id: txId,
      service: 'Tumpang Pay',
      title: selectedPpob.title,
      subtitle: `Tujuan: ${ppobTarget.trim()} · ${selectedPpob.subtitle}`,
      total,
      paymentMethod: 'Saldo TumpangGo (Simulasi)',
      createdAtLabel: 'Baru saja',
      stage: 'Berhasil (Simulasi)',
      tokenCode: randomToken,
    };
    setOrders((prev) => [newTx, ...prev]);
    setLastPpobReceipt(newTx);
    notify(`Simulasi pembayaran ${selectedPpob.title} berhasil.`);
  };

  // Filtered Niaga Products
  const filteredNiagaProducts = useMemo(() => {
    return TUMPANG_NIAGA_PRODUCTS.filter((p) => {
      if (selectedSellerId && p.sellerId !== selectedSellerId) return false;
      if (niagaCategory !== 'Semua' && p.category !== niagaCategory) return false;
      return true;
    });
  }, [niagaCategory, selectedSellerId]);

  const handleOpenNiagaProduct = (product: TumpangNiagaProduct) => {
    setSelectedNiagaProduct(product);
    setNiagaVariant(product.variants[0] || '');
    setNiagaQty(1);
  };

  const handleCheckoutNiagaProduct = () => {
    if (!selectedNiagaProduct) return;
    const seller = TUMPANG_NIAGA_SELLERS.find((s) => s.id === selectedNiagaProduct.sellerId);
    const shippingFee = niagaCourier.includes('8.000') ? 8000 : 14000;
    const total = selectedNiagaProduct.price * niagaQty + shippingFee;
    if (niagaPayMethod === 'wallet' && walletBalance < total) {
      notify('Saldo TumpangGo simulasi tidak mencukupi. Silakan pilih QRIS/VA Simulasi atau Top-Up.');
      return;
    }
    if (niagaPayMethod === 'wallet') {
      setWalletBalance((prev) => prev - total);
    }
    const orderId = `TG-NG-${Math.floor(1000 + Math.random() * 9000)}`;
    const newOrder: UnifiedOrder = {
      id: orderId,
      service: 'Tumpang Niaga',
      title: selectedNiagaProduct.name,
      subtitle: `${seller?.name || 'UMKM Tumpang'} · ${niagaQty}× ${niagaVariant || 'Standar'} · ${niagaCourier}`,
      total,
      paymentMethod:
        niagaPayMethod === 'wallet'
          ? 'Saldo TumpangGo (Simulasi)'
          : niagaPayMethod === 'qris'
          ? 'QRIS (Simulasi)'
          : 'Virtual Account (Simulasi)',
      createdAtLabel: 'Baru saja',
      stage: 'Menunggu Konfirmasi',
      sellerName: seller?.name || 'UMKM Lokal',
    };
    setOrders((prev) => [newOrder, ...prev]);
    setSelectedNiagaProduct(null);
    setNiagaMode('seller_orders');
    notify(`Pesanan UMKM ${orderId} tercatat! Kelola statusnya di tab Pengelolaan Pesanan.`);
  };

  const advanceOrderStage = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (o.service === 'Tumpang Food') {
          const idx = FOOD_STAGES.indexOf(o.stage as FoodOrderStage);
          if (idx >= 0 && idx < FOOD_STAGES.length - 1) {
            return { ...o, stage: FOOD_STAGES[idx + 1] };
          }
        }
        if (o.service === 'Tumpang Niaga') {
          const idx = NIAGA_STAGES.indexOf(o.stage as NiagaOrderStage);
          if (idx >= 0 && idx < NIAGA_STAGES.length - 1) {
            return { ...o, stage: NIAGA_STAGES[idx + 1] };
          }
        }
        return o;
      })
    );
  };

  const handleTopUpSimulation = () => {
    setWalletBalance((prev) => prev + 250000);
    notify('Top-Up simulasi +Rp250.000 ditambahkan ke Saldo TumpangGo.');
  };

  const niagaOrders = orders.filter((o) => o.service === 'Tumpang Niaga');
  const payTransactions = orders.filter((o) => o.service === 'Tumpang Pay');
  const activeSellerProfile = selectedSellerId
    ? TUMPANG_NIAGA_SELLERS.find((s) => s.id === selectedSellerId) || null
    : null;

  // ───────────────────────────────────────────────────────────────────────────
  // RENDER MOBILE SCREEN CONTENT (Used full-bleed on mobile, inside phone frame on desktop)
  // ───────────────────────────────────────────────────────────────────────────
  const renderAppScreen = () => (
    <div className="flex flex-col min-h-full bg-[#F8FAFC] text-slate-900">
      {/* Compact Sticky App Header (52px) */}
      <header className="sticky top-0 z-30 h-[54px] bg-[#047857] text-white px-4 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
              eco
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-heading font-bold text-sm leading-tight truncate">TumpangGo</p>
            <p className="text-[11px] text-emerald-100 leading-tight truncate">
              Tumpang, Malang · Super App Lokal
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/demos')}
          className="min-h-[38px] px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Katalog Demo
        </button>
      </header>

      {/* Live Inline Feedback Banner */}
      {statusFeedback && (
        <div
          role="status"
          className="mx-3 mt-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-950 text-emerald-50 text-xs font-medium flex items-center justify-between gap-2"
        >
          <span>{statusFeedback}</span>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            aria-label="Tutup notifikasi"
            className="text-emerald-200 hover:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Main Scrollable Screen Body */}
      <div className="flex-1 px-4 pt-3.5 pb-24 space-y-4">
        {/* ═══════════════════════════ TAB 1: HOME HUB ═══════════════════════════ */}
        {activeTab === 'home' && (
          <>
            {/* Unified Wallet Card (Connected to all 3 services) */}
            <div className="rounded-2xl bg-gradient-to-br from-[#065F46] to-[#047857] text-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] text-emerald-100/90 font-medium">
                    Saldo TumpangGo · Simulasi Terpadu
                  </p>
                  <p className="font-heading font-bold text-2xl tabular-nums mt-0.5">
                    {formatIdr(walletBalance)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleTopUpSimulation}
                  className="min-h-[40px] px-3 rounded-xl bg-white text-[#065F46] hover:bg-emerald-50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  + Top-Up Demo
                </button>
              </div>
              <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between text-[11px] text-emerald-100">
                <span>Aktif di Food · Pay · Niaga</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="underline font-medium hover:text-white cursor-pointer"
                >
                  {orders.length} Transaksi
                </button>
              </div>
            </div>

            {/* 3 Connected Ecosystem Services */}
            <div>
              <h2 className="font-heading font-bold text-sm text-slate-900 mb-2.5">
                Ekosistem Layanan Lokal
              </h2>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'food' as const,
                    title: 'Tumpang Food',
                    desc: 'Pesan Makan',
                    icon: 'restaurant',
                    bg: 'bg-amber-50 text-amber-800 border-amber-200/80',
                  },
                  {
                    id: 'pay' as const,
                    title: 'Tumpang Pay',
                    desc: 'PPOB & Tagihan',
                    icon: 'bolt',
                    bg: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
                  },
                  {
                    id: 'niaga' as const,
                    title: 'Tumpang Niaga',
                    desc: 'Produk UMKM',
                    icon: 'storefront',
                    bg: 'bg-sky-50 text-sky-800 border-sky-200/80',
                  },
                ].map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => setActiveTab(svc.id)}
                    className={`min-h-[92px] p-3 rounded-2xl border text-left flex flex-col justify-between transition-transform active:scale-[0.98] cursor-pointer ${svc.bg}`}
                  >
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      {svc.icon}
                    </span>
                    <div>
                      <p className="font-heading font-bold text-xs leading-snug">{svc.title}</p>
                      <p className="text-[11px] opacity-80 leading-tight mt-0.5">{svc.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Order Snapshot */}
            {orders[0] && (
              <div className="rounded-2xl bg-white border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-semibold text-[#047857]">{orders[0].service}</span>
                  <span>{orders[0].stage}</span>
                </div>
                <p className="font-heading font-semibold text-sm text-slate-900">
                  {orders[0].title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{orders[0].subtitle}</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-bold tabular-nums text-slate-900">
                    {formatIdr(orders[0].total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-[#047857] hover:underline cursor-pointer"
                  >
                    Lacak Status →
                  </button>
                </div>
              </div>
            )}

            {/* Featured Culinary & UMKM */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-bold text-sm text-slate-900">
                  Pilihan Kuliner &amp; UMKM Tumpang
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('food')}
                  className="text-xs font-semibold text-[#047857] cursor-pointer"
                >
                  Lihat Semua
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMerchant(TUMPANG_FOOD_MERCHANTS[0]);
                    setActiveTab('food');
                  }}
                  className="w-full rounded-2xl bg-white border border-slate-200 overflow-hidden text-left hover:border-emerald-400 transition-colors cursor-pointer"
                >
                  <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                    <DemoImage
                      src={MOBILE_APP_IMAGES.tumpangFood}
                      alt="Tumpang Food kuliner lokal"
                      accentColor="#047857"
                      fallbackLabel="Tumpang Food"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                    <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                      <p className="text-[11px] text-emerald-200 font-medium">
                        Tumpang Food · 15–22 mnt · Rating 4.9
                      </p>
                      <p className="font-heading font-bold text-base">Warung Bakso Cak Slamet</p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleOpenNiagaProduct(TUMPANG_NIAGA_PRODUCTS[0]);
                    setActiveTab('niaga');
                  }}
                  className="w-full rounded-2xl bg-white border border-slate-200 overflow-hidden text-left hover:border-emerald-400 transition-colors cursor-pointer"
                >
                  <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                    <DemoImage
                      src={MOBILE_APP_IMAGES.tumpangNiaga}
                      alt="Tumpang Niaga UMKM lokal"
                      accentColor="#D97706"
                      fallbackLabel="Tumpang Niaga"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                    <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                      <p className="text-[11px] text-amber-200 font-medium">
                        Tumpang Niaga · Oleh-Oleh UMKM Lokal
                      </p>
                      <p className="font-heading font-bold text-base">
                        Keripik Apel, Sambal Rumahan &amp; Madu Hutan
                      </p>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 text-center pt-1 leading-relaxed">
              Mode Simulasi Demo Frontend · Seluruh pembayaran, saldo, dan pesanan tidak memproses transaksi nyata.
            </p>
          </>
        )}

        {/* ═══════════════════════════ TAB 2: TUMPANG FOOD ═══════════════════════════ */}
        {activeTab === 'food' && (
          <>
            {foodCheckoutOpen ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFoodCheckoutOpen(false)}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                    aria-label="Kembali ke menu restoran"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                  <div>
                    <h2 className="font-heading font-bold text-base text-slate-900">
                      Checkout Tumpang Food
                    </h2>
                    <p className="text-xs text-slate-500">{foodCart[0]?.merchantName}</p>
                  </div>
                </div>

                {/* Delivery Address */}
                <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Alamat Pengantaran
                  </label>
                  <input
                    type="text"
                    value={foodAddress}
                    onChange={(e) => setFoodAddress(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
                  />
                  <label className="block text-xs font-semibold text-slate-700 pt-1">
                    Catatan Pesanan
                  </label>
                  <input
                    type="text"
                    value={foodNotes}
                    onChange={(e) => setFoodNotes(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
                  />
                </div>

                {/* Cart Items */}
                <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">Ringkasan Menu</p>
                  {foodCart.map((c) => (
                    <div
                      key={c.item.id}
                      className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 last:border-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{c.item.name}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatIdr(c.item.price)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateFoodQty(c.item.id, -1)}
                          className="w-8 h-8 rounded-lg border border-slate-200 text-sm font-bold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="text-sm font-semibold tabular-nums w-5 text-center">
                          {c.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateFoodQty(c.item.id, 1)}
                          className="w-8 h-8 rounded-lg bg-[#047857] text-white text-sm font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 space-y-1 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Subtotal Menu</span>
                      <span className="tabular-nums">{formatIdr(foodSubtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Ongkir Kurir Lokal</span>
                      <span className="tabular-nums">{formatIdr(foodDeliveryFee)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-100">
                      <span>Total Simulasi</span>
                      <span className="tabular-nums">{formatIdr(foodGrandTotal)}</span>
                    </div>
                  </div>
                </div>

                {/* Payment Method Simulation */}
                <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Simulasi Metode Pembayaran
                  </p>
                  {[
                    {
                      id: 'wallet' as const,
                      label: `Saldo TumpangGo (${formatIdr(walletBalance)})`,
                    },
                    { id: 'qris' as const, label: 'QRIS Instan (Simulasi)' },
                    { id: 'cod' as const, label: 'Bayar di Tempat / COD (Simulasi)' },
                  ].map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setFoodPayMethod(pm.id)}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between cursor-pointer ${
                        foodPayMethod === pm.id
                          ? 'border-[#047857] bg-emerald-50 text-[#065F46]'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      <span>{pm.label}</span>
                      <span className="material-symbols-outlined text-base">
                        {foodPayMethod === pm.id ? 'radio_button_checked' : 'radio_button_unchecked'}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleCompleteFoodCheckout}
                  className="w-full min-h-[48px] rounded-xl bg-[#047857] hover:bg-[#065F46] text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  Bayar &amp; Pesan Sekarang · {formatIdr(foodGrandTotal)}
                </button>
              </div>
            ) : selectedMerchant ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMerchant(null)}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                    aria-label="Kembali ke daftar restoran"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="font-heading font-bold text-base text-slate-900 truncate">
                      {selectedMerchant.name}
                    </h2>
                    <p className="text-xs text-slate-500 truncate">
                      {selectedMerchant.area} · {selectedMerchant.deliveryMin} · Rating{' '}
                      {selectedMerchant.rating}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{selectedMerchant.tagline}</p>

                <div className="space-y-2.5">
                  {selectedMerchant.menu.map((item) => {
                    const inCart = foodCart.find((c) => c.item.id === item.id);
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] text-slate-500">
                            <span>{item.category}</span>
                            {item.popular && (
                              <>
                                <span> · </span>
                                <span className="text-amber-700 font-semibold">Favorit</span>
                              </>
                            )}
                          </div>
                          <p className="font-heading font-semibold text-sm text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500 leading-relaxed">
                            {item.description}
                          </p>
                          <p className="text-sm font-bold text-[#047857] tabular-nums pt-0.5">
                            {formatIdr(item.price)}
                          </p>
                        </div>

                        {inCart ? (
                          <div className="flex items-center gap-1.5 shrink-0 self-end">
                            <button
                              type="button"
                              onClick={() => updateFoodQty(item.id, -1)}
                              className="w-9 h-9 rounded-lg border border-slate-200 font-bold cursor-pointer"
                            >
                              −
                            </button>
                            <span className="text-xs font-bold tabular-nums w-5 text-center">
                              {inCart.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateFoodQty(item.id, 1)}
                              className="w-9 h-9 rounded-lg bg-[#047857] text-white font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToFoodCart(selectedMerchant, item)}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold shrink-0 self-end cursor-pointer"
                          >
                            + Tambah
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {foodCartCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setFoodCheckoutOpen(true)}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-between cursor-pointer"
                  >
                    <span>Keranjang · {foodCartCount} item</span>
                    <span className="tabular-nums">{formatIdr(foodGrandTotal)} →</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3.5">
                <div>
                  <h2 className="font-heading font-bold text-base text-slate-900">Tumpang Food</h2>
                  <p className="text-xs text-slate-500">
                    Pesan langsung dari restoran &amp; warung UMKM lokal Tumpang.
                  </p>
                </div>

                {/* Search & Category Filter */}
                <input
                  type="search"
                  value={foodSearch}
                  onChange={(e) => setFoodSearch(e.target.value)}
                  placeholder="Cari bakso, sate, kopi, nasi pecel..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#047857]"
                />
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                  {['Semua', 'Bakso & Mie', 'Sate & Bakar', 'Kopi & Minuman', 'Masakan Rumahan'].map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setFoodCategory(cat)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          foodCategory === cat
                            ? 'bg-[#047857] text-white'
                            : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>

                {/* Merchant List */}
                <div className="space-y-3">
                  {filteredMerchants.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMerchant(m)}
                      className="w-full rounded-2xl bg-white border border-slate-200 hover:border-[#047857] p-3.5 text-left flex gap-3.5 items-center transition-colors cursor-pointer"
                    >
                      <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                        <DemoImage
                          src={m.image}
                          alt={m.name}
                          accentColor="#047857"
                          fallbackLabel={m.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[11px] text-slate-500">
                          {m.category} · Rating {m.rating} · {m.deliveryMin}
                        </p>
                        <p className="font-heading font-bold text-sm text-slate-900 truncate">
                          {m.name}
                        </p>
                        <p className="text-xs text-slate-500 line-clamp-1">{m.tagline}</p>
                        <p className="text-[11px] text-[#047857] font-semibold">
                          {m.menu.length} menu · Ongkir {formatIdr(m.deliveryFee)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>

                {foodCartCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setFoodCheckoutOpen(true)}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold flex items-center justify-between cursor-pointer"
                  >
                    <span>Lanjutkan Checkout ({foodCartCount} item)</span>
                    <span className="tabular-nums">{formatIdr(foodGrandTotal)} →</span>
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* ═══════════════════════════ TAB 3: TUMPANG PAY (PPOB) ═══════════════════════════ */}
        {activeTab === 'pay' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading font-bold text-base text-slate-900">
                  Tumpang Pay · PPOB
                </h2>
                <p className="text-xs text-slate-500">
                  Pulsa, paket data, token PLN &amp; bayar tagihan rutin.
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-500">Saldo Demo</p>
                <p className="text-xs font-bold tabular-nums text-[#047857]">
                  {formatIdr(walletBalance)}
                </p>
              </div>
            </div>

            {/* 4 PPOB Service Tabs */}
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-200/70">
              {[
                { id: 'pulsa' as const, label: 'Pulsa' },
                { id: 'data' as const, label: 'Data' },
                { id: 'pln' as const, label: 'PLN' },
                { id: 'tagihan' as const, label: 'Tagihan' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handlePpobTypeSwitch(t.id)}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    ppobType === t.id ? 'bg-white text-[#047857] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Target Number Input */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                {ppobType === 'pln'
                  ? 'Nomor Meter / ID Pelanggan PLN'
                  : ppobType === 'tagihan'
                  ? 'Nomor Pelanggan Tagihan'
                  : 'Nomor Handphone'}
              </label>
              <input
                type="text"
                value={ppobTarget}
                onChange={(e) => setPpobTarget(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:border-[#047857]"
              />
              <p className="text-[11px] text-slate-500">
                {ppobType === 'pln'
                  ? 'Simulasi Pelanggan: R1 / 1300VA — Tumpang, Malang'
                  : ppobType === 'tagihan'
                  ? 'Tagihan simulasi siap diverifikasi & dibayar'
                  : 'Operator terdeteksi otomatis (Simulasi Prabayar)'}
              </p>
            </div>

            {/* Product Nominal Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {currentPpobOptions.map((opt) => {
                const active = selectedPpob?.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedPpob(opt)}
                    className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#047857] bg-emerald-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="font-heading font-bold text-xs text-slate-900">{opt.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{opt.subtitle}</p>
                    <p className="text-sm font-bold text-[#047857] tabular-nums mt-2">
                      {formatIdr(opt.price + opt.adminFee)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Pay Simulation CTA */}
            {selectedPpob && (
              <button
                type="button"
                onClick={handlePayPpob}
                className="w-full min-h-[48px] rounded-xl bg-[#047857] hover:bg-[#065F46] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Bayar Simulasi · {formatIdr(selectedPpob.price + selectedPpob.adminFee)}
              </button>
            )}

            {/* Instant Digital Receipt */}
            {lastPpobReceipt && (
              <div className="rounded-2xl bg-emerald-950 text-emerald-50 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-emerald-300">
                  <span>Struk Simulasi PPOB</span>
                  <span className="font-mono">{lastPpobReceipt.id}</span>
                </div>
                <p className="font-heading font-bold text-sm">{lastPpobReceipt.title}</p>
                <p className="text-xs text-emerald-200">{lastPpobReceipt.subtitle}</p>
                {lastPpobReceipt.tokenCode && (
                  <div className="p-2.5 rounded-xl bg-white/10 font-mono text-sm font-bold tracking-wider text-center text-amber-300">
                    {lastPpobReceipt.tokenCode}
                  </div>
                )}
                <p className="text-[11px] text-emerald-300/80">
                  Total terpotong dari Saldo Demo: {formatIdr(lastPpobReceipt.total)} (Bukan transaksi nyata)
                </p>
              </div>
            )}

            {/* PPOB Transaction History */}
            <div className="space-y-2 pt-1">
              <p className="text-xs font-bold text-slate-700">
                Riwayat Transaksi PPOB ({payTransactions.length})
              </p>
              {payTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="rounded-xl bg-white border border-slate-200 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{tx.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{tx.subtitle}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold tabular-nums text-slate-900">
                      {formatIdr(tx.total)}
                    </p>
                    <p className="text-[11px] text-[#047857]">{tx.createdAtLabel}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══════════════════════════ TAB 4: TUMPANG NIAGA (UMKM MARKETPLACE) ═══════════════════════════ */}
        {activeTab === 'niaga' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading font-bold text-base text-slate-900">
                  Tumpang Niaga
                </h2>
                <p className="text-xs text-slate-500">Marketplace produk UMKM makanan lokal.</p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setNiagaMode('catalog');
                    setSelectedNiagaProduct(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                    niagaMode === 'catalog' ? 'bg-white text-slate-900' : 'text-slate-600'
                  }`}
                >
                  Katalog
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNiagaMode('seller_orders');
                    setSelectedNiagaProduct(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                    niagaMode === 'seller_orders' ? 'bg-white text-slate-900' : 'text-slate-600'
                  }`}
                >
                  Kelola ({niagaOrders.length})
                </button>
              </div>
            </div>

            {niagaMode === 'seller_orders' ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  Panel simulasi pengelolaan pesanan masuk untuk penjual UMKM Tumpang Niaga. Klik
                  tombol proses untuk memperbarui status secara langsung.
                </div>
                {niagaOrders.map((o) => {
                  const isDone = o.stage === 'Selesai';
                  return (
                    <div
                      key={o.id}
                      className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-mono font-semibold text-slate-700">{o.id}</span>
                        <span className="font-semibold text-[#047857]">{o.stage}</span>
                      </div>
                      <p className="font-heading font-bold text-sm text-slate-900">{o.title}</p>
                      <p className="text-xs text-slate-500">{o.subtitle}</p>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs font-bold tabular-nums">{formatIdr(o.total)}</span>
                        {!isDone ? (
                          <button
                            type="button"
                            onClick={() => advanceOrderStage(o.id)}
                            className="min-h-[38px] px-3 rounded-lg bg-[#047857] text-white text-xs font-semibold cursor-pointer"
                          >
                            Lanjutkan Status →
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700">
                            Pesanan Selesai
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : selectedNiagaProduct ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setSelectedNiagaProduct(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Kembali ke Katalog UMKM</span>
                </button>

                <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                  <div className="aspect-[4/3] bg-slate-100">
                    <DemoImage
                      src={selectedNiagaProduct.image}
                      alt={selectedNiagaProduct.name}
                      accentColor="#D97706"
                      fallbackLabel={selectedNiagaProduct.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="text-[11px] text-slate-500">
                      {selectedNiagaProduct.category} · {selectedNiagaProduct.weight} · Terjual{' '}
                      {selectedNiagaProduct.soldCount}
                    </div>
                    <h3 className="font-heading font-bold text-base text-slate-900">
                      {selectedNiagaProduct.name}
                    </h3>
                    <p className="text-lg font-bold text-[#047857] tabular-nums">
                      {formatIdr(selectedNiagaProduct.price)}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {selectedNiagaProduct.description}
                    </p>

                    {/* Seller Profile Mini Card */}
                    {(() => {
                      const seller = TUMPANG_NIAGA_SELLERS.find(
                        (s) => s.id === selectedNiagaProduct.sellerId
                      );
                      if (!seller) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSellerId(seller.id);
                            setSelectedNiagaProduct(null);
                          }}
                          className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-left flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {seller.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {seller.location} · Rating {seller.rating}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#047857] shrink-0">
                            Profil Penjual →
                          </span>
                        </button>
                      );
                    })()}

                    {/* Variant & Quantity */}
                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-semibold text-slate-700">Pilih Varian</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedNiagaProduct.variants.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setNiagaVariant(v)}
                            className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                              niagaVariant === v
                                ? 'border-[#047857] bg-emerald-50 text-[#065F46]'
                                : 'border-slate-200 text-slate-700'
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-semibold text-slate-700">Jumlah</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setNiagaQty((q) => Math.max(1, q - 1))}
                          className="w-9 h-9 rounded-lg border border-slate-200 font-bold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="text-sm font-bold tabular-nums w-6 text-center">
                          {niagaQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setNiagaQty((q) => Math.min(selectedNiagaProduct.stock, q + 1))}
                          className="w-9 h-9 rounded-lg bg-[#047857] text-white font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Courier & Payment */}
                    <div className="space-y-2 pt-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Pengiriman
                      </label>
                      <select
                        value={niagaCourier}
                        onChange={(e) =>
                          setNiagaCourier(
                            e.target.value as
                              | 'Kurir Lokal Tumpang (Rp8.000)'
                              | 'Ekspedisi Reguler (Rp14.000)'
                          )
                        }
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-medium bg-white"
                      >
                        <option value="Kurir Lokal Tumpang (Rp8.000)">
                          Kurir Lokal Tumpang (Rp8.000)
                        </option>
                        <option value="Ekspedisi Reguler (Rp14.000)">
                          Ekspedisi Reguler (Rp14.000)
                        </option>
                      </select>

                      <label className="block text-xs font-semibold text-slate-700 pt-1">
                        Simulasi Pembayaran
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'wallet' as const, label: 'Saldo Demo' },
                          { id: 'qris' as const, label: 'QRIS' },
                          { id: 'va' as const, label: 'VA Bank' },
                        ].map((pm) => (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setNiagaPayMethod(pm.id)}
                            className={`min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer ${
                              niagaPayMethod === pm.id
                                ? 'border-[#047857] bg-emerald-50 text-[#065F46]'
                                : 'border-slate-200 text-slate-600'
                            }`}
                          >
                            {pm.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCheckoutNiagaProduct}
                      className="w-full min-h-[48px] rounded-xl bg-[#047857] hover:bg-[#065F46] text-white font-semibold text-sm transition-colors cursor-pointer mt-2"
                    >
                      Pesan Produk UMKM ·{' '}
                      {formatIdr(
                        selectedNiagaProduct.price * niagaQty +
                          (niagaCourier.includes('8.000') ? 8000 : 14000)
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Active Seller Profile Header if filtered by seller */}
                {activeSellerProfile && (
                  <div className="rounded-2xl bg-emerald-950 text-white p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-emerald-300 font-medium">
                        Profil Penjual UMKM · Sejak {activeSellerProfile.joinedYear}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedSellerId(null)}
                        className="text-xs text-emerald-200 underline cursor-pointer"
                      >
                        Semua Penjual
                      </button>
                    </div>
                    <p className="font-heading font-bold text-base">{activeSellerProfile.name}</p>
                    <p className="text-xs text-emerald-100/90 leading-relaxed">
                      {activeSellerProfile.description}
                    </p>
                    <p className="text-[11px] text-emerald-200 pt-1">
                      Pemilik: {activeSellerProfile.owner} · {activeSellerProfile.location} · Rating{' '}
                      {activeSellerProfile.rating}
                    </p>
                  </div>
                )}

                {/* Category Filter */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                  {['Semua', 'Camilan Lokal', 'Sambal & Bumbu', 'Madu & Minuman', 'Kue & Oleh-Oleh'].map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setNiagaCategory(cat)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          niagaCategory === cat
                            ? 'bg-[#047857] text-white'
                            : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>

                {/* UMKM Product Grid */}
                <div className="grid grid-cols-2 gap-3">
                  {filteredNiagaProducts.map((p) => {
                    const seller = TUMPANG_NIAGA_SELLERS.find((s) => s.id === p.sellerId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleOpenNiagaProduct(p)}
                        className="rounded-2xl bg-white border border-slate-200 hover:border-[#047857] overflow-hidden text-left flex flex-col transition-colors cursor-pointer"
                      >
                        <div className="aspect-[4/3] bg-slate-100">
                          <DemoImage
                            src={p.image}
                            alt={p.name}
                            accentColor="#D97706"
                            fallbackLabel={p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <p className="text-[10px] text-slate-500 truncate">{seller?.name}</p>
                            <p className="font-heading font-semibold text-xs text-slate-900 line-clamp-2 mt-0.5">
                              {p.name}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm font-bold text-[#047857] tabular-nums">
                              {formatIdr(p.price)}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              Rating {p.rating} · Terjual {p.soldCount}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* ═══════════════════════════ TAB 5: UNIFIED ORDERS & STATUS ═══════════════════════════ */}
        {activeTab === 'orders' && (
          <div className="space-y-3.5">
            <div>
              <h2 className="font-heading font-bold text-base text-slate-900">
                Riwayat &amp; Status Pesanan
              </h2>
              <p className="text-xs text-slate-500">
                Seluruh aktivitas Tumpang Food, Tumpang Pay, dan Tumpang Niaga dalam satu layar.
              </p>
            </div>

            {orders.map((o) => {
              const canAdvance =
                (o.service === 'Tumpang Food' && o.stage !== 'Pesanan Selesai') ||
                (o.service === 'Tumpang Niaga' && o.stage !== 'Selesai');
              return (
                <div
                  key={o.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-[#047857]">
                      {o.service} · {o.id}
                    </span>
                    <span>{o.createdAtLabel}</span>
                  </div>
                  <p className="font-heading font-bold text-sm text-slate-900">{o.title}</p>
                  <p className="text-xs text-slate-500 leading-relaxed">{o.subtitle}</p>
                  {o.tokenCode && (
                    <p className="font-mono text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg">
                      Token PLN: {o.tokenCode}
                    </p>
                  )}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold tabular-nums text-slate-900">
                        {formatIdr(o.total)}
                      </p>
                      <p className="text-[11px] text-slate-500">{o.stage}</p>
                    </div>
                    {canAdvance && (
                      <button
                        type="button"
                        onClick={() => advanceOrderStage(o.id)}
                        className="min-h-[38px] px-3 rounded-lg bg-slate-900 hover:bg-[#047857] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Simulasi Tahap Berikutnya
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Fixed/Sticky Bottom Navigation Bar (5 Ergonomic Thumb Tabs) */}
      <nav
        aria-label="Navigasi Utama TumpangGo"
        className="sticky bottom-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center px-1 shrink-0"
      >
        {[
          { id: 'home' as const, label: 'Beranda', icon: 'home' },
          { id: 'food' as const, label: 'Food', icon: 'restaurant' },
          { id: 'pay' as const, label: 'Pay', icon: 'bolt' },
          { id: 'niaga' as const, label: 'Niaga', icon: 'storefront' },
          { id: 'orders' as const, label: 'Aktivitas', icon: 'receipt_long' },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                isActive ? 'text-[#047857]' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-[21px]" aria-hidden="true">
                {tab.icon}
              </span>
              <span className="text-[10px] font-semibold tracking-tight leading-none">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EEF2F6] text-slate-900 font-body antialiased">
      {/* Smartphone View: Full-bleed Native Experience */}
      <div className="md:hidden min-h-screen flex flex-col">{renderAppScreen()}</div>

      {/* Tablet & Desktop View: Interactive Smartphone Preview + Ecosystem Companion Panel */}
      <div className="hidden md:block max-w-[1280px] mx-auto px-6 py-8">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-mono text-[#047857] font-semibold">
              Demo Aplikasi Mobile · Smart Tech Digital Indonesia
            </p>
            <h1 className="font-heading font-bold text-2xl text-slate-900 mt-0.5">
              TumpangGo — Local Business Super App
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/demos')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Kembali ke Showcase</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onConsultMobileApp
                  ? onConsultMobileApp('TumpangGo — Local Business Super App')
                  : onNavigate('/konsultasi')
              }
              className="px-4 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Bangun Aplikasi Serupa
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Interactive Smartphone Canvas */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-[408px] h-[780px] rounded-[36px] bg-slate-900 p-3 shadow-2xl border border-slate-800 flex flex-col">
              <div className="w-24 h-1.5 rounded-full bg-slate-700 mx-auto mb-2 shrink-0" />
              <div className="flex-1 rounded-[26px] overflow-y-auto bg-[#F8FAFC] relative">
                {renderAppScreen()}
              </div>
            </div>
          </div>

          {/* Live Companion Ecosystem Overview */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
              <p className="text-xs font-mono text-[#047857] font-semibold">
                Satu Ekosistem · Tiga Layanan Terhubung
              </p>
              <h2 className="font-heading font-bold text-xl text-slate-900 [text-wrap:balance]">
                Coba langsung alur transaksi terintegrasi pada layar smartphone di samping.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                TumpangGo menunjukkan kemampuan Smart Tech Digital Indonesia dalam merancang super-app
                ekosistem lokal dengan saldo bersama, pemesanan kuliner, layanan PPOB, dan marketplace
                UMKM yang saling terhubung secara real-time.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {[
                  {
                    tab: 'food' as const,
                    title: 'Tumpang Food',
                    desc: 'Pilih restoran UMKM, isi keranjang, checkout & pantau status kurir.',
                  },
                  {
                    tab: 'pay' as const,
                    title: 'Tumpang Pay',
                    desc: 'Simulasi beli pulsa, paket data, token PLN 20-digit & bayar tagihan.',
                  },
                  {
                    tab: 'niaga' as const,
                    title: 'Tumpang Niaga',
                    desc: 'Belanja oleh-oleh UMKM, lihat profil penjual & kelola pesanan masuk.',
                  },
                ].map((card) => (
                  <button
                    key={card.tab}
                    type="button"
                    onClick={() => setActiveTab(card.tab)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      activeTab === card.tab
                        ? 'border-[#047857] bg-emerald-50/70'
                        : 'border-slate-200 hover:border-slate-300 bg-slate-50/60'
                    }`}
                  >
                    <p className="font-heading font-bold text-sm text-slate-900">{card.title}</p>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{card.desc}</p>
                    <span className="inline-block mt-2.5 text-xs font-semibold text-[#047857]">
                      Buka Modul →
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Synced Ecosystem Metrics */}
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-slate-900">
                  Status Simulasi Ekosistem Saat Ini
                </h3>
                <button
                  type="button"
                  onClick={handleTopUpSimulation}
                  className="text-xs font-semibold text-[#047857] hover:underline cursor-pointer"
                >
                  + Tambah Saldo Simulasi
                </button>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-1">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-xs text-slate-500">Saldo Terhubung</p>
                  <p className="font-heading font-bold text-lg text-[#047857] tabular-nums mt-0.5">
                    {formatIdr(walletBalance)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-xs text-slate-500">Total Transaksi Demo</p>
                  <p className="font-heading font-bold text-lg text-slate-900 tabular-nums mt-0.5">
                    {orders.length}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-xs text-slate-500">Pesanan UMKM</p>
                  <p className="font-heading font-bold text-lg text-slate-900 tabular-nums mt-0.5">
                    {niagaOrders.length}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Catatan: Demo ini menggunakan simulasi frontend untuk keperluan presentasi produk.
                Tidak ada transaksi keuangan atau pembayaran nyata yang diproses.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
