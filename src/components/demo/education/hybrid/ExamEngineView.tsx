import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Shuffle, XCircle } from 'lucide-react';
import type {
  DifficultyLevel,
  EducationLevel,
  ExamAttempt,
  ExamItem,
  HybridPlatformState,
  QuestionItem,
  StudentProfile,
} from './types';

interface ExamEngineViewProps {
  state: HybridPlatformState;
  student: StudentProfile;
  initialExamId?: string;
  onSubmitAttempt: (attempt: ExamAttempt) => void;
}

const QUESTION_TYPE_LABELS: Record<QuestionItem['type'], string> = {
  multiple_choice: 'Pilihan Ganda',
  multiple_answer: 'Pilihan Majemuk',
  true_false: 'Benar / Salah',
  short_answer: 'Isian Singkat',
  essay: 'Esai',
};

export const ExamEngineView: React.FC<ExamEngineViewProps> = ({
  state,
  student,
  initialExamId,
  onSubmitAttempt,
}) => {
  const [subTab, setSubTab] = useState<'exams' | 'bank' | 'history'>('exams');
  const [activeExam, setActiveExam] = useState<ExamItem | null>(null);
  const [examQuestions, setExamQuestions] = useState<QuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | number | number[] | boolean>>({});
  const [remainingSec, setRemainingSec] = useState(0);
  const [latestResult, setLatestResult] = useState<ExamAttempt | null>(null);

  // Question Bank filters
  const [bankLevel, setBankLevel] = useState<EducationLevel | 'ALL'>('ALL');
  const [bankDifficulty, setBankDifficulty] = useState<DifficultyLevel | 'ALL'>('ALL');
  const [bankSearch, setBankSearch] = useState('');

  const startExam = (exam: ExamItem) => {
    const rawQs = exam.questionIds
      .map((id) => state.questionBank.find((q) => q.id === id))
      .filter((q): q is QuestionItem => Boolean(q));
    const ordered = exam.randomizeQuestions ? [...rawQs].sort(() => Math.random() - 0.5) : rawQs;
    setActiveExam(exam);
    setExamQuestions(ordered);
    setAnswers({});
    setLatestResult(null);
    setRemainingSec(exam.durationMinutes * 60);
  };

  useEffect(() => {
    if (initialExamId) {
      const target = state.exams.find((e) => e.id === initialExamId);
      if (target) startExam(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialExamId]);

  const handleFinishExam = () => {
    if (!activeExam) return;
    let objScore = 0;
    let objMax = 0;
    let essayMax = 0;
    let hasEssay = false;

    examQuestions.forEach((q) => {
      if (q.type === 'essay') {
        hasEssay = true;
        essayMax += q.points;
        return;
      }
      objMax += q.points;
      const ans = answers[q.id];
      if (q.type === 'multiple_choice' && ans === q.correctIndex) {
        objScore += q.points;
      } else if (q.type === 'true_false' && ans === q.correctBoolean) {
        objScore += q.points;
      } else if (q.type === 'short_answer') {
        const expected = String(q.correctText || '').trim().toLowerCase();
        const actual = String(ans || '').trim().toLowerCase();
        if (expected && actual === expected) objScore += q.points;
      } else if (q.type === 'multiple_answer' && Array.isArray(ans) && Array.isArray(q.correctIndices)) {
        const a = [...ans].sort().join(',');
        const b = [...q.correctIndices].sort().join(',');
        if (a === b) objScore += q.points;
      }
    });

    const totalPossible = objMax + essayMax || 1;
    const totalPercent = Math.round((objScore / totalPossible) * 100);
    const attempt: ExamAttempt = {
      id: `ATT-${Date.now().toString(36).toUpperCase()}`,
      examId: activeExam.id,
      examTitle: activeExam.title,
      subjectName: activeExam.subjectName,
      studentId: student.id,
      submittedAt: new Date().toISOString(),
      durationSpentSec: Math.max(1, activeExam.durationMinutes * 60 - remainingSec),
      answers,
      objectiveScore: objScore,
      objectiveMax: objMax,
      essayMax,
      totalPercent,
      status: hasEssay ? 'Pending Essay Review' : 'Graded',
    };
    onSubmitAttempt(attempt);
    setLatestResult(attempt);
    setActiveExam(null);
  };

  useEffect(() => {
    if (!activeExam) return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeExam]);

  useEffect(() => {
    if (activeExam && remainingSec === 0) {
      handleFinishExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSec]);

  const filteredBank = useMemo(
    () =>
      state.questionBank.filter((q) => {
        if (bankLevel !== 'ALL' && q.level !== bankLevel) return false;
        if (bankDifficulty !== 'ALL' && q.difficulty !== bankDifficulty) return false;
        if (bankSearch.trim()) {
          const hay = `${q.subjectName} ${q.chapter} ${q.topic} ${q.prompt}`.toLowerCase();
          if (!hay.includes(bankSearch.trim().toLowerCase())) return false;
        }
        return true;
      }),
    [bankDifficulty, bankLevel, bankSearch, state.questionBank]
  );

  const myAttempts = state.attempts.filter((a) => a.studentId === student.id);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // --- ACTIVE TIMED EXAM VIEW ---
  if (activeExam) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 sticky top-[52px] z-10">
          <div>
            <div className="text-xs text-slate-500">
              {activeExam.category} · {activeExam.subjectName} · {examQuestions.length} Soal
            </div>
            <h1 className="text-lg font-bold text-slate-900">{activeExam.title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 text-sm font-mono font-bold tabular-nums text-blue-800 bg-blue-50 px-3 py-1.5 rounded-lg">
              <Clock className="w-4 h-4" />
              <span>{formatTimer(remainingSec)}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveExam(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>

        <div className="space-y-5">
          {examQuestions.map((q, idx) => (
            <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Soal {idx + 1} · {QUESTION_TYPE_LABELS[q.type]} · {q.difficulty}
                </span>
                <span className="font-mono tabular-nums">{q.points} poin</span>
              </div>
              <p className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed">
                {q.prompt}
              </p>

              {q.type === 'multiple_choice' && q.options && (
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = answers[q.id] === optIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition cursor-pointer ${
                          selected
                            ? 'border-blue-700 bg-blue-50 text-blue-900 font-semibold'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}. {opt}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.type === 'multiple_answer' && q.options && (
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const curr = Array.isArray(answers[q.id]) ? (answers[q.id] as number[]) : [];
                    const checked = curr.includes(optIdx);
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm cursor-pointer transition ${
                          checked
                            ? 'border-blue-700 bg-blue-50 text-blue-900 font-semibold'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? curr.filter((i) => i !== optIdx)
                              : [...curr, optIdx];
                            setAnswers((prev) => ({ ...prev, [q.id]: next }));
                          }}
                          className="accent-blue-700"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {q.type === 'true_false' && (
                <div className="flex gap-3">
                  {[
                    { label: 'Benar', value: true },
                    { label: 'Salah', value: false },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: item.value }))}
                      className={`px-6 py-2.5 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                        answers[q.id] === item.value
                          ? 'border-blue-700 bg-blue-50 text-blue-900'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              {q.type === 'short_answer' && (
                <input
                  type="text"
                  value={String(answers[q.id] || '')}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Ketik jawaban singkat..."
                  className="w-full max-w-sm px-4 py-2.5 rounded-xl border border-slate-300 focus:border-blue-700 text-sm outline-none"
                />
              )}

              {q.type === 'essay' && (
                <textarea
                  rows={4}
                  value={String(answers[q.id] || '')}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Tuliskan langkah pengerjaan atau penjelasan Anda untuk dinilai guru..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-blue-700 text-sm outline-none"
                />
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end pb-8">
          <button
            type="button"
            onClick={handleFinishExam}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
          >
            Kumpulkan Ujian & Lihat Pembahasan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bank Soal & Ujian Akademik</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            5 tipe soal terstruktur, ujian berwaktu, skor otomatis objektif, koreksi esai guru, dan pembahasan lengkap.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {[
            { id: 'exams' as const, label: 'Daftar Ujian' },
            { id: 'bank' as const, label: 'Bank Soal' },
            { id: 'history' as const, label: 'Riwayat Nilai' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                subTab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Latest Result Banner with Answer Explanations */}
      {latestResult && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-emerald-700">
                Ujian Dikumpulkan · {latestResult.status}
              </div>
              <h2 className="text-lg font-bold text-slate-900">{latestResult.examTitle}</h2>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-slate-900 tabular-nums">
                {latestResult.objectiveScore} / {latestResult.objectiveMax}
              </div>
              <div className="text-xs text-slate-500">
                Skor objektif {latestResult.essayMax > 0 ? `(Esai ${latestResult.essayMax} poin menunggu guru)` : 'final'}
              </div>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {examQuestions.map((q, idx) => {
              const ans = latestResult.answers[q.id];
              const isCorrect =
                q.type === 'multiple_choice'
                  ? ans === q.correctIndex
                  : q.type === 'true_false'
                    ? ans === q.correctBoolean
                    : q.type === 'short_answer'
                      ? String(ans || '').trim().toLowerCase() === String(q.correctText || '').trim().toLowerCase()
                      : q.type === 'multiple_answer'
                        ? Array.isArray(ans) && [...ans].sort().join(',') === [...(q.correctIndices || [])].sort().join(',')
                        : null;
              return (
                <div key={q.id} className="py-3.5 space-y-1 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    {isCorrect === true && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                    {isCorrect === false && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                    <span>Soal {idx + 1}: {q.prompt}</span>
                  </div>
                  <div className="text-slate-600 pl-6">
                    <strong>Pembahasan:</strong> {q.explanation}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'exams' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {state.exams.map((exam) => (
            <div key={exam.id} className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="text-xs text-slate-500">
                  {exam.category} · {exam.level} Kelas {exam.grade}
                </div>
                <h3 className="text-base font-bold text-slate-900">{exam.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{exam.description}</p>
                <div className="text-xs text-slate-500 tabular-nums pt-1 flex items-center gap-3">
                  <span>{exam.durationMinutes} menit</span>
                  <span>·</span>
                  <span>{exam.questionIds.length} soal</span>
                  {exam.randomizeQuestions && (
                    <span className="inline-flex items-center gap-1 text-blue-700">
                      <Shuffle className="w-3 h-3" /> Acak
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => startExam(exam)}
                className="min-h-[42px] w-full rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                Mulai Ujian
              </button>
            </div>
          ))}
        </div>
      )}

      {subTab === 'bank' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap gap-2.5">
            <input
              type="text"
              value={bankSearch}
              onChange={(e) => setBankSearch(e.target.value)}
              placeholder="Cari bab, topik, atau kata kunci soal..."
              className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg border border-slate-200 outline-none"
            />
            <select
              value={bankLevel}
              onChange={(e) => setBankLevel(e.target.value as any)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white outline-none"
            >
              <option value="ALL">Semua Jenjang</option>
              <option value="SD">SD</option>
              <option value="SMP">SMP</option>
              <option value="SMA">SMA</option>
            </select>
            <select
              value={bankDifficulty}
              onChange={(e) => setBankDifficulty(e.target.value as any)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white outline-none"
            >
              <option value="ALL">Semua Tingkat</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredBank.map((q) => (
              <div key={q.id} className="p-5 space-y-1.5">
                <div className="text-xs text-slate-500">
                  {q.level} Kls {q.grade} · {q.subjectName} · {q.chapter} · {q.topic} · {QUESTION_TYPE_LABELS[q.type]} · {q.difficulty}
                </div>
                <div className="text-sm font-medium text-slate-900">{q.prompt}</div>
                <div className="text-xs text-slate-600">Pembahasan: {q.explanation}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
              <tr>
                <th className="px-4 py-3">Ujian</th>
                <th className="px-4 py-3">Mata Pelajaran</th>
                <th className="px-4 py-3">Objektif</th>
                <th className="px-4 py-3">Total (%)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Catatan Guru</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myAttempts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Belum ada riwayat ujian untuk siswa ini.
                  </td>
                </tr>
              ) : (
                myAttempts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">{a.examTitle}</td>
                    <td className="px-4 py-3.5 text-slate-600">{a.subjectName}</td>
                    <td className="px-4 py-3.5 font-mono tabular-nums">{a.objectiveScore}/{a.objectiveMax}</td>
                    <td className="px-4 py-3.5 font-bold font-mono tabular-nums text-blue-700">{a.totalPercent}%</td>
                    <td className="px-4 py-3.5 text-slate-700">{a.status}</td>
                    <td className="px-4 py-3.5 text-slate-600">{a.teacherNote || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
