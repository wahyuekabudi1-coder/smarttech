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
 * DEMO 17: PROPERTY MARKETPLACE — Grand Horizon Property
 * ========================================================================== */

interface PropertyMeta {
  id: string;
  location: string;
  landArea: string;
  buildingArea: string;
  bedrooms: number;
  bathrooms: number;
  certificate: string;
  facing: string;
  highlights: string[];
}

const PROPERTY_META: Record<string, PropertyMeta> = {
  'PROP-01': {
    id: 'PROP-01',
    location: 'BSD City, Tangerang',
    landArea: '120 m²',
    buildingArea: '148 m²',
    bedrooms: 4,
    bathrooms: 3,
    certificate: 'SHM + PBG',
    facing: 'Utara',
    highlights: ['Smart Door Lock', 'Carport 2 Mobil', '5 Mnt Stasiun KRL'],
  },
  'PROP-02': {
    id: 'PROP-02',
    location: 'Senopati, Jakarta Selatan',
    landArea: 'Strata Title',
    buildingArea: '185 m²',
    bedrooms: 3,
    bathrooms: 3,
    certificate: 'SHMSRS',
    facing: 'Skyline SCBD',
    highlights: ['Private Lift', '2 Lot Parkir VIP', 'Semi-Furnished Marmer'],
  },
  'PROP-03': {
    id: 'PROP-03',
    location: 'Menteng, Jakarta Pusat',
    landArea: '200 m²',
    buildingArea: '240 m²',
    bedrooms: 5,
    bathrooms: 4,
    certificate: 'SHM',
    facing: 'Timur',
    highlights: ['Private Swimming Pool', 'Taman Belakang Luas', 'Kawasan Bebas Banjir'],
  },
  'PROP-04': {
    id: 'PROP-04',
    location: 'Fatmawati, Jakarta Selatan',
    landArea: 'Strata Title',
    buildingArea: '82 m²',
    bedrooms: 2,
    bathrooms: 2,
    certificate: 'SHMSRS',
    facing: 'Selatan',
    highlights: ['3 Mnt MRT Fatmawati', 'Sky Gym & Co-Working', 'High Ceiling Loft'],
  },
};

export const PropertyMarketplaceDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [typeFilter, setTypeFilter] = useState<string>('Semua');
  const [locationFilter, setLocationFilter] = useState<string>('Semua');
  const [maxPriceM, setMaxPriceM] = useState<number>(8); // Miliar Rupiah
  const [selectedId, setSelectedId] = useState<string>(config.items[0].id);
  const [compareIds, setCompareIds] = useState<string[]>([config.items[0].id, config.items[1].id]);

  // KPR Simulator State
  const [dpPercent, setDpPercent] = useState<number>(20);
  const [tenorYears, setTenorYears] = useState<number>(15);
  const [interestRate, setInterestRate] = useState<number>(6.5);

  // Visit Scheduler State
  const [visitDate, setVisitDate] = useState<string>('2026-12-21');
  const [visitTime, setVisitTime] = useState<string>('10:00 WIB');
  const [buyerName, setBuyerName] = useState<string>('');
  const [financingPlan, setFinancingPlan] = useState<string>('KPR Bank Rekanan');

  const locations = ['Semua', 'BSD City, Tangerang', 'Senopati, Jakarta Selatan', 'Menteng, Jakarta Pusat', 'Fatmawati, Jakarta Selatan'];

  const filteredProps = useMemo(() => {
    return config.items.filter((item) => {
      const meta = PROPERTY_META[item.id];
      const matchType = typeFilter === 'Semua' || item.category === typeFilter;
      const matchLoc = locationFilter === 'Semua' || meta?.location === locationFilter;
      const matchPrice = item.price <= maxPriceM * 1_000_000_000;
      return matchType && matchLoc && matchPrice;
    });
  }, [config.items, typeFilter, locationFilter, maxPriceM]);

  const activeProp = config.items.find((i) => i.id === selectedId) || config.items[0];
  const activeMeta = PROPERTY_META[activeProp.id] || PROPERTY_META['PROP-01'];

  // Standard KPR Annuity Formula
  const dpAmount = Math.round(activeProp.price * (dpPercent / 100));
  const loanPrincipal = Math.max(0, activeProp.price - dpAmount);
  const monthlyRate = interestRate / 100 / 12;
  const totalMonths = tenorYears * 12;
  const monthlyInstallment =
    monthlyRate === 0
      ? Math.round(loanPrincipal / totalMonths)
      : Math.round(
          (loanPrincipal * (monthlyRate * Math.pow(1 + monthlyRate, totalMonths))) /
            (Math.pow(1 + monthlyRate, totalMonths) - 1)
        );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        onNotify('Maksimal 3 properti untuk perbandingan berdampingan.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleScheduleVisit = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Jadwal Survei Lokasi & Estimasi KPR Berhasil Disimulasikan',
      referenceCode: generateSimCode('PROP'),
      customerName: buyerName.trim() || 'Calon Pembeli Properti',
      totalAmount: activeProp.price,
      details: [
        { label: 'Unit Properti', value: `${activeProp.name} (${activeMeta.location})` },
        { label: 'Jadwal Kunjungan', value: `${visitDate} · ${visitTime}` },
        { label: 'Rencana Pembiayaan', value: financingPlan },
        { label: 'Simulasi DP & Tenor', value: `DP ${dpPercent}% (${formatIDR(dpAmount)}) · Tenor ${tenorYears} Thn` },
        { label: 'Estimasi Cicilan / Bulan', value: `${formatIDR(monthlyInstallment)} / bulan (bunga ${interestRate}%)` },
      ],
      note: 'Versi penuh Smart Tech menyediakan portal listing agen, CRM prospek properti, tur 360°, serta integrasi simulasi bank KPR.',
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Real Estate Portal Header + Search Bar */}
      <header className="bg-[#0F1E3D] text-white border-b border-blue-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-9 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-[11px] uppercase tracking-[0.2em] text-blue-300 font-semibold">
                {config.businessName} · Verified Property Marketplace
              </div>
              <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold leading-tight">
                {config.heroHeadline}
              </h1>
            </div>
            <div className="flex gap-4 text-xs text-blue-100">
              {config.stats.map((st) => (
                <div key={st.label} className="bg-white/10 px-3.5 py-2 rounded-xl">
                  <div className="font-bold text-white">{st.value}</div>
                  <div className="text-[10px] text-blue-200">{st.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Property Filter Bar */}
          <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-xl grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <span className="text-[11px] font-bold text-slate-600 block mb-1">Tipe Properti</span>
              <div className="flex gap-1.5">
                {['Semua', 'Rumah', 'Apartemen'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      typeFilter === t
                        ? 'bg-[#0F1E3D] border-[#0F1E3D] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <label className="md:col-span-4 block">
              <span className="text-[11px] font-bold text-slate-600 block mb-1">Lokasi Kawasan</span>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-slate-50"
              >
                {locations.map((loc) => (
                  <option key={loc}>{loc}</option>
                ))}
              </select>
            </label>

            <div className="md:col-span-5">
              <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                <span>Batas Maksimal Harga</span>
                <span className="text-blue-800">Hingga Rp {maxPriceM} Miliar</span>
              </div>
              <input
                type="range"
                min={2}
                max={8}
                step={0.5}
                value={maxPriceM}
                onChange={(e) => setMaxPriceM(Number(e.target.value))}
                className="w-full accent-[#0F1E3D]"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-9 space-y-9">
        {/* Listing Grid */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Menampilkan {filteredProps.length} Listing Properti Terverifikasi
            </h2>
            <span className="text-xs text-slate-500">
              Dipilih untuk perbandingan: <strong>{compareIds.length}/3</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredProps.map((prop) => {
              const m = PROPERTY_META[prop.id] || PROPERTY_META['PROP-01'];
              const isActive = prop.id === activeProp.id;
              const isCompared = compareIds.includes(prop.id);
              return (
                <div
                  key={prop.id}
                  className={`bg-white rounded-2xl border overflow-hidden transition-all flex flex-col ${
                    isActive ? 'border-blue-700 ring-2 ring-blue-600/20 shadow-lg' : 'border-slate-200'
                  }`}
                >
                  <div
                    onClick={() => setSelectedId(prop.id)}
                    className="aspect-[16/10] relative overflow-hidden cursor-pointer"
                  >
                    <DemoImage
                      src={prop.image}
                      alt={prop.name}
                      accentColor="#1E3A8A"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-[#0F1E3D]/90 text-white text-[10px] font-bold">
                      {prop.category} · {m.certificate}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="text-[11px] font-semibold text-blue-700">{m.location}</div>
                      <h3 className="font-bold text-sm text-slate-900 mt-0.5 leading-snug">
                        {prop.name}
                      </h3>
                      <div className="text-base font-extrabold text-[#0F1E3D] mt-1.5">
                        {formatIDR(prop.price)}
                      </div>
                      <div className="grid grid-cols-3 gap-1 mt-2.5 text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg">
                        <div>LT: <strong>{m.landArea}</strong></div>
                        <div>LB: <strong>{m.buildingArea}</strong></div>
                        <div><strong>{m.bedrooms} KT / {m.bathrooms} KM</strong></div>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setSelectedId(prop.id)}
                        className="flex-1 py-2 rounded-lg bg-[#0F1E3D] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Simulasi KPR
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(prop.id)}
                        className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          isCompared
                            ? 'bg-blue-50 border-blue-600 text-blue-800'
                            : 'bg-white border-slate-300 text-slate-600'
                        }`}
                      >
                        {isCompared ? 'Dibandingkan ✓' : 'Bandingkan'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* KPR Calculator + Site Visit Scheduler */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* KPR Calculator */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Kalkulator Simulasi KPR Real-Time
                </div>
                <h3 className="text-xl font-bold text-slate-900 mt-0.5">{activeProp.name}</h3>
                <div className="text-xs text-slate-500">
                  {activeMeta.location} · LT {activeMeta.landArea} / LB {activeMeta.buildingArea} · {activeMeta.certificate}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-500">Harga Properti</div>
                <div className="text-lg font-extrabold text-[#0F1E3D]">{formatIDR(activeProp.price)}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span>Uang Muka (DP)</span>
                  <span className="text-blue-700">{dpPercent}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={dpPercent}
                  onChange={(e) => setDpPercent(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
                <div className="text-[11px] text-slate-500 mt-1">{formatIDR(dpAmount)}</div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span>Tenor Kredit</span>
                  <span className="text-blue-700">{tenorYears} Tahun</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={25}
                  step={5}
                  value={tenorYears}
                  onChange={(e) => setTenorYears(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
                <div className="text-[11px] text-slate-500 mt-1">{totalMonths} bulan cicilan</div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span>Suku Bunga / Thn</span>
                  <span className="text-blue-700">{interestRate}%</span>
                </div>
                <input
                  type="range"
                  min={4.5}
                  max={11}
                  step={0.5}
                  value={interestRate}
                  onChange={(e) => setInterestRate(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
                <div className="text-[11px] text-slate-500 mt-1">Simulasi bunga efektif</div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0F1E3D] text-white p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div>
                <div className="text-[11px] text-blue-200">Pokok Pinjaman KPR</div>
                <div className="text-sm font-bold mt-0.5">{formatIDR(loanPrincipal)}</div>
              </div>
              <div>
                <div className="text-[11px] text-blue-200">Uang Muka ({dpPercent}%)</div>
                <div className="text-sm font-bold mt-0.5">{formatIDR(dpAmount)}</div>
              </div>
              <div className="sm:text-right">
                <div className="text-[11px] text-blue-300 font-semibold">Estimasi Cicilan / Bulan</div>
                <div className="text-2xl font-extrabold text-white mt-0.5">
                  {formatIDR(monthlyInstallment)}
                </div>
              </div>
            </div>
          </div>

          {/* Site Visit Scheduler */}
          <form
            onSubmit={handleScheduleVisit}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">Jadwalkan Survei Lokasi</h3>
            <p className="text-xs text-slate-500">
              Unit terpilih: <strong>{activeProp.name}</strong>
            </p>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Tanggal Survei</span>
                <input
                  type="date"
                  required
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Waktu</span>
                <select
                  value={visitTime}
                  onChange={(e) => setVisitTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option>10:00 WIB</option>
                  <option>13:30 WIB</option>
                  <option>16:00 WIB</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Rencana Pembelian</span>
              <select
                value={financingPlan}
                onChange={(e) => setFinancingPlan(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option>KPR Bank Rekanan</option>
                <option>Cash Keras</option>
                <option>Cash Bertahap Developer</option>
              </select>
            </label>

            <input
              type="text"
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Nama Lengkap Calon Pembeli"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-xs cursor-pointer transition-colors"
            >
              Simulasikan Jadwal Kunjungan Properti
            </button>
          </form>
        </div>

        {/* Side-by-Side Comparison Matrix */}
        {compareIds.length >= 2 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Perbandingan Properti Berdampingan
            </h3>
            <table className="w-full text-xs text-left border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4">Parameter</th>
                  {compareIds.map((id) => {
                    const p = config.items.find((x) => x.id === id);
                    return (
                      <th key={id} className="py-2.5 px-3 font-bold text-slate-900">
                        {p?.name}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500 font-semibold">Harga</td>
                  {compareIds.map((id) => {
                    const p = config.items.find((x) => x.id === id);
                    return (
                      <td key={id} className="py-2.5 px-3 font-bold text-blue-800">
                        {p ? formatIDR(p.price) : '-'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500 font-semibold">Lokasi</td>
                  {compareIds.map((id) => (
                    <td key={id} className="py-2.5 px-3">{PROPERTY_META[id]?.location}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500 font-semibold">Luas Tanah / Bangunan</td>
                  {compareIds.map((id) => (
                    <td key={id} className="py-2.5 px-3">
                      {PROPERTY_META[id]?.landArea} / {PROPERTY_META[id]?.buildingArea}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500 font-semibold">Kamar Tidur / Mandi</td>
                  {compareIds.map((id) => (
                    <td key={id} className="py-2.5 px-3">
                      {PROPERTY_META[id]?.bedrooms} KT · {PROPERTY_META[id]?.bathrooms} KM
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500 font-semibold">Legalitas</td>
                  {compareIds.map((id) => (
                    <td key={id} className="py-2.5 px-3 font-semibold text-emerald-700">
                      {PROPERTY_META[id]?.certificate}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

/* ============================================================================
 * DEMO 18: PROPERTY DEVELOPER — HORIZON Residence
 * ========================================================================== */

interface SitePlanLot {
  code: string;
  block: string;
  unitTypeId: string;
  status: 'available' | 'reserved' | 'sold';
  positionNote: string;
}

const SITE_PLAN_LOTS: SitePlanLot[] = [
  { code: 'A-01', block: 'Cluster North', unitTypeId: 'DEV-01', status: 'sold', positionNote: 'Hook Taman' },
  { code: 'A-02', block: 'Cluster North', unitTypeId: 'DEV-01', status: 'available', positionNote: 'Hadap Utara' },
  { code: 'A-03', block: 'Cluster North', unitTypeId: 'DEV-01', status: 'available', positionNote: 'Dekat Jogging Track' },
  { code: 'A-04', block: 'Cluster North', unitTypeId: 'DEV-01', status: 'reserved', positionNote: 'NUP Terkunci' },
  { code: 'B-01', block: 'Cluster Lakeview', unitTypeId: 'DEV-02', status: 'available', positionNote: 'View Danau Langsung' },
  { code: 'B-02', block: 'Cluster Lakeview', unitTypeId: 'DEV-02', status: 'sold', positionNote: 'View Danau' },
  { code: 'B-03', block: 'Cluster Lakeview', unitTypeId: 'DEV-02', status: 'available', positionNote: 'Dekat Clubhouse' },
  { code: 'B-04', block: 'Cluster Lakeview', unitTypeId: 'DEV-02', status: 'reserved', positionNote: 'NUP Terkunci' },
  { code: 'C-01', block: 'Cluster Grand', unitTypeId: 'DEV-03', status: 'available', positionNote: 'Corner Private Pool' },
  { code: 'C-02', block: 'Cluster Grand', unitTypeId: 'DEV-03', status: 'sold', positionNote: 'Boulevard Utama' },
  { code: 'C-03', block: 'Cluster Grand', unitTypeId: 'DEV-03', status: 'available', positionNote: 'Hadap Taman Pusat' },
  { code: 'R-01', block: 'Komersial', unitTypeId: 'DEV-04', status: 'available', positionNote: 'Gerbang Boulevard' },
];

const CONSTRUCTION_PHASES = [
  { phase: 'Tahap 1 — Pembukaan Lahan & Pematangan', progress: 100, status: 'Selesai' },
  { phase: 'Tahap 2 — Infrastruktur Jalan, Utilitas Bawah Tanah & Danau', progress: 100, status: 'Selesai' },
  { phase: 'Tahap 3 — Struktur Bangunan Cluster North & Lakeview', progress: 78, status: 'Berjalan' },
  { phase: 'Tahap 4 — Clubhouse, Landscape & Serah Terima Kunci', progress: 35, status: 'Target Q4 2027' },
];

export const PropertyDeveloperDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [selectedLotCode, setSelectedLotCode] = useState<string>('B-01');
  const [paymentScheme, setPaymentScheme] = useState<'cash' | 'installment24' | 'kpr'>('kpr');
  const [buyerName, setBuyerName] = useState<string>('');
  const [visitAgenda, setVisitAgenda] = useState<string>('Show Unit Visit + Booking NUP');

  const selectedLot = SITE_PLAN_LOTS.find((l) => l.code === selectedLotCode) || SITE_PLAN_LOTS[1];
  const selectedUnit = config.items.find((i) => i.id === selectedLot.unitTypeId) || config.items[0];

  const cashDiscount = paymentScheme === 'cash' ? Math.round(selectedUnit.price * 0.08) : 0;
  const netPrice = selectedUnit.price - cashDiscount;
  const bookingFeeNUP = 15000000;

  const schemeSummary =
    paymentScheme === 'cash'
      ? `Cash Keras (Diskon 8% · Hemat ${formatIDR(cashDiscount)})`
      : paymentScheme === 'installment24'
        ? `Cash Bertahap 24x (${formatIDR(Math.round((netPrice - bookingFeeNUP) / 24))}/bln)`
        : `KPR Express DP 10% (${formatIDR(Math.round(netPrice * 0.1))})`;

  const handleBookUnit = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Reservasi Kavling (NUP) Developer Berhasil Disimulasikan',
      referenceCode: generateSimCode('HRZ'),
      customerName: buyerName.trim() || 'Calon Penghuni HORIZON Residence',
      totalAmount: netPrice,
      details: [
        { label: 'Nomor Kavling Terpilih', value: `Blok ${selectedLot.code} (${selectedLot.block} · ${selectedLot.positionNote})` },
        { label: 'Tipe Unit', value: selectedUnit.name },
        { label: 'Skema Pembayaran', value: schemeSummary },
        { label: 'Booking Fee (NUP Simulasi)', value: formatIDR(bookingFeeNUP) },
        { label: 'Agenda Kunjungan', value: visitAgenda },
      ],
      note: 'Versi produksi Smart Tech mengintegrasikan ketersediaan site plan langsung dengan sistem inventaris sales marketing galeri.',
    });
  };

  return (
    <div className="min-h-screen bg-[#F6F5F2] text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Luxury Architectural Hero */}
      <header className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-11 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="text-[11px] uppercase tracking-[0.25em] text-amber-300 font-semibold">
              {config.businessName} · 45 Ha Masterplanned Township
            </div>
            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-bold leading-tight">
              {config.heroHeadline}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">{config.heroSubtitle}</p>
            <div className="grid grid-cols-3 gap-3 pt-2">
              {config.stats.map((s) => (
                <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
                  <div className="font-bold text-amber-300 text-sm">{s.value}</div>
                  <div className="text-[11px] text-slate-400">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-slate-700 aspect-[16/10] shadow-2xl">
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor="#334155"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Interactive Master Site Plan + Unit Booking */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Interactive Master Site Plan
                </div>
                <h2 className="font-serif-editorial text-2xl font-bold text-slate-900">
                  Pilih Kavling Tersedia
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-500" /> Tersedia
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-400" /> NUP
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-slate-300" /> Terjual
                </span>
              </div>
            </div>

            {/* Visual Site Plan Grid */}
            <div className="rounded-2xl bg-emerald-50/50 border border-emerald-200/80 p-5 space-y-4">
              <div className="text-center py-2 rounded-lg bg-sky-100/80 border border-sky-200 text-xs font-bold text-sky-900">
                Central Eco-Lake &amp; Horizon Botanical Park (40% Open Green Space)
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {SITE_PLAN_LOTS.map((lot) => {
                  const isSelected = lot.code === selectedLot.code;
                  const unit = config.items.find((i) => i.id === lot.unitTypeId);
                  const lotStyle =
                    lot.status === 'sold'
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : lot.status === 'reserved'
                        ? 'bg-amber-50 border-amber-300 text-amber-900 cursor-not-allowed'
                        : isSelected
                          ? 'bg-slate-900 border-slate-900 text-white shadow-lg ring-2 ring-amber-400 cursor-pointer'
                          : 'bg-white border-emerald-400 text-slate-900 hover:bg-emerald-50 cursor-pointer';

                  return (
                    <button
                      key={lot.code}
                      type="button"
                      disabled={lot.status !== 'available'}
                      onClick={() => {
                        setSelectedLotCode(lot.code);
                        onNotify(`Kavling ${lot.code} (${unit?.name}) dipilih.`);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all ${lotStyle}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs">{lot.code}</span>
                        <span className="text-[9px] uppercase font-bold">
                          {lot.status === 'available' ? 'Open' : lot.status === 'reserved' ? 'NUP' : 'Sold'}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold mt-1 truncate">{lot.block}</div>
                      <div className="text-[10px] opacity-75 truncate">{lot.positionNote}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Construction Progress */}
            <div className="pt-2 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">
                Progres Tahapan Konstruksi Kawasan
              </h3>
              {CONSTRUCTION_PHASES.map((p) => (
                <div key={p.phase} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{p.phase}</span>
                    <span className="font-bold text-slate-900">
                      {p.progress}% · <span className="text-slate-500 font-normal">{p.status}</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        p.progress === 100 ? 'bg-emerald-600' : 'bg-slate-800'
                      }`}
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right 5 cols: Selected Unit Spec + Payment Scheme + NUP Form */}
          <form
            onSubmit={handleBookUnit}
            className="lg:col-span-5 lg:sticky lg:top-16 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <div className="aspect-[16/9] rounded-xl overflow-hidden">
              <DemoImage
                src={selectedUnit.image}
                alt={selectedUnit.name}
                accentColor="#334155"
                className="w-full h-full object-cover"
              />
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                Kavling {selectedLot.code} · {selectedLot.positionNote}
              </span>
              <h3 className="font-serif-editorial text-2xl font-bold text-slate-900">
                {selectedUnit.name}
              </h3>
              <p className="text-xs text-slate-600 mt-1">{selectedUnit.description}</p>
            </div>

            {/* Payment Scheme */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-800">Simulasi Skema Pembayaran</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'cash' as const, label: 'Cash Keras', sub: 'Diskon 8%' },
                  { id: 'installment24' as const, label: 'Bertahap 24x', sub: 'Tanpa Bank' },
                  { id: 'kpr' as const, label: 'KPR Express', sub: 'DP 10%' },
                ].map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setPaymentScheme(sc.id)}
                    className={`p-2.5 rounded-xl border text-center cursor-pointer ${
                      paymentScheme === sc.id
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{sc.label}</div>
                    <div className="text-[10px] opacity-80">{sc.sub}</div>
                  </button>
                ))}
              </div>
              <div className="rounded-xl bg-slate-900 text-white p-4 space-y-1">
                <div className="text-[11px] text-slate-300">Harga Nett Simulasi</div>
                <div className="text-xl font-bold text-amber-300">{formatIDR(netPrice)}</div>
                <div className="text-[11px] text-slate-300">{schemeSummary}</div>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Kebutuhan Konsultasi Sales</span>
              <select
                value={visitAgenda}
                onChange={(e) => setVisitAgenda(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option>Show Unit Visit + Booking NUP</option>
                <option>Minta E-Brochure &amp; Pricelist Lengkap</option>
                <option>Konsultasi KPR &amp; Promo Serah Terima</option>
              </select>
            </label>

            <input
              type="text"
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Nama Lengkap Anda"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs cursor-pointer transition-colors"
            >
              Simulasikan Booking Kavling {selectedLot.code}
            </button>
          </form>
        </div>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
