import React, { useMemo, useState } from 'react';
import {
  DemoFooter,
  DemoImage,
  SimulationNoticeBar,
  formatIDR,
  generateSimCode,
  type IndustryDemoProps,
} from '../shared/DemoPrimitives';

// ============================================================================
// DEMO 03: TECHNOVA STORE — ELECTRONICS & GADGET STORE
// Brand filter, technical spec filter, side-by-side Spec Comparison,
// Official Warranty selector, Bundle Accessories with discount, Cart & Checkout
// ============================================================================
interface GadgetProduct {
  id: string;
  brand: 'NovaTech' | 'Aether' | 'SonicLab' | 'Chrono';
  category: 'Laptop' | 'Smartphone' | 'Audio' | 'Wearable';
  name: string;
  price: number;
  ramOrBattery: string;
  storageOrDriver: string;
  warrantyDefault: string;
  specs: { label: string; value: string }[];
  bundleAccessory: { name: string; normalPrice: number; bundlePrice: number };
  image: string;
}

const GADGET_PRODUCTS: GadgetProduct[] = [
  {
    id: 'TEC-01',
    brand: 'NovaTech',
    category: 'Laptop',
    name: 'NovaBook Pro 14 M-Series',
    price: 21999000,
    ramOrBattery: '16GB Unified RAM · 18 Jam',
    storageOrDriver: '1TB NVMe PCIe 4.0',
    warrantyDefault: 'Garansi Resmi 2 Tahun + Onsite',
    specs: [
      { label: 'Prosesor', value: '12-Core ARM Silicon' },
      { label: 'Layar', value: '14.2" Mini-LED 120Hz' },
      { label: 'RAM / SSD', value: '16GB / 1TB NVMe' },
      { label: 'Port', value: '3x Thunderbolt 4, HDMI 2.1, SDXC' },
    ],
    bundleAccessory: { name: 'USB-C 100W GaN Charger + Sleeve Kulit', normalPrice: 1150000, bundlePrice: 750000 },
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'TEC-02',
    brand: 'Aether',
    category: 'Smartphone',
    name: 'Aether X15 Ultra 5G Titanium',
    price: 15499000,
    ramOrBattery: '12GB RAM · 5.200 mAh',
    storageOrDriver: '512GB UFS 4.0',
    warrantyDefault: 'Garansi Resmi 1 Tahun + Proteksi Layar',
    specs: [
      { label: 'Chipset', value: 'Flagship 3nm Octa-Core' },
      { label: 'Layar', value: '6.8" LTPO AMOLED 120Hz' },
      { label: 'Kamera', value: '200MP Main + 5x Optical Periscope' },
      { label: 'Ketahanan', value: 'Grade-5 Titanium · IP68' },
    ],
    bundleAccessory: { name: 'MagSafe Carbon Case + Tempered Glass', normalPrice: 699000, bundlePrice: 449000 },
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'TEC-03',
    brand: 'SonicLab',
    category: 'Audio',
    name: 'SonicPulse ANC Studio Pro',
    price: 4499000,
    ramOrBattery: '40 Jam ANC · USB-C Fast Charge',
    storageOrDriver: '40mm Beryllium Driver · LDAC',
    warrantyDefault: 'Garansi Resmi 2 Tahun Tukar Baru',
    specs: [
      { label: 'Noise Cancelling', value: 'Hybrid Adaptive -46 dB' },
      { label: 'Codec', value: 'LDAC, aptX Adaptive, AAC' },
      { label: 'Multipoint', value: 'Bluetooth 5.4 (2 Perangkat)' },
      { label: 'Bobot', value: '254 gram · Memory Foam Earcup' },
    ],
    bundleAccessory: { name: 'Hard Shell Travel Case + Kabel DAC 3.5mm', normalPrice: 550000, bundlePrice: 320000 },
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'TEC-04',
    brand: 'Chrono',
    category: 'Wearable',
    name: 'ChronoWatch Titanium Dual-GPS',
    price: 6299000,
    ramOrBattery: '14 Hari Baterai · Solar Assist',
    storageOrDriver: '32GB Offline Maps + Music',
    warrantyDefault: 'Garansi Resmi 2 Tahun',
    specs: [
      { label: 'Sensor', value: 'ECG, SpO2, Suhu Kulit, Altimeter' },
      { label: 'GPS', value: 'Dual-Band L1+L5 Multi-GNSS' },
      { label: 'Kaca', value: 'Sapphire Crystal Anti-Gores' },
      { label: 'Ketahanan Air', value: '10 ATM / 100 Meter Dive' },
    ],
    bundleAccessory: { name: 'Fluoroelastomer Sport Strap + Dock Charger', normalPrice: 650000, bundlePrice: 390000 },
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=80',
  },
];

export const ElectronicsDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [brandFilter, setBrandFilter] = useState<string>('All');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [compareIds, setCompareIds] = useState<string[]>(['TEC-01', 'TEC-02']);
  const [activeDetail, setActiveDetail] = useState<GadgetProduct | null>(null);
  const [includeBundle, setIncludeBundle] = useState<Record<string, boolean>>({});
  const [extendedWarranty, setExtendedWarranty] = useState<Record<string, boolean>>({});
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [cart, setCart] = useState<
    { id: string; product: GadgetProduct; withBundle: boolean; withExtWarranty: boolean; unitTotal: number }[]
  >([]);
  const [view, setView] = useState<'catalog' | 'compare' | 'cart'>('catalog');
  const [customerName, setCustomerName] = useState('');

  const filtered = useMemo(() => {
    return GADGET_PRODUCTS.filter((g) => {
      if (brandFilter !== 'All' && g.brand !== brandFilter) return false;
      if (catFilter !== 'All' && g.category !== catFilter) return false;
      return true;
    });
  }, [brandFilter, catFilter]);

  const addToCart = (product: GadgetProduct) => {
    const withBundle = !!includeBundle[product.id];
    const withExtWarranty = !!extendedWarranty[product.id];
    const warrantyCost = withExtWarranty ? 499000 : 0;
    const bundleCost = withBundle ? product.bundleAccessory.bundlePrice : 0;
    const unitTotal = product.price + warrantyCost + bundleCost;
    setCart((prev) => [...prev, { id: `${product.id}-${Date.now()}`, product, withBundle, withExtWarranty, unitTotal }]);
    onNotify(`${product.name} ditambahkan ke keranjang TECHNOVA.`);
  };

  const cartTotal = cart.reduce((s, i) => s + i.unitTotal, 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      <header className="bg-white border-b border-slate-200 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="font-heading font-extrabold text-xl tracking-tight text-slate-950">
            TECH<span className="text-blue">NOVA</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            {['All', 'Laptop', 'Smartphone', 'Audio', 'Wearable'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCatFilter(c);
                  setView('catalog');
                }}
                className={`cursor-pointer ${view === 'catalog' && catFilter === c ? 'text-blue' : 'hover:text-slate-950'}`}
              >
                {c === 'All' ? 'Semua Produk' : c}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView(view === 'compare' ? 'catalog' : 'compare')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                view === 'compare' ? 'bg-blue text-white border-blue' : 'bg-white border-slate-300 text-slate-800'
              }`}
            >
              Komparasi ({compareIds.length})
            </button>
            <button
              type="button"
              onClick={() => setView(view === 'cart' ? 'catalog' : 'cart')}
              className="px-3.5 py-2 rounded-lg bg-slate-950 hover:bg-blue text-white text-xs font-semibold cursor-pointer"
            >
              Cart ({cart.length})
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Compact Tech Hero */}
        {view === 'catalog' && (
          <section className="bg-slate-950 text-white rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center space-y-4">
              <div className="text-xs font-mono text-blue-400">Authorized Flagship Store · 100% IMEI &amp; Garansi Resmi</div>
              <h1 className="text-3xl sm:text-4xl font-heading font-bold leading-tight">
                {config.heroHeadline}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                {['All', 'NovaTech', 'Aether', 'SonicLab', 'Chrono'].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBrandFilter(b)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      brandFilter === b ? 'bg-blue text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {b === 'All' ? 'Semua Merek' : b}
                  </button>
                ))}
              </div>
            </div>
            <div className="lg:col-span-6 min-h-[260px]">
              <DemoImage src={config.heroImage} alt="TECHNOVA Store" accentColor="#2563EB" className="w-full h-full object-cover" />
            </div>
          </section>
        )}

        {/* Compare View */}
        {view === 'compare' && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-xl">Matriks Perbandingan Spesifikasi Teknis</h2>
              <button type="button" onClick={() => setView('catalog')} className="text-xs text-blue font-semibold cursor-pointer">
                Kembali ke Katalog
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">Spesifikasi</th>
                    {GADGET_PRODUCTS.filter((g) => compareIds.includes(g.id)).map((g) => (
                      <th key={g.id} className="p-3 font-bold text-slate-950">{g.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="p-3 font-semibold text-slate-500">Merek &amp; Kategori</td>
                    {GADGET_PRODUCTS.filter((g) => compareIds.includes(g.id)).map((g) => (
                      <td key={g.id} className="p-3">{g.brand} · {g.category}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500">Harga Resmi</td>
                    {GADGET_PRODUCTS.filter((g) => compareIds.includes(g.id)).map((g) => (
                      <td key={g.id} className="p-3 font-mono font-bold tabular-nums text-blue">{formatIDR(g.price)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500">Memori / Baterai</td>
                    {GADGET_PRODUCTS.filter((g) => compareIds.includes(g.id)).map((g) => (
                      <td key={g.id} className="p-3">{g.ramOrBattery}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500">Storage / Driver</td>
                    {GADGET_PRODUCTS.filter((g) => compareIds.includes(g.id)).map((g) => (
                      <td key={g.id} className="p-3">{g.storageOrDriver}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500">Garansi</td>
                    {GADGET_PRODUCTS.filter((g) => compareIds.includes(g.id)).map((g) => (
                      <td key={g.id} className="p-3 text-emerald-700 font-medium">{g.warrantyDefault}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Cart View */}
        {view === 'cart' && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-heading font-bold text-xl">Ringkasan Keranjang Gadget</h2>
              <button type="button" onClick={() => setView('catalog')} className="text-xs text-blue font-semibold cursor-pointer">
                + Tambah Perangkat
              </button>
            </div>
            {cart.length === 0 ? (
              <p className="text-xs text-slate-500">Keranjang kosong. Pilih perangkat dari katalog untuk mencoba simulasi bundle &amp; garansi.</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  {cart.map((item) => (
                    <div key={item.id} className="p-4 border border-slate-200 rounded-xl flex justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <div className="font-bold text-sm">{item.product.name}</div>
                        <div className="text-slate-500">{item.product.warrantyDefault}</div>
                        {item.withBundle && (
                          <div className="text-blue font-medium">+ Bundle: {item.product.bundleAccessory.name}</div>
                        )}
                        {item.withExtWarranty && (
                          <div className="text-emerald-700 font-medium">+ Proteksi Care+ Total Protection (+Rp 499.000)</div>
                        )}
                      </div>
                      <div className="text-right space-y-2 shrink-0">
                        <div className="font-mono font-bold text-sm tabular-nums">{formatIDR(item.unitTotal)}</div>
                        <button
                          type="button"
                          onClick={() => setCart((p) => p.filter((x) => x.id !== item.id))}
                          className="text-rose-600 hover:underline cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nama Pembeli / Perusahaan (Simulasi)"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <div className="flex justify-between text-base font-bold border-t border-slate-200 pt-3">
                    <span>Total Simulasi</span>
                    <span className="font-mono tabular-nums text-blue">{formatIDR(cartTotal)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSimulationDone({
                        title: 'Simulasi Checkout TECHNOVA Store Selesai',
                        referenceCode: generateSimCode('TECH'),
                        customerName: customerName || 'Pelanggan Demo',
                        totalAmount: cartTotal,
                        details: cart.map((c) => ({
                          label: c.product.name,
                          value: `${c.withBundle ? 'Dengan Bundle' : 'Unit Saja'}${c.withExtWarranty ? ' + Care+' : ''}`,
                        })),
                      })
                    }
                    className="w-full py-3 rounded-xl bg-blue hover:bg-blue-hover text-white text-xs font-bold cursor-pointer"
                  >
                    Lanjutkan Checkout (Simulasi)
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Inline Spec Detail Inspector */}
        {activeDetail && view === 'catalog' && (
          <section className="bg-white border border-blue-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-mono text-blue">{activeDetail.brand} · {activeDetail.category}</span>
                <h3 className="font-heading font-bold text-xl">{activeDetail.name} — Spesifikasi Lengkap</h3>
              </div>
              <button type="button" onClick={() => setActiveDetail(null)} className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer">
                Tutup Detail
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {activeDetail.specs.map((sp) => (
                <div key={sp.label} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">{sp.label}</div>
                  <div className="text-xs font-bold text-slate-950 mt-0.5">{sp.value}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Product Grid */}
        {view === 'catalog' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((g) => {
              const bundleOn = !!includeBundle[g.id];
              const extOn = !!extendedWarranty[g.id];
              const livePrice =
                g.price + (bundleOn ? g.bundleAccessory.bundlePrice : 0) + (extOn ? 499000 : 0);
              const compared = compareIds.includes(g.id);

              return (
                <article key={g.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
                  <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                    <DemoImage src={g.image} alt={g.name} accentColor="#2563EB" className="w-full h-full object-cover" />
                    <div className="absolute top-3 right-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setWishlist((p) => (p.includes(g.id) ? p.filter((x) => x !== g.id) : [...p, g.id]));
                          onNotify('Wishlist diperbarui.');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/95 text-xs font-semibold cursor-pointer"
                      >
                        {wishlist.includes(g.id) ? '♥' : '♡'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCompareIds((p) => (p.includes(g.id) ? p.filter((x) => x !== g.id) : [...p, g.id]))
                        }
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          compared ? 'bg-blue text-white' : 'bg-slate-900/85 text-white'
                        }`}
                      >
                        {compared ? '✓ Bandingkan' : '+ Bandingkan'}
                      </button>
                    </div>
                  </div>
                  <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-mono font-semibold text-blue">{g.brand} · {g.category}</span>
                        <span className="text-emerald-700 font-medium">{g.warrantyDefault}</span>
                      </div>
                      <h3 className="font-heading font-bold text-lg text-slate-950">{g.name}</h3>
                      <div className="text-xs text-slate-600">
                        {g.ramOrBattery} · {g.storageOrDriver}
                      </div>

                      {/* Bundle & Warranty toggles */}
                      <div className="pt-2 space-y-2 text-xs">
                        <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={bundleOn}
                            onChange={(e) => setIncludeBundle((p) => ({ ...p, [g.id]: e.target.checked }))}
                            className="mt-0.5"
                          />
                          <div className="flex-1">
                            <div className="font-semibold text-slate-900">Bundle: {g.bundleAccessory.name}</div>
                            <div className="text-[11px] text-slate-500">
                              <span className="line-through mr-1.5">{formatIDR(g.bundleAccessory.normalPrice)}</span>
                              <span className="text-blue font-bold">+{formatIDR(g.bundleAccessory.bundlePrice)}</span>
                            </div>
                          </div>
                        </label>

                        <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={extOn}
                            onChange={(e) => setExtendedWarranty((p) => ({ ...p, [g.id]: e.target.checked }))}
                          />
                          <span className="text-slate-700">
                            Tambah Care+ Proteksi Jatuh &amp; Cairan 1 Tahun (+Rp 499.000)
                          </span>
                        </label>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <span className="block text-[10px] text-slate-500 uppercase">Harga Konfigurasi</span>
                        <span className="font-mono font-bold text-base tabular-nums text-slate-950">
                          {formatIDR(livePrice)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveDetail(g)}
                          className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold hover:border-blue cursor-pointer"
                        >
                          Detail Spek
                        </button>
                        <button
                          type="button"
                          onClick={() => addToCart(g)}
                          className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-blue text-white text-xs font-semibold cursor-pointer"
                        >
                          + Keranjang
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

// ============================================================================
// DEMO 04: FRESHMART — GROCERY & SUPERMARKET
// Daily categories, kg/gram/liter/pcs units, Promo Bundling, Delivery Time-Slot
// Scheduler, Out-of-Stock Substitution Preference & Checkout Simulation
// ============================================================================
interface GroceryItem {
  id: string;
  name: string;
  dept: 'Buah & Sayur' | 'Daging & Seafood' | 'Susu & Telur' | 'Minuman' | 'Sembako';
  unitLabel: string;
  unitOptions: { label: string; price: number }[];
  inStock: boolean;
  substituteSuggestion?: string;
  image: string;
}

const GROCERY_ITEMS: GroceryItem[] = [
  {
    id: 'GRC-01',
    name: 'Alpukat Mentega Organik Malang',
    dept: 'Buah & Sayur',
    unitLabel: 'kg / gram',
    unitOptions: [
      { label: '500 gram', price: 21000 },
      { label: '1 kg', price: 38000 },
      { label: '2 kg (Hemat)', price: 72000 },
    ],
    inStock: true,
    image: 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'GRC-02',
    name: 'Fillet Salmon Norwegia Segar (Chilled)',
    dept: 'Daging & Seafood',
    unitLabel: 'gram',
    unitOptions: [
      { label: '250 gram', price: 115000 },
      { label: '500 gram', price: 220000 },
    ],
    inStock: true,
    image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'GRC-03',
    name: 'Susu Segar Pasteurisasi Full Cream',
    dept: 'Susu & Telur',
    unitLabel: 'liter',
    unitOptions: [
      { label: '1 liter', price: 29500 },
      { label: '2 liter', price: 56000 },
    ],
    inStock: true,
    image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'GRC-04',
    name: 'Cold-Pressed Orange & Kale Juice',
    dept: 'Minuman',
    unitLabel: 'pcs / botol',
    unitOptions: [
      { label: '1 pcs (350ml)', price: 24000 },
      { label: '4 pcs Pack', price: 88000 },
    ],
    inStock: false,
    substituteSuggestion: 'Cold-Pressed Valencia Orange 350ml',
    image: 'https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'GRC-05',
    name: 'Beras Pandan Wangi Premium',
    dept: 'Sembako',
    unitLabel: 'kg',
    unitOptions: [
      { label: '2.5 kg', price: 47000 },
      { label: '5 kg', price: 89000 },
    ],
    inStock: true,
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'GRC-06',
    name: 'Telur Ayam Kampung Omega-3',
    dept: 'Susu & Telur',
    unitLabel: 'pcs',
    unitOptions: [
      { label: '10 pcs', price: 36000 },
      { label: '15 pcs', price: 52000 },
    ],
    inStock: true,
    image: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=700&q=80',
  },
];

const PROMO_BUNDLES = [
  { id: 'BND-1', name: 'Paket Sarapan Sehat (Susu 1L + Telur 10 pcs + Alpukat 500g)', normal: 86500, promo: 74000 },
  { id: 'BND-2', name: 'Paket Stok Dapur Mingguan (Beras 5kg + Salmon 250g + Alpukat 1kg)', normal: 242000, promo: 215000 },
];

export const GroceryDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [dept, setDept] = useState<string>('Semua');
  const [selectedUnits, setSelectedUnits] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<{ key: string; name: string; unit: string; price: number; qty: number }[]>([]);
  const [deliveryDate, setDeliveryDate] = useState('Hari Ini');
  const [deliverySlot, setDeliverySlot] = useState('14:00 – 16:00 WIB');
  const [substitutionRule, setSubstitutionRule] = useState('Ganti dengan produk setara (konfirmasi via chat)');
  const [customerName, setCustomerName] = useState('');

  const addGrocery = (item: GroceryItem) => {
    const unitIdx = selectedUnits[item.id] ?? 0;
    const opt = item.unitOptions[unitIdx];
    const labelName = item.inStock ? item.name : `${item.substituteSuggestion} (Substitusi)`;
    const key = `${item.id}-${opt.label}`;
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { key, name: labelName, unit: opt.label, price: opt.price, qty: 1 }];
    });
    onNotify(`${labelName} (${opt.label}) masuk keranjang FRESHMART.`);
  };

  const addBundle = (b: typeof PROMO_BUNDLES[0]) => {
    setCart((prev) => [...prev, { key: `${b.id}-${Date.now()}`, name: b.name, unit: '1 Paket Bundle', price: b.promo, qty: 1 }]);
    onNotify(`Promo bundling ditambahkan! Hemat ${formatIDR(b.normal - b.promo)}.`);
  };

  const filtered = dept === 'Semua' ? GROCERY_ITEMS : GROCERY_ITEMS.filter((i) => i.dept === dept);
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <div className="min-h-screen bg-emerald-50/30 text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      <header className="bg-emerald-700 text-white sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="font-heading font-extrabold text-xl tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-lime-300">eco</span>
            <span>FRESHMART</span>
          </div>
          <div className="hidden md:flex items-center gap-4 text-xs text-emerald-100">
            <span>Pengiriman: <strong className="text-white">{deliveryDate}, {deliverySlot}</strong></span>
          </div>
          <div className="font-mono text-xs bg-emerald-800 px-3.5 py-2 rounded-lg font-bold tabular-nums">
            Keranjang: {cart.reduce((s, i) => s + i.qty, 0)} item · {formatIDR(subtotal)}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Catalog + Promo Bundling */}
        <div className="lg:col-span-8 space-y-6">
          {/* Promo Bundling Banner */}
          <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-base text-emerald-950">Promo Bundling Mingguan</h2>
              <span className="text-xs font-semibold text-emerald-700">Hemat hingga 15%</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PROMO_BUNDLES.map((b) => (
                <div key={b.id} className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col justify-between gap-3">
                  <div className="text-xs font-semibold text-emerald-950 leading-snug">{b.name}</div>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] line-through text-slate-400 mr-1.5 font-mono">{formatIDR(b.normal)}</span>
                      <span className="text-sm font-mono font-bold text-emerald-700 tabular-nums">{formatIDR(b.promo)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => addBundle(b)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      + Bundle
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Department Filter */}
          <div className="flex flex-wrap gap-2">
            {['Semua', 'Buah & Sayur', 'Daging & Seafood', 'Susu & Telur', 'Minuman', 'Sembako'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDept(d)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  dept === d
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-emerald-500'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Grocery Products */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {filtered.map((item) => {
              const unitIdx = selectedUnits[item.id] ?? 0;
              const currentOpt = item.unitOptions[unitIdx];
              return (
                <article key={item.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
                  <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                    <DemoImage src={item.image} alt={item.name} accentColor="#16A34A" className="w-full h-full object-cover" />
                    {!item.inStock && (
                      <div className="absolute inset-x-0 bottom-0 bg-amber-900/90 text-amber-100 text-[11px] px-3 py-1.5 font-medium">
                        Stok habis · Substitusi tersedia: {item.substituteSuggestion}
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="text-[11px] text-emerald-700 font-semibold">{item.dept} · Satuan {item.unitLabel}</div>
                      <h3 className="font-bold text-sm text-slate-950">{item.name}</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {item.unitOptions.map((opt, idx) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setSelectedUnits((p) => ({ ...p, [item.id]: idx }))}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                              unitIdx === idx
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'border-slate-300 text-slate-700'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="font-mono font-bold text-base tabular-nums text-emerald-800">
                        {formatIDR(currentOpt.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => addGrocery(item)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        {item.inStock ? '+ Tambah' : 'Pilih Substitusi'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Right: Delivery Slot, Substitution Rule & Cart Checkout */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-5 sticky top-32">
          <h3 className="font-heading font-bold text-base border-b border-slate-100 pb-3">
            Keranjang &amp; Jadwal Pengiriman
          </h3>

          {/* Delivery Slot */}
          <div className="space-y-2 text-xs">
            <label className="font-semibold text-slate-700 block">Tanggal &amp; Slot Pengiriman</label>
            <div className="grid grid-cols-2 gap-2">
              {['Hari Ini', 'Besok'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDeliveryDate(d)}
                  className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                    deliveryDate === d ? 'bg-emerald-700 text-white border-emerald-700' : 'border-slate-300 text-slate-700'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <select
              value={deliverySlot}
              onChange={(e) => setDeliverySlot(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
            >
              <option>10:00 – 12:00 WIB (Pagi)</option>
              <option>14:00 – 16:00 WIB (Siang)</option>
              <option>17:00 – 19:00 WIB (Sore)</option>
            </select>
          </div>

          {/* Out-of-stock substitution rule */}
          <div className="space-y-1.5 text-xs">
            <label className="font-semibold text-slate-700 block">Jika Ada Produk Habis Saat Picking:</label>
            <select
              value={substitutionRule}
              onChange={(e) => setSubstitutionRule(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
            >
              <option>Ganti dengan produk setara (konfirmasi via chat)</option>
              <option>Ganti otomatis merek terbaik dengan harga sama</option>
              <option>Batalkan item tersebut &amp; refund saldo</option>
            </select>
          </div>

          {/* Cart Items */}
          <div className="space-y-2 max-h-56 overflow-y-auto border-t border-slate-100 pt-3">
            {cart.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada belanjaan di keranjang.</p>
            ) : (
              cart.map((c) => (
                <div key={c.key} className="flex justify-between gap-2 text-xs pb-2 border-b border-slate-100 last:border-0">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{c.qty}x {c.name}</div>
                    <div className="text-[11px] text-slate-500">{c.unit}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold tabular-nums">{formatIDR(c.price * c.qty)}</div>
                    <button
                      type="button"
                      onClick={() => setCart((p) => p.filter((x) => x.key !== c.key))}
                      className="text-[10px] text-rose-600 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Nama Penerima (Simulasi)"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
          />

          <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-200">
            <span>Total Belanja</span>
            <span className="font-mono tabular-nums text-emerald-700">{formatIDR(subtotal)}</span>
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() =>
              onSimulationDone({
                title: 'Simulasi Pesanan FRESHMART Berhasil',
                referenceCode: generateSimCode('FRESH'),
                customerName: customerName || 'Pelanggan Demo',
                totalAmount: subtotal,
                details: [
                  { label: 'Jadwal Kirim', value: `${deliveryDate}, ${deliverySlot}` },
                  { label: 'Preferensi Substitusi', value: substitutionRule },
                  { label: 'Jumlah Item', value: `${cart.reduce((s, i) => s + i.qty, 0)} item` },
                ],
              })
            }
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
          >
            Checkout Pengiriman (Simulasi)
          </button>
        </aside>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
