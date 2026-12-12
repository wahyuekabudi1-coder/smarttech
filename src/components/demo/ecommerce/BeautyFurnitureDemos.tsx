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
// DEMO 05: LUMINA BOTANICA — BEAUTY & SKINCARE STORE
// Soft botanical palette, filter by skin concern, Ingredient transparency,
// Interactive Skin Recommendation Finder, Routine Bundles, Reviews, Wishlist & Cart
// ============================================================================
interface SkincareProduct {
  id: string;
  name: string;
  step: 'Cleanser' | 'Serum' | 'Moisturizer' | 'Sunscreen';
  concerns: ('Skin Barrier' | 'Kusam & Noda' | 'Jerawat & Pori' | 'Kulit Sensitif')[];
  price: number;
  volume: string;
  keyIngredients: { name: string; pct: string; benefit: string }[];
  rating: number;
  reviewSample: { user: string; skinType: string; text: string };
  image: string;
}

const SKINCARE_PRODUCTS: SkincareProduct[] = [
  {
    id: 'LUM-01',
    name: 'Gentle Calming Oat Foaming Cleanser',
    step: 'Cleanser',
    concerns: ['Kulit Sensitif', 'Skin Barrier'],
    price: 135000,
    volume: '100 ml · pH 5.5',
    keyIngredients: [
      { name: 'Colloidal Oatmeal', pct: '2.0%', benefit: 'Meredakan kemerahan dan menjaga kelembapan alami' },
      { name: 'Panthenol (B5)', pct: '1.5%', benefit: 'Menenangkan kulit reaktif tanpa rasa ketarik' },
    ],
    rating: 4.9,
    reviewSample: { user: 'Mila H.', skinType: 'Kulit Sensitif', text: 'Satu-satunya sabun wajah yang tidak bikin kulit kering setelah dibilas.' },
    image: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'LUM-02',
    name: '10% Niacinamide + Zinc Glowing Serum',
    step: 'Serum',
    concerns: ['Kusam & Noda', 'Jerawat & Pori'],
    price: 175000,
    volume: '30 ml · BPOM NA182501',
    keyIngredients: [
      { name: 'Niacinamide', pct: '10.0%', benefit: 'Menyamarkan noda bekas jerawat dan meratakan warna kulit' },
      { name: 'Zinc PCA', pct: '1.0%', benefit: 'Mengontrol minyak berlebih dan mengecilkan tampilan pori' },
    ],
    rating: 4.9,
    reviewSample: { user: 'Tania R.', skinType: 'Kombinasi Berminyak', text: 'Bekas jerawat memudar dalam 3 minggu dan minyak di T-zone jauh berkurang.' },
    image: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'LUM-03',
    name: 'Barrier Defense 5X Ceramide Gel Cream',
    step: 'Moisturizer',
    concerns: ['Skin Barrier', 'Kulit Sensitif'],
    price: 195000,
    volume: '50 ml · Dermatologist Tested',
    keyIngredients: [
      { name: '5X Bio-Ceramide Complex', pct: '3.0%', benefit: 'Memperkuat lapisan pelindung kulit & mengunci hidrasi 24 jam' },
      { name: 'Centella Asiatica', pct: '5.0%', benefit: 'Mempercepat pemulihan kulit iritasi' },
    ],
    rating: 5.0,
    reviewSample: { user: 'Rina W.', skinType: 'Kering Sensitif', text: 'Tekstur gel-nya cepat meresap, kulit terasa kenyal keesokan paginya.' },
    image: 'https://images.unsplash.com/photo-1608248597359-251f47c32bf1?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'LUM-04',
    name: 'Invisible Dewy Sunscreen SPF 50+ PA++++',
    step: 'Sunscreen',
    concerns: ['Kusam & Noda', 'Kulit Sensitif', 'Jerawat & Pori'],
    price: 160000,
    volume: '50 ml · Zero Whitecast',
    keyIngredients: [
      { name: 'Hybrid UV Filters', pct: 'SPF 50+', benefit: 'Perlindungan spektrum luas UVA/UVB tanpa menyumbat pori' },
      { name: 'Jeju Green Tea Extract', pct: '2.5%', benefit: 'Antioksidan pelindung dari polusi & radikal bebas' },
    ],
    rating: 4.8,
    reviewSample: { user: 'Karin P.', skinType: 'Acne-Prone', text: 'Ringan seperti pelembap, aman ditimpa makeup tanpa pilling.' },
    image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=700&q=80',
  },
];

const ROUTINE_BUNDLES = [
  {
    id: 'SKB-1',
    title: 'Paket Pemulihan Skin Barrier (3 Langkah)',
    desc: 'Oat Cleanser + 5X Ceramide Gel + Invisible Sunscreen',
    normal: 490000,
    price: 425000,
    concern: 'Skin Barrier',
  },
  {
    id: 'SKB-2',
    title: 'Paket Brightening & Pore Control (3 Langkah)',
    desc: 'Oat Cleanser + 10% Niacinamide Serum + Invisible Sunscreen',
    normal: 470000,
    price: 409000,
    concern: 'Kusam & Noda',
  },
];

export const BeautyDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [concernFilter, setConcernFilter] = useState<string>('Semua');
  const [quizSkinType, setQuizSkinType] = useState<'Kering / Sensitif' | 'Berminyak / Berjerawat' | 'Kusam / Flek'>('Kering / Sensitif');
  const [expandedInci, setExpandedInci] = useState<string | null>('LUM-03');
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [cart, setCart] = useState<{ id: string; name: string; price: number; qty: number }[]>([]);
  const [buyerName, setBuyerName] = useState('');

  const recommendedBundle = quizSkinType === 'Kering / Sensitif' ? ROUTINE_BUNDLES[0] : ROUTINE_BUNDLES[1];

  const filtered = useMemo(() => {
    if (concernFilter === 'Semua') return SKINCARE_PRODUCTS;
    return SKINCARE_PRODUCTS.filter((p) => p.concerns.includes(concernFilter as any));
  }, [concernFilter]);

  const addItem = (id: string, name: string, price: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { id, name, price, qty: 1 }];
    });
    onNotify(`${name} ditambahkan ke keranjang Lumina Botanica.`);
  };

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <div className="min-h-screen bg-[#FDF9F6] text-stone-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      <header className="bg-[#FDF9F6]/95 backdrop-blur border-b border-rose-200/70 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="text-xl sm:text-2xl font-semibold text-rose-950" style={{ fontFamily: "'Playfair Display', serif" }}>
            Lumina Botanica
          </div>
          <nav className="hidden md:flex items-center gap-6 text-xs text-stone-600 font-medium">
            <a href="#skin-finder" className="hover:text-rose-900">Skin Finder</a>
            <a href="#skin-catalog" className="hover:text-rose-900">Katalog &amp; INCI</a>
            <a href="#skin-bundles" className="hover:text-rose-900">Paket Perawatan</a>
          </nav>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-rose-900 font-medium">Wishlist ({wishlist.length})</span>
            <a
              href="#skin-cart"
              className="px-4 py-2 rounded-full bg-rose-900 hover:bg-rose-800 text-white font-semibold"
            >
              Tas ({cart.reduce((s, i) => s + i.qty, 0)})
            </a>
          </div>
        </div>
      </header>

      {/* Soft Botanical Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <p className="text-xs uppercase tracking-[0.2em] text-rose-800">Clean Clinical Botanicals · BPOM Resmi</p>
          <h1 className="text-3xl sm:text-5xl font-semibold text-rose-950 leading-tight" style={{ fontFamily: "'Playfair Display', serif" }}>
            Perawatan Kulit Transparan Berbasis Bahan Aktif Terukur
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed max-w-lg">
            Setiap formula mencantumkan persentase bahan aktif secara jujur. Temukan rutinitas ideal sesuai kondisi kulit Anda.
          </p>
        </div>
        <div className="lg:col-span-6 aspect-[16/10] rounded-3xl overflow-hidden bg-rose-100">
          <DemoImage src={config.heroImage} alt="Lumina Botanica Skincare" accentColor="#9D174D" className="w-full h-full object-cover" />
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-12">
        {/* Interactive Skin Recommendation Engine */}
        <section id="skin-finder" className="bg-white border border-rose-200/80 rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-3">
            <span className="text-xs font-semibold uppercase tracking-widest text-rose-800">Rekomendasi Personal</span>
            <h2 className="text-2xl font-semibold text-stone-950" style={{ fontFamily: "'Playfair Display', serif" }}>
              Apa Fokus Utama Kulit Anda Saat Ini?
            </h2>
            <div className="flex flex-wrap gap-2 pt-1">
              {(['Kering / Sensitif', 'Berminyak / Berjerawat', 'Kusam / Flek'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setQuizSkinType(st)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                    quizSkinType === st
                      ? 'bg-rose-900 text-white border-rose-900'
                      : 'bg-white border-rose-200 text-stone-700 hover:border-rose-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
          <div className="lg:col-span-6 bg-rose-50/70 border border-rose-200 rounded-2xl p-5 space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-rose-800 font-semibold">
              Rekomendasi untuk Kulit {quizSkinType}
            </div>
            <div className="font-bold text-base text-rose-950">{recommendedBundle.title}</div>
            <p className="text-xs text-stone-600">{recommendedBundle.desc}</p>
            <div className="flex items-center justify-between pt-2">
              <div>
                <span className="text-xs line-through text-stone-400 mr-2 font-mono">{formatIDR(recommendedBundle.normal)}</span>
                <span className="text-base font-mono font-bold text-rose-900 tabular-nums">{formatIDR(recommendedBundle.price)}</span>
              </div>
              <button
                type="button"
                onClick={() => addItem(recommendedBundle.id, recommendedBundle.title, recommendedBundle.price)}
                className="px-4 py-2 rounded-full bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
              >
                + Ambil Paket Rekomendasi
              </button>
            </div>
          </div>
        </section>

        {/* Concern Filter + Product Cards with Ingredient Inspector */}
        <section id="skin-catalog" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-semibold text-stone-950" style={{ fontFamily: "'Playfair Display', serif" }}>
              Katalog &amp; Informasi Bahan Aktif
            </h2>
            <div className="flex flex-wrap gap-2">
              {['Semua', 'Skin Barrier', 'Kusam & Noda', 'Jerawat & Pori', 'Kulit Sensitif'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setConcernFilter(c)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                    concernFilter === c
                      ? 'bg-rose-900 text-white border-rose-900'
                      : 'bg-white border-stone-200 text-stone-700'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((p) => {
              const inciOpen = expandedInci === p.id;
              return (
                <article key={p.id} className="bg-white border border-rose-100 rounded-3xl overflow-hidden flex flex-col">
                  <div className="aspect-[16/10] bg-rose-50 relative overflow-hidden">
                    <DemoImage src={p.image} alt={p.name} accentColor="#9D174D" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setWishlist((w) => (w.includes(p.id) ? w.filter((x) => x !== p.id) : [...w, p.id]));
                        onNotify('Daftar wishlist skincare diperbarui.');
                      }}
                      className="absolute top-3 right-3 px-3 py-1 rounded-full bg-white/95 text-xs font-semibold text-rose-900 cursor-pointer"
                    >
                      {wishlist.includes(p.id) ? '♥ Disimpan' : '♡ Simpan'}
                    </button>
                  </div>

                  <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-stone-500">
                        <span className="font-semibold text-rose-800">{p.step} · {p.volume}</span>
                        <span>★ {p.rating}</span>
                      </div>
                      <h3 className="font-bold text-base text-stone-950">{p.name}</h3>
                      <div className="text-xs text-stone-500">Cocok untuk: {p.concerns.join(' · ')}</div>

                      {/* Expandable Key Ingredients */}
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setExpandedInci(inciOpen ? null : p.id)}
                          className="text-xs font-semibold text-rose-800 hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <span>{inciOpen ? 'Sembunyikan' : 'Lihat'} Transparansi Bahan Aktif ({p.keyIngredients.length})</span>
                        </button>
                        {inciOpen && (
                          <div className="mt-2 space-y-1.5 bg-rose-50/60 border border-rose-100 rounded-xl p-3 text-xs">
                            {p.keyIngredients.map((ing) => (
                              <div key={ing.name}>
                                <strong className="text-rose-950">{ing.name} ({ing.pct})</strong> — <span className="text-stone-600">{ing.benefit}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Verified Review Snippet */}
                      <div className="text-[11px] bg-stone-50 rounded-xl p-3 text-stone-600 italic">
                        "{p.reviewSample.text}" — <strong className="not-italic text-stone-800">{p.reviewSample.user} ({p.reviewSample.skinType})</strong>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-rose-100 flex items-center justify-between">
                      <span className="font-mono font-bold text-base tabular-nums text-rose-950">{formatIDR(p.price)}</span>
                      <button
                        type="button"
                        onClick={() => addItem(p.id, p.name, p.price)}
                        className="px-4 py-2 rounded-full bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        + Tambah ke Tas
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Bundles & Checkout Section */}
        <section id="skin-cart" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div id="skin-bundles" className="lg:col-span-7 bg-white border border-rose-200/80 rounded-3xl p-6 space-y-4">
            <h3 className="text-lg font-semibold text-rose-950" style={{ fontFamily: "'Playfair Display', serif" }}>
              Paket Perawatan Hemat (Bundle)
            </h3>
            {ROUTINE_BUNDLES.map((b) => (
              <div key={b.id} className="p-4 rounded-2xl bg-rose-50/40 border border-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm text-rose-950">{b.title}</div>
                  <div className="text-xs text-stone-600">{b.desc}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-bold text-sm text-rose-900 tabular-nums">{formatIDR(b.price)}</span>
                  <button
                    type="button"
                    onClick={() => addItem(b.id, b.title, b.price)}
                    className="px-3.5 py-2 rounded-full bg-rose-900 text-white text-xs font-semibold cursor-pointer"
                  >
                    + Bundle
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 bg-white border border-rose-200/80 rounded-3xl p-6 space-y-4">
            <h3 className="font-bold text-base text-rose-950">Tas Belanja &amp; Checkout Simulasi</h3>
            {cart.length === 0 ? (
              <p className="text-xs text-stone-500">Tambahkan produk atau paket skincare untuk mencoba checkout simulasi.</p>
            ) : (
              <>
                <div className="space-y-2 text-xs">
                  {cart.map((c) => (
                    <div key={c.id} className="flex justify-between gap-2 border-b border-rose-100 pb-2">
                      <span>{c.qty}x {c.name}</span>
                      <span className="font-mono font-bold tabular-nums">{formatIDR(c.price * c.qty)}</span>
                    </div>
                  ))}
                </div>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Nama Pembeli (Simulasi)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-rose-200 text-xs"
                />
                <div className="flex justify-between font-bold text-sm pt-2">
                  <span>Total</span>
                  <span className="font-mono text-rose-900 tabular-nums">{formatIDR(subtotal)}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSimulationDone({
                      title: 'Simulasi Pesanan Lumina Botanica Selesai',
                      referenceCode: generateSimCode('LUM'),
                      customerName: buyerName || 'Pelanggan Demo',
                      totalAmount: subtotal,
                      details: [
                        { label: 'Profil Kulit', value: quizSkinType },
                        { label: 'Total Item', value: `${cart.reduce((s, i) => s + i.qty, 0)} produk` },
                      ],
                    })
                  }
                  className="w-full py-3 rounded-full bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Konfirmasi Pesanan (Simulasi)
                </button>
              </>
            )}
          </div>
        </section>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

// ============================================================================
// DEMO 06: KAYU LIVING — FURNITURE & HOME LIVING
// Room filter, Material filter, Wood Finishing swatches, Dimension blueprint,
// Custom Furniture Request form, City Delivery Estimator & Interior Consultation
// ============================================================================
interface FurnitureItem {
  id: string;
  name: string;
  room: 'Ruang Tamu' | 'Ruang Makan' | 'Kamar Tidur' | 'Ruang Kerja';
  material: 'Kayu Jati Solid' | 'White Oak' | 'Rotan & Linen';
  dimensions: string;
  finishes: { name: string; hex: string }[];
  price: number;
  leadTime: string;
  image: string;
}

const FURNITURE_ITEMS: FurnitureItem[] = [
  {
    id: 'KYU-01',
    name: 'Meja Makan Scandinavian Solid Teak',
    room: 'Ruang Makan',
    material: 'Kayu Jati Solid',
    dimensions: 'P 200 × L 95 × T 75 cm (Tebal Top 4 cm)',
    finishes: [
      { name: 'Natural Matte', hex: '#C29B6C' },
      { name: 'Smoked Walnut', hex: '#5C4033' },
      { name: 'Bleached Teak', hex: '#D9C8B2' },
    ],
    price: 4800000,
    leadTime: '14 Hari Kerja (Jepara Workshop)',
    image: 'https://images.unsplash.com/photo-1615066390971-03e4e1c36ddf?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'KYU-02',
    name: 'Sofa Modular 3-Seater Cloud Linen',
    room: 'Ruang Tamu',
    material: 'Rotan & Linen',
    dimensions: 'P 230 × L 96 × T 78 cm (Dudukan 43 cm)',
    finishes: [
      { name: 'Sand Linen', hex: '#DDD5C7' },
      { name: 'Slate Wool', hex: '#64748B' },
      { name: 'Forest Moss', hex: '#3F6212' },
    ],
    price: 6200000,
    leadTime: '10 Hari Kerja',
    image: 'https://images.unsplash.com/photo-1550254478-ead40cc54513?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'KYU-03',
    name: 'Dipan Tempat Tidur Floating Oak (Queen)',
    room: 'Kamar Tidur',
    material: 'White Oak',
    dimensions: 'P 215 × L 175 × T 95 cm (Matras 160×200)',
    finishes: [
      { name: 'Natural Oak', hex: '#C8A97E' },
      { name: 'Warm Honey', hex: '#A47148' },
    ],
    price: 5400000,
    leadTime: '14 Hari Kerja',
    image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'KYU-04',
    name: 'Meja Kerja Arsitek Solid Oak + Cable Tray',
    room: 'Ruang Kerja',
    material: 'White Oak',
    dimensions: 'P 150 × L 75 × T 75 cm',
    finishes: [
      { name: 'Natural Oak', hex: '#C8A97E' },
      { name: 'Espresso Dark', hex: '#3E2723' },
    ],
    price: 3450000,
    leadTime: '7 Hari Kerja',
    image: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=700&q=80',
  },
];

const DELIVERY_CITIES: Record<string, { eta: string; fee: number }> = {
  'Jabodetabek': { eta: '2–3 Hari (Armada KAYU + Rakit Gratis)', fee: 250000 },
  'Bandung & Jawa Barat': { eta: '3–4 Hari (Armada KAYU)', fee: 350000 },
  'Surabaya & Malang': { eta: '2–3 Hari (Kirim Langsung dari Workshop)', fee: 200000 },
  'Bali & Luar Jawa': { eta: '5–8 Hari (Ekspedisi Packing Kayu)', fee: 650000 },
};

export const FurnitureDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [roomFilter, setRoomFilter] = useState<string>('Semua');
  const [materialFilter, setMaterialFilter] = useState<string>('Semua');
  const [chosenFinish, setChosenFinish] = useState<Record<string, string>>({});
  const [city, setCity] = useState<string>('Jabodetabek');
  const [cart, setCart] = useState<{ key: string; item: FurnitureItem; finish: string }[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [customReq, setCustomReq] = useState({
    name: '',
    room: 'Ruang Makan',
    dimensions: '240 x 100 x 75 cm',
    material: 'Kayu Jati Solid',
    notes: '',
  });
  const [interiorConsultDate, setInteriorConsultDate] = useState('2026-12-22');

  const filtered = useMemo(() => {
    return FURNITURE_ITEMS.filter((f) => {
      if (roomFilter !== 'Semua' && f.room !== roomFilter) return false;
      if (materialFilter !== 'Semua' && f.material !== materialFilter) return false;
      return true;
    });
  }, [roomFilter, materialFilter]);

  const deliveryInfo = DELIVERY_CITIES[city];
  const cartSubtotal = cart.reduce((s, c) => s + c.item.price, 0);

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-stone-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      <header className="bg-[#F7F4EF]/95 backdrop-blur border-b border-stone-200 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="font-heading font-bold text-xl tracking-[0.15em] text-amber-950 uppercase">
            KAYU <span className="font-normal text-stone-500">LIVING</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-stone-600">
            <a href="#kayu-catalog" className="hover:text-amber-950">Katalog Ruangan</a>
            <a href="#kayu-custom" className="hover:text-amber-950">Custom Furniture</a>
            <a href="#kayu-interior" className="hover:text-amber-950">Konsultasi Interior</a>
          </nav>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-stone-600">Wishlist ({wishlist.length})</span>
            <a href="#kayu-cart" className="px-4 py-2 rounded-lg bg-amber-900 text-white font-semibold">
              Keranjang ({cart.length})
            </a>
          </div>
        </div>
      </header>

      {/* Architectural Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-10">
        <div className="relative rounded-3xl overflow-hidden min-h-[380px] flex items-end">
          <DemoImage src={config.heroImage} alt="KAYU Living Architectural Interior" accentColor="#92400E" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/35 to-transparent" />
          <div className="relative z-10 p-8 sm:p-12 max-w-2xl text-white space-y-3">
            <span className="text-xs uppercase tracking-[0.2em] text-amber-200">FSC Solid Teak &amp; Japandi Craftsmanship</span>
            <h1 className="text-3xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: "'Playfair Display', serif" }}>
              Furniture Kayu Solid Presisi untuk Ruang Hidup Anda
            </h1>
            <p className="text-sm text-stone-200">
              Pilih berdasarkan ruangan dan material, cek dimensi presisi, hitung estimasi pengiriman kota Anda, atau ajukan ukuran kustom.
            </p>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-12">
        {/* Room & Material Filters */}
        <section id="kayu-catalog" className="space-y-6">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-stone-500 font-semibold">Ruangan:</span>
              {['Semua', 'Ruang Tamu', 'Ruang Makan', 'Kamar Tidur', 'Ruang Kerja'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoomFilter(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    roomFilter === r ? 'bg-amber-900 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-stone-500 font-semibold">Material:</span>
              {['Semua', 'Kayu Jati Solid', 'White Oak', 'Rotan & Linen'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMaterialFilter(m)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    materialFilter === m ? 'bg-stone-900 text-white' : 'border border-stone-300 text-stone-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Furniture Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((item) => {
              const activeFinish = chosenFinish[item.id] || item.finishes[0].name;
              return (
                <article key={item.id} className="bg-white border border-stone-200 rounded-2xl overflow-hidden flex flex-col">
                  <div className="aspect-[16/10] bg-stone-100 relative overflow-hidden">
                    <DemoImage src={item.image} alt={item.name} accentColor="#92400E" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setWishlist((p) => (p.includes(item.id) ? p.filter((x) => x !== item.id) : [...p, item.id]));
                        onNotify('Wishlist furniture diperbarui.');
                      }}
                      className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-white/95 text-xs font-semibold cursor-pointer"
                    >
                      {wishlist.includes(item.id) ? '♥ Disimpan' : '♡ Simpan'}
                    </button>
                  </div>
                  <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-stone-500">
                        <span className="font-semibold text-amber-900">{item.room} · {item.material}</span>
                        <span>{item.leadTime}</span>
                      </div>
                      <h3 className="font-bold text-lg text-stone-950">{item.name}</h3>
                      <div className="text-xs font-mono text-stone-600 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                        Dimensi: {item.dimensions}
                      </div>

                      {/* Finishing Selector */}
                      <div className="pt-1 space-y-1.5">
                        <span className="text-xs text-stone-500 block">
                          Finishing: <strong className="text-stone-900">{activeFinish}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          {item.finishes.map((fn) => (
                            <button
                              key={fn.name}
                              type="button"
                              onClick={() => setChosenFinish((p) => ({ ...p, [item.id]: fn.name }))}
                              className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                                activeFinish === fn.name ? 'border-amber-900 scale-110' : 'border-stone-300'
                              }`}
                              style={{ backgroundColor: fn.hex }}
                              title={fn.name}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                      <span className="font-mono font-bold text-base tabular-nums text-amber-950">{formatIDR(item.price)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCart((p) => [...p, { key: `${item.id}-${Date.now()}`, item, finish: activeFinish }]);
                          onNotify(`${item.name} (${activeFinish}) masuk ke keranjang.`);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-amber-900 hover:bg-amber-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        + Tambah ke Keranjang
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Custom Furniture Request + Delivery Estimator + Cart */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Custom Furniture & Interior Consultation */}
          <div id="kayu-custom" className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 space-y-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">Bespoke Workshop</span>
              <h3 className="text-xl font-semibold text-stone-950 mt-0.5" style={{ fontFamily: "'Playfair Display', serif" }}>
                Permintaan Custom Furniture &amp; Konsultasi Interior
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                placeholder="Nama Anda (Simulasi)"
                value={customReq.name}
                onChange={(e) => setCustomReq((p) => ({ ...p, name: e.target.value }))}
                className="px-3.5 py-2.5 rounded-lg border border-stone-300"
              />
              <select
                value={customReq.room}
                onChange={(e) => setCustomReq((p) => ({ ...p, room: e.target.value }))}
                className="px-3.5 py-2.5 rounded-lg border border-stone-300 bg-white"
              >
                <option>Ruang Makan</option>
                <option>Ruang Tamu</option>
                <option>Kamar Tidur</option>
                <option>Ruang Kerja / Kantor</option>
              </select>
              <input
                type="text"
                placeholder="Dimensi Kustom (P x L x T cm)"
                value={customReq.dimensions}
                onChange={(e) => setCustomReq((p) => ({ ...p, dimensions: e.target.value }))}
                className="px-3.5 py-2.5 rounded-lg border border-stone-300"
              />
              <select
                value={customReq.material}
                onChange={(e) => setCustomReq((p) => ({ ...p, material: e.target.value }))}
                className="px-3.5 py-2.5 rounded-lg border border-stone-300 bg-white"
              >
                <option>Kayu Jati Solid Grade A</option>
                <option>American White Oak</option>
                <option>Kombinasi Jati &amp; Rotan Alami</option>
              </select>
            </div>
            <div id="kayu-interior" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-stone-100">
              <div className="flex items-center gap-2 text-xs">
                <label className="text-stone-600">Jadwal Konsultasi Interior:</label>
                <input
                  type="date"
                  value={interiorConsultDate}
                  onChange={(e) => setInteriorConsultDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-stone-300"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  onSimulationDone({
                    title: 'Simulasi Permintaan Custom Furniture & Konsultasi Interior',
                    referenceCode: generateSimCode('KAYU-C'),
                    customerName: customReq.name || 'Klien Interior Demo',
                    details: [
                      { label: 'Ruangan & Material', value: `${customReq.room} · ${customReq.material}` },
                      { label: 'Dimensi Kustom', value: customReq.dimensions },
                      { label: 'Jadwal Konsultasi Interior', value: interiorConsultDate },
                    ],
                  })
                }
                className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-amber-900 text-white text-xs font-semibold cursor-pointer"
              >
                Kirim Permintaan Custom (Simulasi)
              </button>
            </div>
          </div>

          {/* Delivery Estimator & Cart */}
          <div id="kayu-cart" className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
            <h3 className="font-bold text-base text-stone-950">Estimasi Pengiriman &amp; Keranjang</h3>
            <div className="space-y-1.5 text-xs">
              <label className="font-semibold text-stone-700 block">Kota Tujuan Pengiriman</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
              >
                {Object.keys(DELIVERY_CITIES).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950">
                Estimasi: <strong>{deliveryInfo.eta}</strong> · Biaya kirim: <strong>{formatIDR(deliveryInfo.fee)}</strong>
              </div>
            </div>

            {cart.length === 0 ? (
              <p className="text-xs text-stone-500">Keranjang furniture masih kosong.</p>
            ) : (
              <>
                <div className="space-y-2 text-xs">
                  {cart.map((c) => (
                    <div key={c.key} className="flex justify-between gap-2 border-b border-stone-100 pb-2">
                      <div>
                        <div className="font-semibold">{c.item.name}</div>
                        <div className="text-[11px] text-stone-500">Finishing: {c.finish}</div>
                      </div>
                      <span className="font-mono font-bold tabular-nums">{formatIDR(c.item.price)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between text-sm font-bold pt-2 border-t border-stone-200">
                  <span>Total + Pengiriman</span>
                  <span className="font-mono text-amber-900 tabular-nums">{formatIDR(cartSubtotal + deliveryInfo.fee)}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSimulationDone({
                      title: 'Simulasi Pesanan KAYU Living Selesai',
                      referenceCode: generateSimCode('KAYU'),
                      totalAmount: cartSubtotal + deliveryInfo.fee,
                      details: [
                        { label: 'Kota Pengiriman', value: `${city} (${deliveryInfo.eta})` },
                        { label: 'Jumlah Unit', value: `${cart.length} unit furniture` },
                      ],
                    })
                  }
                  className="w-full py-3 rounded-xl bg-amber-900 hover:bg-amber-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Selesaikan Pesanan (Simulasi)
                </button>
              </>
            )}
          </div>
        </section>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
