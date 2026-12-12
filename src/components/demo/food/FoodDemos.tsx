import React, { useMemo, useState } from 'react';
import {
  DemoFooter,
  DemoImage,
  IndustryDemoProps,
  SimulationNoticeBar,
  formatIDR,
  generateSimCode,
} from '../shared/DemoPrimitives';

/* ============================================================================
 * DEMO 13: RESTAURANT — Nusantara Bistro
 * ========================================================================== */

interface DishMeta {
  id: string;
  prepTime: string;
  calories: string;
  chefNote: string;
  spicyChoices: string[];
  sideChoices: string[];
  extras: { id: string; label: string; price: number }[];
  tags: string[];
}

const DISH_META: Record<string, DishMeta> = {
  'MENU-01': {
    id: 'MENU-01',
    prepTime: '18 mnt',
    calories: '640 kkal',
    chefNote: 'Slow-braised 48 jam dengan rempah Minang & santan peras pertama.',
    spicyChoices: ['Tidak Pedas', 'Sedang', 'Pedas Gurih', 'Ekstra Pedas'],
    sideChoices: ['Nasi Putih Pandan', 'Nasi Jeruk Rempah (+Rp 8rb)', 'Ketupat Daun (+Rp 6rb)'],
    extras: [
      { id: 'ext-sambal', label: 'Sambal Ijo Padang', price: 12000 },
      { id: 'ext-emping', label: 'Emping Melinjo', price: 10000 },
      { id: 'ext-telur', label: 'Telur Barendo', price: 15000 },
    ],
    tags: ['Chef Signature', 'Halal'],
  },
  'MENU-02': {
    id: 'MENU-02',
    prepTime: '22 mnt',
    calories: '590 kkal',
    chefNote: 'Dipanggang asap kayu rambutan dengan bumbu genep khas Bali.',
    spicyChoices: ['Sedang', 'Pedas Matah', 'Ekstra Pedas'],
    sideChoices: ['Nasi Putih Pandan', 'Nasi Merah Organik (+Rp 8rb)'],
    extras: [
      { id: 'ext-matah', label: 'Extra Sambal Matah', price: 12000 },
      { id: 'ext-plecing', label: 'Plecing Kangkung', price: 24000 },
      { id: 'ext-sate', label: 'Sate Lilit (2 tusuk)', price: 28000 },
    ],
    tags: ['Best Seller', 'Smoky'],
  },
  'MENU-03': {
    id: 'MENU-03',
    prepTime: '15 mnt',
    calories: '580 kkal',
    chefNote: 'Buntut sapi panggang madu hutan + kuah kaldu pala & cengkeh hangat.',
    spicyChoices: ['Original Rempah', 'Pedas Rawit', 'Asam Pedas Segar'],
    sideChoices: ['Nasi Putih Pandan', 'Nasi Goreng Kemangi (+Rp 14rb)'],
    extras: [
      { id: 'ext-emping2', label: 'Emping & Acar', price: 10000 },
      { id: 'ext-perkedel', label: 'Perkedel Kentang (2 pcs)', price: 18000 },
    ],
    tags: ['Comfort Dish', 'Halal'],
  },
  'MENU-04': {
    id: 'MENU-04',
    prepTime: '6 mnt',
    calories: '240 kkal',
    chefNote: 'Pandan suji alami, gula aren organik Garut, dan potongan nangka madu.',
    spicyChoices: ['Normal Sweet', 'Less Sugar', 'Extra Gula Aren'],
    sideChoices: ['Es Serut Halus', 'Less Ice'],
    extras: [
      { id: 'ext-durian', label: 'Topping Durian Montong', price: 22000 },
      { id: 'ext-tape', label: 'Tape Ketan Hitam', price: 10000 },
    ],
    tags: ['Artisan Dessert', 'Segar'],
  },
};

interface BistroCartItem {
  key: string;
  itemId: string;
  name: string;
  image: string;
  unitPrice: number;
  qty: number;
  spicy: string;
  side: string;
  extras: string[];
  guestTag: string;
  note: string;
}

export const RestaurantDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [activeTab, setActiveTab] = useState<'menu' | 'reservation'>('menu');
  const [orderMode, setOrderMode] = useState<'dine-in' | 'takeaway' | 'group'>('dine-in');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [selectedDishId, setSelectedDishId] = useState<string>(config.items[0].id);

  // Dish customization state
  const [spicy, setSpicy] = useState<string>('Sedang');
  const [side, setSide] = useState<string>('Nasi Putih Pandan');
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [guestTag, setGuestTag] = useState<string>('Meja Utama');
  const [dishNote, setDishNote] = useState<string>('');

  // Order & group state
  const [tableNo, setTableNo] = useState<string>('Meja 08 — Indoor');
  const [pickupSlot, setPickupSlot] = useState<string>('12:30 WIB (Siap dalam 20 mnt)');
  const [groupMembers, setGroupMembers] = useState<string[]>(['Andi', 'Budi', 'Citra']);
  const [newMember, setNewMember] = useState<string>('');
  const [cart, setCart] = useState<BistroCartItem[]>([]);
  const [customerName, setCustomerName] = useState<string>('');

  // Table reservation state
  const [resDate, setResDate] = useState<string>('2026-12-20');
  const [resTime, setResTime] = useState<string>('19:00 WIB (Dinner)');
  const [resGuests, setResGuests] = useState<number>(4);
  const [resArea, setResArea] = useState<string>('Indoor Garden View');
  const [resOccasion, setResOccasion] = useState<string>('Makan Malam Keluarga');
  const [resName, setResName] = useState<string>('');
  const [resPhone, setResPhone] = useState<string>('');

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(config.items.map((i) => i.category)))],
    [config.items]
  );

  const filteredItems = useMemo(
    () =>
      categoryFilter === 'Semua'
        ? config.items
        : config.items.filter((i) => i.category === categoryFilter),
    [config.items, categoryFilter]
  );

  const activeDish = config.items.find((i) => i.id === selectedDishId) || config.items[0];
  const activeMeta = DISH_META[activeDish.id] || DISH_META['MENU-01'];

  const handleSelectDish = (id: string) => {
    setSelectedDishId(id);
    const meta = DISH_META[id] || DISH_META['MENU-01'];
    setSpicy(meta.spicyChoices[0]);
    setSide(meta.sideChoices[0]);
    setSelectedExtras([]);
    setDishNote('');
  };

  const toggleExtra = (extraId: string) => {
    setSelectedExtras((prev) =>
      prev.includes(extraId) ? prev.filter((x) => x !== extraId) : [...prev, extraId]
    );
  };

  const sideUpcharge = side.includes('14rb') ? 14000 : side.includes('8rb') ? 8000 : side.includes('6rb') ? 6000 : 0;
  const extrasTotal = activeMeta.extras
    .filter((e) => selectedExtras.includes(e.id))
    .reduce((sum, e) => sum + e.price, 0);
  const currentCustomizedPrice = activeDish.price + sideUpcharge + extrasTotal;

  const addToCart = () => {
    const extraLabels = activeMeta.extras
      .filter((e) => selectedExtras.includes(e.id))
      .map((e) => e.label);
    const tag = orderMode === 'group' ? guestTag || groupMembers[0] : 'Pesanan Utama';
    const key = `${activeDish.id}|${spicy}|${side}|${extraLabels.join(',')}|${tag}|${dishNote}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          key,
          itemId: activeDish.id,
          name: activeDish.name,
          image: activeDish.image,
          unitPrice: currentCustomizedPrice,
          qty: 1,
          spicy,
          side,
          extras: extraLabels,
          guestTag: tag,
          note: dishNote,
        },
      ];
    });
    onNotify(`${activeDish.name} ditambahkan ke pesanan (${orderMode === 'group' ? tag : orderMode})`);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const subtotal = cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);
  const serviceCharge = Math.round(subtotal * 0.05);
  const pb1Tax = Math.round((subtotal + serviceCharge) * 0.1);
  const grandTotal = subtotal + serviceCharge + pb1Tax;

  const groupSplit = useMemo(() => {
    const map: Record<string, number> = {};
    cart.forEach((c) => {
      map[c.guestTag] = (map[c.guestTag] || 0) + c.unitPrice * c.qty;
    });
    return map;
  }, [cart]);

  const handleAddGroupMember = () => {
    const trimmed = newMember.trim();
    if (!trimmed || groupMembers.includes(trimmed)) return;
    setGroupMembers((prev) => [...prev, trimmed]);
    setGuestTag(trimmed);
    setNewMember('');
  };

  const handleCheckoutOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      onNotify('Silakan tambahkan minimal 1 hidangan terlebih dahulu.');
      return;
    }
    const modeLabel =
      orderMode === 'dine-in'
        ? `Dine-in (${tableNo})`
        : orderMode === 'takeaway'
          ? `Takeaway (${pickupSlot})`
          : `Group Order (${Object.keys(groupSplit).length} peserta)`;

    onSimulationDone({
      title: 'Pesanan Restoran Berhasil Disimulasikan',
      referenceCode: generateSimCode('BISTRO'),
      customerName: customerName.trim() || 'Tamu Nusantara Bistro',
      totalAmount: grandTotal,
      details: [
        { label: 'Mode Pemesanan', value: modeLabel },
        { label: 'Total Item', value: `${cart.reduce((s, c) => s + c.qty, 0)} porsi` },
        { label: 'Subtotal Hidangan', value: formatIDR(subtotal) },
        { label: 'Service (5%) & PB1 (10%)', value: formatIDR(serviceCharge + pb1Tax) },
        { label: 'Status Dapur', value: 'Antrean Dapur Simulasi — Estimasi 18 mnt' },
      ],
      note: 'Di versi produksi Smart Tech, pesanan ini terhubung otomatis ke Kitchen Display System (KDS), POS kasir, dan QRIS meja.',
    });
  };

  const handleReservationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Reservasi Meja Berhasil Disimulasikan',
      referenceCode: generateSimCode('RSV-NB'),
      customerName: resName.trim() || 'Tamu Reservasi',
      details: [
        { label: 'Tanggal & Jam Makan', value: `${resDate} · ${resTime}` },
        { label: 'Jumlah Tamu', value: `${resGuests} orang` },
        { label: 'Area Tempat Duduk', value: resArea },
        { label: 'Keperluan / Acara', value: resOccasion },
        { label: 'Kontak Konfirmasi', value: resPhone.trim() || 'Simulasi Lokal' },
      ],
      note: 'Sistem produksi Smart Tech mendukung konfirmasi otomatis, peta meja real-time, serta deposit meja untuk grup besar.',
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-stone-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Bistro Header */}
      <header className="bg-[#0B2E26] text-stone-100 border-b border-emerald-900/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-[0.25em] text-emerald-300 font-semibold">
              Modern Indonesian Heritage Dining
            </div>
            <h1 className="font-serif-editorial text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {config.businessName}
            </h1>
          </div>

          <div className="flex items-center gap-2 bg-emerald-950/70 p-1 rounded-xl border border-emerald-800/60">
            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'menu'
                  ? 'bg-emerald-500 text-stone-950'
                  : 'text-emerald-100 hover:bg-emerald-900/70'
              }`}
            >
              Menu Digital &amp; Order ({cart.reduce((s, c) => s + c.qty, 0)})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reservation')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'reservation'
                  ? 'bg-emerald-500 text-stone-950'
                  : 'text-emerald-100 hover:bg-emerald-900/70'
              }`}
            >
              Reservasi Meja
            </button>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      <section className="relative bg-[#0B2E26] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs text-emerald-300 font-medium">
              <span className="w-6 h-px bg-emerald-400" />
              <span>Buka Setiap Hari · 11:00 – 22:30 WIB · 100% Halal</span>
            </div>
            <h2 className="font-serif-editorial text-3xl sm:text-5xl font-bold leading-[1.12]">
              {config.heroHeadline}
            </h2>
            <p className="text-emerald-100/80 text-sm sm:text-base max-w-xl leading-relaxed">
              {config.heroSubtitle}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              {(['dine-in', 'takeaway', 'group'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setActiveTab('menu');
                    setOrderMode(m);
                    if (m === 'group') setGuestTag(groupMembers[0]);
                  }}
                  className={`px-4 py-2.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    activeTab === 'menu' && orderMode === m
                      ? 'bg-emerald-500 border-emerald-400 text-stone-950 shadow-lg'
                      : 'bg-emerald-950/60 border-emerald-700/80 text-emerald-100 hover:border-emerald-400'
                  }`}
                >
                  {m === 'dine-in'
                    ? 'Dine-In (Pesan dari Meja)'
                    : m === 'takeaway'
                      ? 'Takeaway / Pickup'
                      : 'Group Order & Split Bill'}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-emerald-700/60 shadow-2xl aspect-[4/3]">
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor="#065F46"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {activeTab === 'menu' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 8 cols: Mode Context + Menu Grid + Customizer */}
            <div className="lg:col-span-8 space-y-6">
              {/* Order Mode Contextual Banner */}
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Mode Aktif:{' '}
                      {orderMode === 'dine-in'
                        ? 'Dine-In Digital Table Order'
                        : orderMode === 'takeaway'
                          ? 'Takeaway Pre-Order'
                          : 'Group Order dengan Pemisahan Tagihan'}
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {orderMode === 'dine-in'
                        ? 'Pesanan langsung terkirim ke dapur sesuai nomor meja Anda.'
                        : orderMode === 'takeaway'
                          ? 'Pilih jadwal pengambilan agar makanan tetap hangat saat diambil.'
                          : 'Tambahkan nama peserta agar setiap pesanan otomatis dipisah per orang.'}
                    </p>
                  </div>
                </div>

                {orderMode === 'dine-in' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-xs font-semibold text-stone-700">Pilih Meja Aktif</span>
                      <select
                        value={tableNo}
                        onChange={(e) => setTableNo(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs bg-stone-50"
                      >
                        <option>Meja 04 — Window Side</option>
                        <option>Meja 08 — Indoor</option>
                        <option>Meja 12 — Garden Terrace</option>
                        <option>VIP Room 02 — Private Dining</option>
                      </select>
                    </label>
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 flex items-center gap-2">
                      <span className="material-symbols-outlined text-emerald-700">qr_code_2</span>
                      <span>Scan QR Meja tersimulasi aktif untuk <strong>{tableNo}</strong>.</span>
                    </div>
                  </div>
                )}

                {orderMode === 'takeaway' && (
                  <label className="block max-w-sm">
                    <span className="text-xs font-semibold text-stone-700">Waktu Pengambilan</span>
                    <select
                      value={pickupSlot}
                      onChange={(e) => setPickupSlot(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs bg-stone-50"
                    >
                      <option>12:30 WIB (Siap dalam 20 mnt)</option>
                      <option>13:00 WIB</option>
                      <option>18:30 WIB (Dinner Pickup)</option>
                      <option>19:30 WIB (Dinner Pickup)</option>
                    </select>
                  </label>
                )}

                {orderMode === 'group' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-stone-700">Peserta Aktif:</span>
                      {groupMembers.map((member) => (
                        <button
                          key={member}
                          type="button"
                          onClick={() => setGuestTag(member)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                            guestTag === member
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'bg-stone-50 border-stone-300 text-stone-700 hover:bg-stone-100'
                          }`}
                        >
                          {member}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2 max-w-sm">
                      <input
                        type="text"
                        value={newMember}
                        onChange={(e) => setNewMember(e.target.value)}
                        placeholder="Tambah nama teman..."
                        className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddGroupMember}
                        className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer"
                      >
                        + Peserta
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Category Filter */}
              <div className="flex flex-wrap items-center gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-[#0B2E26] border-[#0B2E26] text-white'
                        : 'bg-white border-stone-200 text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Menu Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredItems.map((item) => {
                  const meta = DISH_META[item.id] || DISH_META['MENU-01'];
                  const isSelected = activeDish.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectDish(item.id)}
                      className={`group rounded-2xl bg-white border transition-all overflow-hidden cursor-pointer ${
                        isSelected
                          ? 'border-emerald-600 ring-2 ring-emerald-500/20 shadow-md'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="aspect-[16/10] relative overflow-hidden">
                        <DemoImage
                          src={item.image}
                          alt={item.name}
                          accentColor="#065F46"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute top-3 left-3 flex gap-1.5">
                          <span className="px-2.5 py-1 rounded-md bg-stone-950/80 text-white text-[10px] font-semibold">
                            {item.category}
                          </span>
                          <span className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-semibold">
                            {meta.prepTime}
                          </span>
                        </div>
                      </div>
                      <div className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif-editorial font-bold text-lg text-stone-900 leading-snug">
                            {item.name}
                          </h3>
                          <span className="font-bold text-sm text-emerald-800 whitespace-nowrap">
                            {formatIDR(item.price)}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 line-clamp-2">{item.description}</p>
                        <div className="flex items-center justify-between pt-1 text-[11px] text-stone-500">
                          <span>{meta.calories}</span>
                          <span className="font-semibold text-emerald-700">
                            {isSelected ? 'Sedang Dikustomisasi ↓' : 'Kustomisasi & Pesan →'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Dish Customizer Panel */}
              <div className="bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Kustomisasi Hidangan Terpilih
                    </div>
                    <h3 className="font-serif-editorial text-2xl font-bold text-stone-900 mt-0.5">
                      {activeDish.name}
                    </h3>
                    <p className="text-xs text-stone-600 mt-1">{activeMeta.chefNote}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-stone-500">Harga Terkustomisasi</div>
                    <div className="text-xl font-bold text-emerald-800">
                      {formatIDR(currentCustomizedPrice)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <div className="text-xs font-bold text-stone-800 mb-2">Tingkat Pedas / Rasa</div>
                    <div className="flex flex-wrap gap-2">
                      {activeMeta.spicyChoices.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSpicy(opt)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            spicy === opt
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-stone-800 mb-2">Pilihan Pendamping</div>
                    <div className="flex flex-wrap gap-2">
                      {activeMeta.sideChoices.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSide(opt)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            side === opt
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-stone-800 mb-2">Tambahan (Add-On)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {activeMeta.extras.map((ex) => {
                      const checked = selectedExtras.includes(ex.id);
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => toggleExtra(ex.id)}
                          className={`flex items-center justify-between p-3 rounded-xl border text-left text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-semibold'
                              : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                          }`}
                        >
                          <span>{ex.label}</span>
                          <span className="text-[11px] text-emerald-700 font-semibold">
                            +{formatIDR(ex.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                  <label className="flex-1">
                    <span className="text-xs font-bold text-stone-800">Catatan untuk Chef (Opsional)</span>
                    <input
                      type="text"
                      value={dishNote}
                      onChange={(e) => setDishNote(e.target.value)}
                      placeholder="Contoh: tanpa bawang goreng, pisah sambal..."
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={addToCart}
                    className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    + Tambah ke Pesanan ({formatIDR(currentCustomizedPrice)})
                  </button>
                </div>
              </div>
            </div>

            {/* Right 4 cols: Live Order Tray & Checkout */}
            <aside className="lg:col-span-4 lg:sticky lg:top-16 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h3 className="font-serif-editorial text-xl font-bold text-stone-900">
                  Ringkasan Pesanan
                </h3>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md">
                  {orderMode.toUpperCase()}
                </span>
              </div>

              {cart.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-500 space-y-2">
                  <span className="material-symbols-outlined text-3xl text-stone-300">restaurant_menu</span>
                  <p>Belum ada hidangan dipilih. Klik salah satu menu dan tambahkan ke pesanan.</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {cart.map((c) => (
                    <div key={c.key} className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {orderMode === 'group' && (
                            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-0.5">
                              Untuk: {c.guestTag}
                            </span>
                          )}
                          <div className="text-xs font-bold text-stone-900">{c.name}</div>
                          <div className="text-[11px] text-stone-500">
                            {c.spicy} · {c.side}
                          </div>
                          {c.extras.length > 0 && (
                            <div className="text-[10px] text-emerald-700">+ {c.extras.join(', ')}</div>
                          )}
                          {c.note && <div className="text-[10px] italic text-stone-500">&ldquo;{c.note}&rdquo;</div>}
                        </div>
                        <div className="text-xs font-bold text-stone-900 whitespace-nowrap">
                          {formatIDR(c.unitPrice * c.qty)}
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.key, -1)}
                          className="w-6 h-6 rounded-md bg-white border border-stone-300 text-xs font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <span className="text-xs font-semibold w-5 text-center">{c.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.key, 1)}
                          className="w-6 h-6 rounded-md bg-white border border-stone-300 text-xs font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {orderMode === 'group' && Object.keys(groupSplit).length > 0 && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1.5">
                  <div className="text-[11px] font-bold text-emerald-900">Estimasi Split Bill per Orang</div>
                  {Object.entries(groupSplit).map(([member, amount]) => (
                    <div key={member} className="flex justify-between text-xs text-emerald-900">
                      <span>{member}</span>
                      <span className="font-semibold">{formatIDR(Math.round(amount * 1.155))}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-stone-200 pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span>{formatIDR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Service Charge (5%)</span>
                  <span>{formatIDR(serviceCharge)}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Pajak Restoran PB1 (10%)</span>
                  <span>{formatIDR(pb1Tax)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-stone-900 pt-1.5 border-t border-stone-100">
                  <span>Total Estimasi</span>
                  <span className="text-emerald-800">{formatIDR(grandTotal)}</span>
                </div>
              </div>

              <form onSubmit={handleCheckoutOrder} className="space-y-3 pt-1">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nama Pemesan (Simulasi)"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#0B2E26] hover:bg-emerald-900 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  Simulasikan Checkout &amp; Kirim ke Dapur
                </button>
              </form>
            </aside>
          </div>
        ) : (
          /* Table Reservation View */
          <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-5 bg-[#0B2E26] text-white p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <div className="text-[11px] uppercase tracking-widest text-emerald-300 font-semibold">
                  Table Reservation
                </div>
                <h2 className="font-serif-editorial text-3xl font-bold leading-tight">
                  Amankan Meja Terbaik untuk Momen Spesial Anda
                </h2>
                <p className="text-xs text-emerald-100/80 leading-relaxed">
                  Tersedia area Indoor Garden, Semi-Outdoor Terrace, hingga Private VIP Room berkapasitas 20 tamu.
                </p>
              </div>
              <div className="space-y-2 text-xs text-emerald-100/90 border-t border-emerald-800 pt-4">
                <div className="flex justify-between">
                  <span>Sesi Makan Siang</span>
                  <span className="font-semibold">11:30 – 15:00 WIB</span>
                </div>
                <div className="flex justify-between">
                  <span>Sesi Makan Malam</span>
                  <span className="font-semibold">17:30 – 22:00 WIB</span>
                </div>
                <div className="flex justify-between">
                  <span>Toleransi Kedatangan</span>
                  <span className="font-semibold">15 Menit</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleReservationSubmit} className="md:col-span-7 p-7 space-y-4">
              <h3 className="font-serif-editorial text-xl font-bold text-stone-900">
                Detail Reservasi Meja
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-stone-700">Tanggal Kunjungan</span>
                  <input
                    type="date"
                    required
                    value={resDate}
                    onChange={(e) => setResDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-stone-700">Jam Makan</span>
                  <select
                    value={resTime}
                    onChange={(e) => setResTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                  >
                    <option>12:00 WIB (Lunch)</option>
                    <option>13:30 WIB (Lunch)</option>
                    <option>18:00 WIB (Early Dinner)</option>
                    <option>19:00 WIB (Dinner)</option>
                    <option>20:30 WIB (Late Dinner)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-stone-700">Jumlah Tamu</span>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={resGuests}
                    onChange={(e) => setResGuests(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-stone-700">Area Tempat Duduk</span>
                  <select
                    value={resArea}
                    onChange={(e) => setResArea(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                  >
                    <option>Indoor Garden View</option>
                    <option>Non-Smoking Main Hall</option>
                    <option>Outdoor Breeze Terrace</option>
                    <option>Private VIP Room (Min. 8 Pax)</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-stone-700">Keperluan / Acara</span>
                <select
                  value={resOccasion}
                  onChange={(e) => setResOccasion(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                >
                  <option>Makan Malam Keluarga</option>
                  <option>Business Lunch / Client Meeting</option>
                  <option>Anniversary / Ulang Tahun</option>
                  <option>Arisan / Gathering Komunitas</option>
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-stone-700">Nama Pemesan</span>
                  <input
                    type="text"
                    required
                    value={resName}
                    onChange={(e) => setResName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-stone-700">Email / Telepon</span>
                  <input
                    type="text"
                    required
                    value={resPhone}
                    onChange={(e) => setResPhone(e.target.value)}
                    placeholder="nama@email.com"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                Konfirmasi Simulasi Reservasi Meja
              </button>
            </form>
          </div>
        )}
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

/* ============================================================================
 * DEMO 14: COFFEE SHOP & CAFE — Kopi Seduh Jiwa
 * ========================================================================== */

interface CafeCartItem {
  key: string;
  name: string;
  size: string;
  sugar: string;
  ice: string;
  addons: string[];
  unitPrice: number;
  qty: number;
  isBeverage: boolean;
}

const CUP_SIZES = [
  { id: 'Regular 12oz', label: 'Regular (12oz)', add: 0 },
  { id: 'Large 16oz', label: 'Large (16oz)', add: 6000 },
  { id: 'Bottle 1 Liter', label: 'Botol 1 Liter', add: 48000 },
];

const SUGAR_LEVELS = ['0% No Sugar', '25% Light', '50% Less Sweet', '100% Normal'];
const ICE_LEVELS = ['Hot / Panas', 'Less Ice', 'Normal Ice', 'Separate Ice'];
const CAFE_ADDONS = [
  { id: 'shot', label: 'Extra Espresso Shot', price: 8000 },
  { id: 'oat', label: 'Upgrade Oat Milk', price: 9000 },
  { id: 'foam', label: 'Salted Cheese Foam', price: 7000 },
  { id: 'caramel', label: 'Organic Caramel Drizzle', price: 5000 },
];

export const CoffeeShopDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [selectedId, setSelectedId] = useState<string>(config.items[0].id);
  const [cupSize, setCupSize] = useState(CUP_SIZES[0]);
  const [sugar, setSugar] = useState<string>('50% Less Sweet');
  const [ice, setIce] = useState<string>('Normal Ice');
  const [addons, setAddons] = useState<string[]>([]);

  const [branch, setBranch] = useState<string>('Seduh Jiwa — Senopati Roastery');
  const [pickupTime, setPickupTime] = useState<string>('ASAP (±10 menit lagi)');
  const [cart, setCart] = useState<CafeCartItem[]>([]);
  const [memberName, setMemberName] = useState<string>('Raka Pratama');
  const [existingPoints] = useState<number>(135);
  const [redeemPoints, setRedeemPoints] = useState<boolean>(false);

  const selectedItem = config.items.find((i) => i.id === selectedId) || config.items[0];
  const isPastry = selectedItem.category.toLowerCase().includes('pastry');

  const toggleAddon = (id: string) => {
    setAddons((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  };

  const addonTotal = isPastry
    ? 0
    : CAFE_ADDONS.filter((a) => addons.includes(a.id)).reduce((s, a) => s + a.price, 0);
  const currentPrice = selectedItem.price + (isPastry ? 0 : cupSize.add) + addonTotal;

  const addDrinkToOrder = () => {
    const addonLabels = isPastry
      ? []
      : CAFE_ADDONS.filter((a) => addons.includes(a.id)).map((a) => a.label);
    const key = isPastry
      ? `${selectedItem.id}|pastry`
      : `${selectedItem.id}|${cupSize.id}|${sugar}|${ice}|${addonLabels.join(',')}`;

    setCart((prev) => {
      const exists = prev.find((c) => c.key === key);
      if (exists) {
        return prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          key,
          name: selectedItem.name,
          size: isPastry ? 'Hangat saat pickup' : cupSize.id,
          sugar: isPastry ? '-' : sugar,
          ice: isPastry ? '-' : ice,
          addons: addonLabels,
          unitPrice: currentPrice,
          qty: 1,
          isBeverage: !isPastry,
        },
      ];
    });
    onNotify(`${selectedItem.name} masuk ke keranjang Pre-Order!`);
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev.map((c) => (c.key === key ? { ...c, qty: c.qty + delta } : c)).filter((c) => c.qty > 0)
    );
  };

  const subtotal = cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);
  const totalItems = cart.reduce((s, c) => s + c.qty, 0);
  const earnedPoints = totalItems * 15;
  const discountFromPoints = redeemPoints && subtotal >= 20000 ? 15000 : 0;
  const finalTotal = Math.max(0, subtotal - discountFromPoints);
  const projectedPoints = existingPoints - (discountFromPoints > 0 ? 100 : 0) + earnedPoints;

  const handleCompletePreOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      onNotify('Tambahkan minimal 1 minuman atau pastry ke pre-order Anda.');
      return;
    }
    onSimulationDone({
      title: 'Pre-Order Kopi & Poin Loyalti Berhasil Disimulasikan',
      referenceCode: generateSimCode('KOPI'),
      customerName: memberName.trim() || 'Member Seduh Jiwa',
      totalAmount: finalTotal,
      details: [
        { label: 'Outlet Pengambilan', value: branch },
        { label: 'Jadwal Pickup', value: pickupTime },
        { label: 'Total Pesanan', value: `${totalItems} item` },
        { label: 'Tukar Poin Member', value: discountFromPoints > 0 ? '-100 Poin (-Rp 15.000)' : 'Tidak digunakan' },
        { label: 'Poin Baru Diperoleh', value: `+${earnedPoints} Poin (Saldo Akhir: ${projectedPoints} Poin)` },
      ],
      note: 'Versi full-stack Smart Tech menyertakan integrasi barista ticket printer, notifikasi pesanan siap, dan dompet poin loyalti.',
    });
  };

  return (
    <div className="min-h-screen bg-[#FBF7F0] text-[#2C1E16]">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Warm Roastery Header */}
      <header className="bg-[#2C1E16] text-[#FBF7F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="text-[11px] uppercase tracking-[0.22em] text-amber-300 font-semibold">
              Small-Batch Roastery &amp; Skip-The-Line Pre-Order
            </div>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold leading-tight">
              {config.businessName}
            </h1>
            <p className="text-sm text-amber-100/80 max-w-xl">{config.heroSubtitle}</p>
          </div>

          {/* Virtual Loyalty Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-gradient-to-br from-amber-700 via-amber-800 to-[#451A03] p-5 border border-amber-500/40 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest text-amber-200 font-bold">
                  Seduh Jiwa Loyalty Club · Gold Tier
                </span>
                <span className="material-symbols-outlined text-amber-300">local_cafe</span>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-xs text-amber-200/80">Saldo Poin Simulasi</div>
                  <div className="text-3xl font-bold text-white">{existingPoints} Poin</div>
                </div>
                <div className="text-right text-xs text-amber-100">
                  <div className="font-semibold">{memberName || 'Member'}</div>
                  <div className="text-[11px] text-amber-200">100 Poin = Diskon Rp 15.000</div>
                </div>
              </div>
              <div className="w-full h-1.5 rounded-full bg-amber-950/60 overflow-hidden">
                <div className="h-full bg-amber-300 rounded-full" style={{ width: '68%' }} />
              </div>
              <div className="text-[11px] text-amber-200/90">
                Setiap 1 item memberi <strong>+15 Poin</strong>. 65 poin lagi menuju minuman gratis!
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 cols: Menu & Customizer */}
        <div className="lg:col-span-8 space-y-6">
          {/* Menu Cards */}
          <div>
            <h2 className="font-serif-editorial text-2xl font-bold mb-4">
              1. Pilih Menu Seduhan &amp; Artisan Pastry
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {config.items.map((item) => {
                const active = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setAddons([]);
                    }}
                    className={`flex gap-4 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-white border-amber-700 ring-2 ring-amber-600/20 shadow-md'
                        : 'bg-white/80 border-amber-900/15 hover:border-amber-700/50'
                    }`}
                  >
                    <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0">
                      <DemoImage
                        src={item.image}
                        alt={item.name}
                        accentColor="#78350F"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                          {item.category}
                        </span>
                        <h3 className="font-bold text-sm text-[#2C1E16] leading-snug mt-0.5">
                          {item.name}
                        </h3>
                        <p className="text-[11px] text-stone-600 line-clamp-2 mt-1">
                          {item.description}
                        </p>
                      </div>
                      <div className="text-sm font-bold text-amber-900 pt-1">
                        {formatIDR(item.price)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Drink Barista Customizer */}
          <div className="bg-white rounded-2xl border border-amber-900/15 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-900/10 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  2. Kustomisasi Barista
                </div>
                <h3 className="font-serif-editorial text-2xl font-bold text-[#2C1E16]">
                  {selectedItem.name}
                </h3>
              </div>
              <div className="text-xl font-bold text-amber-900">{formatIDR(currentPrice)}</div>
            </div>

            {isPastry ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950">
                Artisan pastry dipanggang segar setiap pagi dan akan dihangatkan di oven sesaat sebelum jadwal pickup Anda.
              </div>
            ) : (
              <div className="space-y-5">
                {/* Cup Size */}
                <div>
                  <div className="text-xs font-bold mb-2">Ukuran Gelas / Botol</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {CUP_SIZES.map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => setCupSize(sz)}
                        className={`p-3 rounded-xl border text-xs text-left cursor-pointer transition-colors ${
                          cupSize.id === sz.id
                            ? 'bg-[#2C1E16] border-[#2C1E16] text-white'
                            : 'bg-[#FBF7F0] border-amber-900/15 text-[#2C1E16] hover:border-amber-700'
                        }`}
                      >
                        <div className="font-bold">{sz.label}</div>
                        <div className="text-[11px] opacity-80">
                          {sz.add === 0 ? 'Harga standar' : `+${formatIDR(sz.add)}`}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sugar & Ice */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <div className="text-xs font-bold mb-2">Takaran Gula</div>
                    <div className="flex flex-wrap gap-2">
                      {SUGAR_LEVELS.map((lv) => (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => setSugar(lv)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            sugar === lv
                              ? 'bg-amber-800 border-amber-800 text-white'
                              : 'bg-[#FBF7F0] border-amber-900/15 text-[#2C1E16]'
                          }`}
                        >
                          {lv}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold mb-2">Suhu / Level Es</div>
                    <div className="flex flex-wrap gap-2">
                      {ICE_LEVELS.map((lv) => (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => setIce(lv)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            ice === lv
                              ? 'bg-amber-800 border-amber-800 text-white'
                              : 'bg-[#FBF7F0] border-amber-900/15 text-[#2C1E16]'
                          }`}
                        >
                          {lv}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Add-ons */}
                <div>
                  <div className="text-xs font-bold mb-2">Extra Shot, Susu &amp; Topping</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {CAFE_ADDONS.map((ad) => {
                      const active = addons.includes(ad.id);
                      return (
                        <button
                          key={ad.id}
                          type="button"
                          onClick={() => toggleAddon(ad.id)}
                          className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer ${
                            active
                              ? 'bg-amber-50 border-amber-700 text-amber-950 font-semibold'
                              : 'bg-[#FBF7F0] border-amber-900/15 text-[#2C1E16]'
                          }`}
                        >
                          <span>{ad.label}</span>
                          <span className="text-amber-800 font-semibold">+{formatIDR(ad.price)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={addDrinkToOrder}
              className="w-full py-3 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              + Tambahkan ke Pre-Order ({formatIDR(currentPrice)}) · +15 Poin
            </button>
          </div>
        </div>

        {/* Right 4 cols: Pickup Schedule, Loyalty Redemption & Checkout */}
        <aside className="lg:col-span-4 lg:sticky lg:top-16 bg-white rounded-2xl border border-amber-900/15 p-5 shadow-sm space-y-4">
          <h3 className="font-serif-editorial text-xl font-bold border-b border-amber-900/10 pb-3">
            Pre-Order &amp; Pickup Bar
          </h3>

          <div className="space-y-3">
            <label className="block">
              <span className="text-xs font-semibold text-stone-700">Pilih Outlet Pickup</span>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs bg-[#FBF7F0]"
              >
                <option>Seduh Jiwa — Senopati Roastery</option>
                <option>Seduh Jiwa — SCBD Coffee Bar</option>
                <option>Seduh Jiwa — Kemang Courtyard</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-stone-700">Jadwal Pickup</span>
              <select
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs bg-[#FBF7F0]"
              >
                <option>ASAP (±10 menit lagi)</option>
                <option>Hari ini · 10:00 WIB</option>
                <option>Hari ini · 13:30 WIB</option>
                <option>Hari ini · 16:00 WIB</option>
              </select>
            </label>
          </div>

          {/* Cart items */}
          {cart.length === 0 ? (
            <div className="py-6 text-center text-xs text-stone-500 bg-[#FBF7F0] rounded-xl">
              Pilih kopi atau pastry di sebelah kiri untuk memulai pre-order.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {cart.map((c) => (
                <div key={c.key} className="p-3 rounded-xl bg-[#FBF7F0] border border-amber-900/10 space-y-1">
                  <div className="flex justify-between gap-2 text-xs font-bold">
                    <span>{c.name}</span>
                    <span>{formatIDR(c.unitPrice * c.qty)}</span>
                  </div>
                  <div className="text-[11px] text-stone-600">
                    {c.isBeverage ? `${c.size} · ${c.sugar} · ${c.ice}` : c.size}
                  </div>
                  {c.addons.length > 0 && (
                    <div className="text-[10px] text-amber-800">+ {c.addons.join(', ')}</div>
                  )}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => updateQty(c.key, -1)}
                      className="w-6 h-6 rounded bg-white border border-stone-300 text-xs font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-xs font-semibold">{c.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(c.key, 1)}
                      className="w-6 h-6 rounded bg-white border border-stone-300 text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Loyalty Redeem Toggle */}
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={redeemPoints}
              onChange={(e) => setRedeemPoints(e.target.checked)}
              className="mt-0.5 accent-amber-800"
            />
            <div className="text-xs">
              <div className="font-bold text-amber-950">Tukarkan 100 Poin Loyalty</div>
              <div className="text-[11px] text-amber-800">
                Potongan langsung Rp 15.000 (min. belanja Rp 20.000)
              </div>
            </div>
          </label>

          {/* Totals */}
          <div className="border-t border-amber-900/10 pt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span>{formatIDR(subtotal)}</span>
            </div>
            {discountFromPoints > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Diskon Tukar Poin</span>
                <span>-{formatIDR(discountFromPoints)}</span>
              </div>
            )}
            <div className="flex justify-between text-stone-600">
              <span>Poin Diperoleh</span>
              <span className="font-semibold text-amber-800">+{earnedPoints} Poin</span>
            </div>
            <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-amber-900/10">
              <span>Total Bayar</span>
              <span className="text-amber-900">{formatIDR(finalTotal)}</span>
            </div>
          </div>

          <form onSubmit={handleCompletePreOrder} className="space-y-3">
            <input
              type="text"
              required
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Nama Member / Pickup"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#2C1E16] hover:bg-amber-950 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              Simulasikan Pre-Order &amp; Ambil Tanpa Antre
            </button>
          </form>
        </aside>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
