import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { HYBRID_MEDIA } from './assets';
import { triggerTextDownload } from './data';
import type { EducationLevel, HybridPlatformState, StudentProfile } from './types';

interface OnlineLearningViewProps {
  state: HybridPlatformState;
  student: StudentProfile;
  initialLevel?: EducationLevel | 'ALL';
  initialLessonId?: string;
  onToggleLessonComplete: (lessonId: string) => void;
  onDownloadMaterial: (materialId: string) => void;
  onOpenExam: (examId?: string) => void;
}

export const OnlineLearningView: React.FC<OnlineLearningViewProps> = ({
  state,
  student,
  initialLevel = 'ALL',
  initialLessonId,
  onToggleLessonComplete,
  onDownloadMaterial,
  onOpenExam,
}) => {
  const [levelFilter, setLevelFilter] = useState<EducationLevel | 'ALL'>(initialLevel);
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    initialLessonId || state.videoLessons[0]?.id || ''
  );
  const [playing, setPlaying] = useState(false);
  const [progressSec, setProgressSec] = useState(0);

  useEffect(() => {
    if (initialLevel) setLevelFilter(initialLevel);
  }, [initialLevel]);

  useEffect(() => {
    if (initialLessonId) {
      setSelectedLessonId(initialLessonId);
      setProgressSec(0);
      setPlaying(false);
    }
  }, [initialLessonId]);

  const filteredLessons = useMemo(
    () =>
      state.videoLessons.filter((v) => {
        if (levelFilter !== 'ALL' && v.level !== levelFilter) return false;
        if (subjectFilter !== 'ALL' && v.subjectName !== subjectFilter) return false;
        return true;
      }),
    [levelFilter, state.videoLessons, subjectFilter]
  );

  const activeLesson =
    state.videoLessons.find((v) => v.id === selectedLessonId) ||
    filteredLessons[0] ||
    state.videoLessons[0];

  const completedIds = state.completedLessonIds[student.id] || [];
  const isCompleted = activeLesson ? completedIds.includes(activeLesson.id) : false;

  useEffect(() => {
    if (!playing || !activeLesson) return;
    const timer = window.setInterval(() => {
      setProgressSec((prev) => {
        if (prev + 1 >= activeLesson.durationSec) {
          setPlaying(false);
          if (!completedIds.includes(activeLesson.id)) {
            onToggleLessonComplete(activeLesson.id);
          }
          return activeLesson.durationSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeLesson, completedIds, onToggleLessonComplete, playing]);

  const uniqueSubjects = useMemo(
    () => Array.from(new Set(state.videoLessons.map((v) => v.subjectName))),
    [state.videoLessons]
  );

  const filteredMaterials = useMemo(
    () =>
      state.materials.filter((m) => {
        if (levelFilter !== 'ALL' && m.level !== levelFilter) return false;
        if (subjectFilter !== 'ALL' && m.subjectName !== subjectFilter) return false;
        return true;
      }),
    [levelFilter, state.materials, subjectFilter]
  );

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ruang Belajar Online</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Video pembelajaran interaktif, modul unduhan, dan latihan terintegrasi dengan jadwal offline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['ALL', 'SD', 'SMP', 'SMA'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                  levelFilter === lvl
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl === 'ALL' ? 'Semua' : lvl}
              </button>
            ))}
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-700 outline-none"
          >
            <option value="ALL">Semua Mata Pelajaran</option>
            {uniqueSubjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Video Player + Lesson Queue */}
      {activeLesson && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="relative aspect-video bg-slate-900">
              <img
                src={HYBRID_MEDIA[activeLesson.thumbnailKey]}
                alt={activeLesson.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/20 to-transparent flex flex-col justify-end p-5 text-white gap-3">
                <div className="text-xs text-slate-200">
                  {activeLesson.level} Kelas {activeLesson.grade} · {activeLesson.subjectName} · {activeLesson.chapter}
                </div>
                <div className="text-lg sm:text-xl font-bold leading-snug">{activeLesson.title}</div>
                <div className="space-y-2">
                  <input
                    type="range"
                    aria-label="Progres video pelajaran"
                    min={0}
                    max={activeLesson.durationSec}
                    value={progressSec}
                    onChange={(e) => setProgressSec(Number(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPlaying((p) => !p)}
                        className="px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{playing ? 'Jeda' : 'Putar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setProgressSec(0);
                        }}
                        className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                        title="Ulangi dari awal"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-mono tabular-nums text-slate-200">
                        {formatTime(progressSec)} / {activeLesson.durationLabel}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-300">Simulasi Pemutar Pelajaran</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  {activeLesson.summary}
                </p>
                <button
                  type="button"
                  onClick={() => onToggleLessonComplete(activeLesson.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition whitespace-nowrap ${
                    isCompleted
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isCompleted ? 'Sudah Selesai' : 'Tandai Selesai'}</span>
                </button>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h3 className="text-xs font-semibold text-slate-500">Poin Inti Pembelajaran</h3>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  {activeLesson.keyPoints.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                {activeLesson.linkedExamId && (
                  <button
                    type="button"
                    onClick={() => onOpenExam(activeLesson.linkedExamId)}
                    className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Lanjut ke Latihan / Ujian</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">Daftar Video Pelajaran</h2>
              <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {filteredLessons.length} video tersedia
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {filteredLessons.map((v) => {
                const active = v.id === activeLesson.id;
                const done = completedIds.includes(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedLessonId(v.id);
                      setProgressSec(0);
                      setPlaying(false);
                    }}
                    className={`w-full text-left p-4 transition cursor-pointer space-y-1 ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] gap-2">
                      <span className="text-slate-500">
                        {v.level} Kls {v.grade} · {v.subjectName}
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">{v.durationLabel}</span>
                    </div>
                    <div className={`text-sm font-semibold leading-snug ${active ? 'text-blue-800' : 'text-slate-900'}`}>
                      {v.title}
                    </div>
                    <div className="text-[11px] font-medium text-emerald-700">
                      {done ? 'Selesai dipelajari' : v.chapter}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Downloadable Learning Materials */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Modul & Materi Unduhan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unduh ringkasan rumus, lembar kerja, dan modul pendamping kelas tatap muka.
            </p>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {filteredMaterials.map((mat) => {
            const downloaded = (state.downloadedMaterialIds[student.id] || []).includes(mat.id);
            return (
              <div key={mat.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <FileText className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-bold text-slate-900">{mat.title}</div>
                    <div className="text-xs text-slate-500">
                      {mat.level} Kelas {mat.grade} · {mat.subjectName} · {mat.type} · {mat.pages} halaman
                    </div>
                    <p className="text-xs text-slate-600">{mat.summary}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerTextDownload(`${mat.id}-${mat.subjectName.toLowerCase().replace(/\s+/g, '-')}.txt`, mat.downloadContent);
                    onDownloadMaterial(mat.id);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloaded ? 'Unduh Ulang' : 'Unduh Modul'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
