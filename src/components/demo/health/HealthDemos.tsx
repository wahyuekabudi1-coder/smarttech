import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  DemoFooter,
  DemoImage,
  IndustryDemoProps,
  SimulationNoticeBar,
  formatIDR,
  generateSimCode,
} from '../shared/DemoPrimitives';

/* ============================================================================
 * DEMO 19: MEDICAL CLINIC — MEDICARE Clinic
 * (Privacy-first: strictly scheduling & administration, NO sensitive diagnosis inputs)
 * ========================================================================== */

interface DoctorProfile {
  id: string;
  name: string;
  specialty: string;
  polyId: string;
  experience: string;
  branch: string;
  fee: number;
  slots: string[];
  queuePrefix: string;
}

const DOCTORS: DoctorProfile[] = [
  {
    id: 'DOC-01',
    name: 'dr. Aditya Mahendra, MARS',
    specialty: 'Poli Umum',
    polyId: 'MED-01',
    experience: '11 Tahun · Dokter Keluarga',
    branch: 'Jakarta Selatan (Senopati)',
    fee: 150000,
    slots: ['08:30 WIB', '10:00 WIB', '13:30 WIB', '16:00 WIB'],
    queuePrefix: 'A',
  },
  {
    id: 'DOC-02',
    name: 'dr. Clara Puspita, Sp.A',
    specialty: 'Pediatri',
    polyId: 'MED-02',
    experience: '9 Tahun · Spesialis Anak',
    branch: 'Jakarta Selatan (Senopati)',
    fee: 275000,
    slots: ['09:00 WIB', '11:00 WIB', '15:00 WIB'],
    queuePrefix: 'B',
  },
  {
    id: 'DOC-03',
    name: 'dr. Hendrawan Salim, Sp.PD',
    specialty: 'Internis',
    polyId: 'MED-03',
    experience: '15 Tahun · Penyakit Dalam',
    branch: 'Tangerang (BSD City)',
    fee: 325000,
    slots: ['09:30 WIB', '14:00 WIB', '18:30 WIB'],
    queuePrefix: 'C',
  },
  {
    id: 'DOC-04',
    name: 'dr. Nadia Larasati, Sp.DVE',
    specialty: 'Dermatologi',
    polyId: 'MED-04',
    experience: '8 Tahun · Kulit & Estetika',
    branch: 'Bandung (Dago)',
    fee: 300000,
    slots: ['10:30 WIB', '13:00 WIB', '17:00 WIB'],
    queuePrefix: 'D',
  },
];

const CLINIC_ADDONS = [
  { id: 'lab-basic', label: 'Pemeriksaan Laboratorium Dasar (Darah & Gula)', price: 185000 },
  { id: 'mcu-vital', label: 'Skrining Kolesterol & Asam Urat', price: 140000 },
  { id: 'ekg', label: 'Pemeriksaan EKG Jantung Rutin', price: 210000 },
];

export const MedicalClinicDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [branchFilter, setBranchFilter] = useState<string>('Semua Cabang');
  const [specialtyFilter, setSpecialtyFilter] = useState<string>('Semua');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(DOCTORS[0].id);
  const [visitDate, setVisitDate] = useState<string>('2026-12-18');
  const [selectedSlot, setSelectedSlot] = useState<string>(DOCTORS[0].slots[0]);
  const [visitPurpose, setVisitPurpose] = useState<string>('Konsultasi Rutin');
  const [paymentMethod, setPaymentMethod] = useState<string>('Pribadi / Umum');
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [patientName, setPatientName] = useState<string>('');

  const branches = ['Semua Cabang', 'Jakarta Selatan (Senopati)', 'Tangerang (BSD City)', 'Bandung (Dago)'];
  const specialties = ['Semua', 'Poli Umum', 'Pediatri', 'Internis', 'Dermatologi'];

  const filteredDoctors = useMemo(() => {
    return DOCTORS.filter((d) => {
      const mBranch = branchFilter === 'Semua Cabang' || d.branch === branchFilter;
      const mSpec = specialtyFilter === 'Semua' || d.specialty === specialtyFilter;
      return mBranch && mSpec;
    });
  }, [branchFilter, specialtyFilter]);

  const activeDoctor = DOCTORS.find((d) => d.id === selectedDoctorId) || DOCTORS[0];
  const adminFee = 25000;
  const addonCost = CLINIC_ADDONS.filter((a) => selectedAddons.includes(a.id)).reduce(
    (s, a) => s + a.price,
    0
  );
  const estimatedTotal = activeDoctor.fee + adminFee + addonCost;

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSelectDoctor = (doc: DoctorProfile) => {
    setSelectedDoctorId(doc.id);
    setSelectedSlot(doc.slots[0]);
    onNotify(`Jadwal ${doc.name} dipilih.`);
  };

  const handleBookAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    const queueNo = `${activeDoctor.queuePrefix}-${String(Math.floor(10 + Math.random() * 25)).padStart(3, '0')}`;
    onSimulationDone({
      title: `Antrean Klinik ${queueNo} Berhasil Dibuat (Simulasi)`,
      referenceCode: generateSimCode('MED'),
      customerName: patientName.trim() || 'Pasien Simulasi',
      totalAmount: estimatedTotal,
      details: [
        { label: 'Nomor Antrean Simulasi', value: `${queueNo} (Estimasi panggil sesuai slot)` },
        { label: 'Dokter & Poli', value: `${activeDoctor.name} (${activeDoctor.specialty})` },
        { label: 'Cabang Klinik', value: activeDoctor.branch },
        { label: 'Jadwal Kunjungan', value: `${visitDate} · ${selectedSlot}` },
        { label: 'Jenis Kunjungan & Jaminan', value: `${visitPurpose} · ${paymentMethod}` },
      ],
      note: 'Simulasi ini tidak mengumpulkan rekam medis sensitif. Di versi produksi Smart Tech, sistem terhubung ke jadwal dokter SIMRS, antrean layar ruang tunggu, dan pengingat jadwal.',
    });
  };

  return (
    <div className="min-h-screen bg-[#F4F9FD] text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Clean Clinical Header */}
      <header className="bg-white border-b border-sky-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold">
              <span className="material-symbols-outlined text-sm">local_hospital</span>
              {config.businessName} · Terakreditasi Paripurna
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {config.heroHeadline}
            </h1>
            <p className="text-sm text-slate-600 max-w-xl leading-relaxed">{config.heroSubtitle}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {config.stats.map((s) => (
                <div key={s.label} className="px-3.5 py-2 rounded-xl bg-sky-50/80 border border-sky-100">
                  <div className="text-xs font-bold text-sky-900">{s.value}</div>
                  <div className="text-[10px] text-slate-500">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-sky-100 shadow-lg aspect-[16/10]">
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor="#0284C7"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 cols: Branch & Specialty Filter + Doctor Directory */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-sky-100 p-5 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Filter Cabang Klinik</span>
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-slate-50"
                >
                  {branches.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>

              <div>
                <span className="text-xs font-bold text-slate-700 block mb-1">Spesialisasi Poli</span>
                <div className="flex flex-wrap gap-1.5">
                  {specialties.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpecialtyFilter(sp)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        specialtyFilter === sp
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Doctor Cards */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Pilih Dokter &amp; Jadwal Praktik ({filteredDoctors.length} Dokter)
            </h2>
            {filteredDoctors.map((doc) => {
              const polyItem = config.items.find((i) => i.id === doc.polyId) || config.items[0];
              const active = doc.id === activeDoctor.id;
              return (
                <div
                  key={doc.id}
                  onClick={() => handleSelectDoctor(doc)}
                  className={`bg-white rounded-2xl border p-4 flex flex-col sm:flex-row gap-4 cursor-pointer transition-all ${
                    active
                      ? 'border-sky-600 ring-2 ring-sky-500/20 shadow-md'
                      : 'border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
                    <DemoImage
                      src={polyItem.image}
                      alt={doc.name}
                      accentColor="#0284C7"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
                          {doc.specialty}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900 mt-1">{doc.name}</h3>
                        <div className="text-xs text-slate-500">
                          {doc.experience} · {doc.branch}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-slate-500">Biaya Konsultasi</div>
                        <div className="text-sm font-bold text-sky-700">{formatIDR(doc.fee)}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {doc.slots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDoctorId(doc.id);
                            setSelectedSlot(slot);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                            active && selectedSlot === slot
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : 'bg-sky-50/70 border-sky-200 text-sky-900 hover:bg-sky-100'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Optional Preventive Screening Add-on */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Tambahan Layanan Pemeriksaan Preventif (Opsional)
            </h3>
            <div className="space-y-2">
              {CLINIC_ADDONS.map((ad) => {
                const checked = selectedAddons.includes(ad.id);
                return (
                  <button
                    key={ad.id}
                    type="button"
                    onClick={() => toggleAddon(ad.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer ${
                      checked
                        ? 'bg-sky-50 border-sky-600 text-sky-950 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{ad.label}</span>
                    <span className="font-bold text-sky-700">+{formatIDR(ad.price)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 5 cols: Appointment Form & Queue Simulator */}
        <form
          onSubmit={handleBookAppointment}
          className="lg:col-span-5 lg:sticky lg:top-16 bg-white rounded-2xl border border-sky-200 p-6 shadow-sm space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
              Reservasi Jadwal &amp; Antrean Digital
            </div>
            <h3 className="text-lg font-bold text-slate-900 mt-0.5">{activeDoctor.name}</h3>
            <p className="text-xs text-slate-500">
              {activeDoctor.specialty} · {activeDoctor.branch}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Tanggal Kunjungan</span>
              <input
                type="date"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Slot Jam Praktik</span>
              <select
                value={selectedSlot}
                onChange={(e) => setSelectedSlot(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                {activeDoctor.slots.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Tipe Kunjungan</span>
              <select
                value={visitPurpose}
                onChange={(e) => setVisitPurpose(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option>Konsultasi Rutin</option>
                <option>Kunjungan Pertama</option>
                <option>Medical Check-Up</option>
                <option>Kontrol Jadwal Berkala</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Metode Penjaminan</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option>Pribadi / Umum</option>
                <option>Asuransi Kesehatan Rekanan</option>
                <option>Jaminan Korporat</option>
              </select>
            </label>
          </div>

          <input
            type="text"
            required
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="Nama Lengkap Pasien (Untuk Nomor Antrean)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />

          <div className="rounded-xl bg-sky-50 border border-sky-100 p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Jasa Konsultasi Dokter</span>
              <span>{formatIDR(activeDoctor.fee)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Biaya Administrasi Klinik</span>
              <span>{formatIDR(adminFee)}</span>
            </div>
            {addonCost > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Pemeriksaan Tambahan</span>
                <span>{formatIDR(addonCost)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-sky-950 pt-2 border-t border-sky-200">
              <span>Estimasi Biaya Kunjungan</span>
              <span>{formatIDR(estimatedTotal)}</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Privasi terjaga: Formulir simulasi ini tidak meminta data diagnosis atau rekam medis rahasia.
          </p>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs cursor-pointer transition-colors"
          >
            Ambil Nomor Antrean Simulasi
          </button>
        </form>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

/* ============================================================================
 * DEMO 20: DENTAL CLINIC — DENTALUX
 * ========================================================================== */

const DENTISTS = [
  { id: 'DRG-1', name: 'drg. Felicia Gunawan, Sp.KG', role: 'Konservasi & Estetika Gigi', rating: '4.98' },
  { id: 'DRG-2', name: 'drg. Kevin Wijaya, Sp.Ort', role: 'Ortodonti & Clear Aligner', rating: '4.96' },
  { id: 'DRG-3', name: 'drg. Amanda Putri', role: 'Preventive & Painless Scaling', rating: '4.95' },
];

const CARE_PACKAGES = [
  { id: 'PKG-1', name: 'Couple Scaling & Polishing (2 Orang)', price: 599000, savings: 'Hemat Rp 101.000' },
  { id: 'PKG-2', name: 'Smile Glow Combo (Scaling + Laser Whitening)', price: 2350000, savings: 'Hemat Rp 200.000' },
];

const DENTAL_FAQ = [
  {
    q: 'Apakah tindakan Ultrasonic Scaling di DENTALUX menimbulkan rasa ngilu?',
    a: 'Kami menggunakan ujung scaler getaran mikro bertekanan air hangat yang sangat lembut untuk meminimalkan sensitivitas.',
  },
  {
    q: 'Berapa lama durasi perawatan Laser Teeth Whitening?',
    a: 'Rata-rata membutuhkan 60 menit dalam satu kali kunjungan, termasuk persiapan pelindung gusi dan pemeriksaan warna gigi.',
  },
  {
    q: 'Apakah bisa menjadwalkan ulang appointment?',
    a: 'Tentu, perubahan jadwal dapat dilakukan maksimal 6 jam sebelum slot kunjungan yang dipilih.',
  },
];

export const DentalClinicDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [selectedTreatmentId, setSelectedTreatmentId] = useState<string>(config.items[0].id);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [dentistId, setDentistId] = useState<string>(DENTISTS[0].id);
  const [branch, setBranch] = useState<string>('DENTALUX — Kemang Studio');
  const [date, setDate] = useState<string>('2026-12-19');
  const [timeSlot, setTimeSlot] = useState<string>('11:00 WIB');
  const [patientName, setPatientName] = useState<string>('');
  const [openFaq, setOpenFaq] = useState<number>(0);

  const treatment = config.items.find((i) => i.id === selectedTreatmentId) || config.items[0];
  const pkg = CARE_PACKAGES.find((p) => p.id === selectedPackageId);
  const dentist = DENTISTS.find((d) => d.id === dentistId) || DENTISTS[0];
  const activeServiceName = pkg ? pkg.name : treatment.name;
  const activePrice = pkg ? pkg.price : treatment.price;

  const handleBookDental = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Appointment Klinik Gigi Berhasil Disimulasikan',
      referenceCode: generateSimCode('DNX'),
      customerName: patientName.trim() || 'Pasien DENTALUX',
      totalAmount: activePrice,
      details: [
        { label: 'Treatment / Paket', value: activeServiceName },
        { label: 'Dokter Gigi Pilihan', value: `${dentist.name} (${dentist.role})` },
        { label: 'Lokasi Studio', value: branch },
        { label: 'Tanggal & Jam', value: `${date} · ${timeSlot}` },
      ],
      note: 'Di versi produksi Smart Tech, booking klinik gigi tersinkronisasi dengan kursi dental unit, pengingat kontrol 6 bulanan, dan paket cicilan.',
    });
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* Minimalist Bright Aesthetic Dental Header */}
      <header className="bg-gradient-to-br from-sky-50 via-white to-cyan-50 border-b border-sky-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-sky-600">
              <span className="material-symbols-outlined text-base">dentistry</span>
              {config.businessName} · Aesthetic Dental Studio
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {config.heroHeadline}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{config.heroSubtitle}</p>
          </div>
          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-sky-100 shadow-lg aspect-[16/10]">
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor="#0EA5E9"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* Treatments Grid */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">1. Pilih Layanan Perawatan Gigi</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {config.items.map((item) => {
                const active = !selectedPackageId && item.id === treatment.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedPackageId(null);
                      setSelectedTreatmentId(item.id);
                      onNotify(`Treatment ${item.name} dipilih.`);
                    }}
                    className={`rounded-2xl border overflow-hidden cursor-pointer transition-all ${
                      active
                        ? 'border-sky-500 ring-2 ring-sky-400/25 shadow-md'
                        : 'border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <div className="aspect-[16/9] overflow-hidden">
                      <DemoImage
                        src={item.image}
                        alt={item.name}
                        accentColor="#0EA5E9"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase text-sky-600">
                        {item.category}
                      </span>
                      <h3 className="font-bold text-sm text-slate-900">{item.name}</h3>
                      <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>
                      <div className="text-sm font-extrabold text-sky-700 pt-1">
                        {formatIDR(item.price)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Care Packages */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">Atau Pilih Paket Hemat Perawatan</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CARE_PACKAGES.map((p) => {
                const active = selectedPackageId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPackageId(p.id)}
                    className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                      active
                        ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-400/20'
                        : 'bg-slate-50 border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <span className="inline-block text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                      {p.savings}
                    </span>
                    <div className="font-bold text-sm text-slate-900 mt-1.5">{p.name}</div>
                    <div className="text-sm font-extrabold text-sky-700 mt-1">{formatIDR(p.price)}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Dentist Team */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">2. Pilih Dokter Gigi Spesialis</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {DENTISTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDentistId(d.id)}
                  className={`p-4 rounded-2xl border text-left cursor-pointer ${
                    dentistId === d.id
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
                  }`}
                >
                  <div className="text-xs font-bold">{d.name}</div>
                  <div className={`text-[11px] mt-1 ${dentistId === d.id ? 'text-sky-100' : 'text-slate-500'}`}>
                    {d.role}
                  </div>
                  <div className={`text-[11px] font-semibold mt-2 ${dentistId === d.id ? 'text-amber-200' : 'text-amber-600'}`}>
                    ★ {d.rating} / 5.0
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Interactive Dental FAQ */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">FAQ Perawatan Gigi</h2>
            <div className="space-y-2">
              {DENTAL_FAQ.map((f, idx) => (
                <div key={f.q} className="rounded-xl border border-slate-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                    aria-expanded={openFaq === idx}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 text-xs font-bold text-slate-900 bg-slate-50/70 cursor-pointer"
                  >
                    <span>{f.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-sky-600 shrink-0 transition-transform duration-200 ${
                        openFaq === idx ? 'rotate-180' : 'rotate-0'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {openFaq === idx && (
                    <div className="px-4 py-3 text-xs text-slate-600 bg-white border-t border-slate-100">
                      {f.a}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right 5 cols: Booking Summary */}
        <form
          onSubmit={handleBookDental}
          className="lg:col-span-5 lg:sticky lg:top-16 rounded-2xl bg-sky-50/60 border border-sky-200 p-6 space-y-4"
        >
          <h3 className="text-lg font-bold text-slate-900">Booking Appointment DENTALUX</h3>

          <div className="rounded-xl bg-white border border-sky-100 p-4 space-y-1">
            <div className="text-[11px] text-sky-600 font-bold uppercase">Layanan Terpilih</div>
            <div className="font-bold text-sm text-slate-900">{activeServiceName}</div>
            <div className="text-xs text-slate-500">Dokter: {dentist.name}</div>
            <div className="text-lg font-extrabold text-sky-700 pt-1">{formatIDR(activePrice)}</div>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Pilih Cabang Studio</span>
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option>DENTALUX — Kemang Studio</option>
              <option>DENTALUX — Pondok Indah</option>
              <option>DENTALUX — Menteng Clinic</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Tanggal</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Jam</span>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option>09:30 WIB</option>
                <option>11:00 WIB</option>
                <option>14:00 WIB</option>
                <option>16:30 WIB</option>
                <option>19:00 WIB</option>
              </select>
            </label>
          </div>

          <input
            type="text"
            required
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="Nama Lengkap Pasien"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          />

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs cursor-pointer transition-colors"
          >
            Konfirmasi Simulasi Appointment Gigi
          </button>
        </form>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
