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
 * DEMO 15: TRAVEL AGENCY & TOUR PACKAGE — EXPLORE Indonesia
 * ========================================================================== */

interface TourDetail {
  id: string;
  region: string;
  duration: '1D' | '2D1N' | '3D2N';
  meetingPoint: string;
  privateMultiplier: number;
  included: string[];
  itinerary: { day: string; title: string; activities: string }[];
}

const TOUR_DETAILS: Record<string, TourDetail> = {
  'TRV-01': {
    id: 'TRV-01',
    region: 'NTT · Komodo National Park',
    duration: '3D2N',
    meetingPoint: 'Bandara Komodo (LBJ) / Pelabuhan Labuan Bajo',
    privateMultiplier: 1.35,
    included: ['Kabin Kapal Phinisi AC', 'Makan 7x + Kopi/Teh', 'Alat Snorkeling', 'Dokumentasi Drone & Kamera', 'Tour Leader Berlisensi'],
    itinerary: [
      { day: 'Hari 1', title: 'Pulau Kelor, Manjarite & Kalong Sunset', activities: 'Penjemputan bandara, berlayar ke Pulau Kelor, snorkeling Manjarite, menikmati sunset kelelawar Pulau Kalong.' },
      { day: 'Hari 2', title: 'Pulau Padar, Pink Beach & Pulau Komodo', activities: 'Sunrise trekking puncak Padar, bersantai di Pink Beach, melihat satwa Komodo bersama Ranger, snorkeling Manta Point.' },
      { day: 'Hari 3', title: 'Pulau Kanawa & Kembali ke Labuan Bajo', activities: 'Snorkeling terumbu karang Kanawa, makan siang di kapal, pengantaran kembali ke bandara/hotel.' },
    ],
  },
  'TRV-02': {
    id: 'TRV-02',
    region: 'Jawa Timur · Bromo & Banyuwangi',
    duration: '2D1N',
    meetingPoint: 'Stasiun / Bandara Malang atau Surabaya',
    privateMultiplier: 1.3,
    included: ['Transport HiAce / Innova AC', 'Jeep 4x4 Bromo', 'Hotel Butik 1 Malam', 'Tiket Masuk TN Bromo & Ijen', 'Masker Gas & Headlamp Ijen'],
    itinerary: [
      { day: 'Hari 1', title: 'Sunrise Penanjakan, Kawah Bromo & Pasir Berbisik', activities: 'Start dini hari dengan Jeep 4x4, menyaksikan matahari terbit, eksplorasi kawah & Bukit Teletubbies, menuju Bondowoso.' },
      { day: 'Hari 2', title: 'Blue Fire Kawah Ijen & Drop Off', activities: 'Pendakian ringan Kawah Ijen menyaksikan fenomena api biru, sarapan lokal, kembali ke kota asal.' },
    ],
  },
  'TRV-03': {
    id: 'TRV-03',
    region: 'Bali · Kepulauan Nusa Penida',
    duration: '1D',
    meetingPoint: 'Pelabuhan Sanur, Denpasar',
    privateMultiplier: 1.28,
    included: ['Tiket Fastboat PP Sanur', 'Mobil AC + Driver Lokal', 'Makan Siang Restoran Cliff', 'Tiket Retribusi Wisata'],
    itinerary: [
      { day: 'Hari 1', title: 'Kelingking Beach, Broken Beach, Angel Billabong & Diamond Beach', activities: 'Penyeberangan 07:30 WITA, jelajah tebing ikonik Barat & Timur Nusa Penida, kembali ke Sanur pukul 17:00 WITA.' },
    ],
  },
  'TRV-04': {
    id: 'TRV-04',
    region: 'DI Yogyakarta · Budaya & Kuliner',
    duration: '2D1N',
    meetingPoint: 'Stasiun Tugu / Bandara YIA',
    privateMultiplier: 1.25,
    included: ['Hotel Bintang 4 (1 Malam)', 'Mobil Privat + BBM', 'Jeep Lava Tour Merapi', 'Tiket Candi Borobudur & Prambanan', 'Tur Kuliner Malam'],
    itinerary: [
      { day: 'Hari 1', title: 'Candi Borobudur, Lava Tour Merapi & Kuliner Malam', activities: 'Eksplorasi warisan UNESCO Borobudur, petualangan Jeep Merapi, makan malam gudeg & kopi joss.' },
      { day: 'Hari 2', title: 'Keraton, Taman Sari & Sunset Prambanan', activities: 'Kunjungan sejarah Keraton Yogyakarta, berburu batik, menikmati siluet sunset Candi Prambanan.' },
    ],
  },
};

export const TravelAgencyDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [durationFilter, setDurationFilter] = useState<string>('Semua');
  const [tripType, setTripType] = useState<'open' | 'private'>('open');
  const [selectedTourId, setSelectedTourId] = useState<string>(config.items[0].id);
  const [participants, setParticipants] = useState<number>(2);
  const [departureDate, setDepartureDate] = useState<string>('2026-12-27');
  const [includeAirportTransfer, setIncludeAirportTransfer] = useState<boolean>(false);
  const [travelerName, setTravelerName] = useState<string>('');

  const filteredTours = useMemo(
    () =>
      durationFilter === 'Semua'
        ? config.items
        : config.items.filter((i) => i.category === durationFilter),
    [config.items, durationFilter]
  );

  const selectedTour = config.items.find((i) => i.id === selectedTourId) || config.items[0];
  const detail = TOUR_DETAILS[selectedTour.id] || TOUR_DETAILS['TRV-01'];

  // Dynamic price per participant: Private trip adds premium; group >= 6 gets 10% discount
  const rawPerPerson =
    tripType === 'private'
      ? Math.round(selectedTour.price * detail.privateMultiplier)
      : selectedTour.price;
  const groupDiscountPct = participants >= 6 ? 10 : participants >= 4 ? 5 : 0;
  const effectivePerPerson = Math.round(rawPerPerson * (1 - groupDiscountPct / 100));
  const transferFee = includeAirportTransfer ? 350000 : 0;
  const totalTourPrice = effectivePerPerson * participants + transferFee;

  const handleBookTour = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Booking Paket Wisata Berhasil Disimulasikan',
      referenceCode: generateSimCode('TRIP'),
      customerName: travelerName.trim() || 'Traveler EXPLORE Indonesia',
      totalAmount: totalTourPrice,
      details: [
        { label: 'Paket Destinasi', value: selectedTour.name },
        { label: 'Tipe Perjalanan', value: tripType === 'private' ? 'Private Trip (Eksklusif)' : 'Open Trip (Gabungan)' },
        { label: 'Tanggal Berangkat', value: departureDate },
        { label: 'Jumlah Peserta', value: `${participants} orang (${formatIDR(effectivePerPerson)}/pax)` },
        { label: 'Meeting Point', value: detail.meetingPoint },
      ],
      note: 'Di implementasi penuh Smart Tech, sistem menerbitkan e-voucher itinerary PDF, manajemen kuota keberangkatan, dan pembayaran bertahap.',
    });
  };

  return (
    <div className="min-h-screen bg-[#F5F9FC] text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Travel Magazine Hero */}
      <header className="relative bg-sky-950 text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-sky-300">
              <span className="material-symbols-outlined text-base">travel_explore</span>
              {config.businessName} · ASITA Certified Operator
            </span>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold leading-tight">
              {config.heroHeadline}
            </h1>
            <p className="text-sm sm:text-base text-sky-100/80 max-w-xl">{config.heroSubtitle}</p>

            {/* Trip Mode + Duration Filter Bar */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex rounded-xl bg-sky-900/80 p-1 border border-sky-700">
                <button
                  type="button"
                  onClick={() => setTripType('open')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    tripType === 'open' ? 'bg-white text-sky-950' : 'text-sky-200'
                  }`}
                >
                  Open Trip (Hemat)
                </button>
                <button
                  type="button"
                  onClick={() => setTripType('private')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    tripType === 'private' ? 'bg-white text-sky-950' : 'text-sky-200'
                  }`}
                >
                  Private Trip (Fleksibel)
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {['Semua', '1D', '2D1N', '3D2N'].map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setDurationFilter(dur)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      durationFilter === dur
                        ? 'bg-sky-400 border-sky-300 text-slate-950'
                        : 'bg-sky-900/50 border-sky-700 text-sky-100 hover:border-sky-400'
                    }`}
                  >
                    {dur}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-sky-700/60 shadow-2xl aspect-[4/3]">
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor="#0369A1"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Destination Catalog */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredTours.map((tour) => {
            const d = TOUR_DETAILS[tour.id] || TOUR_DETAILS['TRV-01'];
            const active = tour.id === selectedTour.id;
            const displayPrice =
              tripType === 'private' ? Math.round(tour.price * d.privateMultiplier) : tour.price;
            return (
              <div
                key={tour.id}
                onClick={() => {
                  setSelectedTourId(tour.id);
                  onNotify(`Menampilkan itinerary ${tour.name}`);
                }}
                className={`rounded-2xl bg-white border overflow-hidden cursor-pointer transition-all flex flex-col ${
                  active
                    ? 'border-sky-600 ring-2 ring-sky-500/20 shadow-lg'
                    : 'border-slate-200 hover:border-sky-400'
                }`}
              >
                <div className="aspect-[16/10] relative overflow-hidden">
                  <DemoImage
                    src={tour.image}
                    alt={tour.name}
                    accentColor="#0369A1"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-sky-950/85 text-white text-[10px] font-bold">
                    {tour.category} · {tripType === 'private' ? 'Private' : 'Open Trip'}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-[11px] font-semibold text-sky-700">{d.region}</div>
                    <h3 className="font-bold text-sm text-slate-900 mt-0.5 leading-snug">
                      {tour.name}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">{tour.description}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-end justify-between">
                    <div>
                      <div className="text-[10px] text-slate-500">Mulai dari</div>
                      <div className="text-sm font-bold text-sky-900">
                        {formatIDR(displayPrice)}
                        <span className="text-[10px] font-normal text-slate-500"> /pax</span>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-sky-700">
                      {active ? 'Terpilih ✓' : 'Itinerary →'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Tour Itinerary + Booking Calculator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
                Detail Itinerary &amp; Fasilitas Termasuk
              </div>
              <h2 className="font-serif-editorial text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                {selectedTour.name}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Meeting Point: <strong>{detail.meetingPoint}</strong>
              </p>
            </div>

            {/* Day by day itinerary */}
            <div className="space-y-4">
              {detail.itinerary.map((step) => (
                <div key={step.day} className="flex gap-4">
                  <div className="w-16 shrink-0">
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 text-xs font-bold">
                      {step.day}
                    </span>
                  </div>
                  <div className="flex-1 pb-4 border-b border-slate-100 last:border-0">
                    <h4 className="font-bold text-sm text-slate-900">{step.title}</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{step.activities}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Included facilities */}
            <div className="rounded-xl bg-sky-50 border border-sky-100 p-4">
              <div className="text-xs font-bold text-sky-950 mb-2.5">Fasilitas Sudah Termasuk</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {detail.included.map((inc) => (
                  <div key={inc} className="flex items-center gap-2 text-xs text-sky-900">
                    <span className="material-symbols-outlined text-sm text-sky-600">check_circle</span>
                    <span>{inc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Booking & Price Calculator */}
          <form
            onSubmit={handleBookTour}
            className="lg:col-span-5 lg:sticky lg:top-16 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <h3 className="font-serif-editorial text-xl font-bold text-slate-900">
              Kalkulator &amp; Booking Paket
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTripType('open')}
                className={`p-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  tripType === 'open'
                    ? 'bg-sky-900 border-sky-900 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                Open Trip
                <div className="text-[10px] font-normal opacity-80">Jadwal tetap, hemat</div>
              </button>
              <button
                type="button"
                onClick={() => setTripType('private')}
                className={`p-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  tripType === 'private'
                    ? 'bg-sky-900 border-sky-900 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                Private Trip
                <div className="text-[10px] font-normal opacity-80">Bebas pilih tanggal</div>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Tanggal Berangkat</span>
                <input
                  type="date"
                  required
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </label>

              <div>
                <span className="text-xs font-semibold text-slate-700 block">Jumlah Peserta</span>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setParticipants((p) => Math.max(1, p - 1))}
                    className="w-9 h-9 rounded-lg border border-slate-300 font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <span className="flex-1 text-center font-bold text-sm">{participants} Orang</span>
                  <button
                    type="button"
                    onClick={() => setParticipants((p) => Math.min(20, p + 1))}
                    className="w-9 h-9 rounded-lg border border-slate-300 font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs">
              <span>Tambahan Antar-Jemput Bandara Privat</span>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sky-800">+Rp 350.000</span>
                <input
                  type="checkbox"
                  checked={includeAirportTransfer}
                  onChange={(e) => setIncludeAirportTransfer(e.target.checked)}
                  className="accent-sky-700"
                />
              </div>
            </label>

            <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Harga per Peserta</span>
                <span>{formatIDR(effectivePerPerson)}</span>
              </div>
              {groupDiscountPct > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Diskon Rombongan ({participants} pax)</span>
                  <span>Hemat {groupDiscountPct}%</span>
                </div>
              )}
              {transferFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Antar-Jemput Bandara</span>
                  <span>{formatIDR(transferFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-sky-950 pt-2 border-t border-sky-200">
                <span>Total Estimasi Trip</span>
                <span>{formatIDR(totalTourPrice)}</span>
              </div>
            </div>

            <input
              type="text"
              required
              value={travelerName}
              onChange={(e) => setTravelerName(e.target.value)}
              placeholder="Nama Ketua Rombongan / Pemesan"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              Simulasikan Booking Paket Wisata
            </button>
          </form>
        </div>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

/* ============================================================================
 * DEMO 16: ADVENTURE & OUTDOOR TOUR — ADVENTURE X
 * ========================================================================== */

interface AdventureSpec {
  id: string;
  difficulty: 'Pemula' | 'Menengah' | 'Ekstrem';
  elevationOrDistance: string;
  nextDeparture: string;
  remainingSlots: number;
  maxSlots: number;
  guideName: string;
  guideCert: string;
  mandatoryGear: string[];
}

const ADVENTURE_SPECS: Record<string, AdventureSpec> = {
  'ADV-01': {
    id: 'ADV-01',
    difficulty: 'Pemula',
    elevationOrDistance: '2.565 mdpl · 3 Jam Trek',
    nextDeparture: 'Sabtu, 19 Des 2026',
    remainingSlots: 5,
    maxSlots: 12,
    guideName: 'Bayu Pratama',
    guideCert: 'APGI Mountain Leader · Wilderness First Aid',
    mandatoryGear: ['Sepatu trekking anti-slip', 'Jaket windproof & thermal', 'Headlamp + baterai cadangan', 'Botol minum min. 1.5L'],
  },
  'ADV-02': {
    id: 'ADV-02',
    difficulty: 'Ekstrem',
    elevationOrDistance: '3.726 mdpl · 3D2N Summit',
    nextDeparture: 'Jumat, 25 Des 2026',
    remainingSlots: 3,
    maxSlots: 10,
    guideName: 'Hendra Wijaya',
    guideCert: 'Certified High Altitude Guide · SAR Rescue',
    mandatoryGear: ['Sepatu gunung ankle support', 'Sleeping bag comfort 0°C', 'Trekking pole sepasang', 'Raincoat & gaiter'],
  },
  'ADV-03': {
    id: 'ADV-03',
    difficulty: 'Menengah',
    elevationOrDistance: '12 KM · Jeram Grade III+',
    nextDeparture: 'Minggu, 20 Des 2026',
    remainingSlots: 6,
    maxSlots: 16,
    guideName: 'Dimas Kurniawan',
    guideCert: 'FAJI Swiftwater Rescue Captain',
    mandatoryGear: ['Baju cepat kering (quick-dry)', 'Sandal gunung bertali', 'Dry bag untuk gadget', 'Pakaian ganti kering'],
  },
  'ADV-04': {
    id: 'ADV-04',
    difficulty: 'Pemula',
    elevationOrDistance: '1.700 mdpl · Pine Forest',
    nextDeparture: 'Sabtu, 26 Des 2026',
    remainingSlots: 8,
    maxSlots: 20,
    guideName: 'Nadia Kusuma',
    guideCert: 'Eco-Camp Facilitator · Outdoor Medic',
    mandatoryGear: ['Jaket hangat malam (12°C)', 'Obat pribadi', 'Tumbler minum', 'Senter / lampu tenda'],
  },
};

const RENTAL_GEARS = [
  { id: 'pole', label: 'Sewa Trekking Pole Carbon (Pair)', price: 65000 },
  { id: 'bag', label: 'Sewa Sleeping Bag Polar -5°C', price: 85000 },
  { id: 'headlamp', label: 'Sewa Headlamp LED 500 Lumens', price: 35000 },
  { id: 'drybag', label: 'Sewa Waterproof Dry Bag 20L', price: 40000 },
];

export const AdventureDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [activityFilter, setActivityFilter] = useState<string>('Semua');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('Semua');
  const [selectedId, setSelectedId] = useState<string>(config.items[0].id);
  const [pax, setPax] = useState<number>(2);
  const [rentedGears, setRentedGears] = useState<string[]>([]);
  const [participantName, setParticipantName] = useState<string>('');
  const [fitnessConfirmed, setFitnessConfirmed] = useState<boolean>(true);

  const filteredActivities = useMemo(() => {
    return config.items.filter((item) => {
      const spec = ADVENTURE_SPECS[item.id];
      const matchAct = activityFilter === 'Semua' || item.category === activityFilter;
      const matchDiff = difficultyFilter === 'Semua' || spec?.difficulty === difficultyFilter;
      return matchAct && matchDiff;
    });
  }, [config.items, activityFilter, difficultyFilter]);

  const activeItem = config.items.find((i) => i.id === selectedId) || config.items[0];
  const spec = ADVENTURE_SPECS[activeItem.id] || ADVENTURE_SPECS['ADV-01'];

  const toggleGear = (id: string) => {
    setRentedGears((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));
  };

  const gearSubtotal = RENTAL_GEARS.filter((g) => rentedGears.includes(g.id)).reduce(
    (s, g) => s + g.price,
    0
  );
  const totalCost = activeItem.price * pax + gearSubtotal * pax;

  const handleBookExpedition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fitnessConfirmed) {
      onNotify('Harap konfirmasi kesiapan fisik sebelum melanjutkan booking.');
      return;
    }
    if (pax > spec.remainingSlots) {
      onNotify(`Kuota tersisa hanya ${spec.remainingSlots} slot untuk jadwal ini.`);
      return;
    }
    onSimulationDone({
      title: 'Slot Ekspedisi Outdoor Berhasil Dikunci (Simulasi)',
      referenceCode: generateSimCode('ADVX'),
      customerName: participantName.trim() || 'Peserta Ekspedisi',
      totalAmount: totalCost,
      details: [
        { label: 'Aktivitas', value: `${activeItem.name} (${spec.difficulty})` },
        { label: 'Jadwal Keberangkatan', value: spec.nextDeparture },
        { label: 'Pemandu Lapangan', value: `${spec.guideName} — ${spec.guideCert}` },
        { label: 'Peserta', value: `${pax} orang (Sisa kuota setelah booking: ${spec.remainingSlots - pax})` },
        {
          label: 'Sewa Perlengkapan',
          value:
            rentedGears.length > 0
              ? RENTAL_GEARS.filter((g) => rentedGears.includes(g.id))
                  .map((g) => g.label)
                  .join(', ')
              : 'Membawa gear pribadi',
        },
      ],
      note: 'Versi produksi Smart Tech terintegrasi dengan kuota real-time, waiver keselamatan digital, dan manajemen inventaris sewa gear.',
    });
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} dark />

      {/* Bold Outdoor Hero */}
      <header className="relative border-b border-stone-800 bg-gradient-to-b from-stone-900 to-stone-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
              <span className="material-symbols-outlined text-base">terrain</span>
              {config.businessName} · Certified Wilderness Expeditions
            </div>
            <h1 className="font-display-sport text-4xl sm:text-6xl font-bold uppercase tracking-tight leading-[1.05]">
              {config.heroHeadline}
            </h1>
            <p className="text-sm text-stone-300 max-w-xl">{config.heroSubtitle}</p>

            {/* Activity & Difficulty Filters */}
            <div className="space-y-2.5 pt-2">
              <div className="flex flex-wrap gap-2">
                {['Semua', 'Hiking', 'Trekking', 'Rafting', 'Camping'].map((act) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setActivityFilter(act)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                      activityFilter === act
                        ? 'bg-amber-500 border-amber-400 text-stone-950'
                        : 'bg-stone-900 border-stone-700 text-stone-300 hover:border-amber-500/60'
                    }`}
                  >
                    {act}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-stone-400 font-semibold">Level Kesulitan:</span>
                {['Semua', 'Pemula', 'Menengah', 'Ekstrem'].map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setDifficultyFilter(diff)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                      difficultyFilter === diff
                        ? 'bg-white border-white text-stone-950'
                        : 'bg-stone-900/70 border-stone-700 text-stone-300'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-stone-800 aspect-[4/3]">
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor="#D97706"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Expedition Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredActivities.map((item) => {
            const sp = ADVENTURE_SPECS[item.id] || ADVENTURE_SPECS['ADV-01'];
            const active = item.id === activeItem.id;
            const diffBadge =
              sp.difficulty === 'Ekstrem'
                ? 'bg-red-600 text-white'
                : sp.difficulty === 'Menengah'
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-emerald-500 text-stone-950';
            return (
              <div
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className={`rounded-2xl bg-stone-900 border overflow-hidden cursor-pointer transition-all ${
                  active ? 'border-amber-500 ring-2 ring-amber-500/30' : 'border-stone-800 hover:border-stone-600'
                }`}
              >
                <div className="aspect-[16/10] relative overflow-hidden">
                  <DemoImage
                    src={item.image}
                    alt={item.name}
                    accentColor="#D97706"
                    className="w-full h-full object-cover"
                  />
                  <span className={`absolute top-3 left-3 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${diffBadge}`}>
                    {sp.difficulty}
                  </span>
                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded bg-stone-950/85 text-amber-300 text-[10px] font-bold">
                    Sisa {sp.remainingSlots}/{sp.maxSlots} Slot
                  </span>
                </div>
                <div className="p-4 space-y-2">
                  <div className="text-[11px] font-mono text-amber-400">{sp.elevationOrDistance}</div>
                  <h3 className="font-bold text-sm text-white leading-snug">{item.name}</h3>
                  <div className="text-[11px] text-stone-400">Jadwal: {sp.nextDeparture}</div>
                  <div className="pt-2 border-t border-stone-800 flex items-center justify-between">
                    <span className="font-bold text-amber-400 text-sm">{formatIDR(item.price)}</span>
                    <span className="text-[11px] text-stone-300">{active ? 'Dipilih ✓' : 'Detail →'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Expedition Brief + Gear Checklist + Guide + Booking */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Guide & Schedule Card */}
            <div className="rounded-2xl bg-stone-900 border border-stone-800 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Briefing Ekspedisi &amp; Profil Pemandu
                  </span>
                  <h2 className="font-display-sport text-3xl font-bold uppercase mt-1">
                    {activeItem.name}
                  </h2>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold">
                  Kuota Tersedia: {spec.remainingSlots} dari {spec.maxSlots} Orang
                </div>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">{activeItem.description}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800">
                  <div className="text-[10px] uppercase tracking-wider text-stone-400">Lead Expedition Guide</div>
                  <div className="font-bold text-sm text-white mt-0.5">{spec.guideName}</div>
                  <div className="text-[11px] text-amber-400 mt-0.5">{spec.guideCert}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800">
                  <div className="text-[10px] uppercase tracking-wider text-stone-400">Jadwal Keberangkatan</div>
                  <div className="font-bold text-sm text-white mt-0.5">{spec.nextDeparture}</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">{spec.elevationOrDistance}</div>
                </div>
              </div>
            </div>

            {/* Mandatory Gear & Rental */}
            <div className="rounded-2xl bg-stone-900 border border-stone-800 p-6 space-y-5">
              <div>
                <h3 className="font-bold text-base text-white mb-2.5">
                  Perlengkapan Wajib Peserta
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {spec.mandatoryGear.map((g) => (
                    <div key={g} className="flex items-center gap-2 text-xs text-stone-300">
                      <span className="material-symbols-outlined text-amber-400 text-sm">verified</span>
                      <span>{g}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-stone-800 pt-4">
                <h3 className="font-bold text-base text-white mb-2.5">
                  Tambah Sewa Gear Lapangan (Opsional / per Peserta)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {RENTAL_GEARS.map((gear) => {
                    const checked = rentedGears.includes(gear.id);
                    return (
                      <button
                        key={gear.id}
                        type="button"
                        onClick={() => toggleGear(gear.id)}
                        className={`flex items-center justify-between p-3 rounded-xl border text-left text-xs cursor-pointer ${
                          checked
                            ? 'bg-amber-500/15 border-amber-500 text-amber-200 font-semibold'
                            : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-600'
                        }`}
                      >
                        <span>{gear.label}</span>
                        <span className="text-amber-400 font-bold">+{formatIDR(gear.price)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Expedition Booking */}
          <form
            onSubmit={handleBookExpedition}
            className="lg:col-span-5 lg:sticky lg:top-16 rounded-2xl bg-stone-900 border border-stone-800 p-6 space-y-4"
          >
            <h3 className="font-display-sport text-2xl font-bold uppercase text-white">
              Kunci Slot Ekspedisi
            </h3>

            <div>
              <span className="text-xs font-semibold text-stone-300 block mb-1.5">
                Jumlah Peserta (Maks. {spec.remainingSlots} slot)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPax((p) => Math.max(1, p - 1))}
                  className="w-10 h-10 rounded-lg bg-stone-800 border border-stone-700 font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="flex-1 text-center font-bold text-base">{pax} Peserta</span>
                <button
                  type="button"
                  onClick={() => setPax((p) => Math.min(spec.remainingSlots, p + 1))}
                  className="w-10 h-10 rounded-lg bg-stone-800 border border-stone-700 font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-stone-950 border border-stone-800 p-4 space-y-1.5 text-xs">
              <div className="flex justify-between text-stone-400">
                <span>Paket ({pax}x {formatIDR(activeItem.price)})</span>
                <span>{formatIDR(activeItem.price * pax)}</span>
              </div>
              <div className="flex justify-between text-stone-400">
                <span>Sewa Gear Tambahan ({pax} pax)</span>
                <span>{formatIDR(gearSubtotal * pax)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-amber-400 pt-2 border-t border-stone-800">
                <span>Total Biaya Simulasi</span>
                <span>{formatIDR(totalCost)}</span>
              </div>
            </div>

            <input
              type="text"
              required
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              placeholder="Nama Lengkap Peserta / Leader"
              className="w-full rounded-lg bg-stone-950 border border-stone-700 px-3 py-2.5 text-xs text-white"
            />

            <label className="flex items-start gap-2.5 text-xs text-stone-300 cursor-pointer">
              <input
                type="checkbox"
                checked={fitnessConfirmed}
                onChange={(e) => setFitnessConfirmed(e.target.checked)}
                className="mt-0.5 accent-amber-500"
              />
              <span>Saya menyatakan kondisi fisik sehat dan siap mengikuti arahan keselamatan pemandu.</span>
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              Simulasikan Booking Ekspedisi
            </button>
          </form>
        </div>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} dark onConsult={onConsult} />
    </div>
  );
};
