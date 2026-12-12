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
// DEMO 07: AUTOSPEED GARAGE — CAR REPAIR WORKSHOP
// Industrial Dark Navy + Racing Orange/Red. NOT an online store!
// Brand -> Model -> Year -> Service Type / Maintenance Package -> Symptoms ->
// Date & Slot -> Certified Mechanic -> Live Estimate + Service History Lookup
// ============================================================================
const CAR_BRANDS: Record<string, string[]> = {
  Toyota: ['Innova Zenix', 'Avanza / Veloz', 'Fortuner', 'Camry', 'Raize'],
  Honda: ['CR-V Turbo', 'HR-V', 'Civic RS', 'Brio RS', 'BR-V'],
  Hyundai: ['IONIQ 5', 'Creta', 'Stargazer', 'Palisade'],
  Mitsubishi: ['Pajero Sport', 'Xpander', 'XForce'],
  BMW: ['320i / 330i', 'X3', 'X5', '530i'],
};

const WORKSHOP_SERVICES = [
  { id: 'SRV-10K', name: 'Servis Berkala 10.000 KM', basePrice: 750000, duration: '90 Menit', desc: 'Oli full synthetic 5W-30, filter oli, inspeksi 45 titik & scanner OBD-II.' },
  { id: 'SRV-40K', name: 'Major Maintenance 40.000 KM', basePrice: 1850000, duration: '3 Jam', desc: 'Ganti oli mesin & transmisi, busi iridium, filter udara/kabin, kuras rem.' },
  { id: 'SRV-TUNE', name: 'Tune-Up & Gurah Ruang Bakar', basePrice: 520000, duration: '120 Menit', desc: 'Bersihkan injektor, throttle body, kalibrasi ECU & decarbonizing.' },
  { id: 'SRV-BRAKE', name: 'Servis Rem ABS & Bleeding DOT-4', basePrice: 380000, duration: '60 Menit', desc: 'Pembersihan kaliper 4 roda, ukur ketebalan kampas & cek sensor ABS.' },
  { id: 'SRV-AC', name: 'Flushing AC & Sterilisasi Evaporator', basePrice: 450000, duration: '75 Menit', desc: 'Kuras oli kompresor, isi freon R134a murni, ganti filter kabin HEPA.' },
  { id: 'SRV-DIAG', name: 'Full Computer OBD-II & Kelistrikan', basePrice: 250000, duration: '45 Menit', desc: 'Pindai seluruh kode error ECU, baterai, alternator & sensor mesin.' },
];

const SYMPTOMS = [
  'Mesin terasa bergetar saat idle',
  'Rem berdecit atau pedal terasa dalam',
  'AC kurang dingin / berbau',
  'Lampu Check Engine menyala',
  'Bunyi gluduk di kaki-kaki saat jalan rusak',
  'Konsumsi BBM terasa lebih boros',
];

const MECHANICS = [
  { id: 'MEC-1', name: 'Irwan Setiawan', spec: 'Master Diagnostic & European Cars', exp: '14 Tahun', available: true },
  { id: 'MEC-2', name: 'Dedi Kurniawan', spec: 'Engine Overhaul & Hybrid Specialist', exp: '11 Tahun', available: true },
  { id: 'MEC-3', name: 'Agus Pranoto', spec: 'Brake, Suspension & 3D Spooring', exp: '9 Tahun', available: true },
];

const SIMULATED_HISTORY: Record<string, { date: string; km: string; work: string; mechanic: string; cost: number }[]> = {
  'B 1234 XYZ': [
    { date: '15 Agu 2026', km: '30.420 KM', work: 'Servis Berkala 30K + Spooring 3D', mechanic: 'Dedi Kurniawan', cost: 1150000 },
    { date: '10 Feb 2026', km: '20.110 KM', work: 'Ganti Oli Full Synthetic + Servis Rem', mechanic: 'Agus Pranoto', cost: 980000 },
  ],
  'L 8821 AB': [
    { date: '02 Okt 2026', km: '45.800 KM', work: 'Major Maintenance 40K + Flushing AC', mechanic: 'Irwan Setiawan', cost: 2300000 },
  ],
};

export const WorkshopDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [activeTab, setActiveTab] = useState<'booking' | 'packages' | 'history'>('booking');
  const [brand, setBrand] = useState<string>('Toyota');
  const [model, setModel] = useState<string>('Innova Zenix');
  const [year, setYear] = useState<string>('2023');
  const [plateNumber, setPlateNumber] = useState<string>('B 1234 XYZ');
  const [selectedServices, setSelectedServices] = useState<string[]>(['SRV-10K']);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [complaintNote, setComplaintNote] = useState<string>('');
  const [bookingDate, setBookingDate] = useState<string>('2026-12-18');
  const [bookingSlot, setBookingSlot] = useState<string>('09:00 WIB');
  const [mechanicId, setMechanicId] = useState<string>('MEC-1');
  const [ownerName, setOwnerName] = useState<string>('');
  const [historyPlate, setHistoryPlate] = useState<string>('B 1234 XYZ');

  const brandMultiplier = brand === 'BMW' ? 1.35 : 1;

  const estimatedTotal = useMemo(() => {
    const base = WORKSHOP_SERVICES.filter((s) => selectedServices.includes(s.id)).reduce(
      (sum, s) => sum + s.basePrice,
      0
    );
    return Math.round(base * brandMultiplier);
  }, [selectedServices, brandMultiplier]);

  const toggleService = (id: string) => {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSymptom = (sym: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((x) => x !== sym) : [...prev, sym]
    );
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedServices.length === 0) {
      onNotify('Pilih minimal 1 jenis servis kendaraan.');
      return;
    }
    const mech = MECHANICS.find((m) => m.id === mechanicId);
    const serviceNames = WORKSHOP_SERVICES.filter((s) => selectedServices.includes(s.id))
      .map((s) => s.name)
      .join(', ');
    onSimulationDone({
      title: 'Simulasi Booking Servis AutoSpeed Garage Terkonfirmasi',
      referenceCode: generateSimCode('ASG'),
      customerName: ownerName || 'Pemilik Kendaraan Demo',
      totalAmount: estimatedTotal,
      details: [
        { label: 'Kendaraan', value: `${brand} ${model} (${year}) · ${plateNumber || '-'}` },
        { label: 'Jenis Servis', value: serviceNames },
        { label: 'Jadwal & Bay', value: `${bookingDate} pukul ${bookingSlot}` },
        { label: 'Mekanik Ditugaskan', value: mech ? `${mech.name} (${mech.spec})` : 'Auto-Assign' },
        { label: 'Keluhan Tercatat', value: selectedSymptoms.length > 0 ? selectedSymptoms.join('; ') : complaintNote || 'Perawatan rutin' },
      ],
      note: 'Estimasi biaya final akan dikonfirmasi ulang setelah inspeksi fisik di bengkel (simulasi).',
    });
  };

  const historyRecords = SIMULATED_HISTORY[historyPlate.trim().toUpperCase()] || [];

  return (
    <div className="min-h-screen bg-[#0B1220] text-slate-100">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} dark />

      {/* Industrial Service Center Header */}
      <header className="bg-[#0F172A] border-b border-slate-800 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-orange-500 text-2xl">build_circle</span>
            <span className="text-xl font-bold tracking-wider uppercase" style={{ fontFamily: "'Oswald', sans-serif" }}>
              AUTOSPEED <span className="text-orange-500">GARAGE</span>
            </span>
          </div>
          <nav className="flex items-center gap-2 sm:gap-5 text-xs font-semibold">
            {[
              { id: 'booking', label: 'Booking Servis' },
              { id: 'packages', label: 'Paket Maintenance' },
              { id: 'history', label: 'Riwayat Servis' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Industrial Hero Banner */}
      <section className="border-b border-slate-800 bg-gradient-to-r from-[#0B1220] via-[#111C33] to-[#0B1220]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="text-xs font-mono uppercase tracking-widest text-orange-400">
              Certified Multi-Brand Automotive Service Center
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold uppercase tracking-tight text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
              Booking Servis &amp; Diagnostik Komputer Tanpa Antre
            </h1>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              Daftarkan data kendaraan, pilih servis atau sampaikan keluhan mesin, tentukan mekanik spesialis, dan dapatkan estimasi biaya transparan sebelum datang ke bengkel.
            </p>
            <div className="flex flex-wrap gap-6 pt-2 text-xs text-slate-300 font-mono">
              <span>8 Service Bay Aktif</span>
              <span>·</span>
              <span>Garansi 30 Hari / 1.000 KM</span>
              <span>·</span>
              <span>Suku Cadang 100% Genuine</span>
            </div>
          </div>
          <div className="lg:col-span-5 aspect-[16/10] rounded-2xl overflow-hidden border border-slate-800">
            <DemoImage src={config.heroImage} alt="AutoSpeed Garage Service Bay" accentColor="#EA580C" className="w-full h-full object-cover" />
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {/* TAB 1: INTERACTIVE VEHICLE SERVICE BOOKING WORKFLOW */}
        {activeTab === 'booking' && (
          <form onSubmit={handleSubmitBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-6">
              {/* Step 1: Vehicle Profile */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-sm font-bold uppercase tracking-wider text-orange-400">
                  01. Identitas Kendaraan
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Merek Mobil</label>
                    <select
                      value={brand}
                      onChange={(e) => {
                        const b = e.target.value;
                        setBrand(b);
                        setModel(CAR_BRANDS[b][0]);
                      }}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    >
                      {Object.keys(CAR_BRANDS).map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Tipe / Model</label>
                    <select
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    >
                      {CAR_BRANDS[brand].map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Tahun Pembuatan</label>
                    <input
                      type="number"
                      min={2005}
                      max={2026}
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Nomor Polisi</label>
                    <input
                      type="text"
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value)}
                      placeholder="B 1234 XYZ"
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono uppercase"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Select Services */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-orange-400">
                    02. Pilih Jenis Servis &amp; Perawatan
                  </h2>
                  {brand === 'BMW' && (
                    <span className="text-[11px] text-amber-300 font-mono">Tarif European Car (+35%) diterapkan</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {WORKSHOP_SERVICES.map((srv) => {
                    const checked = selectedServices.includes(srv.id);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => toggleService(srv.id)}
                        className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                          checked
                            ? 'bg-orange-600/15 border-orange-500 text-white'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-xs">{srv.name}</span>
                          <span className="font-mono text-xs text-orange-400 font-bold tabular-nums shrink-0">
                            {formatIDR(Math.round(srv.basePrice * brandMultiplier))}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">{srv.desc}</p>
                        <div className="text-[10px] font-mono text-slate-500 mt-2">Estimasi durasi: {srv.duration}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Vehicle Symptoms & Complaints */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-sm font-bold uppercase tracking-wider text-orange-400">
                  03. Keluhan Kendaraan (Opsional)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {SYMPTOMS.map((sym) => {
                    const active = selectedSymptoms.includes(sym);
                    return (
                      <label
                        key={sym}
                        className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer ${
                          active ? 'border-orange-500 bg-orange-600/10 text-white' : 'border-slate-800 bg-slate-950 text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleSymptom(sym)}
                        />
                        <span>{sym}</span>
                      </label>
                    );
                  })}
                </div>
                <textarea
                  rows={2}
                  value={complaintNote}
                  onChange={(e) => setComplaintNote(e.target.value)}
                  placeholder="Catatan tambahan untuk kepala mekanik..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>

              {/* Step 4: Schedule & Mechanic */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-sm font-bold uppercase tracking-wider text-orange-400">
                  04. Jadwal Kedatangan &amp; Pilihan Mekanik
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Tanggal Servis</label>
                    <input
                      type="date"
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Slot Jam Kedatangan</label>
                    <select
                      value={bookingSlot}
                      onChange={(e) => setBookingSlot(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    >
                      <option>08:30 WIB</option>
                      <option>09:00 WIB</option>
                      <option>11:00 WIB</option>
                      <option>13:30 WIB</option>
                      <option>15:00 WIB</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {MECHANICS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMechanicId(m.id)}
                      className={`text-left p-3.5 rounded-xl border cursor-pointer transition-colors ${
                        mechanicId === m.id
                          ? 'bg-orange-600/15 border-orange-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="font-bold text-xs">{m.name}</div>
                      <div className="text-[11px] text-orange-400 mt-0.5">{m.spec}</div>
                      <div className="text-[10px] text-slate-400 mt-1">Pengalaman {m.exp} · Tersedia</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Sticky Summary & Cost Estimator */}
            <aside className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 sticky top-32">
              <h3 className="font-bold text-base border-b border-slate-800 pb-3">
                Estimasi Biaya &amp; Konfirmasi
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Kendaraan</span>
                  <span className="font-semibold text-white">{brand} {model} ({year})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Jadwal</span>
                  <span className="font-mono text-white">{bookingDate} · {bookingSlot}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Layanan Dipilih</span>
                  <span className="font-mono text-orange-400">{selectedServices.length} item</span>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3 space-y-1.5 text-xs">
                {WORKSHOP_SERVICES.filter((s) => selectedServices.includes(s.id)).map((s) => (
                  <div key={s.id} className="flex justify-between text-slate-300">
                    <span className="truncate pr-2">{s.name}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatIDR(Math.round(s.basePrice * brandMultiplier))}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-800 pt-3 flex justify-between items-baseline">
                <span className="text-xs text-slate-400">Estimasi Total</span>
                <span className="text-xl font-mono font-bold text-orange-400 tabular-nums">
                  {formatIDR(estimatedTotal)}
                </span>
              </div>

              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Nama Pemilik Kendaraan (Simulasi)"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Booking Slot Bengkel (Simulasi)
              </button>
            </aside>
          </form>
        )}

        {/* TAB 2: MAINTENANCE PACKAGES */}
        {activeTab === 'packages' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: 'Silver Care (10K / 30K KM)', price: 750000, points: ['Oli Full Synthetic 4L', 'Filter Oli Original', 'Inspeksi 45 Titik', 'OBD-II Health Report'] },
              { title: 'Gold Performance (20K / 60K KM)', price: 1350000, points: ['Semua fitur Silver Care', 'Tune-Up & Throttle Clean', 'Servis Rem 4 Roda', 'Spooring 3D & Balancing'] },
              { title: 'Platinum Overhaul (40K / 80K KM)', price: 2450000, points: ['Semua fitur Gold Care', 'Ganti Oli Transmisi ATF/CVT', 'Busi Iridium 4 pcs', 'Flushing AC & Filter HEPA'] },
            ].map((pkg) => (
              <div key={pkg.title} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <h3 className="font-bold text-lg text-white">{pkg.title}</h3>
                  <div className="text-2xl font-mono font-bold text-orange-400 tabular-nums">{formatIDR(pkg.price)}</div>
                  <ul className="space-y-2 text-xs text-slate-300 pt-2 border-t border-slate-800">
                    {pkg.points.map((pt) => (
                      <li key={pt}>· {pt}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedServices(['SRV-10K']);
                    setActiveTab('booking');
                    onNotify(`Paket ${pkg.title} dipilih. Lanjutkan jadwal booking.`);
                  }}
                  className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold cursor-pointer"
                >
                  Pilih Paket Ini
                </button>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: SIMULATED SERVICE HISTORY LOOKUP */}
        {activeTab === 'history' && (
          <div className="max-w-3xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-bold text-lg text-white">Cek Riwayat Servis Digital (Simulasi)</h2>
              <p className="text-xs text-slate-400 mt-1">
                Coba masukkan nomor polisi contoh: <strong className="text-orange-400 font-mono">B 1234 XYZ</strong> atau <strong className="text-orange-400 font-mono">L 8821 AB</strong>.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={historyPlate}
                onChange={(e) => setHistoryPlate(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono uppercase text-white"
              />
              <button
                type="button"
                onClick={() => setHistoryPlate('B 1234 XYZ')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Contoh 1
              </button>
              <button
                type="button"
                onClick={() => setHistoryPlate('L 8821 AB')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Contoh 2
              </button>
            </div>
            {historyRecords.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">Tidak ditemukan catatan servis untuk plat nomor tersebut.</p>
            ) : (
              <div className="space-y-3">
                {historyRecords.map((rec, i) => (
                  <div key={i} className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-white">{rec.work}</div>
                      <div className="text-slate-400 mt-0.5">{rec.date} · Odometer {rec.km} · Mekanik: {rec.mechanic}</div>
                    </div>
                    <span className="font-mono font-bold text-orange-400 tabular-nums">{formatIDR(rec.cost)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} dark onConsult={onConsult} />
    </div>
  );
};

// ============================================================================
// DEMO 08: GLOSSPRO AUTO CARE — CAR DETAILING & CAR WASH
// Glossy black, silver, gold accent. Vehicle size multiplier, Car Wash /
// Interior / Exterior / Ceramic Coating, Add-ons, Membership & Booking History
// ============================================================================
const VEHICLE_CLASSES = [
  { id: 'small', label: 'City Car / Hatchback', mult: 1.0 },
  { id: 'medium', label: 'Sedan / Crossover / MPV', mult: 1.2 },
  { id: 'large', label: 'Large SUV / Luxury / 4x4', mult: 1.45 },
];

const DETAILING_PACKAGES = [
  { id: 'WASH', cat: 'Car Wash', name: 'Signature Snow Wash & Spray Sealant', base: 150000, duration: '45 Menit' },
  { id: 'INT', cat: 'Interior Detailing', name: 'Deep Cabin Steam & Leather Conditioning', base: 750000, duration: '3 Jam' },
  { id: 'EXT', cat: 'Exterior Detailing', name: '3-Step Paint Correction & Gloss Polish', base: 1450000, duration: '5 Jam' },
  { id: 'CER', cat: 'Ceramic Coating', name: 'Platinum 9H Nano Ceramic (3 Layers · 3 Thn)', base: 3800000, duration: '2 Hari' },
];

const DETAILING_ADDONS = [
  { id: 'ENG', name: 'Engine Bay Dressing & Degreasing', price: 250000 },
  { id: 'GLS', name: 'Hydrophobic Glass Coating (All Windows)', price: 350000 },
  { id: 'OZN', name: 'Ozone Anti-Bacterial Cabin Sterilization', price: 180000 },
  { id: 'RIM', name: 'Brake Caliper & Alloy Rim Ceramic Seal', price: 420000 },
];

export const DetailingDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [vehicleClass, setVehicleClass] = useState(VEHICLE_CLASSES[1]);
  const [selectedPkgId, setSelectedPkgId] = useState('CER');
  const [selectedAddons, setSelectedAddons] = useState<string[]>(['GLS']);
  const [isVipMember, setIsVipMember] = useState(false);
  const [bookingDate, setBookingDate] = useState('2026-12-20');
  const [bookingTime, setBookingTime] = useState('10:00 WIB');
  const [clientName, setClientName] = useState('');
  const [bookingHistory, setBookingHistory] = useState([
    { code: 'GLP-441209', date: '08 Nov 2026', pkg: 'Signature Snow Wash', vehicle: 'Sedan / MPV', status: 'Selesai' },
  ]);

  const activePkg = DETAILING_PACKAGES.find((p) => p.id === selectedPkgId) || DETAILING_PACKAGES[0];
  const pkgPrice = Math.round(activePkg.base * vehicleClass.mult);
  const addonTotal = DETAILING_ADDONS.filter((a) => selectedAddons.includes(a.id)).reduce((s, a) => s + a.price, 0);
  const memberDiscount = isVipMember ? Math.round((pkgPrice + addonTotal) * 0.15) : 0;
  const grandTotal = pkgPrice + addonTotal - memberDiscount;

  const handleConfirm = () => {
    const code = generateSimCode('GLP');
    setBookingHistory((prev) => [
      { code, date: bookingDate, pkg: activePkg.name, vehicle: vehicleClass.label, status: 'Terjadwal (Simulasi)' },
      ...prev,
    ]);
    onSimulationDone({
      title: 'Simulasi Reservasi GlossPro Auto Care Tercatat',
      referenceCode: code,
      customerName: clientName || 'Member Demo',
      totalAmount: grandTotal,
      details: [
        { label: 'Ukuran Kendaraan', value: vehicleClass.label },
        { label: 'Paket Utama', value: `${activePkg.name} (${activePkg.duration})` },
        { label: 'Add-on Services', value: selectedAddons.length > 0 ? DETAILING_ADDONS.filter((a) => selectedAddons.includes(a.id)).map((a) => a.name).join(', ') : 'Tidak ada' },
        { label: 'Status Membership', value: isVipMember ? 'GlossPro Gold VIP (-15%)' : 'Non-Member' },
        { label: 'Jadwal Bay Studio', value: `${bookingDate} · ${bookingTime}` },
      ],
    });
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} dark />

      <header className="bg-black/95 border-b border-zinc-800 sticky top-12 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="text-xl font-bold tracking-[0.2em] uppercase">
            GLOSS<span className="text-amber-400">PRO</span>
          </div>
          <div className="text-xs text-zinc-400 hidden sm:block">
            Dust-Free Ceramic Coating Studio · Paint Correction Specialist
          </div>
          <button
            type="button"
            onClick={() => {
              setIsVipMember((v) => !v);
              onNotify(!isVipMember ? 'Simulasi GlossPro VIP Membership aktif (Diskon 15%).' : 'Mode Non-Member aktif.');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
              isVipMember
                ? 'bg-amber-400 text-black border-amber-400'
                : 'border-amber-500/60 text-amber-300 hover:bg-amber-500/10'
            }`}
          >
            {isVipMember ? '★ VIP Member Aktif (-15%)' : 'Aktifkan VIP Membership'}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="text-xs font-mono uppercase tracking-widest text-amber-400">
              Luxury Automotive Spa &amp; 9H Protection
            </span>
            <h1 className="text-3xl sm:text-5xl font-semibold text-white leading-tight" style={{ fontFamily: "'Playfair Display', serif" }}>
              Kilau Kaca Sempurna &amp; Proteksi Cat Jangka Panjang
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Pilih ukuran mobil Anda untuk melihat harga akurat, kombinasikan paket coating/detailing dengan add-on perawatan, dan kunci jadwal studio bebas debu kami.
            </p>
          </div>
          <div className="lg:col-span-6 aspect-[16/10] rounded-2xl overflow-hidden border border-zinc-800">
            <DemoImage src={config.heroImage} alt="GlossPro Auto Detailing" accentColor="#CA8A04" className="w-full h-full object-cover" />
          </div>
        </section>

        {/* Interactive Configurator */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            {/* Vehicle Size */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-3">
              <h2 className="text-xs font-mono uppercase tracking-widest text-amber-400">1. Pilih Ukuran Kendaraan</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {VEHICLE_CLASSES.map((vc) => (
                  <button
                    key={vc.id}
                    type="button"
                    onClick={() => setVehicleClass(vc)}
                    className={`p-3.5 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                      vehicleClass.id === vc.id
                        ? 'bg-amber-400 text-black border-amber-400'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-zinc-600'
                    }`}
                  >
                    <div>{vc.label}</div>
                    <div className={`text-[10px] mt-0.5 ${vehicleClass.id === vc.id ? 'text-zinc-800' : 'text-zinc-400'}`}>
                      Skala tarif ×{vc.mult.toFixed(2)}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Detailing Packages */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-3">
              <h2 className="text-xs font-mono uppercase tracking-widest text-amber-400">2. Pilih Paket Perawatan</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DETAILING_PACKAGES.map((pkg) => {
                  const selected = pkg.id === selectedPkgId;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
                        selected
                          ? 'bg-amber-400/10 border-amber-400 text-white'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      <div className="text-[10px] font-mono uppercase text-amber-400">{pkg.cat} · {pkg.duration}</div>
                      <div className="font-bold text-sm mt-1">{pkg.name}</div>
                      <div className="font-mono font-bold text-base text-amber-300 tabular-nums mt-2">
                        {formatIDR(Math.round(pkg.base * vehicleClass.mult))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Add-ons */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-3">
              <h2 className="text-xs font-mono uppercase tracking-widest text-amber-400">3. Add-on Services</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {DETAILING_ADDONS.map((ad) => {
                  const active = selectedAddons.includes(ad.id);
                  return (
                    <label
                      key={ad.id}
                      className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer ${
                        active ? 'border-amber-400 bg-amber-400/10 text-white' : 'border-zinc-800 bg-zinc-900 text-zinc-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() =>
                            setSelectedAddons((p) => (p.includes(ad.id) ? p.filter((x) => x !== ad.id) : [...p, ad.id]))
                          }
                        />
                        <span>{ad.name}</span>
                      </span>
                      <span className="font-mono text-amber-300 shrink-0">+{formatIDR(ad.price)}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Booking Card + History */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-4">
              <h3 className="font-bold text-base border-b border-zinc-800 pb-3">Jadwal &amp; Total Biaya</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-white"
                />
                <select
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-white"
                >
                  <option>09:00 WIB</option>
                  <option>10:00 WIB</option>
                  <option>13:00 WIB</option>
                  <option>15:30 WIB</option>
                </select>
              </div>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Nama Pemilik Mobil (Simulasi)"
                className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
              />
              <div className="space-y-1.5 text-xs border-t border-zinc-800 pt-3">
                <div className="flex justify-between text-zinc-400">
                  <span>{activePkg.cat} ({vehicleClass.id})</span>
                  <span className="font-mono tabular-nums text-white">{formatIDR(pkgPrice)}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Add-ons ({selectedAddons.length})</span>
                  <span className="font-mono tabular-nums text-white">{formatIDR(addonTotal)}</span>
                </div>
                {memberDiscount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Diskon VIP Member (15%)</span>
                    <span className="font-mono tabular-nums">-{formatIDR(memberDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold pt-2 border-t border-zinc-800">
                  <span>Total Simulasi</span>
                  <span className="font-mono text-amber-400 tabular-nums">{formatIDR(grandTotal)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleConfirm}
                className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Konfirmasi Booking Studio
              </button>
            </div>

            {/* Simulated Booking History */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-mono uppercase tracking-wider text-zinc-400">Riwayat Booking Simulasi</h4>
              <div className="space-y-2 text-xs">
                {bookingHistory.map((h) => (
                  <div key={h.code} className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                    <div className="flex justify-between font-mono text-[11px] text-amber-400">
                      <span>{h.code}</span>
                      <span>{h.status}</span>
                    </div>
                    <div className="font-semibold text-white mt-0.5">{h.pkg}</div>
                    <div className="text-[11px] text-zinc-400">{h.date} · {h.vehicle}</div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </section>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} dark onConsult={onConsult} />
    </div>
  );
};
