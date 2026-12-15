import React, { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  DemoFooter,
  DemoImage,
  SimulationNoticeBar,
  formatIDR,
  generateSimCode,
  type IndustryDemoProps,
} from '../shared/DemoPrimitives';

// ============================================================================
// DEMO 01: AURA ATELIER — FASHION & CLOTHING STORE
// Editorial fashion design, standardized Manrope + Inter typography, Size/Color filters,
// Interactive Size Guide, Collections, New Arrivals, Reviews, Wishlist & Cart
// ============================================================================
interface FashionProduct {
  id: string;
  name: string;
  collection: 'New Arrivals' | 'Atelier Edit' | 'Essential Linen' | 'Evening Wear';
  price: number;
  sizes: string[];
  colors: { name: string; hex: string }[];
  fabric: string;
  image: string;
  description: string;
  rating: number;
  reviews: { author: string; sizeBought: string; rating: number; comment: string }[];
}

const FASHION_PRODUCTS: FashionProduct[] = [
  {
    id: 'AUR-01',
    name: 'Oversized French Linen Resort Shirt',
    collection: 'New Arrivals',
    price: 349000,
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { name: 'Oatmeal', hex: '#D6CFC2' },
      { name: 'Olive Sage', hex: '#6B7259' },
      { name: 'Pure White', hex: '#F8F7F4' },
    ],
    fabric: '100% Normandy French Linen 165 GSM',
    image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=700&q=80',
    description: 'Potongan santai berstruktur lembut dengan kancing kerang alami. Adem untuk iklim tropis dan mudah dipadukan dari kantor hingga akhir pekan.',
    rating: 4.9,
    reviews: [
      { author: 'Nadia Kusuma', sizeBought: 'M', rating: 5, comment: 'Bahannya jatuh dan tidak menerawang, jahitannya sangat rapi.' },
      { author: 'Raka Pratama', sizeBought: 'L', rating: 5, comment: 'Dipakai seharian di Jakarta tetap adem dan tidak mudah kusut.' },
    ],
  },
  {
    id: 'AUR-02',
    name: 'Tailored Structured Wool-Blend Blazer',
    collection: 'Atelier Edit',
    price: 699000,
    sizes: ['S', 'M', 'L'],
    colors: [
      { name: 'Midnight Charcoal', hex: '#27272A' },
      { name: 'Sand Taupe', hex: '#B8A898' },
    ],
    fabric: 'Italian Viscose Wool Blend · Cupro Lining',
    image: 'https://images.unsplash.com/photo-1584273143981-41c073dfe8f8?auto=format&fit=crop&w=700&q=80',
    description: 'Siluet bahu tegas namun ringan dengan furing bernapas cupro dan saku dalam tersembunyi.',
    rating: 4.8,
    reviews: [
      { author: 'Clara Wijaya', sizeBought: 'S', rating: 5, comment: 'Cutting-nya pas di bahu, langsung terlihat formal dan elegan.' },
    ],
  },
  {
    id: 'AUR-03',
    name: 'Pleated High-Waist Wide Trousers',
    collection: 'Essential Linen',
    price: 429000,
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { name: 'Classic Black', hex: '#18181B' },
      { name: 'Mocca', hex: '#7C6354' },
      { name: 'Oatmeal', hex: '#D6CFC2' },
    ],
    fabric: 'Tencel Twill Breathable Weave',
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=700&q=80',
    description: 'Celana kulot berlipit ganda yang memperpanjang siluet kaki dengan pinggang belakang elastis tersembunyi.',
    rating: 4.9,
    reviews: [
      { author: 'Sinta Dewi', sizeBought: 'M', rating: 5, comment: 'Sudah beli 2 warna karena sangat nyaman dipakai kerja maupun traveling.' },
    ],
  },
  {
    id: 'AUR-04',
    name: 'Bias-Cut Silk Satin Midi Dress',
    collection: 'Evening Wear',
    price: 549000,
    sizes: ['S', 'M', 'L'],
    colors: [
      { name: 'Emerald Green', hex: '#065F46' },
      { name: 'Champagne', hex: '#E6D5B8' },
      { name: 'Classic Black', hex: '#18181B' },
    ],
    fabric: 'Mulberry Silk Satin 19 Momme',
    image: 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=700&q=80',
    description: 'Gaun midi potongan bias yang mengikuti gerak tubuh secara anggun dengan tali bahu dapat disesuaikan.',
    rating: 5.0,
    reviews: [
      { author: 'Ayu Lestari', sizeBought: 'S', rating: 5, comment: 'Kilau satinnya lembut dan mewah, sangat cocok untuk gala dinner.' },
    ],
  },
  {
    id: 'AUR-05',
    name: 'Merino Fine-Knit Cardigan',
    collection: 'New Arrivals',
    price: 479000,
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { name: 'Sand Taupe', hex: '#B8A898' },
      { name: 'Midnight Charcoal', hex: '#27272A' },
    ],
    fabric: 'Extra-Fine Australian Merino Wool',
    image: 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=700&q=80',
    description: 'Rajutan halus ringan anti-gatal untuk ruang ber-AC atau layering perjalanan musim gugur.',
    rating: 4.9,
    reviews: [
      { author: 'Dina Halim', sizeBought: 'M', rating: 5, comment: 'Halus banget di kulit, tidak bikin gerah.' },
    ],
  },
  {
    id: 'AUR-06',
    name: 'Architectural Poplin Trench Coat',
    collection: 'Atelier Edit',
    price: 899000,
    sizes: ['M', 'L', 'XL'],
    colors: [
      { name: 'Oatmeal', hex: '#D6CFC2' },
      { name: 'Olive Sage', hex: '#6B7259' },
    ],
    fabric: 'Water-Repellent Cotton Gabardine',
    image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=700&q=80',
    description: 'Mantel poplin tahan gerimis dengan sabuk pinggang yang dapat dilepas dan kancing horn.',
    rating: 4.8,
    reviews: [
      { author: 'Bima Mahendra', sizeBought: 'L', rating: 5, comment: 'Finishing kelas butik internasional.' },
    ],
  },
];

export const FashionDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [section, setSection] = useState<'shop' | 'detail' | 'cart' | 'size-guide'>('shop');
  const [collectionFilter, setCollectionFilter] = useState<string>('All');
  const [sizeFilter, setSizeFilter] = useState<string>('All');
  const [colorFilter, setColorFilter] = useState<string>('All');
  const [selectedProduct, setSelectedProduct] = useState<FashionProduct>(FASHION_PRODUCTS[0]);
  const [chosenSize, setChosenSize] = useState<string>('M');
  const [chosenColor, setChosenColor] = useState<string>(FASHION_PRODUCTS[0].colors[0].name);
  const [wishlist, setWishlist] = useState<string[]>(['AUR-04']);
  const [cart, setCart] = useState<
    { key: string; product: FashionProduct; size: string; color: string; qty: number }[]
  >([]);
  const [checkoutForm, setCheckoutForm] = useState({ name: '', email: '', address: '', shipping: 'Reguler (2-3 Hari)' });

  const allColors = useMemo(() => {
    const map = new Map<string, string>();
    FASHION_PRODUCTS.forEach((p) => p.colors.forEach((c) => map.set(c.name, c.hex)));
    return Array.from(map.entries());
  }, []);

  const filteredProducts = useMemo(() => {
    return FASHION_PRODUCTS.filter((p) => {
      if (collectionFilter !== 'All' && p.collection !== collectionFilter) return false;
      if (sizeFilter !== 'All' && !p.sizes.includes(sizeFilter)) return false;
      if (colorFilter !== 'All' && !p.colors.some((c) => c.name === colorFilter)) return false;
      return true;
    });
  }, [collectionFilter, sizeFilter, colorFilter]);

  const openDetail = (p: FashionProduct) => {
    setSelectedProduct(p);
    setChosenSize(p.sizes[0]);
    setChosenColor(p.colors[0].name);
    setSection('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleWishlist = (id: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(id);
      onNotify(exists ? 'Dihapus dari Wishlist AURA Atelier.' : 'Disimpan ke Wishlist Anda.');
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const addToCart = (product: FashionProduct, size: string, color: string) => {
    const key = `${product.id}-${size}-${color}`;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { key, product, size, color, qty: 1 }];
    });
    onNotify(`${product.name} (${size}, ${color}) masuk ke tas belanja.`);
  };

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.product.price * i.qty, 0);
  const shippingCost = checkoutForm.shipping.includes('Ekspres') ? 35000 : subtotal >= 750000 ? 0 : 20000;

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutForm.name.trim()) {
      onNotify('Masukkan nama penerima simulasi terlebih dahulu.');
      return;
    }
    onSimulationDone({
      title: 'Simulasi Pesanan AURA Atelier Berhasil Dicatat',
      referenceCode: generateSimCode('AURA'),
      customerName: checkoutForm.name,
      totalAmount: subtotal + shippingCost,
      details: [
        { label: 'Jumlah Busana', value: `${cartCount} potong` },
        { label: 'Pengiriman', value: checkoutForm.shipping },
        { label: 'Alamat Simulasi', value: checkoutForm.address || 'Jakarta Selatan' },
      ],
      note: 'Pembayaran tidak diproses karena ini adalah simulasi toko fashion.',
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900" style={{ fontFamily: "var(--font-body)" }}>
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Editorial Top Bar */}
      <header className="bg-[#FAF8F5]/95 backdrop-blur border-b border-stone-200 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setSection('shop')}
            className="text-xl sm:text-2xl tracking-[0.18em] font-semibold text-stone-900 uppercase cursor-pointer whitespace-nowrap"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            AURA ATELIER
          </button>

          <nav className="hidden md:flex items-center gap-7 text-xs uppercase tracking-widest text-stone-600">
            {(['All', 'New Arrivals', 'Atelier Edit', 'Essential Linen', 'Evening Wear'] as const).map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => {
                  setCollectionFilter(col);
                  setSection('shop');
                }}
                className={`cursor-pointer transition-colors whitespace-nowrap ${
                  section === 'shop' && collectionFilter === col
                    ? 'text-stone-950 font-semibold border-b border-stone-950 pb-0.5'
                    : 'hover:text-stone-950'
                }`}
              >
                {col === 'All' ? 'Koleksi' : col}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSection('size-guide')}
              className={`cursor-pointer transition-colors whitespace-nowrap ${
                section === 'size-guide' ? 'text-stone-950 font-semibold border-b border-stone-950 pb-0.5' : 'hover:text-stone-950'
              }`}
            >
              Size Guide
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSection('size-guide')}
              className="md:hidden text-xs text-stone-700 underline cursor-pointer"
            >
              Size Guide
            </button>
            <span className="text-xs text-stone-600 hidden sm:inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-base">favorite</span>
              <span className="font-mono tabular-nums">{wishlist.length}</span>
            </span>
            <button
              type="button"
              onClick={() => setSection('cart')}
              className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs tracking-wider uppercase font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Tas ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* VIEW: SIZE GUIDE */}
      {section === 'size-guide' && (
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-stone-500">Panduan Ukuran Resmi</p>
              <h1 className="text-3xl font-semibold mt-1" style={{ fontFamily: "var(--font-heading)" }}>
                Atelier Measurement Guide
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setSection('shop')}
              className="px-4 py-2 border border-stone-300 text-xs font-medium hover:bg-stone-100 cursor-pointer"
            >
              Kembali ke Koleksi
            </button>
          </div>
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-100 text-stone-700 uppercase tracking-wider">
                <tr>
                  <th className="p-4">Ukuran</th>
                  <th className="p-4">Lingkar Dada (cm)</th>
                  <th className="p-4">Lingkar Pinggang (cm)</th>
                  <th className="p-4">Lebar Bahu (cm)</th>
                  <th className="p-4">Rekomendasi Tinggi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 font-mono tabular-nums">
                <tr><td className="p-4 font-sans font-semibold">S</td><td className="p-4">86 – 92</td><td className="p-4">68 – 74</td><td className="p-4">42</td><td className="p-4 font-sans">155 – 165 cm</td></tr>
                <tr><td className="p-4 font-sans font-semibold">M</td><td className="p-4">93 – 99</td><td className="p-4">75 – 81</td><td className="p-4">44</td><td className="p-4 font-sans">163 – 173 cm</td></tr>
                <tr><td className="p-4 font-sans font-semibold">L</td><td className="p-4">100 – 106</td><td className="p-4">82 – 88</td><td className="p-4">46</td><td className="p-4 font-sans">170 – 180 cm</td></tr>
                <tr><td className="p-4 font-sans font-semibold">XL</td><td className="p-4">107 – 114</td><td className="p-4">89 – 96</td><td className="p-4">48</td><td className="p-4 font-sans">175 – 186 cm</td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            Tips Fit: Untuk potongan <em>Oversized Linen</em>, pilih ukuran normal Anda untuk siluet santai atau turun 1 ukuran untuk tampilan lebih pas di badan. Garansi penukaran ukuran berlaku 7 hari.
          </p>
        </main>
      )}

      {/* VIEW: PRODUCT DETAIL */}
      {section === 'detail' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
          <button
            type="button"
            onClick={() => setSection('shop')}
            className="text-xs uppercase tracking-widest text-stone-600 hover:text-stone-950 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Kembali ke Katalog</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6 aspect-[3/4] bg-stone-200 overflow-hidden">
              <DemoImage
                src={selectedProduct.image}
                alt={selectedProduct.name}
                accentColor="#44403C"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-2 border-b border-stone-200 pb-6">
                <div className="text-xs uppercase tracking-widest text-stone-500">
                  {selectedProduct.collection} · Rating {selectedProduct.rating}/5.0
                </div>
                <h1 className="text-3xl font-semibold text-stone-950" style={{ fontFamily: "var(--font-heading)" }}>
                  {selectedProduct.name}
                </h1>
                <div className="text-xl font-mono tabular-nums font-medium text-stone-900">
                  {formatIDR(selectedProduct.price)}
                </div>
                <p className="text-sm text-stone-600 leading-relaxed pt-2">{selectedProduct.description}</p>
                <p className="text-xs text-stone-500">Material: {selectedProduct.fabric}</p>
              </div>

              {/* Color Swatches */}
              <div className="space-y-2">
                <span className="text-xs uppercase tracking-widest text-stone-600 block">
                  Warna: <strong className="text-stone-950">{chosenColor}</strong>
                </span>
                <div className="flex items-center gap-3">
                  {selectedProduct.colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setChosenColor(c.name)}
                      className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                        chosenColor === c.name ? 'border-stone-950 scale-110' : 'border-stone-300'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>

              {/* Size Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="uppercase tracking-widest text-stone-600">Pilih Ukuran</span>
                  <button
                    type="button"
                    onClick={() => setSection('size-guide')}
                    className="underline text-stone-700 hover:text-stone-950 cursor-pointer"
                  >
                    Lihat Size Guide
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {selectedProduct.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setChosenSize(sz)}
                      className={`py-3 border text-xs font-semibold transition-colors cursor-pointer ${
                        chosenSize === sz
                          ? 'bg-stone-950 text-white border-stone-950'
                          : 'bg-white border-stone-300 text-stone-800 hover:border-stone-900'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => addToCart(selectedProduct, chosenSize, chosenColor)}
                  className="flex-1 py-3.5 bg-stone-950 hover:bg-stone-800 text-white text-xs uppercase tracking-widest font-semibold cursor-pointer"
                >
                  Tambah ke Tas Belanja
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(selectedProduct.id)}
                  className={`px-4 py-3.5 border text-xs uppercase tracking-wider font-medium cursor-pointer ${
                    wishlist.includes(selectedProduct.id)
                      ? 'border-rose-700 text-rose-700 bg-rose-50'
                      : 'border-stone-300 text-stone-800 bg-white'
                  }`}
                >
                  {wishlist.includes(selectedProduct.id) ? 'Tersimpan' : 'Wishlist'}
                </button>
              </div>

              {/* Customer Reviews */}
              <div className="pt-6 border-t border-stone-200 space-y-4">
                <h3 className="text-xs uppercase tracking-widest font-semibold text-stone-900">
                  Ulasan Pembeli Terverifikasi ({selectedProduct.reviews.length})
                </h3>
                <div className="space-y-3">
                  {selectedProduct.reviews.map((rev, idx) => (
                    <div key={idx} className="bg-white border border-stone-200 p-4 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <strong>{rev.author}</strong>
                        <span className="text-stone-500">Ukuran {rev.sizeBought} · {rev.rating}.0/5</span>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* VIEW: CART & CHECKOUT SIMULATION */}
      {section === 'cart' && (
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-2xl sm:text-3xl font-semibold" style={{ fontFamily: "var(--font-heading)" }}>
              Tas Belanja &amp; Simulasi Checkout
            </h1>
            <button
              type="button"
              onClick={() => setSection('shop')}
              className="text-xs underline text-stone-700 cursor-pointer"
            >
              Lanjut Belanja
            </button>
          </div>

          {cart.length === 0 ? (
            <div className="bg-white border border-stone-200 p-12 text-center space-y-4">
              <p className="text-sm text-stone-600">Tas belanja Anda masih kosong.</p>
              <button
                type="button"
                onClick={() => setSection('shop')}
                className="px-6 py-3 bg-stone-950 text-white text-xs uppercase tracking-widest cursor-pointer"
              >
                Jelajahi Koleksi
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-4">
                {cart.map((item) => (
                  <div key={item.key} className="bg-white border border-stone-200 p-4 flex gap-4">
                    <div className="w-20 h-24 shrink-0 overflow-hidden bg-stone-100">
                      <DemoImage src={item.product.image} alt={item.product.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between">
                      <div className="flex justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold">{item.product.name}</h4>
                          <p className="text-xs text-stone-500">Ukuran {item.size} · Warna {item.color}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCart((p) => p.filter((x) => x.key !== item.key))}
                          className="text-xs text-stone-400 hover:text-stone-900 cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <div className="inline-flex items-center border border-stone-300 text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              setCart((p) =>
                                p
                                  .map((x) => (x.key === item.key ? { ...x, qty: x.qty - 1 } : x))
                                  .filter((x) => x.qty > 0)
                              )
                            }
                            className="px-2.5 py-1 hover:bg-stone-100 cursor-pointer"
                          >
                            -
                          </button>
                          <span className="px-3 py-1 font-mono tabular-nums">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((p) => p.map((x) => (x.key === item.key ? { ...x, qty: x.qty + 1 } : x)))
                            }
                            className="px-2.5 py-1 hover:bg-stone-100 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums">
                          {formatIDR(item.product.price * item.qty)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCheckout} className="lg:col-span-5 bg-white border border-stone-200 p-6 space-y-4">
                <h3 className="text-xs uppercase tracking-widest font-semibold border-b border-stone-200 pb-3">
                  Detail Pengiriman (Simulasi)
                </h3>
                <input
                  type="text"
                  required
                  placeholder="Nama Lengkap Penerima"
                  value={checkoutForm.name}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-stone-300 text-xs focus:outline-none focus:border-stone-900"
                />
                <input
                  type="email"
                  placeholder="Email (untuk simulasi resi)"
                  value={checkoutForm.email}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-stone-300 text-xs focus:outline-none focus:border-stone-900"
                />
                <input
                  type="text"
                  placeholder="Alamat Pengiriman"
                  value={checkoutForm.address}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, address: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-stone-300 text-xs focus:outline-none focus:border-stone-900"
                />
                <select
                  value={checkoutForm.shipping}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, shipping: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-stone-300 text-xs bg-white focus:outline-none focus:border-stone-900"
                >
                  <option>Reguler (2-3 Hari) — Gratis min. Rp 750rb</option>
                  <option>Ekspres Same-Day (+Rp 35.000)</option>
                </select>
                <div className="pt-3 border-t border-stone-200 space-y-1.5 text-xs">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatIDR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>Ongkir</span>
                    <span className="font-mono tabular-nums">{shippingCost === 0 ? 'Gratis' : formatIDR(shippingCost)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-2 border-t border-stone-100">
                    <span>Total Simulasi</span>
                    <span className="font-mono tabular-nums">{formatIDR(subtotal + shippingCost)}</span>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 bg-stone-950 hover:bg-stone-800 text-white text-xs uppercase tracking-widest font-semibold cursor-pointer"
                >
                  Konfirmasi Pesanan (Simulasi)
                </button>
              </form>
            </div>
          )}
        </main>
      )}

      {/* VIEW: EDITORIAL SHOP HOMEPAGE */}
      {section === 'shop' && (
        <>
          {/* Editorial Split Hero */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-center space-y-5 py-4">
                <p className="text-xs uppercase tracking-[0.2em] text-stone-500">
                  Autumn / Resort Lookbook 2026
                </p>
                <h1
                  className="text-4xl sm:text-5xl font-semibold text-stone-950 leading-[1.12]"
                  style={{ fontFamily: "var(--font-heading)", textWrap: 'balance' }}
                >
                  Siluet Tenang untuk Setiap Langkah Harian
                </h1>
                <p className="text-sm text-stone-600 leading-relaxed max-w-md">
                  Busana berbahan French linen, tencel twill, dan mulberry silk dengan potongan abadi yang dirancang di studio kami.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCollectionFilter('New Arrivals');
                      document.getElementById('aura-catalog')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-6 py-3 bg-stone-950 hover:bg-stone-800 text-white text-xs uppercase tracking-widest font-semibold cursor-pointer"
                  >
                    Lihat New Arrivals
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('size-guide')}
                    className="px-5 py-3 border border-stone-300 hover:border-stone-900 text-stone-900 text-xs uppercase tracking-widest cursor-pointer"
                  >
                    Size Guide
                  </button>
                </div>
              </div>
              <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[420px] bg-stone-200 overflow-hidden">
                <DemoImage
                  src={config.heroImage}
                  alt="AURA Atelier Editorial Lookbook"
                  accentColor="#292524"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </section>

          {/* Filter Strip: Collection, Size, Color */}
          <section id="aura-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-8">
            <div className="bg-white border border-stone-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Size Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase tracking-widest text-stone-500 mr-1">Ukuran:</span>
                {['All', 'S', 'M', 'L', 'XL'].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSizeFilter(sz)}
                    className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                      sizeFilter === sz
                        ? 'bg-stone-950 text-white border-stone-950'
                        : 'bg-white border-stone-300 text-stone-700 hover:border-stone-900'
                    }`}
                  >
                    {sz === 'All' ? 'Semua' : sz}
                  </button>
                ))}
              </div>

              {/* Color Swatch Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase tracking-widest text-stone-500 mr-1">Warna:</span>
                <button
                  type="button"
                  onClick={() => setColorFilter('All')}
                  className={`px-2.5 py-1 text-xs border cursor-pointer ${
                    colorFilter === 'All'
                      ? 'bg-stone-950 text-white border-stone-950'
                      : 'border-stone-300 text-stone-700'
                  }`}
                >
                  Semua
                </button>
                {allColors.map(([name, hex]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setColorFilter(name)}
                    title={name}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                      colorFilter === name ? 'border-stone-950 scale-115' : 'border-stone-300'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {/* Product Editorial Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredProducts.map((p) => {
                const isWish = wishlist.includes(p.id);
                return (
                  <article key={p.id} className="group flex flex-col">
                    <div className="aspect-[3/4] bg-stone-200 overflow-hidden relative">
                      <button
                        type="button"
                        onClick={() => openDetail(p)}
                        className="w-full h-full block cursor-pointer"
                      >
                        <DemoImage
                          src={p.image}
                          alt={p.name}
                          accentColor="#44403C"
                          className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(p.id)}
                        aria-label="Simpan ke wishlist"
                        className="absolute top-3 right-3 w-9 h-9 bg-white/90 hover:bg-white flex items-center justify-center text-stone-900 cursor-pointer"
                      >
                        <span className={`material-symbols-outlined text-lg ${isWish ? 'text-rose-700' : 'text-stone-700'}`}>
                          {isWish ? 'favorite' : 'favorite_border'}
                        </span>
                      </button>
                    </div>

                    <div className="pt-4 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-stone-500 uppercase tracking-wider">
                          <span>{p.collection}</span>
                          <span>{p.rating} ★</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openDetail(p)}
                          className="text-left text-base font-medium text-stone-950 hover:underline cursor-pointer"
                        >
                          {p.name}
                        </button>
                        <div className="text-sm font-mono tabular-nums text-stone-800">
                          {formatIDR(p.price)}
                        </div>
                        <div className="flex items-center gap-1.5 pt-1">
                          {p.colors.map((c) => (
                            <span
                              key={c.name}
                              title={c.name}
                              className="w-3.5 h-3.5 rounded-full border border-stone-300"
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                          <span className="text-[11px] text-stone-500 ml-1">
                            {p.sizes.join(' / ')}
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => openDetail(p)}
                          className="flex-1 py-2.5 border border-stone-900 text-stone-900 hover:bg-stone-900 hover:text-white text-xs uppercase tracking-wider font-medium transition-colors cursor-pointer"
                        >
                          Pilih Varian
                        </button>
                        <button
                          type="button"
                          onClick={() => addToCart(p, p.sizes[0], p.colors[0].name)}
                          className="px-3.5 py-2.5 bg-stone-900 text-white hover:bg-stone-700 text-xs font-medium cursor-pointer"
                        >
                          + Tas
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

// ============================================================================
// DEMO 02: STRIDE LAB — SHOES & FOOTWEAR STORE
// Athletic condensed display, EU Size Filter + Live Stock per EU Size,
// Running/Casual/Formal filter, Side-by-Side Comparison Matrix, EU-CM Guide
// ============================================================================
interface ShoeProduct {
  id: string;
  name: string;
  category: 'Running' | 'Casual' | 'Formal';
  price: number;
  weightGrams: number;
  heelDropMm: number;
  cushionScore: string;
  surface: string;
  colors: string[];
  stockBySize: Record<number, number>;
  image: string;
  description: string;
}

const SHOE_PRODUCTS: ShoeProduct[] = [
  {
    id: 'STR-01',
    name: 'AeroGlide Carbon Runner Pro',
    category: 'Running',
    price: 1299000,
    weightGrams: 218,
    heelDropMm: 8,
    cushionScore: 'Max Energy Return (PEBA)',
    surface: 'Asphalt / Race Day',
    colors: ['Crimson Volt', 'Obsidian Black'],
    stockBySize: { 39: 0, 40: 4, 41: 7, 42: 5, 43: 3, 44: 2, 45: 0 },
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=80',
    description: 'Pelat karbon penuh dengan busa nitrogen PEBA untuk kecepatan tempo hingga maraton.',
  },
  {
    id: 'STR-02',
    name: 'Monochrome Urban Court 88',
    category: 'Casual',
    price: 899000,
    weightGrams: 310,
    heelDropMm: 6,
    cushionScore: 'OrthoLite Daily Foam',
    surface: 'Urban Street / Indoor',
    colors: ['Triple White', 'Vintage Chalk', 'Slate Navy'],
    stockBySize: { 39: 5, 40: 8, 41: 6, 42: 4, 43: 2, 44: 1, 45: 0 },
    image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=700&q=80',
    description: 'Sneaker kulit Nappa premium berprofil rendah yang nyaman untuk berdiri dan berjalan sepanjang hari.',
  },
  {
    id: 'STR-03',
    name: 'Milano Full-Grain Derby Oxford',
    category: 'Formal',
    price: 1550000,
    weightGrams: 365,
    heelDropMm: 12,
    cushionScore: 'Gel Arch-Support Insole',
    surface: 'Executive Office / Formal',
    colors: ['Espresso Brown', 'Jet Black'],
    stockBySize: { 39: 2, 40: 5, 41: 6, 42: 6, 43: 3, 44: 2, 45: 1 },
    image: 'https://images.unsplash.com/photo-1614252369475-531eba835eb1?auto=format&fit=crop&w=700&q=80',
    description: 'Konstruksi Blake-stitched kulit sapi asli dengan bantalan tumit tersembunyi bebas lecet.',
  },
  {
    id: 'STR-04',
    name: 'Velocity Knit Daily Trainer',
    category: 'Running',
    price: 949000,
    weightGrams: 242,
    heelDropMm: 10,
    cushionScore: 'Dual-Density Soft Cushion',
    surface: 'Road / Treadmill',
    colors: ['Storm Grey', 'Cobalt Blue'],
    stockBySize: { 39: 3, 40: 6, 41: 9, 42: 8, 43: 5, 44: 0, 45: 2 },
    image: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=700&q=80',
    description: 'Upper rajut 360° breathable untuk latihan lari harian jarak 5K sampai 21K.',
  },
];

const EU_SIZES = [39, 40, 41, 42, 43, 44, 45];

export const ShoesDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [catFilter, setCatFilter] = useState<'All' | 'Running' | 'Casual' | 'Formal'>('All');
  const [euFilter, setEuFilter] = useState<number | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>(['STR-01', 'STR-04']);
  const [showCompare, setShowCompare] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, number>>({
    'STR-01': 42,
    'STR-02': 41,
    'STR-03': 42,
    'STR-04': 41,
  });
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({
    'STR-01': 'Crimson Volt',
    'STR-02': 'Triple White',
    'STR-03': 'Espresso Brown',
    'STR-04': 'Storm Grey',
  });
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [cart, setCart] = useState<{ key: string; shoe: ShoeProduct; size: number; color: string; qty: number }[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [buyerName, setBuyerName] = useState('');

  const filteredShoes = useMemo(() => {
    return SHOE_PRODUCTS.filter((s) => {
      if (catFilter !== 'All' && s.category !== catFilter) return false;
      if (euFilter !== null && (s.stockBySize[euFilter] || 0) <= 0) return false;
      return true;
    });
  }, [catFilter, euFilter]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        onNotify('Maksimal 3 sepatu dapat dibandingkan sekaligus.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const addToCart = (shoe: ShoeProduct) => {
    const size = selectedSizes[shoe.id] || 42;
    const stock = shoe.stockBySize[size] || 0;
    if (stock <= 0) {
      onNotify(`Stok ukuran EU ${size} sedang habis. Pilih ukuran lain yang tersedia.`);
      return;
    }
    const color = selectedColors[shoe.id] || shoe.colors[0];
    const key = `${shoe.id}-${size}-${color}`;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { key, shoe, size, color, qty: 1 }];
    });
    onNotify(`${shoe.name} (EU ${size}, ${color}) ditambahkan ke keranjang.`);
  };

  const totalAmount = cart.reduce((sum, i) => sum + i.shoe.price * i.qty, 0);
  const compareItems = SHOE_PRODUCTS.filter((s) => compareIds.includes(s.id));

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Athletic Header */}
      <header className="bg-zinc-950 text-white border-b border-zinc-800 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="text-2xl font-bold tracking-wider uppercase" style={{ fontFamily: "var(--font-heading)" }}>
            STRIDE <span className="text-sky-400">LAB</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            {(['All', 'Running', 'Casual', 'Formal'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCatFilter(c);
                  setShowCheckout(false);
                }}
                className={`cursor-pointer ${catFilter === c && !showCheckout ? 'text-sky-400' : 'hover:text-white'}`}
              >
                {c === 'All' ? 'Semua Sepatu' : c}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowGuide((g) => !g)}
              className="hover:text-white cursor-pointer"
            >
              EU Size Guide
            </button>
          </nav>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Bandingkan ({compareIds.length})
            </button>
            <button
              type="button"
              onClick={() => setShowCheckout((v) => !v)}
              className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Cart ({cart.reduce((s, i) => s + i.qty, 0)})
            </button>
          </div>
        </div>
      </header>

      {/* Athletic Hero */}
      <section className="bg-zinc-950 text-white border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
              Biomechanic Footwear Engineering
            </div>
            <h1
              className="text-4xl sm:text-5xl font-bold uppercase tracking-tight leading-none"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              Presisi Ukuran EU &amp; Performa Setiap Langkah
            </h1>
            <p className="text-sm text-zinc-300 max-w-lg leading-relaxed">
              Cek stok real-time berdasarkan ukuran EU Anda, bandingkan spesifikasi bobot &amp; heel-drop antar sepatu, lalu selesaikan simulasi checkout.
            </p>
            {/* Quick EU Size Availability Filter */}
            <div className="pt-2 space-y-2">
              <span className="text-xs text-zinc-400 block">Filter Cepat Ukuran EU Ready Stock:</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setEuFilter(null)}
                  className={`px-3 py-1.5 rounded text-xs font-mono font-bold cursor-pointer ${
                    euFilter === null ? 'bg-sky-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  ALL EU
                </button>
                {EU_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setEuFilter(euFilter === sz ? null : sz)}
                    className={`px-3 py-1.5 rounded text-xs font-mono font-bold cursor-pointer ${
                      euFilter === sz ? 'bg-sky-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    EU {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="lg:col-span-6 aspect-[16/10] rounded-xl overflow-hidden bg-zinc-900">
            <DemoImage src={config.heroImage} alt="STRIDE Lab Hero" accentColor="#0284C7" className="w-full h-full object-cover" />
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Inline EU Size Guide Panel */}
        {showGuide && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Panduan Konversi Ukuran Sepatu (EU · US · Panjang Kaki CM)</h3>
              <button type="button" onClick={() => setShowGuide(false)} className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer">
                Tutup
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead className="bg-zinc-100 text-zinc-700">
                  <tr>
                    <th className="p-2.5">EU</th>
                    {EU_SIZES.map((s) => <th key={s} className="p-2.5">{s}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  <tr>
                    <td className="p-2.5 font-sans font-semibold">US Men</td>
                    <td className="p-2.5">6.5</td><td className="p-2.5">7</td><td className="p-2.5">8</td><td className="p-2.5">8.5</td><td className="p-2.5">9.5</td><td className="p-2.5">10</td><td className="p-2.5">11</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-sans font-semibold">Panjang (cm)</td>
                    <td className="p-2.5">24.5</td><td className="p-2.5">25.0</td><td className="p-2.5">26.0</td><td className="p-2.5">26.5</td><td className="p-2.5">27.5</td><td className="p-2.5">28.0</td><td className="p-2.5">29.0</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Inline Product Comparison Panel */}
        {showCompare && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Perbandingan Spesifikasi Sepatu ({compareItems.length}/3)</h3>
              <button type="button" onClick={() => setShowCompare(false)} className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer">
                Tutup
              </button>
            </div>
            {compareItems.length === 0 ? (
              <p className="text-xs text-zinc-500">Centang "Bandingkan" pada kartu sepatu untuk melihat tabel perbandingan.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-zinc-100">
                    <tr>
                      <th className="p-3">Parameter</th>
                      {compareItems.map((c) => <th key={c.id} className="p-3 font-bold">{c.name}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    <tr><td className="p-3 font-semibold text-zinc-600">Kategori</td>{compareItems.map((c) => <td key={c.id} className="p-3">{c.category}</td>)}</tr>
                    <tr><td className="p-3 font-semibold text-zinc-600">Harga</td>{compareItems.map((c) => <td key={c.id} className="p-3 font-mono tabular-nums font-bold">{formatIDR(c.price)}</td>)}</tr>
                    <tr><td className="p-3 font-semibold text-zinc-600">Bobot</td>{compareItems.map((c) => <td key={c.id} className="p-3 font-mono tabular-nums">{c.weightGrams} gram</td>)}</tr>
                    <tr><td className="p-3 font-semibold text-zinc-600">Heel Drop</td>{compareItems.map((c) => <td key={c.id} className="p-3 font-mono tabular-nums">{c.heelDropMm} mm</td>)}</tr>
                    <tr><td className="p-3 font-semibold text-zinc-600">Bantalan</td>{compareItems.map((c) => <td key={c.id} className="p-3">{c.cushionScore}</td>)}</tr>
                    <tr><td className="p-3 font-semibold text-zinc-600">Permukaan Ideal</td>{compareItems.map((c) => <td key={c.id} className="p-3">{c.surface}</td>)}</tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Inline Cart & Checkout Section */}
        {showCheckout && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h2 className="font-bold text-lg">Keranjang &amp; Simulasi Checkout STRIDE Lab</h2>
              <button type="button" onClick={() => setShowCheckout(false)} className="text-xs text-sky-600 font-semibold cursor-pointer">
                Kembali ke Katalog
              </button>
            </div>
            {cart.length === 0 ? (
              <p className="text-xs text-zinc-500">Belum ada sepatu di keranjang Anda.</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  {cart.map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-4 p-3 border border-zinc-200 rounded-lg text-xs">
                      <div>
                        <div className="font-bold text-sm">{item.shoe.name}</div>
                        <div className="text-zinc-500">EU {item.size} · {item.color} · Qty {item.qty}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold tabular-nums">{formatIDR(item.shoe.price * item.qty)}</span>
                        <button
                          type="button"
                          onClick={() => setCart((p) => p.filter((x) => x.key !== item.key))}
                          className="text-rose-600 hover:underline cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="lg:col-span-5 bg-zinc-50 p-5 rounded-xl border border-zinc-200 space-y-3">
                  <input
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Nama Lengkap Pembeli (Simulasi)"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 bg-white text-xs"
                  />
                  <div className="flex justify-between text-sm font-bold pt-2 border-t border-zinc-200">
                    <span>Total Simulasi</span>
                    <span className="font-mono tabular-nums text-sky-700">{formatIDR(totalAmount)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSimulationDone({
                        title: 'Simulasi Checkout STRIDE Lab Selesai',
                        referenceCode: generateSimCode('STRIDE'),
                        customerName: buyerName || 'Pelanggan Demo',
                        totalAmount,
                        details: cart.map((c) => ({
                          label: `${c.qty}x ${c.shoe.name}`,
                          value: `EU ${c.size} · ${c.color}`,
                        })),
                      })
                    }
                    className="w-full py-3 rounded-lg bg-zinc-950 hover:bg-sky-600 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Selesaikan Checkout (Simulasi)
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footwear Catalog Cards with Live Stock-Per-Size Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredShoes.map((shoe) => {
            const activeSize = selectedSizes[shoe.id] || 42;
            const activeColor = selectedColors[shoe.id] || shoe.colors[0];
            const sizeStock = shoe.stockBySize[activeSize] ?? 0;
            const isCompared = compareIds.includes(shoe.id);
            const isWished = wishlist.includes(shoe.id);

            return (
              <article key={shoe.id} className="bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col">
                <div className="aspect-[16/10] bg-zinc-100 relative overflow-hidden">
                  <DemoImage src={shoe.image} alt={shoe.name} accentColor="#0284C7" className="w-full h-full object-cover" />
                  <div className="absolute top-3 right-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWishlist((p) => (p.includes(shoe.id) ? p.filter((x) => x !== shoe.id) : [...p, shoe.id]));
                        onNotify(isWished ? 'Dihapus dari wishlist.' : 'Sepatu disimpan ke wishlist.');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white/95 text-xs font-semibold text-zinc-900 cursor-pointer"
                    >
                      {isWished ? '♥ Tersimpan' : '♡ Wishlist'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(shoe.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        isCompared ? 'bg-sky-500 text-zinc-950' : 'bg-zinc-950/85 text-white'
                      }`}
                    >
                      {isCompared ? '✓ Dibandingkan' : '+ Bandingkan'}
                    </button>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span className="font-semibold uppercase tracking-wider text-sky-700">{shoe.category}</span>
                      <span className="font-mono tabular-nums">{shoe.weightGrams}g · {shoe.heelDropMm}mm drop</span>
                    </div>
                    <h3 className="text-lg font-bold text-zinc-950">{shoe.name}</h3>
                    <div className="text-base font-mono font-bold tabular-nums text-zinc-900">
                      {formatIDR(shoe.price)}
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">{shoe.description}</p>

                    {/* Colorway picker */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-zinc-500 mr-1">Warna:</span>
                      {shoe.colors.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setSelectedColors((p) => ({ ...p, [shoe.id]: col }))}
                          className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${
                            activeColor === col
                              ? 'bg-zinc-950 text-white border-zinc-950'
                              : 'border-zinc-300 text-zinc-700'
                          }`}
                        >
                          {col}
                        </button>
                      ))}
                    </div>

                    {/* EU Size + Stock per Size Matrix */}
                    <div className="pt-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-500">Pilih Ukuran EU:</span>
                        <span className={`font-semibold ${sizeStock > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {sizeStock > 0 ? `Tersedia ${sizeStock} pasang (EU ${activeSize})` : `EU ${activeSize} Habis`}
                        </span>
                      </div>
                      <div className="grid grid-cols-7 gap-1.5">
                        {EU_SIZES.map((sz) => {
                          const qty = shoe.stockBySize[sz] || 0;
                          const isSelected = activeSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setSelectedSizes((p) => ({ ...p, [shoe.id]: sz }))}
                              className={`py-1.5 rounded text-xs font-mono font-semibold border cursor-pointer transition-colors ${
                                qty === 0
                                  ? 'bg-zinc-100 text-zinc-400 border-zinc-200 line-through'
                                  : isSelected
                                  ? 'bg-sky-600 text-white border-sky-600'
                                  : 'bg-white text-zinc-800 border-zinc-300 hover:border-zinc-900'
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => addToCart(shoe)}
                    disabled={sizeStock === 0}
                    className="w-full py-3 rounded-xl bg-zinc-950 hover:bg-sky-600 disabled:bg-zinc-300 disabled:cursor-not-allowed text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {sizeStock > 0 ? `Tambah EU ${activeSize} ke Keranjang` : `Stok EU ${activeSize} Habis`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
