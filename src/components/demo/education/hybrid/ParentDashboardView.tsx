import React from 'react';
import { AttendanceSummaryBar, ScoreTrendChart, SubjectMasteryBars } from './AnalyticsCharts';
import type { HybridPlatformState, ParentProfile } from './types';

interface ParentDashboardViewProps {
  state: HybridPlatformState;
  parent: ParentProfile;
  onChangeParent: (parentId: string) => void;
}

export const ParentDashboardView: React.FC<ParentDashboardViewProps> = ({
  state,
  parent,
  onChangeParent,
}) => {
  const children = state.students.filter((s) => parent.childIds.includes(s.id));
  const child = children[0] || state.students[0];

  const group = state.groups.find((g) => g.id === child?.groupId);
  const branch = state.branches.find((b) => b.id === child?.branchId);
  const schedules = state.schedules.filter((s) => s.groupId === child?.groupId);
  const attendance = state.attendance.filter(
    (a) => a.personType === 'student' && a.personId === child?.id
  );
  const present = attendance.filter((a) => a.status === 'Present').length;
  const late = attendance.filter((a) => a.status === 'Late').length;
  const excused = attendance.filter((a) => a.status === 'Excused').length;
  const absent = attendance.filter((a) => a.status === 'Absent').length;

  const attempts = state.attempts.filter((a) => a.studentId === child?.id);
  const completedLessons = state.videoLessons.filter((v) =>
    (state.completedLessonIds[child?.id || ''] || []).includes(v.id)
  );
  const feedback = state.feedback.filter((f) => f.studentId === child?.id);
  const activities = state.activities.filter((a) => a.studentId === child?.id).slice(0, 6);

  const avgScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((s, a) => s + a.totalPercent, 0) / attempts.length)
      : 82;

  const trendPoints = [
    { label: 'Kuis 1', score: 74 },
    { label: 'UTS', score: 80 },
    ...attempts.map((a, i) => ({ label: `Ujian ${i + 1}`, score: a.totalPercent })),
  ].slice(-5);

  const enrolledSubjects = state.subjects.filter((s) =>
    child?.enrolledSubjectIds.includes(s.id)
  );
  const mastery = enrolledSubjects.slice(0, 5).map((sub, idx) => {
    const att = attempts.find((a) => a.subjectName === sub.name);
    const score = att ? att.totalPercent : [88, 84, 79, 91, 74][idx % 5];
    return {
      subject: sub.name,
      score,
      status: score >= 85 ? 'Sangat Baik' : score >= 75 ? 'Tuntas' : 'Perlu Penguatan',
    };
  });

  return (
    <div className="space-y-8">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-xs text-slate-500">Portal Pemantauan Orang Tua (Akses Baca Saja)</div>
          <h1 className="text-xl font-bold text-slate-900">{parent.name}</h1>
          <div className="text-xs text-slate-600">
            Anak terdaftar: <strong className="text-slate-900">{child?.name}</strong> · {child?.school} · {child?.level} Kelas {child?.grade}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="parent-demo-switcher" className="text-xs text-slate-500">
            Akun Demo:
          </label>
          <select
            id="parent-demo-switcher"
            value={parent.id}
            onChange={(e) => onChangeParent(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white outline-none"
          >
            {state.parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Rata-rata Nilai Ujian', value: `${avgScore}`, sub: `${attempts.length} ujian tercatat` },
          {
            label: 'Tingkat Kehadiran',
            value: `${attendance.length > 0 ? Math.round(((present + late) / attendance.length) * 100) : 100}%`,
            sub: `${present} hadir · ${late} terlambat`,
          },
          { label: 'Pelajaran Online Selesai', value: `${completedLessons.length}`, sub: 'Video terkonfirmasi selesai' },
          { label: 'Kelompok Belajar', value: group?.level || '-', sub: group?.name || '-' },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4 space-y-1">
            <div className="text-xs text-slate-500">{k.label}</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums">{k.value}</div>
            <div className="text-[11px] text-slate-500">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6">
          <ScoreTrendChart points={trendPoints} title={`Tren Perkembangan Nilai — ${child?.name}`} />
        </div>
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6">
          <SubjectMasteryBars items={mastery} title="Capaian per Mata Pelajaran" />
        </div>
      </div>

      {/* Attendance & Offline Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Kehadiran Kelas Tatap Muka</h2>
          <AttendanceSummaryBar present={present} late={late} excused={excused} absent={absent} />
          <div className="divide-y divide-slate-100 text-xs pt-2">
            {attendance.slice(0, 4).map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-800">{a.subjectName}</div>
                  {a.note && <div className="text-slate-500">{a.note}</div>}
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-semibold text-slate-700">{a.status}</div>
                  <div className="text-slate-400">{a.dateIso}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Jadwal Offline Mendatang</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {schedules.map((sch) => {
              const room = state.classrooms.find((r) => r.id === sch.classroomId);
              const tch = state.teachers.find((t) => t.id === sch.teacherId);
              return (
                <div key={sch.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-900">{sch.subjectName} — {sch.topic}</div>
                    <div className="text-slate-500">{branch?.name} · {room?.name} · {tch?.name}</div>
                  </div>
                  <div className="text-blue-700 font-semibold whitespace-nowrap">{sch.dayLabel} · {sch.timeRange}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Teacher Feedback, Recommendations & Online Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Umpan Balik & Rekomendasi Guru</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {feedback.map((fb) => {
              const tch = state.teachers.find((t) => t.id === fb.teacherId);
              return (
                <div key={fb.id} className="py-3.5 space-y-1.5">
                  <div className="text-slate-500">{fb.subjectName} · {tch?.name} · {fb.dateIso}</div>
                  <p className="text-slate-800 leading-relaxed">{fb.message}</p>
                  <p className="text-emerald-700 font-medium">Rekomendasi Belajar: {fb.recommendation}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Aktivitas Belajar & Hasil Ujian</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {attempts.map((a) => (
              <div key={a.id} className="py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">{a.examTitle}</div>
                  <div className="text-slate-500">{a.status} {a.teacherNote ? `· ${a.teacherNote}` : ''}</div>
                </div>
                <div className="font-bold font-mono tabular-nums text-blue-700">{a.totalPercent}%</div>
              </div>
            ))}
            {activities.slice(0, 3).map((act) => (
              <div key={act.id} className="py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-800">{act.title}</div>
                  <div className="text-slate-500">{act.mode}</div>
                </div>
                <span className="text-slate-400 tabular-nums shrink-0">{act.dateIso}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
