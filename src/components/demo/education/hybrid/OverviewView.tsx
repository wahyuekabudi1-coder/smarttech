import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  ClipboardCheck,
  GraduationCap,
  MapPin,
  MonitorPlay,
  Users,
} from 'lucide-react';
import { HYBRID_MEDIA } from './assets';
import type { EducationLevel, HybridPlatformState, UserRole } from './types';

interface OverviewViewProps {
  state: HybridPlatformState;
  onSelectRole: (role: UserRole) => void;
  onOpenLearningLevel: (level: EducationLevel) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  onSelectRole,
  onOpenLearningLevel,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>('SMA');
  const levelSubjects = state.subjects.filter((s) => s.level === selectedLevel);
  const levelMeta: Record<EducationLevel, { title: string; grades: string; desc: string }> = {
    SD: {
      title: 'Elementary School (SD)',
      grades: 'Kelas 1–6',
      desc: 'Pendampingan belajar ramah anak untuk numerasi, literasi, sains dasar, dan pembelajaran tematik.',
    },
    SMP: {
      title: 'Junior High School (SMP)',
      grades: 'Kelas 7–9',
      desc: 'Penguatan aljabar, IPA terpadu, bahasa, serta kesiapan asesmen sekolah dan semester.',
    },
    SMA: {
      title: 'Senior High School (SMA)',
      grades: 'Kelas 10–12',
      desc: 'Pendalaman IPA/IPS, evaluasi ujian semester, dan akselerasi persiapan masuk perguruan tinggi.',
    },
  };

  return (
    <div className="space-y-12 pb-12">
      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-5 py-2">
          <div className="text-xs font-semibold text-blue-700 tracking-wide">
            Platform Bimbingan Belajar Hybrid · SD, SMP & SMA
          </div>
          <h1
            className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-slate-900 tracking-tight leading-[1.14]"
            style={{ textWrap: 'balance' }}
          >
            Satu Profil Belajar untuk Kelas Tatap Muka dan Platform Digital
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
            CendekiaEdu memadukan operasional bimbingan belajar offline di cabang dengan pengalaman belajar online interaktif — mulai dari jadwal kelas, video konsep, bank soal, ujian berwaktu, hingga laporan perkembangan untuk orang tua.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onSelectRole('student')}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <span>Coba Dashboard Siswa</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectRole('parent')}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-sm font-semibold transition cursor-pointer whitespace-nowrap"
            >
              Lihat Portal Orang Tua
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 min-h-[260px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
          <img
            src={HYBRID_MEDIA.classroom}
            alt="Suasana kelas bimbingan belajar hybrid CendekiaEdu bersama guru dan siswa"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Full-Width Key Platform Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-slate-200 py-6">
        {[
          { label: 'Cabang Belajar Aktif', value: `${state.branches.length} Kampus` },
          { label: 'Jenjang & Kurikulum', value: 'SD · SMP · SMA' },
          { label: 'Mata Pelajaran Terdaftar', value: `${state.subjects.length} Mapel` },
          { label: 'Bank Soal & Ujian', value: `${state.questionBank.length}+ Butir` },
        ].map((stat) => (
          <div key={stat.label} className="space-y-1">
            <div className="text-xs text-slate-500">{stat.label}</div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">{stat.value}</div>
          </div>
        ))}
      </section>

      {/* Hybrid Learning Flow */}
      <section className="space-y-5">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            Alur Belajar Hybrid Terintegrasi
          </h2>
          <p className="text-sm text-slate-600">
            Aktivitas tatap muka dan online siswa otomatis tercatat pada satu riwayat akademik yang sama.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { num: '01', title: 'Kelas Tatap Muka', desc: 'Hadir di cabang sesuai jadwal, absensi tercatat langsung oleh pengajar.' },
            { num: '02', title: 'Video & Modul Online', desc: 'Ulangi konsep melalui video pembelajaran dan ringkasan materi unduhan.' },
            { num: '03', title: 'Latihan & Ujian Berwaktu', desc: 'Kerjakan 5 tipe soal akademik lengkap dengan skor otomatis dan pembahasan.' },
            { num: '04', title: 'Umpan Balik & Pantauan', desc: 'Guru menilai esai dan mengirim catatan yang langsung terlihat oleh orang tua.' },
          ].map((step) => (
            <div key={step.num} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
              <div className="text-xs font-mono font-bold text-blue-700">{step.num}</div>
              <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Level & Subject Explorer */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900">Jenjang & Kurikulum Sekolah</h2>
            <p className="text-sm text-slate-600">
              {levelMeta[selectedLevel].desc}
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(['SD', 'SMP', 'SMA'] as EducationLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                  selectedLevel === lvl
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {levelSubjects.map((sub) => (
            <div key={sub.id} className="py-4 border-b border-slate-100 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="text-xs text-slate-500">
                  {sub.level} · Kelas {sub.grades[0]}–{sub.grades[sub.grades.length - 1]}
                </div>
                <h3 className="text-sm font-bold text-slate-900">{sub.name}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{sub.description}</p>
              </div>
              <div className="text-[11px] text-slate-500 pt-1">
                {sub.chapters.slice(0, 3).join(' · ')}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => onOpenLearningLevel(selectedLevel)}
            className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Buka Video & Modul {levelMeta[selectedLevel].title}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Role-Based Workspace Launchers */}
      <section className="space-y-5">
        <h2 className="text-xl font-bold text-slate-900">Jelajahi Berdasarkan Peran</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              role: 'student' as UserRole,
              icon: <GraduationCap className="w-5 h-5 text-blue-700" />,
              title: 'Portal Siswa',
              desc: 'Jadwal kelas hari ini, video pelajaran, latihan soal, ujian berwaktu, dan riwayat nilai.',
              cta: 'Masuk sebagai Siswa',
            },
            {
              role: 'parent' as UserRole,
              icon: <Users className="w-5 h-5 text-emerald-700" />,
              title: 'Portal Orang Tua',
              desc: 'Pantau kehadiran, jadwal offline, progres belajar online, nilai ujian, dan saran guru.',
              cta: 'Masuk sebagai Orang Tua',
            },
            {
              role: 'teacher' as UserRole,
              icon: <BookOpen className="w-5 h-5 text-indigo-700" />,
              title: 'Portal Guru',
              desc: 'Catat absensi kelas, unggah materi, tambah soal, koreksi esai, dan kirim umpan balik.',
              cta: 'Masuk sebagai Guru',
            },
            {
              role: 'admin' as UserRole,
              icon: <Building2 className="w-5 h-5 text-slate-800" />,
              title: 'Administrasi Akademik',
              desc: 'Kelola cabang, ruang kelas, siswa, guru, kurikulum, jadwal, bank soal, dan laporan.',
              cta: 'Masuk sebagai Admin',
            },
          ].map((item) => (
            <button
              key={item.role}
              type="button"
              onClick={() => onSelectRole(item.role)}
              className="text-left bg-white rounded-xl border border-slate-200 hover:border-blue-300 p-5 flex flex-col justify-between gap-4 transition cursor-pointer"
            >
              <div className="space-y-2.5">
                {item.icon}
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
              <div className="text-xs font-semibold text-blue-700 inline-flex items-center gap-1">
                <span>{item.cta}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Branches Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 min-h-[240px]">
          <img
            src={HYBRID_MEDIA.elementaryStudy}
            alt="Siswa SD belajar mandiri menggunakan buku kerja dan tablet di rumah"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900">Cabang Bimbingan Belajar Offline</h2>
            <p className="text-sm text-slate-600">
              Terhubung langsung dengan sistem presensi dan jadwal kelas tatap muka.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {state.branches.map((b) => (
              <div key={b.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-900">{b.name}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{b.address}</span>
                  </div>
                </div>
                <div className="text-xs text-slate-600 tabular-nums shrink-0">
                  {b.classroomsCount} Ruang · {b.activeStudents} Siswa
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-500 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <MonitorPlay className="w-4 h-4 text-blue-700" />
              Sinkronisasi Video & Kelas Offline
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-emerald-700" />
              Presensi & Laporan Berkala
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
