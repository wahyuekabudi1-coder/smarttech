import React, { useMemo, useState } from 'react';
import {
  DemoFooter,
  DemoImage,
  IndustryDemoProps,
  SimulationNoticeBar,
  formatIDR,
  generateSimCode,
} from '../shared/DemoPrimitives';
import { hasPaidEnrollment } from '../transactions/transactionStore';

/* ============================================================================
 * DEMO 21: ONLINE COURSE & LMS — SKILLUP Academy
 * ========================================================================== */

interface CourseCurriculum {
  id: string;
  instructor: string;
  instructorRole: string;
  duration: string;
  modules: { id: string; title: string; length: string; summary: string }[];
  quiz: { question: string; options: string[]; answerIdx: number }[];
}

const COURSE_DATA: Record<string, CourseCurriculum> = {
  'LMS-01': {
    id: 'LMS-01',
    instructor: 'Rendra Kusuma',
    instructorRole: 'Staff Software Engineer · 10+ Thn',
    duration: '18 Jam Video · 4 Proyek Nyata',
    modules: [
      { id: 'm1', title: 'Arsitektur React Modern & TypeScript Strict', length: '14:20', summary: 'Menyusun struktur komponen modular, state management bersih, dan typing anti-bug.' },
      { id: 'm2', title: 'Desain REST API & Validasi Skema Backend', length: '18:45', summary: 'Membangun endpoint aman dengan autentikasi token dan penanganan error terstandar.' },
      { id: 'm3', title: 'Optimasi Performa & Lazy Code-Splitting', length: '12:10', summary: 'Mengurangi ukuran bundle awal menggunakan dynamic import dan caching.' },
      { id: 'm4', title: 'Deployment Production & Monitoring', length: '16:05', summary: 'Checklist rilis aplikasi full-stack yang siap menangani ribuan pengguna.' },
    ],
    quiz: [
      {
        question: 'Apa manfaat utama React.lazy() pada aplikasi web skala besar?',
        options: ['Mengurangi ukuran bundle awal saat halaman dibuka', 'Menghapus kebutuhan CSS', 'Menggantikan database server'],
        answerIdx: 0,
      },
      {
        question: 'Mengapa TypeScript strict mode direkomendasikan di tim produk?',
        options: ['Agar kode lebih panjang', 'Mendeteksi kesalahan tipe data sebelum aplikasi rilis', 'Menonaktifkan browser cache'],
        answerIdx: 1,
      },
    ],
  },
  'LMS-02': {
    id: 'LMS-02',
    instructor: 'Shinta Dewi',
    instructorRole: 'Principal Product Designer',
    duration: '14 Jam Video · 3 Case Study',
    modules: [
      { id: 'm1', title: 'Riset Pengguna & Problem Framing', length: '11:30', summary: 'Mengubah temuan wawancara menjadi arsitektur informasi yang terukur.' },
      { id: 'm2', title: 'Membangun Design Token & Komponen', length: '19:15', summary: 'Skala tipografi, kontras warna aksesibel, dan sistem grid responsif.' },
      { id: 'm3', title: 'Interactive Prototyping & Usability Test', length: '15:40', summary: 'Validasi alur pengguna sebelum masuk ke tahap pengembangan kode.' },
      { id: 'm4', title: 'Design Handoff Efektif ke Engineer', length: '10:55', summary: 'Dokumentasi spesifikasi interaksi, state error, dan edge case.' },
    ],
    quiz: [
      {
        question: 'Apa fungsi utama Design Token dalam sistem desain?',
        options: ['Menjaga konsistensi warna, spasi, dan tipografi lintas produk', 'Membuat animasi 3D otomatis', 'Menyimpan password user'],
        answerIdx: 0,
      },
      {
        question: 'Kapan usability testing paling efektif dilakukan?',
        options: ['Hanya setelah 2 tahun rilis', 'Sejak tahap prototipe sebelum coding berat dimulai', 'Tidak perlu dilakukan'],
        answerIdx: 1,
      },
    ],
  },
  'LMS-03': {
    id: 'LMS-03',
    instructor: 'Dr. Bagas Prakoso',
    instructorRole: 'Lead Data Strategist',
    duration: '16 Jam Video · Dataset Bisnis Nyata',
    modules: [
      { id: 'm1', title: 'SQL Aggregation & Cohort Analysis', length: '15:10', summary: 'Menghitung retensi pelanggan dan performa penjualan lintas kuartal.' },
      { id: 'm2', title: 'Data Cleaning & Feature Preparation', length: '17:20', summary: 'Menangani data duplikat, nilai kosong, dan anomali transaksi.' },
      { id: 'm3', title: 'KPI Executive Dashboard Storytelling', length: '13:50', summary: 'Memilih grafik yang tepat agar manajemen mengambil keputusan lebih cepat.' },
      { id: 'm4', title: 'Automated Reporting Pipeline', length: '14:00', summary: 'Menyusun alur laporan mingguan otomatis dari database.' },
    ],
    quiz: [
      {
        question: 'Metrik Cohort Analysis paling berguna untuk memahami apa?',
        options: ['Retensi kelompok pengguna dari waktu ke waktu', 'Warna logo perusahaan', 'Kecepatan kipas server'],
        answerIdx: 0,
      },
      {
        question: 'Langkah pertama sebelum memvisualisasikan data mentah adalah?',
        options: ['Menghapus seluruh tabel', 'Validasi & pembersihan data (data cleaning)', 'Mengubah font menjadi italic'],
        answerIdx: 1,
      },
    ],
  },
  'LMS-04': {
    id: 'LMS-04',
    instructor: 'Nadia Permata',
    instructorRole: 'Head of Growth Marketing',
    duration: '12 Jam Video · Template Funnel',
    modules: [
      { id: 'm1', title: 'Arsitektur Lead Generation Funnel', length: '12:40', summary: 'Mengubah trafik pengunjung menjadi prospek berkualitas terukur.' },
      { id: 'm2', title: 'Copywriting Landing Page Konversi Tinggi', length: '16:15', summary: 'Struktur headline, bukti sosial, dan CTA tanpa friksi.' },
      { id: 'm3', title: 'SEO Teknis & Konten Evergreen', length: '14:30', summary: 'Riset intensi pencarian dan struktur halaman ramah mesin pencari.' },
      { id: 'm4', title: 'Membaca ROAS, CAC & LTV', length: '13:05', summary: 'Menentukan kanal iklan paling menguntungkan berdasarkan data CRM.' },
    ],
    quiz: [
      {
        question: 'Apa fokus utama dari strategi Lead Qualification?',
        options: ['Mendapatkan prospek relevan yang sesuai target bisnis', 'Sebanyak mungkin klik acak', 'Menghilangkan formulir kontak'],
        answerIdx: 0,
      },
      {
        question: 'Rasio LTV dibandingkan CAC yang sehat menunjukkan bahwa?',
        options: ['Nilai pelanggan jangka panjang melebihi biaya akuisisinya', 'Website sedang offline', 'Harga terlalu tinggi'],
        answerIdx: 0,
      },
    ],
  },
};

export const OnlineCourseDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(config.items[0].id);
  const [activeModuleIdx, setActiveModuleIdx] = useState<number>(0);
  const [completedModules, setCompletedModules] = useState<Record<string, string[]>>({
    'LMS-01': ['m1'],
  });
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [workspaceTab, setWorkspaceTab] = useState<'video' | 'quiz' | 'certificate'>('video');
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [studentName, setStudentName] = useState<string>('Dina Wulandari');
  const isEnrolledPaid = hasPaidEnrollment(config.slug);

  const course = config.items.find((i) => i.id === selectedCourseId) || config.items[0];
  const data = COURSE_DATA[course.id] || COURSE_DATA['LMS-01'];
  const activeMod = data.modules[activeModuleIdx] || data.modules[0];
  const doneList = completedModules[course.id] || [];
  const progressPct = Math.round((doneList.length / data.modules.length) * 100);

  const toggleModuleDone = (modId: string) => {
    setCompletedModules((prev) => {
      const curr = prev[course.id] || [];
      const next = curr.includes(modId) ? curr.filter((x) => x !== modId) : [...curr, modId];
      return { ...prev, [course.id]: next };
    });
  };

  const quizScore = useMemo(() => {
    let correct = 0;
    data.quiz.forEach((q, idx) => {
      if (quizAnswers[idx] === q.answerIdx) correct += 1;
    });
    return Math.round((correct / data.quiz.length) * 100);
  }, [data.quiz, quizAnswers]);

  const handleEnroll = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Pendaftaran Kursus LMS Berhasil Disimulasikan',
      referenceCode: generateSimCode('LMS'),
      customerName: studentName.trim() || 'Peserta SKILLUP',
      totalAmount: course.price,
      details: [
        { label: 'Program Kursus', value: course.name },
        { label: 'Instruktur', value: `${data.instructor} (${data.instructorRole})` },
        { label: 'Progres Preview Saat Ini', value: `${progressPct}% (${doneList.length}/${data.modules.length} modul)` },
        { label: 'Nilai Kuis Simulasi', value: quizSubmitted ? `${quizScore}/100` : 'Belum dikerjakan' },
        { label: 'Akses Materi', value: 'Akses Seumur Hidup + E-Sertifikat Terverifikasi' },
      ],
      note: 'Versi penuh Smart Tech menyediakan portal siswa, proteksi video streaming, bank kuis otomatis, dan penerbitan sertifikat PDF QR.',
    });
  };

  return (
    <div className="min-h-screen bg-[#F6F7FB] text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      {/* SaaS LMS Header */}
      <header className="bg-[#1E1B4B] text-white border-b border-indigo-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-300">
              <span className="material-symbols-outlined text-base">school</span>
              {config.businessName} · Interactive SaaS Learning Platform
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {config.heroHeadline}
            </h1>
            <p className="text-sm text-indigo-100/80">{config.heroSubtitle}</p>
          </div>
          <div className="flex gap-3">
            {config.stats.map((s) => (
              <div key={s.label} className="bg-white/10 border border-white/10 rounded-xl px-4 py-2.5">
                <div className="text-sm font-bold text-white">{s.value}</div>
                <div className="text-[10px] text-indigo-200">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {isEnrolledPaid && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-lg">verified</span>
              </span>
              <div>
                <div className="text-xs font-extrabold text-emerald-950">
                  Enrollment Aktif (Simulasi Terbayar) — Dashboard Pembelajaran Terbuka
                </div>
                <div className="text-[11px] text-emerald-800">
                  Seluruh modul video, kuis evaluasi, dan pratinjau sertifikat kini aktif untuk sesi belajar demo Anda.
                </div>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
              ENROLLED · ACTIVE
            </span>
          </div>
        )}

        {/* Course Switcher Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {config.items.map((item) => {
            const active = item.id === course.id;
            const d = COURSE_DATA[item.id] || COURSE_DATA['LMS-01'];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedCourseId(item.id);
                  setActiveModuleIdx(0);
                  setQuizAnswers({});
                  setQuizSubmitted(false);
                  setIsPlaying(false);
                }}
                className={`text-left rounded-2xl bg-white border overflow-hidden cursor-pointer transition-all ${
                  active
                    ? 'border-indigo-600 ring-2 ring-indigo-500/25 shadow-md'
                    : 'border-slate-200 hover:border-indigo-300'
                }`}
              >
                <div className="aspect-[16/9] overflow-hidden relative">
                  <DemoImage
                    src={item.image}
                    alt={item.name}
                    accentColor="#4F46E5"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-indigo-950/85 text-white text-[10px] font-bold">
                    {item.category}
                  </span>
                </div>
                <div className="p-4 space-y-1.5">
                  <h3 className="font-bold text-xs text-slate-900 line-clamp-2 leading-snug">
                    {item.name}
                  </h3>
                  <div className="text-[11px] text-slate-500">{d.instructor}</div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs font-extrabold text-indigo-700">
                      {formatIDR(item.price)}
                    </span>
                    <span className="text-[10px] font-semibold text-indigo-600">
                      {active ? 'Aktif di Player ✓' : 'Coba Preview →'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive LMS Learning Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 8 cols: Video Player / Quiz / Certificate */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            {/* Workspace Tabs */}
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1.5">
                {[
                  { id: 'video' as const, label: 'Video & Materi' },
                  { id: 'quiz' as const, label: 'Simulasi Kuis' },
                  { id: 'certificate' as const, label: 'Pratinjau Sertifikat' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWorkspaceTab(t.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      workspaceTab === t.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Progres Belajar:</span>
                <span className="font-bold text-indigo-700">{progressPct}%</span>
              </div>
            </div>

            {workspaceTab === 'video' && (
              <div className="p-6 space-y-5">
                {/* Simulated Video Player */}
                <div className="rounded-2xl bg-slate-950 text-white overflow-hidden border border-slate-800">
                  <div className="aspect-video relative flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-indigo-950 via-slate-950 to-slate-900">
                    <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 text-[10px] font-bold uppercase tracking-wider mb-3">
                      Modul {activeModuleIdx + 1} · {activeMod.length}
                    </span>
                    <h3 className="text-lg sm:text-2xl font-bold max-w-xl">{activeMod.title}</h3>
                    <p className="text-xs text-slate-300 max-w-md mt-2">{activeMod.summary}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying((p) => !p);
                        if (!isPlaying && !doneList.includes(activeMod.id)) {
                          toggleModuleDone(activeMod.id);
                          onNotify(`Modul "${activeMod.title}" ditandai selesai!`);
                        }
                      }}
                      className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      <span className="material-symbols-outlined text-base">
                        {isPlaying ? 'pause_circle' : 'play_circle'}
                      </span>
                      <span>{isPlaying ? 'Jeda Preview Video' : 'Putar Preview Pelajaran'}</span>
                    </button>
                  </div>
                  <div className="px-4 py-2.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{isPlaying ? 'Sedang memutar simulasi HD 1080p...' : 'Siap diputar · HD 1080p'}</span>
                    <span className="font-mono">{activeMod.length}</span>
                  </div>
                </div>

                {/* Instructor & Curriculum List */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-indigo-50/70 border border-indigo-100">
                  <div>
                    <div className="text-[11px] text-indigo-700 font-bold">Instruktur Utama</div>
                    <div className="text-sm font-bold text-slate-900">{data.instructor}</div>
                    <div className="text-xs text-slate-600">{data.instructorRole}</div>
                  </div>
                  <div className="text-xs font-semibold text-indigo-900">{data.duration}</div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-800">Daftar Modul Pembelajaran</div>
                  {data.modules.map((m, idx) => {
                    const isDone = doneList.includes(m.id);
                    const isCurrent = idx === activeModuleIdx;
                    return (
                      <div
                        key={m.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors ${
                          isCurrent
                            ? 'bg-indigo-50 border-indigo-500'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveModuleIdx(idx)}
                          className="flex items-center gap-3 text-left flex-1 cursor-pointer"
                        >
                          <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-800 text-xs font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-slate-900">{m.title}</div>
                            <div className="text-[11px] text-slate-500">Durasi {m.length}</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleModuleDone(m.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                            isDone
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {isDone ? 'Selesai ✓' : 'Tandai Selesai'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {workspaceTab === 'quiz' && (
              <div className="p-6 space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Kuis Evaluasi Modul</h3>
                  <p className="text-xs text-slate-500">
                    Jawab pertanyaan singkat berikut untuk melihat skor penilaian otomatis.
                  </p>
                </div>

                {data.quiz.map((q, idx) => (
                  <div key={q.question} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="text-xs font-bold text-slate-900">
                      {idx + 1}. {q.question}
                    </div>
                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => {
                        const selected = quizAnswers[idx] === optIdx;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setQuizAnswers((prev) => ({ ...prev, [idx]: optIdx }));
                              setQuizSubmitted(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 rounded-lg border text-xs cursor-pointer ${
                              selected
                                ? 'bg-indigo-600 border-indigo-600 text-white font-semibold'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setQuizSubmitted(true);
                      onNotify(`Skor kuis simulasi Anda: ${quizScore}/100!`);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Periksa Jawaban Kuis
                  </button>
                  {quizSubmitted && (
                    <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                      Skor Anda: {quizScore} / 100 — {quizScore >= 50 ? 'Lulus Evaluasi ✓' : 'Coba Ulangi Materi'}
                    </div>
                  )}
                </div>
              </div>
            )}

            {workspaceTab === 'certificate' && (
              <div className="p-6 space-y-4">
                <div className="rounded-2xl border-4 border-double border-indigo-200 bg-gradient-to-br from-white via-indigo-50/40 to-white p-8 text-center space-y-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-indigo-600">
                    Certificate of Completion · Simulation Preview
                  </div>
                  <div className="font-serif-editorial text-2xl sm:text-3xl font-bold text-slate-900">
                    {studentName.trim() || 'Nama Peserta Anda'}
                  </div>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Telah menyelesaikan kurikulum kompetensi digital untuk program:
                  </p>
                  <div className="text-base sm:text-lg font-extrabold text-indigo-900">
                    {course.name}
                  </div>
                  <div className="pt-4 border-t border-indigo-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>Instruktur: <strong>{data.instructor}</strong></span>
                    <span className="font-mono">ID Verifikasi: SKL-SIM-2026</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right 4 cols: Progress + Enrollment */}
          <form
            onSubmit={handleEnroll}
            className="lg:col-span-4 lg:sticky lg:top-16 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                Pendaftaran Kelas
              </span>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">{course.name}</h3>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">Progres Preview Modul</span>
                <span className="font-bold text-indigo-700">{progressPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100">
              <div className="text-xs text-indigo-700">Investasi Akses Penuh</div>
              <div className="text-2xl font-extrabold text-indigo-950">{formatIDR(course.price)}</div>
              <div className="text-[11px] text-slate-600 mt-1">
                Termasuk video HD, source code, kuis, dan e-sertifikat.
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Nama Lengkap (untuk Sertifikat)</span>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs cursor-pointer transition-colors"
            >
              Simulasikan Daftar Kursus Ini
            </button>
          </form>
        </div>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};

/* ============================================================================
 * DEMO 22: TRAINING & LANGUAGE CENTER — GLOBAL Learning
 * ========================================================================== */

interface ClassMeta {
  id: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  mode: 'Online Live' | 'Offline Campus';
  schedule: string;
  instructor: string;
  seatsLeft: number;
}

const CLASS_META: Record<string, ClassMeta> = {
  'TRN-01': {
    id: 'TRN-01',
    level: 'Advanced',
    mode: 'Online Live',
    schedule: 'Senin & Rabu · 19:00 – 21:00 WIB',
    instructor: 'James Carter, CELTA (Native UK)',
    seatsLeft: 4,
  },
  'TRN-02': {
    id: 'TRN-02',
    level: 'Intermediate',
    mode: 'Offline Campus',
    schedule: 'Selasa & Kamis · 18:30 – 20:30 WIB',
    instructor: 'Sarah Wijaya, M.Ed.',
    seatsLeft: 6,
  },
  'TRN-03': {
    id: 'TRN-03',
    level: 'Beginner',
    mode: 'Online Live',
    schedule: 'Sabtu · 09:00 – 12:00 WIB',
    instructor: 'Kenji Takahashi (JLPT N1)',
    seatsLeft: 5,
  },
  'TRN-04': {
    id: 'TRN-04',
    level: 'Beginner',
    mode: 'Offline Campus',
    schedule: 'Sabtu · 13:00 – 16:00 WIB',
    instructor: 'Mei Ling Chen, M.A.',
    seatsLeft: 7,
  },
};

const PLACEMENT_QUESTIONS = [
  {
    q: 'Choose the most natural business sentence:',
    options: [
      'I look forward to hearing from you soon.',
      'I looking forward hear from you.',
      'I am look forward to hear you.',
    ],
    correct: 0,
  },
  {
    q: 'Which connector best expresses contrast in an academic essay?',
    options: ['Furthermore', 'Nevertheless', 'Similarly'],
    correct: 1,
  },
  {
    q: '"Had the team prepared earlier, the launch ___ smoother."',
    options: ['would be', 'would have been', 'will be'],
    correct: 1,
  },
];

export const TrainingCenterDemo: React.FC<IndustryDemoProps> = ({
  config,
  onConsult,
  onNotify,
  onSimulationDone,
}) => {
  const [levelFilter, setLevelFilter] = useState<string>('Semua');
  const [modeFilter, setModeFilter] = useState<string>('Semua');
  const [selectedId, setSelectedId] = useState<string>(config.items[0].id);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [recommendedLevel, setRecommendedLevel] = useState<string | null>(null);
  const [studentName, setStudentName] = useState<string>('');
  const [intakeMonth, setIntakeMonth] = useState<string>('Batch Januari 2027');

  const filteredPrograms = useMemo(() => {
    return config.items.filter((item) => {
      const m = CLASS_META[item.id];
      const matchLvl = levelFilter === 'Semua' || m?.level === levelFilter;
      const matchMode = modeFilter === 'Semua' || m?.mode === modeFilter;
      return matchLvl && matchMode;
    });
  }, [config.items, levelFilter, modeFilter]);

  const activeProg = config.items.find((i) => i.id === selectedId) || config.items[0];
  const activeMeta = CLASS_META[activeProg.id] || CLASS_META['TRN-01'];

  const handleCheckPlacement = () => {
    let score = 0;
    PLACEMENT_QUESTIONS.forEach((q, idx) => {
      if (answers[idx] === q.correct) score += 1;
    });
    const rec = score === 3 ? 'Advanced' : score === 2 ? 'Intermediate' : 'Beginner';
    setRecommendedLevel(rec);
    setLevelFilter(rec);
    onNotify(`Hasil Placement Test: Direkomendasikan level ${rec}!`);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    onSimulationDone({
      title: 'Pendaftaran Kelas Bahasa & Pelatihan Berhasil Disimulasikan',
      referenceCode: generateSimCode('GLB'),
      customerName: studentName.trim() || 'Peserta GLOBAL Learning',
      totalAmount: activeProg.price,
      details: [
        { label: 'Program Pelatihan', value: activeProg.name },
        { label: 'Level & Mode Belajar', value: `${activeMeta.level} · ${activeMeta.mode}` },
        { label: 'Jadwal Kelas', value: activeMeta.schedule },
        { label: 'Pengajar', value: activeMeta.instructor },
        { label: 'Batch & Placement', value: `${intakeMonth} · Rekomendasi: ${recommendedLevel || 'Belum tes'}` },
      ],
      note: 'Versi penuh Smart Tech menyediakan ujian placement adaptif, manajemen absensi kelas, dan portal laporan perkembangan siswa.',
    });
  };

  return (
    <div className="min-h-screen bg-[#F5FAF9] text-slate-900">
      <SimulationNoticeBar businessName={config.businessName} categoryTitle={config.categoryTitle} />

      <header className="bg-teal-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-300">
              {config.businessName} · International Language &amp; Executive Training
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">
              {config.heroHeadline}
            </h1>
            <p className="text-sm text-teal-100/85 max-w-xl">{config.heroSubtitle}</p>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-teal-700 aspect-[16/10]">
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor="#0D9488"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-9 space-y-8">
        {/* Interactive Placement Test Card */}
        <section className="bg-white rounded-2xl border border-teal-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                Simulasi Placement Test 1 Menit
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Cek Rekomendasi Level Kelas Anda Secara Instan
              </h2>
            </div>
            {recommendedLevel && (
              <span className="px-3.5 py-1.5 rounded-full bg-teal-100 text-teal-900 text-xs font-bold">
                Rekomendasi Level Anda: {recommendedLevel}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PLACEMENT_QUESTIONS.map((q, idx) => (
              <div key={q.q} className="p-4 rounded-xl bg-teal-50/50 border border-teal-100 space-y-2">
                <div className="text-xs font-bold text-slate-900">
                  {idx + 1}. {q.q}
                </div>
                <div className="space-y-1.5">
                  {q.options.map((opt, oIdx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [idx]: oIdx }))}
                      className={`w-full text-left px-3 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                        answers[idx] === oIdx
                          ? 'bg-teal-700 border-teal-700 text-white font-semibold'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleCheckPlacement}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
            >
              Lihat Hasil &amp; Filter Program Sesuai Level
            </button>
            {recommendedLevel && (
              <button
                type="button"
                onClick={() => {
                  setLevelFilter('Semua');
                  setRecommendedLevel(null);
                }}
                className="text-xs text-teal-700 font-semibold underline cursor-pointer"
              >
                Tampilkan Semua Level
              </button>
            )}
          </div>
        </section>

        {/* Programs & Schedule + Registration */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {['Semua', 'Beginner', 'Intermediate', 'Advanced'].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setLevelFilter(lv)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      levelFilter === lv
                        ? 'bg-teal-800 border-teal-800 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {lv}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                {['Semua', 'Online Live', 'Offline Campus'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModeFilter(m)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      modeFilter === m
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredPrograms.map((prog) => {
                const meta = CLASS_META[prog.id] || CLASS_META['TRN-01'];
                const active = prog.id === activeProg.id;
                return (
                  <div
                    key={prog.id}
                    onClick={() => setSelectedId(prog.id)}
                    className={`bg-white rounded-2xl border p-4 flex flex-col sm:flex-row gap-4 cursor-pointer transition-all ${
                      active
                        ? 'border-teal-600 ring-2 ring-teal-500/20 shadow-md'
                        : 'border-slate-200 hover:border-teal-300'
                    }`}
                  >
                    <div className="w-full sm:w-32 h-24 rounded-xl overflow-hidden shrink-0">
                      <DemoImage
                        src={prog.image}
                        alt={prog.name}
                        accentColor="#0D9488"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-900 text-[10px] font-bold">
                          {meta.level}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {meta.mode}
                        </span>
                        <span className="text-[10px] font-semibold text-amber-700">
                          Sisa {meta.seatsLeft} Kursi
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-slate-900">{prog.name}</h3>
                      <div className="text-xs text-slate-600">
                        Jadwal: <strong>{meta.schedule}</strong>
                      </div>
                      <div className="text-[11px] text-slate-500">Pengajar: {meta.instructor}</div>
                    </div>
                    <div className="sm:text-right flex sm:flex-col justify-between items-end">
                      <div className="text-sm font-extrabold text-teal-800">
                        {formatIDR(prog.price)}
                      </div>
                      <span className="text-[11px] font-semibold text-teal-700">
                        {active ? 'Dipilih ✓' : 'Pilih Kelas →'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleRegister}
            className="lg:col-span-5 lg:sticky lg:top-16 bg-white rounded-2xl border border-teal-200 p-6 shadow-sm space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">Formulir Pendaftaran Peserta</h3>
            <div className="rounded-xl bg-teal-50 border border-teal-100 p-4 space-y-1">
              <div className="text-[11px] font-bold text-teal-700">
                {activeMeta.level} · {activeMeta.mode}
              </div>
              <div className="font-bold text-sm text-slate-900">{activeProg.name}</div>
              <div className="text-xs text-slate-600">{activeMeta.schedule}</div>
              <div className="text-lg font-extrabold text-teal-900 pt-1">
                {formatIDR(activeProg.price)}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Pilih Periode Batch</span>
              <select
                value={intakeMonth}
                onChange={(e) => setIntakeMonth(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option>Batch Januari 2027</option>
                <option>Batch Februari 2027</option>
                <option>Batch Maret 2027</option>
              </select>
            </label>

            <input
              type="text"
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Nama Lengkap Peserta"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs cursor-pointer transition-colors"
            >
              Simulasikan Pendaftaran Program
            </button>
          </form>
        </div>
      </main>

      <DemoFooter businessName={config.businessName} tagline={config.tagline} onConsult={onConsult} />
    </div>
  );
};
