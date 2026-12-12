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
 * DEMO 23: WEDDING ORGANIZER — EVERAFTER Wedding
 * ========================================================================== */

const DECOR_OPTIONS = [
  { id: 'dec-garden', label: 'Botanical Glasshouse & Fresh White Florals', price: 28000000 },
  { id: 'dec-royal', label: 'Royal Crystal Ballroom & Chandelier Stage', price: 48000000 },
  { id: 'dec-heritage', label: 'Modern Heritage Gebyok & Warm Candlelight', price: 36000000 },
];

const MEDIA_OPTIONS = [
  { id: 'med-std', label: 'Foto & Cinematic Highlight Film (2 Fotografer)', price: 18000000 },
  { id: 'med-sde', label: 'Full Day + Same-Day Edit + Pre-Wedding Session', price: 32000000 },
];

const EXTRA_VENDORS = [
  { id: 'ent-orch', label: 'Chamber Acoustic & Wedding Singer', price: 14000000 },
  { id: 'mc-pro', label: 'Bilingual Master of Ceremony', price: 8500000 },
  { id: 'attire', label: 'Bridal Gown & Family Attire Styling', price: 24000000 },
];

export const WeddingOrganizerDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [selectedPkgId, setSelectedPkgId] = useState<string>(config.items[0].id);
  const [guestCount, setGuestCount] = useState<number>(250);
  const [decorId, setDecorId] = useState<string>(DECOR_OPTIONS[0].id);
  const [mediaId, setMediaId] = useState<string>(MEDIA_OPTIONS[0].id);
  const [selectedExtras, setSelectedExtras] = useState<string[]>(['mc-pro']);
  const [activeGalleryIdx, setActiveGalleryIdx] = useState<number>(0);

  const [coupleNames, setCoupleNames] = useState<string>('');
  const [weddingDate, setWeddingDate] = useState<string>('2027-06-12');
  const [consultMode, setConsultMode] = useState<string>('Private Lounge Meeting');

  const pkg = config.items.find((i) => i.id === selectedPkgId) || config.items[0];
  const decor = DECOR_OPTIONS.find((d) => d.id === decorId) || DECOR_OPTIONS[0];
  const media = MEDIA_OPTIONS.find((m) => m.id === mediaId) || MEDIA_OPTIONS[0];

  const toggleExtra = (id: string) => {
    setSelectedExtras((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Budget estimator calculation
  const baseVenueAndWo = Math.round(pkg.price * 0.45);
  const cateringEstimate = guestCount * 285000;
  const extrasEstimate = EXTRA_VENDORS.filter((v) => selectedExtras.includes(v.id)).reduce(
    (s, v) => s + v.price,
    0
  );
  const totalBudget = baseVenueAndWo + cateringEstimate + decor.price + media.price + extrasEstimate;

  const handleRequestWeddingConsult = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Estimasi Budget & Konsultasi Pernikahan Berhasil Disimulasikan',
      referenceCode: generateSimCode('WED'),
      customerName: coupleNames.trim() || 'Calon Pengantin EVERAFTER',
      totalAmount: totalBudget,
      details: [
        { label: 'Paket Dasar & Venue', value: pkg.name },
        { label: 'Rencana Tanggal & Tamu', value: `${weddingDate} · ${guestCount} Tamu` },
        { label: 'Tema Dekorasi', value: decor.label },
        { label: 'Dokumentasi', value: media.label },
        { label: 'Jadwal Konsultasi', value: consultMode },
      ],
      note: 'Versi penuh Smart Tech menyediakan wedding planner dashboard, RSVP tamu QR Code, manajemen vendor, dan jadwal cicilan pembayaran.',
    });
  };

  return (
    <div className="min-h-screen bg-[#FCF9F7] text-stone-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Editorial Wedding Hero */}
      <header className="bg-[#3B0F1E] text-rose-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-11 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="text-[11px] uppercase tracking-[0.28em] text-rose-300 font-semibold">
              {config.businessName} · Bespoke Wedding &amp; Styling
            </div>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold leading-tight text-white">
              {config.heroHeadline}
            </h1>
            <p className="text-sm text-rose-100/80 leading-relaxed">{config.heroSubtitle}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              {config.stats.map((s) => (
                <div key={s.label} className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15">
                  <div className="text-xs font-bold text-white">{s.value}</div>
                  <div className="text-[10px] text-rose-200">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-rose-200/20 shadow-2xl aspect-[16/10]">
              <DemoImage
                src={config.items[activeGalleryIdx]?.image || config.heroImage}
                alt="Wedding Showcase"
                accentColor="#9F1239"
                className="w-full h-full object-cover"
              />
            </div>
            {/* Interactive Gallery Strip */}
            <div className="grid grid-cols-4 gap-2 mt-2.5">
              {config.items.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveGalleryIdx(idx)}
                  className={`aspect-[16/10] rounded-lg overflow-hidden border-2 cursor-pointer ${
                    activeGalleryIdx === idx ? 'border-rose-300' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <DemoImage src={item.image} alt={item.name} accentColor="#9F1239" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 cols: Package + Budget Configurator */}
        <div className="lg:col-span-7 space-y-6">
          <section className="space-y-3">
            <h2 className="font-serif-editorial text-2xl font-bold text-stone-900">
              1. Pilih Koleksi Venue &amp; Paket Pernikahan
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {config.items.map((item, idx) => {
                const active = item.id === pkg.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedPkgId(item.id);
                      setActiveGalleryIdx(idx);
                      onNotify(`Paket ${item.name} dimuat ke kalkulator budget.`);
                    }}
                    className={`rounded-2xl bg-white border overflow-hidden cursor-pointer transition-all ${
                      active
                        ? 'border-rose-800 ring-2 ring-rose-700/20 shadow-md'
                        : 'border-stone-200 hover:border-rose-300'
                    }`}
                  >
                    <div className="aspect-[16/9] overflow-hidden">
                      <DemoImage src={item.image} alt={item.name} accentColor="#9F1239" className="w-full h-full object-cover" />
                    </div>
                    <div className="p-4 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                        {item.category}
                      </span>
                      <h3 className="font-serif-editorial font-bold text-base text-stone-900">
                        {item.name}
                      </h3>
                      <p className="text-xs text-stone-600 line-clamp-2">{item.description}</p>
                      <div className="text-sm font-bold text-rose-900 pt-1">
                        Mulai {formatIDR(item.price)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Interactive Budget Configurator */}
          <section className="bg-white rounded-2xl border border-rose-200/70 p-6 shadow-sm space-y-5">
            <h2 className="font-serif-editorial text-2xl font-bold text-stone-900">
              2. Kalkulator Budget Pernikahan Interaktif
            </h2>

            {/* Guests & Catering Slider */}
            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span>Estimasi Jumlah Tamu (Buffet &amp; Food Stall)</span>
                <span className="text-rose-800">{guestCount} Tamu ({formatIDR(cateringEstimate)})</span>
              </div>
              <input
                type="range"
                min={100}
                max={600}
                step={50}
                value={guestCount}
                onChange={(e) => setGuestCount(Number(e.target.value))}
                className="w-full accent-rose-800"
              />
              <div className="flex justify-between text-[10px] text-stone-500 mt-0.5">
                <span>100 Tamu (Intimate)</span>
                <span>350 Tamu</span>
                <span>600 Tamu (Grand)</span>
              </div>
            </div>

            {/* Decoration */}
            <div>
              <div className="text-xs font-bold text-stone-800 mb-2">Konsep Dekorasi &amp; Floral</div>
              <div className="space-y-2">
                {DECOR_OPTIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDecorId(d.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer ${
                      decorId === d.id
                        ? 'bg-rose-50 border-rose-800 text-rose-950 font-semibold'
                        : 'bg-stone-50 border-stone-200 text-stone-700'
                    }`}
                  >
                    <span>{d.label}</span>
                    <span className="font-bold text-rose-900">{formatIDR(d.price)}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Photography */}
            <div>
              <div className="text-xs font-bold text-stone-800 mb-2">Paket Fotografi &amp; Cinema</div>
              <div className="space-y-2">
                {MEDIA_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMediaId(m.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer ${
                      mediaId === m.id
                        ? 'bg-rose-50 border-rose-800 text-rose-950 font-semibold'
                        : 'bg-stone-50 border-stone-200 text-stone-700'
                    }`}
                  >
                    <span>{m.label}</span>
                    <span className="font-bold text-rose-900">{formatIDR(m.price)}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Extra Vendors */}
            <div>
              <div className="text-xs font-bold text-stone-800 mb-2">Vendor Tambahan (Opsional)</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {EXTRA_VENDORS.map((v) => {
                  const active = selectedExtras.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => toggleExtra(v.id)}
                      className={`p-3 rounded-xl border text-left text-xs cursor-pointer ${
                        active
                          ? 'bg-rose-900 border-rose-900 text-white'
                          : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      <div className="font-semibold leading-snug">{v.label}</div>
                      <div className="text-[11px] opacity-85 mt-1">+{formatIDR(v.price)}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Right 5 cols: Budget Breakdown + Consultation Booking */}
        <form
          onSubmit={handleRequestWeddingConsult}
          className="lg:col-span-5 lg:sticky lg:top-16 bg-white rounded-2xl border border-rose-200 p-6 shadow-sm space-y-4"
        >
          <div className="border-b border-stone-100 pb-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-rose-800">
              Ringkasan Rencana Anggaran
            </div>
            <h3 className="font-serif-editorial text-2xl font-bold text-stone-900">
              {formatIDR(totalBudget)}
            </h3>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>Venue &amp; Tim Wedding Organizer</span>
              <span>{formatIDR(baseVenueAndWo)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Catering ({guestCount} Pax)</span>
              <span>{formatIDR(cateringEstimate)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Dekorasi &amp; Floral</span>
              <span>{formatIDR(decor.price)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Fotografi &amp; Video</span>
              <span>{formatIDR(media.price)}</span>
            </div>
            {extrasEstimate > 0 && (
              <div className="flex justify-between text-stone-600">
                <span>Vendor Tambahan</span>
                <span>{formatIDR(extrasEstimate)}</span>
              </div>
            )}
          </div>

          <div className="border-t border-stone-100 pt-3 space-y-3">
            <input
              type="text"
              required
              value={coupleNames}
              onChange={(e) => setCoupleNames(e.target.value)}
              placeholder="Nama Pasangan (Contoh: Rama & Shinta)"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-stone-700">Rencana Tanggal</span>
                <input
                  type="date"
                  required
                  value={weddingDate}
                  onChange={(e) => setWeddingDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-stone-700">Sesi Konsultasi</span>
                <select
                  value={consultMode}
                  onChange={(e) => setConsultMode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                >
                  <option>Private Lounge Meeting</option>
                  <option>Online Video Call</option>
                  <option>Venue Inspection Tour</option>
                </select>
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#3B0F1E] hover:bg-rose-950 text-white font-semibold text-xs cursor-pointer transition-colors"
          >
            Simulasikan Kunci Tanggal &amp; Konsultasi
          </button>
        </form>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

/* ============================================================================
 * DEMO 24: EVENT VENUE & MEETING SPACE — GRAND HALL
 * ========================================================================== */

interface VenueSpecs {
  id: string;
  areaSqm: string;
  capacities: { Theater: number; Classroom: number; 'U-Shape': number; Banquet: number };
  bookedDays: number[];
}

const VENUE_SPECS: Record<string, VenueSpecs> = {
  'VEN-01': {
    id: 'VEN-01',
    areaSqm: '1.100 m² · Ceiling 9m',
    capacities: { Theater: 1200, Classroom: 650, 'U-Shape': 240, Banquet: 720 },
    bookedDays: [4, 5, 12, 18, 25],
  },
  'VEN-02': {
    id: 'VEN-02',
    areaSqm: '68 m² · Soundproof',
    capacities: { Theater: 36, Classroom: 24, 'U-Shape': 20, Banquet: 18 },
    bookedDays: [3, 9, 14, 21],
  },
  'VEN-03': {
    id: 'VEN-03',
    areaSqm: '420 m² · Tiered Seating',
    capacities: { Theater: 300, Classroom: 180, 'U-Shape': 80, Banquet: 140 },
    bookedDays: [6, 7, 15, 22],
  },
  'VEN-04': {
    id: 'VEN-04',
    areaSqm: '145 m² · Modular Partition',
    capacities: { Theater: 110, Classroom: 80, 'U-Shape': 48, Banquet: 64 },
    bookedDays: [2, 11, 19, 26],
  },
};

const MEETING_PACKAGES = [
  { id: 'half', label: 'Half-Day Meeting (4 Jam + 1x Coffee Break)', multiplier: 0.65 },
  { id: 'full', label: 'Full-Day Meeting (8 Jam + 2x Coffee Break & Lunch)', multiplier: 1.0 },
  { id: 'gala', label: 'Full-Day + Gala Dinner Reception', multiplier: 1.35 },
];

const AV_CATERING_ADDONS = [
  { id: 'led', label: 'LED Videotron & Live Streaming Switcher', price: 7500000 },
  { id: 'sound', label: 'Concert Line-Array Audio + 6 Wireless Mic', price: 4500000 },
  { id: 'coffee', label: 'Artisan Barista Coffee Station (100 Cups)', price: 3200000 },
];

export const EventVenueDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [capacityFilter, setCapacityFilter] = useState<string>('Semua');
  const [selectedVenueId, setSelectedVenueId] = useState<string>(config.items[0].id);
  const [layout, setLayout] = useState<'Theater' | 'Classroom' | 'U-Shape' | 'Banquet'>('Theater');
  const [selectedDay, setSelectedDay] = useState<number>(16);
  const [packageId, setPackageId] = useState<string>('full');
  const [selectedAddons, setSelectedAddons] = useState<string[]>(['sound']);
  const [companyName, setCompanyName] = useState<string>('');
  const [eventTitle, setEventTitle] = useState<string>('Annual Leadership Summit');

  const filteredVenues = useMemo(() => {
    return config.items.filter((v) => {
      const maxCap = VENUE_SPECS[v.id]?.capacities.Theater || 0;
      if (capacityFilter === '<= 100 Pax') return maxCap <= 110;
      if (capacityFilter === '100–400 Pax') return maxCap > 110 && maxCap <= 400;
      if (capacityFilter === '400+ Pax') return maxCap > 400;
      return true;
    });
  }, [config.items, capacityFilter]);

  const activeVenue = config.items.find((i) => i.id === selectedVenueId) || config.items[0];
  const spec = VENUE_SPECS[activeVenue.id] || VENUE_SPECS['VEN-01'];
  const activeCapacity = spec.capacities[layout];
  const pkg = MEETING_PACKAGES.find((p) => p.id === packageId) || MEETING_PACKAGES[1];

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const venuePackageFee = Math.round(activeVenue.price * pkg.multiplier);
  const addonsFee = AV_CATERING_ADDONS.filter((a) => selectedAddons.includes(a.id)).reduce(
    (s, a) => s + a.price,
    0
  );
  const grandTotal = venuePackageFee + addonsFee;

  const handleBookVenue = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Reservasi Ruang Acara Korporat Berhasil Disimulasikan',
      referenceCode: generateSimCode('GHV'),
      customerName: companyName.trim() || 'Korporat GRAND HALL',
      totalAmount: grandTotal,
      details: [
        { label: 'Ruang Acara', value: `${activeVenue.name} (${spec.areaSqm})` },
        { label: 'Nama Acara', value: eventTitle },
        { label: 'Tata Letak & Kapasitas', value: `${layout} Layout (Hingga ${activeCapacity} delegasi)` },
        { label: 'Tanggal Reservasi', value: `${selectedDay} Januari 2027` },
        { label: 'Paket Meeting', value: pkg.label },
      ],
      note: 'Versi penuh Smart Tech menyediakan kalender booking anti-bentrok, pembuatan Banquet Event Order (BEO), dan invoice korporat otomatis.',
    });
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Executive Corporate Venue Hero */}
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-amber-400">
              {config.businessName} · Convention, Ballroom &amp; Boardroom Suites
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {config.heroHeadline}
            </h1>
            <p className="text-sm text-slate-300 max-w-xl">{config.heroSubtitle}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {['Semua', '<= 100 Pax', '100–400 Pax', '400+ Pax'].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setCapacityFilter(cap)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    capacityFilter === cap
                      ? 'bg-amber-400 border-amber-400 text-slate-950'
                      : 'bg-slate-800 border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  Kapasitas: {cap}
                </button>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-slate-700 aspect-[16/10] shadow-2xl">
              <DemoImage src={config.heroImage} alt={config.businessName} accentColor="#1E293B" className="w-full h-full object-cover" />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-9 space-y-8">
        {/* Venue Selector Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredVenues.map((venue) => {
            const sp = VENUE_SPECS[venue.id] || VENUE_SPECS['VEN-01'];
            const active = venue.id === activeVenue.id;
            return (
              <div
                key={venue.id}
                onClick={() => {
                  setSelectedVenueId(venue.id);
                  if (sp.bookedDays.includes(selectedDay)) setSelectedDay(16);
                  onNotify(`Ruang ${venue.name} dipilih.`);
                }}
                className={`bg-white rounded-2xl border overflow-hidden cursor-pointer transition-all ${
                  active
                    ? 'border-slate-900 ring-2 ring-amber-400/50 shadow-lg'
                    : 'border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="aspect-[16/10] relative overflow-hidden">
                  <DemoImage src={venue.image} alt={venue.name} accentColor="#1E293B" className="w-full h-full object-cover" />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-slate-950/85 text-amber-300 text-[10px] font-bold">
                    {venue.category}
                  </span>
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="text-[11px] font-mono text-slate-500">{sp.areaSqm}</div>
                  <h3 className="font-bold text-sm text-slate-900">{venue.name}</h3>
                  <div className="text-xs text-slate-600">
                    Maks. <strong>{sp.capacities.Theater} delegasi</strong> (Theater)
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-slate-900">{formatIDR(venue.price)}</span>
                    <span className="text-[11px] font-semibold text-amber-700">
                      {active ? 'Terpilih ✓' : 'Konfigurasi →'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Layout Selector + Availability Calendar + Reservation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Room Layout Selector */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Konfigurasi Tata Letak Ruang
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">{activeVenue.name}</h2>
                </div>
                <div className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-amber-300 text-xs font-bold">
                  Kapasitas {layout}: {activeCapacity} Orang
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(['Theater', 'Classroom', 'U-Shape', 'Banquet'] as const).map((ly) => (
                  <button
                    key={ly}
                    type="button"
                    onClick={() => setLayout(ly)}
                    className={`p-3.5 rounded-xl border text-center cursor-pointer transition-colors ${
                      layout === ly
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold">{ly}</div>
                    <div className={`text-[11px] mt-0.5 ${layout === ly ? 'text-amber-300' : 'text-slate-500'}`}>
                      {spec.capacities[ly]} Pax
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Availability Calendar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  Kalender Ketersediaan — Januari 2027
                </h3>
                <div className="flex gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded bg-slate-900" /> Dipilih
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded bg-slate-200" /> Terisi
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: 28 }, (_, idx) => idx + 1).map((day) => {
                  const isBooked = spec.bookedDays.includes(day);
                  const isSelected = selectedDay === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={isBooked}
                      onClick={() => setSelectedDay(day)}
                      className={`py-2.5 rounded-lg text-xs font-bold border transition-colors ${
                        isBooked
                          ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                          : isSelected
                            ? 'bg-slate-900 border-slate-900 text-amber-300 cursor-pointer'
                            : 'bg-white border-slate-200 text-slate-800 hover:border-slate-900 cursor-pointer'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Meeting Packages & AV/Catering */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-slate-900">Paket Meeting &amp; Tambahan AV</h3>
              <div className="space-y-2">
                {MEETING_PACKAGES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPackageId(p.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer ${
                      packageId === p.id
                        ? 'bg-slate-900 border-slate-900 text-white font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{p.label}</span>
                    <span className={packageId === p.id ? 'text-amber-300 font-bold' : 'font-bold'}>
                      {formatIDR(Math.round(activeVenue.price * p.multiplier))}
                    </span>
                  </button>
                ))}
              </div>

              <div className="pt-2 space-y-2">
                <div className="text-xs font-bold text-slate-700">Audio-Visual &amp; Catering Add-On</div>
                {AV_CATERING_ADDONS.map((ad) => {
                  const checked = selectedAddons.includes(ad.id);
                  return (
                    <button
                      key={ad.id}
                      type="button"
                      onClick={() => toggleAddon(ad.id)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer ${
                        checked
                          ? 'bg-amber-50 border-amber-500 text-slate-950 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span>{ad.label}</span>
                      <span className="font-bold text-amber-800">+{formatIDR(ad.price)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Corporate Venue Reservation Summary */}
          <form
            onSubmit={handleBookVenue}
            className="lg:col-span-5 lg:sticky lg:top-16 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">Ringkasan Reservasi Venue</h3>

            <div className="rounded-xl bg-slate-900 text-white p-4 space-y-1.5 text-xs">
              <div className="text-amber-300 font-bold">{activeVenue.name}</div>
              <div className="text-slate-300">
                Tanggal: <strong>{selectedDay} Januari 2027</strong> · Layout: <strong>{layout}</strong> ({activeCapacity} pax)
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-700">
                <span className="text-slate-300">Paket Ruang</span>
                <span>{formatIDR(venuePackageFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">AV &amp; Catering Add-On</span>
                <span>{formatIDR(addonsFee)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-amber-300 pt-2 border-t border-slate-700">
                <span>Total Estimasi Event</span>
                <span>{formatIDR(grandTotal)}</span>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Nama Perusahaan / Instansi</span>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Contoh: PT Nusantara Teknologi"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Judul / Jenis Acara</span>
              <input
                type="text"
                required
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              Simulasikan Reservasi Ruang Acara
            </button>
          </form>
        </div>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
