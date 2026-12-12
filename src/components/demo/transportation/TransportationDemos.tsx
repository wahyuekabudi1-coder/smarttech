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
// DEMO 09: DRIVEON RENT — CAR RENTAL PLATFORM
// Fleet catalog, category, passenger capacity, transmission, self-drive vs
// with driver, start/return dates, auto duration calc, pickup location & total
// ============================================================================
interface RentalVehicle {
  id: string;
  name: string;
  category: 'City Car' | 'MPV' | 'SUV' | 'Electric';
  seats: number;
  transmission: 'Automatic' | 'Manual';
  dailyRate: number;
  driverRatePerDay: number;
  luggage: string;
  image: string;
}

const FLEET: RentalVehicle[] = [
  {
    id: 'FLT-01',
    name: 'Honda Brio RS CVT',
    category: 'City Car',
    seats: 5,
    transmission: 'Automatic',
    dailyRate: 350000,
    driverRatePerDay: 200000,
    luggage: '2 Koper Kabin',
    image: 'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'FLT-02',
    name: 'Toyota Avanza 1.5 G',
    category: 'MPV',
    seats: 7,
    transmission: 'Manual',
    dailyRate: 420000,
    driverRatePerDay: 200000,
    luggage: '3 Koper Sedang',
    image: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'FLT-03',
    name: 'Toyota Innova Zenix Hybrid Q',
    category: 'MPV',
    seats: 7,
    transmission: 'Automatic',
    dailyRate: 750000,
    driverRatePerDay: 250000,
    luggage: '4 Koper Besar',
    image: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'FLT-04',
    name: 'Mitsubishi Pajero Sport Dakar',
    category: 'SUV',
    seats: 7,
    transmission: 'Automatic',
    dailyRate: 1150000,
    driverRatePerDay: 250000,
    luggage: '4 Koper Besar',
    image: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'FLT-05',
    name: 'Hyundai IONIQ 5 Signature EV',
    category: 'Electric',
    seats: 5,
    transmission: 'Automatic',
    dailyRate: 1450000,
    driverRatePerDay: 250000,
    luggage: '3 Koper Besar',
    image: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=700&q=80',
  },
];

export const CarRentalDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [pickupLocation, setPickupLocation] = useState('Jakarta — Bandara Soekarno-Hatta (CGK)');
  const [startDate, setStartDate] = useState('2026-12-20');
  const [endDate, setEndDate] = useState('2026-12-23');
  const [withDriver, setWithDriver] = useState(false);
  const [catFilter, setCatFilter] = useState<string>('All');
  const [seatFilter, setSeatFilter] = useState<number>(0);
  const [transFilter, setTransFilter] = useState<string>('All');
  const [selectedCar, setSelectedCar] = useState<RentalVehicle>(FLEET[2]);
  const [fullInsurance, setFullInsurance] = useState(true);
  const [renterName, setRenterName] = useState('');

  const durationDays = useMemo(() => {
    const s = new Date(startDate).getTime();
    const e = new Date(endDate).getTime();
    if (isNaN(s) || isNaN(e) || e <= s) return 1;
    return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
  }, [startDate, endDate]);

  const filteredFleet = useMemo(() => {
    return FLEET.filter((car) => {
      if (catFilter !== 'All' && car.category !== catFilter) return false;
      if (seatFilter > 0 && car.seats < seatFilter) return false;
      if (transFilter !== 'All' && car.transmission !== transFilter) return false;
      return true;
    });
  }, [catFilter, seatFilter, transFilter]);

  const carCost = selectedCar.dailyRate * durationDays;
  const driverCost = withDriver ? selectedCar.driverRatePerDay * durationDays : 0;
  const insuranceCost = fullInsurance ? 75000 * durationDays : 0;
  const grandTotal = carCost + driverCost + insuranceCost;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      <header className="bg-white border-b border-slate-200 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="font-heading font-extrabold text-xl text-teal-800 tracking-tight">
            DRIVE<span className="text-slate-950">ON</span> <span className="text-xs font-mono font-normal text-slate-500">RENT</span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
            <span>Armada Usia &lt; 3 Tahun</span>
            <span>·</span>
            <span>Lepas Kunci &amp; Driver</span>
            <span>·</span>
            <span>Bantuan Jalan 24/7</span>
          </div>
          <span className="text-xs font-mono font-bold text-teal-800 tabular-nums">
            Durasi: {durationDays} Hari
          </span>
        </div>
      </header>

      {/* Search & Rental Schedule Bar */}
      <section className="bg-teal-900 text-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl sm:text-4xl font-heading font-bold leading-tight">
              Sewa Armada Prima — Hitung Durasi &amp; Tarif Secara Instan
            </h1>
            <p className="text-sm text-teal-100">
              Atur tanggal mulai, pengembalian, lokasi pengambilan, dan pilihan lepas kunci atau pengemudi profesional.
            </p>
          </div>

          <div className="bg-white text-slate-900 rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end shadow-lg">
            <div className="md:col-span-4 text-xs">
              <label className="font-semibold text-slate-600 block mb-1">Lokasi Pengambilan</label>
              <select
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white"
              >
                <option>Jakarta — Bandara Soekarno-Hatta (CGK)</option>
                <option>Jakarta — Stasiun Gambir / Sudirman</option>
                <option>Bali — Bandara Ngurah Rai (DPS)</option>
                <option>Surabaya — Bandara Juanda (SUB)</option>
                <option>Antar ke Alamat / Hotel Anda</option>
              </select>
            </div>
            <div className="md:col-span-3 text-xs">
              <label className="font-semibold text-slate-600 block mb-1">Tanggal Mulai Sewa</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300"
              />
            </div>
            <div className="md:col-span-3 text-xs">
              <label className="font-semibold text-slate-600 block mb-1">Tanggal Pengembalian</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300"
              />
            </div>
            <div className="md:col-span-2 text-xs">
              <label className="font-semibold text-slate-600 block mb-1">Layanan</label>
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setWithDriver(false)}
                  className={`py-1.5 rounded-md font-semibold cursor-pointer ${!withDriver ? 'bg-teal-700 text-white' : 'text-slate-600'}`}
                >
                  Lepas Kunci
                </button>
                <button
                  type="button"
                  onClick={() => setWithDriver(true)}
                  className={`py-1.5 rounded-md font-semibold cursor-pointer ${withDriver ? 'bg-teal-700 text-white' : 'text-slate-600'}`}
                >
                  + Driver
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Filters + Fleet Catalog */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-semibold">Kategori:</span>
              {['All', 'City Car', 'MPV', 'SUV', 'Electric'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    catFilter === c ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {c === 'All' ? 'Semua' : c}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-semibold">Penumpang:</span>
              {[0, 5, 7].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeatFilter(s)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    seatFilter === s ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {s === 0 ? 'Semua' : `${s}+ Kursi`}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-semibold">Transmisi:</span>
              {['All', 'Automatic', 'Manual'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTransFilter(t)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    transFilter === t ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {t === 'All' ? 'Semua' : t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {filteredFleet.map((car) => {
              const isSelected = selectedCar.id === car.id;
              return (
                <article
                  key={car.id}
                  className={`bg-white rounded-2xl border overflow-hidden flex flex-col transition-all ${
                    isSelected ? 'border-teal-700 ring-2 ring-teal-700/20' : 'border-slate-200'
                  }`}
                >
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                    <DemoImage src={car.image} alt={car.name} accentColor="#0F766E" className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-mono text-teal-700 font-semibold">
                        {car.category} · {car.transmission} · {car.seats} Penumpang
                      </div>
                      <h3 className="font-bold text-base text-slate-950 mt-0.5">{car.name}</h3>
                      <div className="text-xs text-slate-500 mt-0.5">Bagasi: {car.luggage}</div>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-base text-teal-800 tabular-nums">
                          {formatIDR(car.dailyRate)}
                        </span>
                        <span className="text-[11px] text-slate-500"> / hari</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCar(car);
                          onNotify(`${car.name} dipilih untuk simulasi ${durationDays} hari.`);
                        }}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          isSelected ? 'bg-teal-700 text-white' : 'bg-slate-900 hover:bg-teal-700 text-white'
                        }`}
                      >
                        {isSelected ? '✓ Terpilih' : 'Pilih Mobil'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Right: Live Total Rental Calculator & Booking */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 sticky top-32">
          <h3 className="font-heading font-bold text-base border-b border-slate-100 pb-3">
            Simulasi Biaya Sewa Armada
          </h3>
          <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-xs space-y-1">
            <div className="font-bold text-teal-950 text-sm">{selectedCar.name}</div>
            <div className="text-teal-800">{selectedCar.category} · {selectedCar.transmission} · {selectedCar.seats} Kursi</div>
            <div className="text-slate-600">{pickupLocation}</div>
          </div>

          <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs cursor-pointer">
            <span className="flex items-center gap-2">
              <input type="checkbox" checked={fullInsurance} onChange={(e) => setFullInsurance(e.target.checked)} />
              <span>Asuransi All-Risk Zero Deductible</span>
            </span>
            <span className="font-mono text-slate-600">+75rb/hari</span>
          </label>

          <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100">
            <div className="flex justify-between text-slate-600">
              <span>Sewa Mobil ({durationDays} hari)</span>
              <span className="font-mono tabular-nums">{formatIDR(carCost)}</span>
            </div>
            {withDriver && (
              <div className="flex justify-between text-slate-600">
                <span>Jasa Driver Profesional ({durationDays} hari)</span>
                <span className="font-mono tabular-nums">{formatIDR(driverCost)}</span>
              </div>
            )}
            {fullInsurance && (
              <div className="flex justify-between text-slate-600">
                <span>Proteksi All-Risk ({durationDays} hari)</span>
                <span className="font-mono tabular-nums">{formatIDR(insuranceCost)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-200">
              <span>Total Simulasi</span>
              <span className="font-mono text-teal-800 tabular-nums">{formatIDR(grandTotal)}</span>
            </div>
          </div>

          <input
            type="text"
            value={renterName}
            onChange={(e) => setRenterName(e.target.value)}
            placeholder="Nama Penyewa sesuai KTP/SIM (Simulasi)"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs"
          />

          <button
            type="button"
            onClick={() =>
              onSimulationDone({
                title: 'Simulasi Booking Armada DRIVEON Rent Berhasil',
                referenceCode: generateSimCode('DRV'),
                customerName: renterName || 'Penyewa Demo',
                totalAmount: grandTotal,
                details: [
                  { label: 'Armada', value: `${selectedCar.name} (${selectedCar.transmission})` },
                  { label: 'Periode Sewa', value: `${startDate} s/d ${endDate} (${durationDays} hari)` },
                  { label: 'Mode', value: withDriver ? 'Dengan Pengemudi' : 'Lepas Kunci' },
                  { label: 'Lokasi Ambil', value: pickupLocation },
                ],
              })
            }
            className="w-full py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
          >
            Booking Kendaraan (Simulasi)
          </button>
        </aside>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

// ============================================================================
// DEMO 10: PRIME TRANSFER — AIRPORT TRANSFER & CHAUFFEUR
// Executive corporate black/champagne. Airport selector, pickup/destination,
// flight number, passengers, executive fleet, live zone fare & trip summary
// ============================================================================
const AIRPORTS = [
  { code: 'CGK', name: 'Soekarno-Hatta International Airport (Jakarta)' },
  { code: 'HLP', name: 'Halim Perdanakusuma Airport (Jakarta)' },
  { code: 'DPS', name: 'I Gusti Ngurah Rai International Airport (Bali)' },
  { code: 'SUB', name: 'Juanda International Airport (Surabaya)' },
];

const TRANSFER_ZONES = [
  { id: 'inner', label: 'Zona Pusat Bisnis (SCBD / Sudirman / Seminyak)', km: 28, surcharge: 0 },
  { id: 'mid', label: 'Zona Kota & Hotel (Kemang / BSD / Ubud)', km: 42, surcharge: 150000 },
  { id: 'outer', label: 'Zona Industri & Resor (Cikarang / Uluwatu / Batu)', km: 65, surcharge: 320000 },
];

const CHAUFFEUR_FLEET = [
  { id: 'SED', name: 'Executive Sedan (Toyota Camry Hybrid)', pax: 3, bags: 2, baseFare: 450000, image: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=700&q=80' },
  { id: 'ALP', name: 'First Class MPV (Toyota Alphard Executive)', pax: 4, bags: 4, baseFare: 950000, image: 'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=700&q=80' },
  { id: 'MRC', name: 'Mercedes-Benz E-Class VVIP Chauffeur', pax: 3, bags: 2, baseFare: 1350000, image: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=700&q=80' },
  { id: 'VAN', name: 'VIP HiAce Premio Luxury Captain Seat', pax: 9, bags: 8, baseFare: 850000, image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=700&q=80' },
];

export const AirportTransferDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onSimulationDone,
}) => {
  const [direction, setDirection] = useState<'pickup' | 'dropoff'>('pickup');
  const [airport, setAirport] = useState(AIRPORTS[0].code);
  const [zoneId, setZoneId] = useState(TRANSFER_ZONES[0].id);
  const [address, setAddress] = useState('Hotel Mulia Senayan / Menara BCA');
  const [flightNumber, setFlightNumber] = useState('GA 825');
  const [transferDate, setTransferDate] = useState('2026-12-21');
  const [transferTime, setTransferTime] = useState('14:30');
  const [passengers, setPassengers] = useState(2);
  const [fleetId, setFleetId] = useState('ALP');
  const [meetGreetName, setMeetGreetName] = useState('');

  const selectedAirport = AIRPORTS.find((a) => a.code === airport) || AIRPORTS[0];
  const selectedZone = TRANSFER_ZONES.find((z) => z.id === zoneId) || TRANSFER_ZONES[0];
  const selectedFleet = CHAUFFEUR_FLEET.find((f) => f.id === fleetId) || CHAUFFEUR_FLEET[0];
  const totalFare = selectedFleet.baseFare + selectedZone.surcharge;

  return (
    <div className="min-h-screen bg-[#0D0F14] text-stone-100">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} dark />

      <header className="bg-[#0D0F14]/95 border-b border-stone-800 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="text-xl tracking-[0.22em] font-semibold uppercase" style={{ fontFamily: "'Playfair Display', serif" }}>
            PRIME <span className="text-amber-400">TRANSFER</span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-xs text-stone-400">
            <span>Flight Tracking Real-Time</span>
            <span>·</span>
            <span>Meet &amp; Greet Nameboard</span>
            <span>·</span>
            <span>All-Inclusive Toll &amp; Parking</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Executive Transfer Form & Fleet Selection */}
          <div className="lg:col-span-8 space-y-6">
            <div className="space-y-2">
              <span className="text-xs font-mono uppercase tracking-widest text-amber-400">
                Corporate &amp; Diplomatic Airport Mobility
              </span>
              <h1 className="text-3xl sm:text-4xl font-semibold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
                Reservasi Chauffeur &amp; Transfer Bandara Eksekutif
              </h1>
            </div>

            <div className="bg-[#151821] border border-stone-800 rounded-2xl p-6 space-y-4">
              {/* Direction Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-black/50 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setDirection('pickup')}
                  className={`py-2.5 rounded-lg font-semibold cursor-pointer ${
                    direction === 'pickup' ? 'bg-amber-500 text-black' : 'text-stone-300'
                  }`}
                >
                  Penjemputan dari Bandara
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('dropoff')}
                  className={`py-2.5 rounded-lg font-semibold cursor-pointer ${
                    direction === 'dropoff' ? 'bg-amber-500 text-black' : 'text-stone-300'
                  }`}
                >
                  Antar Menuju Bandara
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-stone-400 mb-1">Bandara</label>
                  <select
                    value={airport}
                    onChange={(e) => setAirport(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0D0F14] border border-stone-700 text-white"
                  >
                    {AIRPORTS.map((a) => (
                      <option key={a.code} value={a.code}>{a.code} — {a.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-stone-400 mb-1">Zona Lokasi {direction === 'pickup' ? 'Tujuan' : 'Penjemputan'}</label>
                  <select
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0D0F14] border border-stone-700 text-white"
                  >
                    {TRANSFER_ZONES.map((z) => (
                      <option key={z.id} value={z.id}>{z.label} (~{z.km} km)</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-stone-400 mb-1">Alamat Hotel / Kantor / Kediaman</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0F14] border border-stone-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-stone-400 mb-1">Nomor Penerbangan (Flight Tracking)</label>
                  <input
                    type="text"
                    value={flightNumber}
                    onChange={(e) => setFlightNumber(e.target.value)}
                    placeholder="Contoh: GA 825 / SQ 956"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0F14] border border-stone-700 text-white font-mono uppercase"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-stone-400 mb-1">Tanggal</label>
                    <input
                      type="date"
                      value={transferDate}
                      onChange={(e) => setTransferDate(e.target.value)}
                      className="w-full px-2.5 py-2.5 rounded-lg bg-[#0D0F14] border border-stone-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-400 mb-1">Jam</label>
                    <input
                      type="time"
                      value={transferTime}
                      onChange={(e) => setTransferTime(e.target.value)}
                      className="w-full px-2 py-2.5 rounded-lg bg-[#0D0F14] border border-stone-700 text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-stone-400 mb-1">Jumlah Penumpang</label>
                  <input
                    type="number"
                    min={1}
                    max={9}
                    value={passengers}
                    onChange={(e) => setPassengers(Number(e.target.value) || 1)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0F14] border border-stone-700 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-stone-400 mb-1">Nama di Papan Sambut (Meet &amp; Greet)</label>
                  <input
                    type="text"
                    value={meetGreetName}
                    onChange={(e) => setMeetGreetName(e.target.value)}
                    placeholder="Contoh: Mr. Hendra Wijaya"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0F14] border border-stone-700 text-white"
                  />
                </div>
              </div>
            </div>

            {/* Executive Fleet Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {CHAUFFEUR_FLEET.map((fl) => {
                const selected = fl.id === fleetId;
                const tooSmall = passengers > fl.pax;
                return (
                  <button
                    key={fl.id}
                    type="button"
                    disabled={tooSmall}
                    onClick={() => setFleetId(fl.id)}
                    className={`text-left rounded-2xl border overflow-hidden transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      selected ? 'border-amber-400 bg-amber-400/10' : 'border-stone-800 bg-[#151821] hover:border-stone-600'
                    }`}
                  >
                    <div className="aspect-[16/9] bg-black overflow-hidden">
                      <DemoImage src={fl.image} alt={fl.name} accentColor="#B45309" className="w-full h-full object-cover" />
                    </div>
                    <div className="p-4 space-y-1">
                      <div className="font-bold text-sm text-white">{fl.name}</div>
                      <div className="text-[11px] text-stone-400">
                        Maks. {fl.pax} Penumpang · {fl.bags} Koper Besar
                      </div>
                      <div className="font-mono font-bold text-amber-400 text-sm pt-1 tabular-nums">
                        {formatIDR(fl.baseFare + selectedZone.surcharge)} <span className="text-[10px] text-stone-400 font-normal">All-In</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Executive Trip Summary */}
          <aside className="lg:col-span-4 bg-[#151821] border border-stone-800 rounded-2xl p-6 space-y-4 sticky top-32">
            <h3 className="text-lg font-semibold text-white border-b border-stone-800 pb-3" style={{ fontFamily: "'Playfair Display', serif" }}>
              Ringkasan Perjalanan
            </h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <span className="text-stone-400 block text-[11px]">Rute ({direction === 'pickup' ? 'Kedatangan' : 'Keberangkatan'})</span>
                <strong className="text-white">
                  {direction === 'pickup'
                    ? `${selectedAirport.code} → ${address}`
                    : `${address} → ${selectedAirport.code}`}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Nomor Penerbangan</span>
                <span className="font-mono font-semibold text-amber-400">{flightNumber || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Waktu Transfer</span>
                <span className="font-mono text-white">{transferDate} · {transferTime}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Armada</span>
                <span className="text-white text-right">{selectedFleet.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Penumpang</span>
                <span className="font-mono text-white">{passengers} Orang</span>
              </div>
            </div>
            <div className="border-t border-stone-800 pt-3 flex justify-between items-baseline">
              <span className="text-xs text-stone-400">Tarif All-Inclusive (Tol &amp; Parkir)</span>
              <span className="text-xl font-mono font-bold text-amber-400 tabular-nums">{formatIDR(totalFare)}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                onSimulationDone({
                  title: 'Simulasi Reservasi PRIME Transfer Terkonfirmasi',
                  referenceCode: generateSimCode('PRM'),
                  customerName: meetGreetName || 'Tamu Eksekutif Demo',
                  totalAmount: totalFare,
                  details: [
                    { label: 'Bandara & Flight', value: `${selectedAirport.code} · Flight ${flightNumber}` },
                    { label: 'Rute', value: direction === 'pickup' ? `Penjemputan ke ${address}` : `Antar dari ${address}` },
                    { label: 'Armada Eksekutif', value: selectedFleet.name },
                    { label: 'Jadwal', value: `${transferDate} pukul ${transferTime} (${passengers} pax)` },
                  ],
                })
              }
              className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Konfirmasi Transfer Eksekutif
            </button>
          </aside>
        </section>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} dark onConsult={onConsult} />
    </div>
  );
};
