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
// DEMO 11: GRAND ARUNA RESORT — HOTEL & RESORT
// Luxury hospitality (NOT an e-commerce store!). Check-in/Check-out dates,
// Guest count, Room availability simulation, Room details & amenities,
// Meal plan selector, Nightly breakdown & Booking summary
// ============================================================================
interface HotelRoom {
  id: string;
  name: string;
  sizeSqm: number;
  maxGuests: number;
  bedType: string;
  view: string;
  pricePerNight: number;
  availableCount: number;
  amenities: string[];
  image: string;
  description: string;
}

const HOTEL_ROOMS: HotelRoom[] = [
  {
    id: 'RM-DLX',
    name: 'Deluxe Garden Terrace King',
    sizeSqm: 48,
    maxGuests: 2,
    bedType: '1 King Bed / Twin',
    view: 'Tropical Garden',
    pricePerNight: 1850000,
    availableCount: 5,
    amenities: ['Balkon Pribadi', 'Bathtub Marmer', 'Rain Shower', 'Espresso Machine', 'Wi-Fi 300 Mbps'],
    image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=700&q=80',
    description: 'Kamar luas bernuansa kayu jati hangat dengan teras pribadi menghadap taman tropis yang tenang.',
  },
  {
    id: 'RM-LAG',
    name: 'Lagoon Direct-Pool Access Room',
    sizeSqm: 56,
    maxGuests: 3,
    bedType: '1 King Bed + Daybed',
    view: 'Direct Lagoon Pool',
    pricePerNight: 2650000,
    availableCount: 2,
    amenities: ['Akses Kolam Langsung', 'Sun Lounger Pribadi', 'Bathtub Terrazzo', 'Minibar Harian'],
    image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=700&q=80',
    description: 'Melangkah langsung dari teras kamar ke kolam laguna air jernih sepanjang 120 meter.',
  },
  {
    id: 'RM-OCN',
    name: 'Oceanfront Panorama Suite',
    sizeSqm: 78,
    maxGuests: 4,
    bedType: '1 King Bed + Living Lounge',
    view: '180° Indian Ocean',
    pricePerNight: 3450000,
    availableCount: 3,
    amenities: ['Akses Aruna Club Lounge', 'Afternoon Tea Gratis', 'Ruang Tamu Terpisah', 'Bathtub View Laut'],
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=700&q=80',
    description: 'Suite tepi samudra dengan jendela kaca penuh dan hak istimewa Club Lounge sepanjang hari.',
  },
  {
    id: 'RM-PRE',
    name: 'Aruna Presidential Cliff Villa',
    sizeSqm: 185,
    maxGuests: 6,
    bedType: '2 Master Bedrooms',
    view: 'Cliffside Ocean Sunset',
    pricePerNight: 8900000,
    availableCount: 1,
    amenities: ['Private Infinity Pool', '24-Hour Personal Butler', 'Airport Limousine PP', 'Private Dining Gazebo'],
    image: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=700&q=80',
    description: 'Puncak kemewahan resor di tepi tebing Nusa Dua dengan layanan butler pribadi 24 jam.',
  },
];

export const HotelDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [checkIn, setCheckIn] = useState('2026-12-24');
  const [checkOut, setCheckOut] = useState('2026-12-27');
  const [guests, setGuests] = useState(2);
  const [mealPlan, setMealPlan] = useState<'room' | 'breakfast' | 'halfboard'>('breakfast');
  const [selectedRoom, setSelectedRoom] = useState<HotelRoom>(HOTEL_ROOMS[2]);
  const [guestName, setGuestName] = useState('');
  const [specialRequest, setSpecialRequest] = useState('Late check-out jika tersedia');

  const nights = useMemo(() => {
    const a = new Date(checkIn).getTime();
    const b = new Date(checkOut).getTime();
    if (isNaN(a) || isNaN(b) || b <= a) return 1;
    return Math.max(1, Math.round((b - a) / (1000 * 60 * 60 * 24)));
  }, [checkIn, checkOut]);

  const mealAddonPerNight = mealPlan === 'halfboard' ? 650000 : mealPlan === 'breakfast' ? 250000 : 0;
  const roomSubtotal = (selectedRoom.pricePerNight + mealAddonPerNight) * nights;
  const taxAndService = Math.round(roomSubtotal * 0.21);
  const totalStay = roomSubtotal + taxAndService;

  const availableRooms = HOTEL_ROOMS.filter((r) => r.maxGuests >= guests);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      <header className="bg-white/95 backdrop-blur border-b border-stone-200 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="text-xl sm:text-2xl tracking-[0.16em] font-semibold text-slate-950 uppercase" style={{ fontFamily: "'Playfair Display', serif" }}>
            GRAND ARUNA
          </div>
          <nav className="hidden md:flex items-center gap-6 text-xs uppercase tracking-widest text-stone-600">
            <a href="#aruna-search" className="hover:text-slate-950">Cek Ketersediaan</a>
            <a href="#aruna-rooms" className="hover:text-slate-950">Kamar &amp; Suite</a>
            <a href="#aruna-summary" className="hover:text-slate-950">Reservasi</a>
          </nav>
          <span className="text-xs font-mono text-stone-600">Nusa Dua · Bali</span>
        </div>
      </header>

      {/* Immersive Resort Hero + Floating Availability Search Strip */}
      <section id="aruna-search" className="relative bg-slate-950 text-white">
        <div className="relative min-h-[420px] flex items-end">
          <DemoImage src={config.heroImage} alt="GRAND ARUNA Resort" accentColor="#0F172A" className="absolute inset-0 w-full h-full object-cover opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pb-12 pt-16 w-full space-y-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs uppercase tracking-[0.25em] text-amber-200">Five-Star Oceanfront Sanctuary</p>
              <h1 className="text-4xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: "'Playfair Display', serif" }}>
                Ketenangan Samudra dalam Kemewahan Resor Bintang Lima
              </h1>
            </div>

            {/* Availability Search Bar */}
            <div className="bg-white text-slate-900 rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end shadow-xl">
              <div className="lg:col-span-3 text-xs">
                <label className="block font-semibold text-stone-500 uppercase tracking-wider mb-1">Check-In</label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300"
                />
              </div>
              <div className="lg:col-span-3 text-xs">
                <label className="block font-semibold text-stone-500 uppercase tracking-wider mb-1">Check-Out</label>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300"
                />
              </div>
              <div className="lg:col-span-2 text-xs">
                <label className="block font-semibold text-stone-500 uppercase tracking-wider mb-1">Jumlah Tamu</label>
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 bg-white"
                >
                  {[1, 2, 3, 4, 5, 6].map((g) => (
                    <option key={g} value={g}>{g} Tamu</option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-4 flex items-center justify-between bg-stone-100 rounded-xl px-4 py-2.5 text-xs">
                <div>
                  <span className="text-stone-500 block">Durasi Menginap</span>
                  <strong className="text-slate-950 font-mono text-sm">{nights} Malam · {availableRooms.length} Tipe Tersedia</strong>
                </div>
                <a href="#aruna-rooms" className="px-4 py-2 rounded-lg bg-slate-950 text-white font-semibold">
                  Pilih Kamar
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Room Catalog */}
        <div id="aruna-rooms" className="lg:col-span-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-slate-950" style={{ fontFamily: "'Playfair Display', serif" }}>
              Kamar &amp; Suite Tersedia ({availableRooms.length})
            </h2>
            <span className="text-xs text-stone-500">Harga per malam belum termasuk pajak &amp; layanan</span>
          </div>

          <div className="space-y-5">
            {availableRooms.map((rm) => {
              const isSelected = selectedRoom.id === rm.id;
              return (
                <article
                  key={rm.id}
                  className={`bg-white rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 transition-all ${
                    isSelected ? 'border-slate-950 ring-2 ring-slate-950/10' : 'border-stone-200'
                  }`}
                >
                  <div className="md:col-span-5 aspect-[16/11] md:aspect-auto bg-stone-100 overflow-hidden">
                    <DemoImage src={rm.image} alt={rm.name} accentColor="#0F172A" className="w-full h-full object-cover" />
                  </div>
                  <div className="md:col-span-7 p-5 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-stone-500">
                        <span>{rm.sizeSqm} m² · {rm.view} · Maks. {rm.maxGuests} Tamu</span>
                        <span className="text-emerald-700 font-semibold">Tersisa {rm.availableCount} kamar</span>
                      </div>
                      <h3 className="text-xl font-semibold text-slate-950" style={{ fontFamily: "'Playfair Display', serif" }}>
                        {rm.name}
                      </h3>
                      <p className="text-xs text-stone-600 leading-relaxed">{rm.description}</p>
                      <div className="text-[11px] text-stone-600 pt-1">
                        Fasilitas: {rm.amenities.join(' · ')}
                      </div>
                    </div>
                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-lg text-slate-950 tabular-nums">
                          {formatIDR(rm.pricePerNight)}
                        </span>
                        <span className="text-xs text-stone-500"> / malam</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRoom(rm);
                          onNotify(`${rm.name} dipilih untuk ${nights} malam.`);
                        }}
                        className={`px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                          isSelected ? 'bg-slate-950 text-white' : 'border border-slate-900 text-slate-950 hover:bg-slate-950 hover:text-white'
                        }`}
                      >
                        {isSelected ? '✓ Kamar Terpilih' : 'Pilih Kamar'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Reservation Summary Sidebar */}
        <aside id="aruna-summary" className="lg:col-span-4 bg-white border border-stone-200 rounded-2xl p-6 space-y-4 sticky top-32">
          <h3 className="text-lg font-semibold text-slate-950 border-b border-stone-100 pb-3" style={{ fontFamily: "'Playfair Display', serif" }}>
            Ringkasan Reservasi
          </h3>
          <div className="text-xs space-y-1.5">
            <div className="font-bold text-sm text-slate-950">{selectedRoom.name}</div>
            <div className="text-stone-600">{checkIn} → {checkOut} ({nights} Malam · {guests} Tamu)</div>
          </div>

          <div className="space-y-2 text-xs">
            <label className="font-semibold text-stone-700 block">Pilihan Paket Makan</label>
            {[
              { id: 'room', label: 'Room Only', add: 0 },
              { id: 'breakfast', label: 'Sarapan Prasmanan (+Rp 250rb/mlm)', add: 250000 },
              { id: 'halfboard', label: 'Half-Board Sarapan & Dinner (+Rp 650rb/mlm)', add: 650000 },
            ].map((mp) => (
              <label key={mp.id} className="flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 cursor-pointer">
                <input
                  type="radio"
                  name="mealPlan"
                  checked={mealPlan === mp.id}
                  onChange={() => setMealPlan(mp.id as any)}
                />
                <span>{mp.label}</span>
              </label>
            ))}
          </div>

          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Nama Lengkap Tamu (Simulasi)"
            className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-xs"
          />
          <input
            type="text"
            value={specialRequest}
            onChange={(e) => setSpecialRequest(e.target.value)}
            placeholder="Permintaan Khusus (Opsional)"
            className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-xs"
          />

          <div className="space-y-1.5 text-xs pt-2 border-t border-stone-100">
            <div className="flex justify-between text-stone-600">
              <span>Kamar &amp; Paket ({nights} malam)</span>
              <span className="font-mono tabular-nums">{formatIDR(roomSubtotal)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Pajak &amp; Layanan Resor (21%)</span>
              <span className="font-mono tabular-nums">{formatIDR(taxAndService)}</span>
            </div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-stone-200">
              <span>Total Estimasi</span>
              <span className="font-mono text-slate-950 tabular-nums">{formatIDR(totalStay)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onSimulationDone({
                title: 'Simulasi Reservasi GRAND ARUNA Resort Terkonfirmasi',
                referenceCode: generateSimCode('ARUNA'),
                customerName: guestName || 'Tamu Resor Demo',
                totalAmount: totalStay,
                details: [
                  { label: 'Tipe Kamar', value: selectedRoom.name },
                  { label: 'Check-In / Check-Out', value: `${checkIn} s/d ${checkOut} (${nights} malam)` },
                  { label: 'Tamu & Paket', value: `${guests} Tamu · ${mealPlan}` },
                  { label: 'Permintaan Khusus', value: specialRequest || '-' },
                ],
              })
            }
            className="w-full py-3.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            Konfirmasi Reservasi (Simulasi)
          </button>
        </aside>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

// ============================================================================
// DEMO 12: VILLA NATURE — VILLA & HOMESTAY
// Natural tropical luxury. Guest capacity, bedroom count, Private Pool filter,
// Visual Availability Calendar, Stay Packages & Villa Reservation
// ============================================================================
interface VillaProperty {
  id: string;
  name: string;
  location: string;
  bedrooms: number;
  maxGuests: number;
  hasPrivatePool: boolean;
  pricePerNight: number;
  bookedDays: number[]; // Day numbers of Dec 2026 already booked
  gallery: string[];
  highlights: string[];
}

const VILLAS: VillaProperty[] = [
  {
    id: 'VL-01',
    name: 'Villa Sawah Serenity',
    location: 'Tegallalang, Ubud',
    bedrooms: 2,
    maxGuests: 4,
    hasPrivatePool: true,
    pricePerNight: 2400000,
    bookedDays: [4, 5, 11, 12, 18, 19, 25, 26],
    gallery: [
      'https://images.unsplash.com/photo-1602002418082-a4443e081dd1?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
    ],
    highlights: ['Infinity Pool 9m', 'View Terasering Sawah', 'Dapur Lengkap', 'Gazebo Yoga'],
  },
  {
    id: 'VL-02',
    name: 'Villa Canopy Forest Retreat',
    location: 'Payangan, Bali',
    bedrooms: 3,
    maxGuests: 6,
    hasPrivatePool: true,
    pricePerNight: 3650000,
    bookedDays: [2, 3, 14, 15, 24, 25],
    gallery: [
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=800&q=80',
    ],
    highlights: ['Private Heated Pool', 'Arsitektur Bambu Tropis', 'Outdoor Jacuzzi', 'Chef On-Call'],
  },
  {
    id: 'VL-03',
    name: 'Bungalow Teak Garden Sanctuary',
    location: 'Sayan, Ubud',
    bedrooms: 1,
    maxGuests: 2,
    hasPrivatePool: false,
    pricePerNight: 1250000,
    bookedDays: [6, 7, 20, 21],
    gallery: [
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1602002418082-a4443e081dd1?auto=format&fit=crop&w=800&q=80',
    ],
    highlights: ['Shared River Pool', 'Bathtub Batu Alam', 'Teras Hutan Pribadi', 'Sarapan Organik'],
  },
];

const VILLA_PACKAGES = [
  { id: 'FLT', name: 'Floating Tropical Breakfast (2 Pax)', price: 350000 },
  { id: 'SPA', name: 'In-Villa Balinese Couple Spa 90 Menit', price: 780000 },
  { id: 'BBQ', name: 'Private Chef Sunset BBQ Dinner', price: 1100000 },
];

export const VillaDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [onlyPool, setOnlyPool] = useState(false);
  const [minBeds, setMinBeds] = useState(1);
  const [activeVilla, setActiveVilla] = useState<VillaProperty>(VILLAS[0]);
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [selectedDays, setSelectedDays] = useState<number[]>([21, 22]);
  const [stayPackages, setStayPackages] = useState<string[]>(['FLT']);
  const [guestName, setGuestName] = useState('');

  const filteredVillas = VILLAS.filter((v) => {
    if (onlyPool && !v.hasPrivatePool) return false;
    if (v.bedrooms < minBeds) return false;
    return true;
  });

  const toggleDay = (day: number) => {
    if (activeVilla.bookedDays.includes(day)) {
      onNotify(`Tanggal ${day} Des sudah terpesan di ${activeVilla.name}.`);
      return;
    }
    setSelectedDays((prev) =>
      prev.includes(day) ? (prev.length > 1 ? prev.filter((d) => d !== day) : prev) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const nights = selectedDays.length;
  const packageTotal = VILLA_PACKAGES.filter((p) => stayPackages.includes(p.id)).reduce((s, p) => s + p.price, 0);
  const grandTotal = activeVilla.pricePerNight * nights + packageTotal;

  return (
    <div className="min-h-screen bg-[#F3F6F1] text-stone-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      <header className="bg-[#F3F6F1]/95 backdrop-blur border-b border-emerald-900/10 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="text-xl sm:text-2xl font-semibold text-emerald-950" style={{ fontFamily: "'Playfair Display', serif" }}>
            VILLA <span className="italic font-normal text-emerald-700">Nature</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-emerald-950">
              <input type="checkbox" checked={onlyPool} onChange={(e) => setOnlyPool(e.target.checked)} />
              <span>Hanya Private Pool</span>
            </label>
            <select
              value={minBeds}
              onChange={(e) => setMinBeds(Number(e.target.value))}
              className="px-3 py-1.5 rounded-lg border border-emerald-900/20 bg-white text-xs"
            >
              <option value={1}>Min. 1 Kamar</option>
              <option value={2}>Min. 2 Kamar</option>
              <option value={3}>Min. 3 Kamar</option>
            </select>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Villa Selector Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {filteredVillas.map((v) => {
            const active = v.id === activeVilla.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setActiveVilla(v);
                  setGalleryIdx(0);
                  const openDays = [16, 17, 22, 23].filter((d) => !v.bookedDays.includes(d));
                  setSelectedDays(openDays.slice(0, 2));
                }}
                className={`text-left bg-white rounded-2xl border overflow-hidden cursor-pointer transition-all ${
                  active ? 'border-emerald-700 ring-2 ring-emerald-700/20' : 'border-stone-200 hover:border-emerald-400'
                }`}
              >
                <div className="aspect-[16/10] bg-stone-100 overflow-hidden">
                  <DemoImage src={v.gallery[0]} alt={v.name} accentColor="#15803D" className="w-full h-full object-cover" />
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-[11px] text-emerald-700 font-semibold">
                    {v.location} · {v.bedrooms} KT · Maks. {v.maxGuests} Tamu {v.hasPrivatePool ? '· Private Pool' : ''}
                  </div>
                  <div className="font-bold text-base text-stone-950">{v.name}</div>
                  <div className="font-mono font-bold text-sm text-emerald-800 tabular-nums">
                    {formatIDR(v.pricePerNight)} <span className="text-xs text-stone-500 font-sans font-normal">/ malam</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Villa Gallery + Interactive Availability Calendar + Stay Packages */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Property Gallery */}
            <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden">
              <div className="aspect-[16/10] bg-stone-100 overflow-hidden relative">
                <DemoImage
                  src={activeVilla.gallery[galleryIdx] || activeVilla.gallery[0]}
                  alt={activeVilla.name}
                  accentColor="#15803D"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 right-3 flex gap-2">
                  {activeVilla.gallery.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setGalleryIdx(idx)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        galleryIdx === idx ? 'bg-emerald-800 text-white' : 'bg-white/90 text-stone-800'
                      }`}
                    >
                      Foto {idx + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-6 space-y-2">
                <h2 className="text-2xl font-semibold text-emerald-950" style={{ fontFamily: "'Playfair Display', serif" }}>
                  {activeVilla.name}
                </h2>
                <p className="text-xs text-stone-600">{activeVilla.highlights.join(' · ')}</p>
              </div>
            </div>

            {/* Interactive Visual Availability Calendar (Dec 2026) */}
            <div className="bg-white border border-stone-200 rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-base text-emerald-950">Kalender Ketersediaan — Desember 2026</h3>
                  <p className="text-xs text-stone-500">Klik tanggal yang tersedia untuk memilih malam menginap Anda.</p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-stone-600">
                  <span>■ Tersedia</span>
                  <span className="text-emerald-700 font-bold">■ Dipilih</span>
                  <span className="text-stone-400 line-through">Terisi</span>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-2 text-center text-xs font-mono">
                {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                  const booked = activeVilla.bookedDays.includes(day);
                  const picked = selectedDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={booked}
                      onClick={() => toggleDay(day)}
                      className={`py-2.5 rounded-xl border font-semibold transition-colors ${
                        booked
                          ? 'bg-stone-100 text-stone-400 border-stone-200 line-through cursor-not-allowed'
                          : picked
                          ? 'bg-emerald-700 text-white border-emerald-700 cursor-pointer'
                          : 'bg-white text-stone-800 border-stone-200 hover:border-emerald-600 cursor-pointer'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Stay Packages & Villa Reservation */}
          <aside className="lg:col-span-5 bg-white border border-stone-200 rounded-3xl p-6 space-y-4 sticky top-32">
            <h3 className="text-lg font-semibold text-emerald-950 border-b border-stone-100 pb-3" style={{ fontFamily: "'Playfair Display', serif" }}>
              Reservasi {activeVilla.name}
            </h3>
            <div className="text-xs text-stone-600">
              Tanggal dipilih: <strong className="text-emerald-900 font-mono">{selectedDays.map((d) => `${d} Des`).join(', ')}</strong> ({nights} malam)
            </div>

            <div className="space-y-2 text-xs">
              <span className="font-semibold text-stone-700 block">Tambahkan Pengalaman Menginap:</span>
              {VILLA_PACKAGES.map((pk) => {
                const checked = stayPackages.includes(pk.id);
                return (
                  <label key={pk.id} className="flex items-center justify-between gap-2 p-3 rounded-xl border border-stone-200 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setStayPackages((p) => (p.includes(pk.id) ? p.filter((x) => x !== pk.id) : [...p, pk.id]))
                        }
                      />
                      <span>{pk.name}</span>
                    </span>
                    <span className="font-mono text-emerald-800 shrink-0">+{formatIDR(pk.price)}</span>
                  </label>
                );
              })}
            </div>

            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Nama Pemesan Villa (Simulasi)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-xs"
            />

            <div className="space-y-1.5 text-xs pt-2 border-t border-stone-100">
              <div className="flex justify-between text-stone-600">
                <span>Sewa Villa ({nights} malam)</span>
                <span className="font-mono tabular-nums">{formatIDR(activeVilla.pricePerNight * nights)}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Paket Tambahan</span>
                <span className="font-mono tabular-nums">{formatIDR(packageTotal)}</span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2 border-t border-stone-200">
                <span>Total Simulasi</span>
                <span className="font-mono text-emerald-800 tabular-nums">{formatIDR(grandTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onSimulationDone({
                  title: 'Simulasi Reservasi VILLA NATURE Terkonfirmasi',
                  referenceCode: generateSimCode('VLA'),
                  customerName: guestName || 'Tamu Villa Demo',
                  totalAmount: grandTotal,
                  details: [
                    { label: 'Properti', value: `${activeVilla.name} (${activeVilla.location})` },
                    { label: 'Tanggal Menginap', value: `${selectedDays.map((d) => `${d} Des`).join(', ')} (${nights} malam)` },
                    { label: 'Paket Tambahan', value: VILLA_PACKAGES.filter((p) => stayPackages.includes(p.id)).map((p) => p.name).join(', ') || 'Tidak ada' },
                  ],
                })
              }
              className="w-full py-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold cursor-pointer"
            >
              Reservasi Villa (Simulasi)
            </button>
          </aside>
        </div>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
