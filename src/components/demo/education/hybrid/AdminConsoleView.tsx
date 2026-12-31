import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { triggerTextDownload } from './data';
import type { BranchItem, HybridPlatformState } from './types';

type AdminModuleId =
  | 'students'
  | 'parents'
  | 'teachers'
  | 'branches'
  | 'classrooms'
  | 'classes'
  | 'subjects'
  | 'curriculum'
  | 'materials'
  | 'videos'
  | 'questions'
  | 'exams'
  | 'schedules'
  | 'attendance'
  | 'reports';

const MODULES: Array<{ id: AdminModuleId; label: string }> = [
  { id: 'students', label: '1. Students' },
  { id: 'parents', label: '2. Parents' },
  { id: 'teachers', label: '3. Teachers' },
  { id: 'branches', label: '4. Branches' },
  { id: 'classrooms', label: '5. Classrooms' },
  { id: 'classes', label: '6. Classes' },
  { id: 'subjects', label: '7. Subjects' },
  { id: 'curriculum', label: '8. Curriculum' },
  { id: 'materials', label: '9. Materials' },
  { id: 'videos', label: '10. Video Lessons' },
  { id: 'questions', label: '11. Question Bank' },
  { id: 'exams', label: '12. Examinations' },
  { id: 'schedules', label: '13. Schedules' },
  { id: 'attendance', label: '14. Attendance' },
  { id: 'reports', label: '15. Academic Reports' },
];

interface AdminConsoleViewProps {
  state: HybridPlatformState;
  onAddBranch: (b: BranchItem) => void;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({ state, onAddBranch }) => {
  const [mod, setMod] = useState<AdminModuleId>('students');
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCity, setNewBranchCity] = useState('');
  const [newBranchAddr, setNewBranchAddr] = useState('');

  const handleExportReport = () => {
    const header = 'Nama Siswa,NIS,Jenjang,Kelas,Sekolah,Rata-rata Nilai,Total Ujian\n';
    const rows = state.students
      .map((st) => {
        const atts = state.attempts.filter((a) => a.studentId === st.id);
        const avg = atts.length > 0 ? Math.round(atts.reduce((s, a) => s + a.totalPercent, 0) / atts.length) : 82;
        return `"${st.name}",${st.nis},${st.level},${st.grade},"${st.school}",${avg},${atts.length}`;
      })
      .join('\n');
    triggerTextDownload('cendekiaedu-academic-report.csv', header + rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Administrasi Akademik & Operasional</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            15 modul terintegrasi untuk mengelola cabang bimbel offline dan platform pembelajaran online.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportReport}
          className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 self-start cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Ekspor Laporan CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 15-Module Navigation List */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
          {MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMod(m.id)}
              className={`text-left px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap truncate ${
                mod === m.id
                  ? 'bg-blue-700 text-white font-semibold'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </aside>

        {/* Active Module Content */}
        <section className="lg:col-span-9 bg-white rounded-2xl border border-slate-200 p-6 overflow-x-auto space-y-5">
          {mod === 'students' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Student Management ({state.students.length})</h2>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Nama</th>
                    <th className="py-2.5 pr-4">NIS</th>
                    <th className="py-2.5 pr-4">Jenjang</th>
                    <th className="py-2.5 pr-4">Sekolah</th>
                    <th className="py-2.5">Mapel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{s.name}</td>
                      <td className="py-3 pr-4 font-mono">{s.nis}</td>
                      <td className="py-3 pr-4">{s.level} Kelas {s.grade}</td>
                      <td className="py-3 pr-4 text-slate-600">{s.school}</td>
                      <td className="py-3 tabular-nums">{s.enrolledSubjectIds.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {mod === 'parents' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Parent Management ({state.parents.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.parents.map((p) => (
                  <div key={p.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{p.name} ({p.relation})</div>
                      <div className="text-slate-500">{p.email} · {p.phone}</div>
                    </div>
                    <div className="text-slate-600">
                      Anak: {state.students.filter((s) => p.childIds.includes(s.id)).map((s) => s.name).join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'teachers' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Teacher Management ({state.teachers.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.teachers.map((t) => (
                  <div key={t.id} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <div>
                      <div className="font-semibold text-slate-900">{t.name}</div>
                      <div className="text-slate-500">{t.subjects.join(', ')} · {t.education}</div>
                    </div>
                    <div className="tabular-nums text-slate-700">Presensi Mengajar {t.attendanceRate}%</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'branches' && (
            <div className="space-y-6">
              <h2 className="text-base font-bold text-slate-900">Branch Management ({state.branches.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.branches.map((b) => (
                  <div key={b.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{b.name} — {b.city}</div>
                      <div className="text-slate-500">{b.address} · {b.operatingHours}</div>
                    </div>
                    <div className="tabular-nums text-slate-700 shrink-0">{b.classroomsCount} ruang · {b.activeStudents} siswa</div>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newBranchName.trim() || !newBranchCity.trim()) return;
                  onAddBranch({
                    id: `BR-${Date.now().toString(36).toUpperCase()}`,
                    name: newBranchName.trim(),
                    city: newBranchCity.trim(),
                    address: newBranchAddr.trim() || `${newBranchCity.trim()}, Indonesia`,
                    phone: '(0341) 000-000',
                    operatingHours: 'Senin–Sabtu · 08:00–20:00 WIB',
                    classroomsCount: 6,
                    activeStudents: 0,
                  });
                  setNewBranchName('');
                  setNewBranchCity('');
                  setNewBranchAddr('');
                }}
                className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                <input
                  type="text"
                  required
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  placeholder="Nama cabang baru"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 outline-none"
                />
                <input
                  type="text"
                  required
                  value={newBranchCity}
                  onChange={(e) => setNewBranchCity(e.target.value)}
                  placeholder="Kota"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newBranchAddr}
                    onChange={(e) => setNewBranchAddr(e.target.value)}
                    placeholder="Alamat"
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 outline-none"
                  />
                  <button type="submit" className="px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap">
                    Tambah
                  </button>
                </div>
              </form>
            </div>
          )}

          {mod === 'classrooms' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Classroom Management ({state.classrooms.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.classrooms.map((c) => (
                  <div key={c.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{c.name}</div>
                      <div className="text-slate-500">{c.facilities}</div>
                    </div>
                    <div className="tabular-nums text-slate-700">Kapasitas {c.capacity} · {c.status}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'classes' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Learning Groups & Class Management ({state.groups.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.groups.map((g) => (
                  <div key={g.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{g.name} ({g.level} Kelas {g.grade})</div>
                      <div className="text-slate-500">{g.scheduleLabel}</div>
                    </div>
                    <div className="tabular-nums text-slate-700">{g.studentIds.length}/{g.capacity} siswa</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'subjects' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Subject Management ({state.subjects.length})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {state.subjects.map((s) => (
                  <div key={s.id} className="py-2.5 border-b border-slate-100">
                    <div className="font-semibold text-slate-900">{s.name} ({s.level})</div>
                    <div className="text-slate-500">Kelas {s.grades[0]}–{s.grades[s.grades.length - 1]} · {s.chapters.length} bab</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'curriculum' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Curriculum Management</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.curriculumNotes.map((c) => (
                  <div key={c.id} className="py-3.5 space-y-1">
                    <div className="font-semibold text-slate-900">{c.level} — {c.name} ({c.version})</div>
                    <div className="text-slate-600">{c.focus}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'materials' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Learning Material Management ({state.materials.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.materials.map((m) => (
                  <div key={m.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{m.title}</div>
                      <div className="text-slate-500">{m.level} Kelas {m.grade} · {m.subjectName} · {m.type}</div>
                    </div>
                    <span className="text-slate-400 tabular-nums">{m.pages} hal</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'videos' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Video Lesson Management ({state.videoLessons.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.videoLessons.map((v) => (
                  <div key={v.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{v.title}</div>
                      <div className="text-slate-500">{v.level} Kelas {v.grade} · {v.subjectName} · {v.chapter}</div>
                    </div>
                    <span className="font-mono tabular-nums text-slate-500">{v.durationLabel}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'questions' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Question Bank Management ({state.questionBank.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.questionBank.map((q) => (
                  <div key={q.id} className="py-3 space-y-0.5">
                    <div className="text-slate-500">{q.level} Kls {q.grade} · {q.subjectName} · {q.type} · {q.difficulty}</div>
                    <div className="font-medium text-slate-900">{q.prompt}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'exams' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Examination Management ({state.exams.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.exams.map((ex) => (
                  <div key={ex.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{ex.title}</div>
                      <div className="text-slate-500">{ex.category} · {ex.level} Kelas {ex.grade} · KKM {ex.passingScore}</div>
                    </div>
                    <span className="tabular-nums text-slate-600">{ex.durationMinutes} mnt · {ex.questionIds.length} soal</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'schedules' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Schedule Management ({state.schedules.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.schedules.map((s) => (
                  <div key={s.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{s.subjectName} — {s.topic}</div>
                      <div className="text-slate-500">{s.dayLabel} · {s.timeRange}</div>
                    </div>
                    <span className="text-slate-500">{s.dateIso}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'attendance' && (
            <>
              <h2 className="text-base font-bold text-slate-900">Attendance Management ({state.attendance.length})</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {state.attendance.map((a) => (
                  <div key={a.id} className="py-3 flex justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{a.personType === 'teacher' ? 'Pengajar' : 'Siswa'} · {a.subjectName}</div>
                      <div className="text-slate-500">{a.note || 'Tanpa catatan'}</div>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-semibold text-slate-800">{a.status}</span>
                      <div className="text-slate-400">{a.dateIso}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {mod === 'reports' && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900">Academic Reports Summary</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50">
                  <div className="text-slate-500">Total Siswa Aktif</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{state.students.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50">
                  <div className="text-slate-500">Total Ujian Terkumpul</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{state.attempts.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50">
                  <div className="text-slate-500">Rata-rata Nilai Seluruh Siswa</div>
                  <div className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
                    {state.attempts.length > 0
                      ? Math.round(state.attempts.reduce((s, a) => s + a.totalPercent, 0) / state.attempts.length)
                      : 82}
                    %
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
