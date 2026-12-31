import React, { useState } from 'react';
import type {
  AttendanceStatus,
  DifficultyLevel,
  EducationLevel,
  HybridPlatformState,
  LearningMaterial,
  QuestionItem,
  TeacherFeedback,
  TeacherProfile,
} from './types';

interface TeacherDashboardViewProps {
  state: HybridPlatformState;
  teacher: TeacherProfile;
  onChangeTeacher: (teacherId: string) => void;
  onRecordAttendance: (studentId: string, groupId: string, subjectName: string, status: AttendanceStatus) => void;
  onAddMaterial: (mat: LearningMaterial) => void;
  onAddQuestion: (q: QuestionItem) => void;
  onGradeEssay: (attemptId: string, essayScore: number, teacherNote: string) => void;
  onSendFeedback: (fb: TeacherFeedback) => void;
}

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  state,
  teacher,
  onChangeTeacher,
  onRecordAttendance,
  onAddMaterial,
  onAddQuestion,
  onGradeEssay,
  onSendFeedback,
}) => {
  const [tab, setTab] = useState<'classes' | 'attendance' | 'content' | 'grading' | 'feedback'>('classes');
  const [notice, setNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2800);
  };

  // Teacher permissions scoped strictly to their assigned groups
  const assignedGroups = state.groups.filter((g) => g.teacherId === teacher.id);
  const assignedStudentIds = Array.from(new Set(assignedGroups.flatMap((g) => g.studentIds)));
  const assignedStudents = state.students.filter((s) => assignedStudentIds.includes(s.id));
  const assignedSchedules = state.schedules.filter((s) => s.teacherId === teacher.id);

  // Material form
  const [matTitle, setMatTitle] = useState('');
  const [matLevel, setMatLevel] = useState<EducationLevel>('SMA');
  const [matSubject, setMatSubject] = useState(teacher.subjects[0] || 'Mathematics');
  const [matChapter, setMatChapter] = useState('');

  // Question form
  const [qPrompt, setQPrompt] = useState('');
  const [qDifficulty, setQDifficulty] = useState<DifficultyLevel>('Medium');
  const [qAnswer, setQAnswer] = useState('');
  const [qExplain, setQExplain] = useState('');

  // Essay grading
  const pendingEssays = state.attempts.filter(
    (a) => a.status === 'Pending Essay Review' && assignedStudentIds.includes(a.studentId)
  );
  const [gradeInputs, setGradeInputs] = useState<Record<string, { score: number; note: string }>>({});

  // Feedback form
  const [fbStudentId, setFbStudentId] = useState(assignedStudents[0]?.id || state.students[0]?.id || '');
  const [fbMessage, setFbMessage] = useState('');
  const [fbRec, setFbRec] = useState('');

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-xs text-slate-500">Portal Pengajar · Akses Terbatas pada Kelas yang Diampu</div>
          <h1 className="text-xl font-bold text-slate-900">{teacher.name}</h1>
          <div className="text-xs text-slate-600">
            {teacher.subjects.join(', ')} · {teacher.experienceYears} tahun pengalaman · Kehadiran mengajar {teacher.attendanceRate}%
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="teacher-demo-switcher" className="text-xs text-slate-500">Akun Demo:</label>
          <select
            id="teacher-demo-switcher"
            value={teacher.id}
            onChange={(e) => onChangeTeacher(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white outline-none"
          >
            {state.teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg min-w-max">
          {[
            { id: 'classes' as const, label: 'Kelas & Jadwal' },
            { id: 'attendance' as const, label: 'Catat Presensi' },
            { id: 'content' as const, label: 'Materi & Soal' },
            { id: 'grading' as const, label: `Koreksi Esai (${pendingEssays.length})` },
            { id: 'feedback' as const, label: 'Umpan Balik Siswa' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Kelas yang Diampu</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {assignedGroups.map((g) => (
                <div key={g.id} className="py-3.5 space-y-1">
                  <div className="text-sm font-bold text-slate-900">{g.name}</div>
                  <div className="text-slate-500">{g.level} Kelas {g.grade} · {g.scheduleLabel}</div>
                  <div className="text-slate-600">{g.studentIds.length} siswa aktif</div>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Jadwal Mengajar</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {assignedSchedules.map((s) => (
                <div key={s.id} className="py-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{s.subjectName} — {s.topic}</div>
                    <div className="text-slate-500">{s.dayLabel} · {s.timeRange}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Catat Kehadiran Siswa</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {assignedStudents.map((st) => (
              <div key={st.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">{st.name}</div>
                  <div className="text-slate-500">{st.level} Kelas {st.grade} · {st.school}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['Present', 'Late', 'Excused', 'Absent'] as AttendanceStatus[]).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => {
                        onRecordAttendance(st.id, st.groupId, teacher.subjects[0] || 'Mathematics', status);
                        flash(`Presensi ${st.name} dicatat: ${status}`);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-blue-50 hover:border-blue-300 text-slate-700 font-semibold cursor-pointer"
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!matTitle.trim()) return;
              onAddMaterial({
                id: `MAT-${Date.now().toString(36).toUpperCase()}`,
                title: matTitle.trim(),
                level: matLevel,
                grade: matLevel === 'SD' ? 5 : matLevel === 'SMP' ? 8 : 11,
                subjectId: `${matLevel}-MTK`,
                subjectName: matSubject,
                chapter: matChapter.trim() || 'Materi Tambahan',
                type: 'PDF Module',
                pages: 6,
                teacherId: teacher.id,
                summary: `Materi baru yang diunggah oleh ${teacher.name}.`,
                downloadContent: `${matTitle.trim()}\nMata Pelajaran: ${matSubject}\nOleh: ${teacher.name}\n(Data demonstrasi)`,
                uploadedAt: new Date().toISOString().slice(0, 10),
              });
              setMatTitle('');
              setMatChapter('');
              flash('Materi belajar berhasil ditambahkan ke Ruang Belajar Online.');
            }}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">Unggah Materi Pembelajaran</h2>
            <input
              type="text"
              required
              value={matTitle}
              onChange={(e) => setMatTitle(e.target.value)}
              placeholder="Judul modul / ringkasan"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={matLevel}
                onChange={(e) => setMatLevel(e.target.value as EducationLevel)}
                className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white outline-none"
              >
                <option value="SD">SD</option>
                <option value="SMP">SMP</option>
                <option value="SMA">SMA</option>
              </select>
              <input
                type="text"
                value={matSubject}
                onChange={(e) => setMatSubject(e.target.value)}
                placeholder="Mata pelajaran"
                className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 outline-none"
              />
            </div>
            <input
              type="text"
              value={matChapter}
              onChange={(e) => setMatChapter(e.target.value)}
              placeholder="Nama bab / topik"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 outline-none"
            />
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer">
              Simpan Materi
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!qPrompt.trim()) return;
              onAddQuestion({
                id: `Q-${Date.now().toString(36).toUpperCase()}`,
                level: 'SMA',
                grade: 11,
                subjectName: teacher.subjects[0] || 'Mathematics',
                chapter: 'Latihan Guru',
                topic: 'Bank Soal Baru',
                difficulty: qDifficulty,
                type: 'short_answer',
                prompt: qPrompt.trim(),
                correctText: qAnswer.trim() || '1',
                explanation: qExplain.trim() || 'Dibahas pada pertemuan tatap muka berikutnya.',
                points: 20,
              });
              setQPrompt('');
              setQAnswer('');
              setQExplain('');
              flash('Soal baru berhasil ditambahkan ke Bank Soal.');
            }}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">Tambah Soal Latihan</h2>
            <textarea
              rows={2}
              required
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
              placeholder="Tuliskan pertanyaan isian singkat..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={qDifficulty}
                onChange={(e) => setQDifficulty(e.target.value as DifficultyLevel)}
                className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white outline-none"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
              <input
                type="text"
                required
                value={qAnswer}
                onChange={(e) => setQAnswer(e.target.value)}
                placeholder="Kunci jawaban"
                className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 outline-none"
              />
            </div>
            <input
              type="text"
              value={qExplain}
              onChange={(e) => setQExplain(e.target.value)}
              placeholder="Pembahasan singkat"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 outline-none"
            />
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
              Tambah ke Bank Soal
            </button>
          </form>
        </div>
      )}

      {tab === 'grading' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Antrean Koreksi Esai</h2>
          {pendingEssays.length === 0 ? (
            <p className="text-xs text-slate-500">Seluruh jawaban esai pada kelas Anda telah dinilai.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingEssays.map((att) => {
                const st = state.students.find((s) => s.id === att.studentId);
                const essayKey = Object.keys(att.answers).find((k) => typeof att.answers[k] === 'string' && String(att.answers[k]).length > 10);
                const draft = gradeInputs[att.id] || { score: Math.min(att.essayMax, 18), note: 'Langkah pengerjaan jelas dan sistematis.' };
                return (
                  <div key={att.id} className="py-4 space-y-3 text-xs">
                    <div className="font-bold text-slate-900">{st?.name} — {att.examTitle}</div>
                    <div className="bg-slate-50 rounded-xl p-3 text-slate-700 leading-relaxed">
                      Jawaban Esai: {essayKey ? String(att.answers[essayKey]) : 'Tidak ada teks jawaban.'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="number"
                        min={0}
                        max={att.essayMax}
                        value={draft.score}
                        onChange={(e) =>
                          setGradeInputs((prev) => ({
                            ...prev,
                            [att.id]: { ...draft, score: Number(e.target.value) },
                          }))
                        }
                        className="w-24 px-3 py-2 rounded-lg border border-slate-200 outline-none"
                      />
                      <span className="text-slate-500">/ {att.essayMax} poin</span>
                      <input
                        type="text"
                        value={draft.note}
                        onChange={(e) =>
                          setGradeInputs((prev) => ({
                            ...prev,
                            [att.id]: { ...draft, note: e.target.value },
                          }))
                        }
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-200 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onGradeEssay(att.id, draft.score, draft.note);
                          flash(`Nilai esai ${st?.name} diperbarui.`);
                        }}
                        className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                      >
                        Simpan Nilai
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'feedback' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!fbMessage.trim() || !fbStudentId) return;
            onSendFeedback({
              id: `FDB-${Date.now().toString(36).toUpperCase()}`,
              studentId: fbStudentId,
              teacherId: teacher.id,
              subjectName: teacher.subjects[0] || 'Mathematics',
              dateIso: new Date().toISOString().slice(0, 10),
              message: fbMessage.trim(),
              recommendation: fbRec.trim() || 'Pertahankan rutinitas belajar hybrid mingguan.',
              category: 'Exam Prep',
            });
            setFbMessage('');
            setFbRec('');
            flash('Umpan balik terkirim ke Dashboard Siswa & Portal Orang Tua.');
          }}
          className="max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">Kirim Umpan Balik Siswa</h2>
          <select
            value={fbStudentId}
            onChange={(e) => setFbStudentId(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white outline-none"
          >
            {assignedStudents.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.level} Kelas {s.grade})</option>
            ))}
          </select>
          <textarea
            rows={3}
            required
            value={fbMessage}
            onChange={(e) => setFbMessage(e.target.value)}
            placeholder="Evaluasi perkembangan belajar siswa..."
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 outline-none"
          />
          <input
            type="text"
            value={fbRec}
            onChange={(e) => setFbRec(e.target.value)}
            placeholder="Rekomendasi langkah belajar berikutnya..."
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 outline-none"
          />
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer">
            Kirim ke Siswa & Orang Tua
          </button>
        </form>
      )}
    </div>
  );
};
