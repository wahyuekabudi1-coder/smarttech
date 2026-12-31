import React from 'react';
import { ArrowRight, Calendar, PlayCircle } from 'lucide-react';
import { AttendanceSummaryBar, ScoreTrendChart, SubjectMasteryBars } from './AnalyticsCharts';
import type { HybridPlatformState, StudentProfile } from './types';

interface StudentDashboardViewProps {
  state: HybridPlatformState;
  student: StudentProfile;
  onChangeStudent: (studentId: string) => void;
  onOpenLesson: (lessonId?: string) => void;
  onOpenExams: (examId?: string) => void;
}

export const StudentDashboardView: React.FC<StudentDashboardViewProps> = ({
  state,
  student,
  onChangeStudent,
  onOpenLesson,
  onOpenExams,
}) => {
  const group = state.groups.find((g) => g.id === student.groupId);
  const branch = state.branches.find((b) => b.id === student.branchId);
  const teacher = state.teachers.find((t) => t.id === group?.teacherId) || state.teachers[0];
  const enrolledSubjects = state.subjects.filter((s) => student.enrolledSubjectIds.includes(s.id));
  const mySchedules = state.schedules.filter((s) => s.groupId === student.groupId);
  const myAttendance = state.attendance.filter(
    (a) => a.personType === 'student' && a.personId === student.id
  );
  const presentCount = myAttendance.filter((a) => a.status === 'Present').length;
  const lateCount = myAttendance.filter((a) => a.status === 'Late').length;
  const excusedCount = myAttendance.filter((a) => a.status === 'Excused').length;
  const absentCount = myAttendance.filter((a) => a.status === 'Absent').length;
  const attendancePct =
    myAttendance.length > 0 ? Math.round(((presentCount + lateCount) / myAttendance.length) * 100) : 100;

  const myAttempts = state.attempts.filter((a) => a.studentId === student.id);
  const avgScore =
    myAttempts.length > 0
      ? Math.round(myAttempts.reduce((sum, a) => sum + a.totalPercent, 0) / myAttempts.length)
      : 82;

  const levelLessons = state.videoLessons.filter((v) => v.level === student.level);
  const completedIds = state.completedLessonIds[student.id] || [];
  const completedInLevel = levelLessons.filter((v) => completedIds.includes(v.id)).length;
  const progressPct =
    levelLessons.length > 0 ? Math.round((completedInLevel / levelLessons.length) * 100) : 0;
  const nextLesson = levelLessons.find((v) => !completedIds.includes(v.id)) || levelLessons[0];

  const myActivities = state.activities.filter((a) => a.studentId === student.id).slice(0, 5);
  const myFeedback = state.feedback.filter((f) => f.studentId === student.id).slice(0, 2);

  const masteryData = enrolledSubjects.slice(0, 5).map((sub, idx) => {
    const attemptForSub = myAttempts.find((a) => a.subjectName === sub.name);
    const score = attemptForSub ? attemptForSub.totalPercent : [88, 84, 79, 91, 74][idx % 5];
    return {
      subject: sub.name,
      score,
      status: score >= 85 ? 'Sangat Baik' : score >= 75 ? 'Tuntas' : 'Perlu Latihan',
    };
  });

  const trendPoints = [
    { label: 'Kuis 1', score: 74 },
    { label: 'UTS', score: 80 },
    ...myAttempts.map((a, i) => ({ label: `Ujian ${i + 1}`, score: a.totalPercent })),
  ].slice(-5);

  return (
    <div className="space-y-8">
      {/* Student Profile Header & Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-700 text-white font-bold text-base flex items-center justify-center shrink-0">
            {student.avatarInitials}
          </div>
          <div className="space-y-0.5">
            <h1 className="text-xl font-bold text-slate-900">Halo, {student.name}</h1>
            <div className="text-xs text-slate-500">
              {student.school} · {student.level} Kelas {student.grade}
              {student.stream && student.stream !== 'General' ? ` ${student.stream}` : ''} · NIS {student.nis}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="student-demo-switcher" className="text-xs text-slate-500">
            Akun Demo:
          </label>
          <select
            id="student-demo-switcher"
            value={student.id}
            onChange={(e) => onChangeStudent(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 outline-none"
          >
            {state.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.level} Kelas {s.grade})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Rata-rata Nilai', value: `${avgScore}`, sub: `${myAttempts.length} ujian tercatat` },
          { label: 'Kehadiran Offline', value: `${attendancePct}%`, sub: `${myAttendance.length} sesi tercatat` },
          { label: 'Progres Belajar Online', value: `${progressPct}%`, sub: `${completedInLevel}/${levelLessons.length} video selesai` },
          { label: 'Mata Pelajaran Aktif', value: `${enrolledSubjects.length}`, sub: group?.name || '-' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-4 space-y-1">
            <div className="text-xs text-slate-500">{kpi.label}</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums">{kpi.value}</div>
            <div className="text-[11px] text-slate-500">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Main Split: Next Lesson + Today's Offline Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Lanjutkan Belajar Online</h2>
            <button
              type="button"
              onClick={() => onOpenLesson()}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Semua Materi
            </button>
          </div>
          {nextLesson ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 border-y border-slate-100">
              <div className="space-y-1">
                <div className="text-xs text-slate-500">
                  {nextLesson.subjectName} · {nextLesson.chapter} · {nextLesson.durationLabel}
                </div>
                <div className="text-base font-bold text-slate-900">{nextLesson.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed max-w-lg">{nextLesson.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenLesson(nextLesson.id)}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Tonton Video</span>
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Seluruh video pembelajaran jenjang ini telah diselesaikan.</p>
          )}

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500">Mata Pelajaran Terdaftar</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {enrolledSubjects.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onOpenLesson()}
                  className="text-left py-2.5 px-3 rounded-lg bg-slate-50 hover:bg-blue-50 text-slate-800 hover:text-blue-800 flex items-center justify-between gap-2 transition cursor-pointer"
                >
                  <span className="font-medium truncate">{sub.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Jadwal Kelas Tatap Muka</h2>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="divide-y divide-slate-100">
            {mySchedules.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Belum ada jadwal kelas offline terdekat.</p>
            ) : (
              mySchedules.map((sch) => {
                const room = state.classrooms.find((r) => r.id === sch.classroomId);
                return (
                  <div key={sch.id} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-blue-700">{sch.dayLabel} · {sch.timeRange}</span>
                      <span className="text-slate-500">{room?.name || sch.classroomId}</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{sch.subjectName} — {sch.topic}</div>
                    <div className="text-xs text-slate-500">{branch?.name}</div>
                  </div>
                );
              })
            )}
          </div>
          <div className="pt-3 border-t border-slate-100 space-y-1 text-xs">
            <div className="text-slate-500">Wali Kelas / Pengajar Utama</div>
            <div className="font-semibold text-slate-900">{teacher?.name}</div>
            <div className="text-slate-500">{teacher?.education}</div>
          </div>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6">
          <ScoreTrendChart points={trendPoints} />
        </div>
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6">
          <SubjectMasteryBars items={masteryData} />
        </div>
      </div>

      {/* Attendance + Recent Activity + Teacher Feedback */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Ringkasan Kehadiran</h2>
          <AttendanceSummaryBar
            present={presentCount}
            late={lateCount}
            excused={excusedCount}
            absent={absentCount}
          />
          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onOpenExams()}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Buka Riwayat Ujian & Bank Soal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Aktivitas & Catatan Pengajar</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {myFeedback.map((fb) => {
              const fbTeacher = state.teachers.find((t) => t.id === fb.teacherId);
              return (
                <div key={fb.id} className="py-3 space-y-1">
                  <div className="text-slate-500">
                    Umpan Balik Guru · {fb.subjectName} · {fbTeacher?.name || 'Guru'} · {fb.dateIso}
                  </div>
                  <div className="text-slate-800 leading-relaxed">{fb.message}</div>
                  <div className="text-emerald-700 font-medium">Saran: {fb.recommendation}</div>
                </div>
              );
            })}
            {myActivities.slice(0, 3).map((act) => (
              <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <span className="font-semibold text-slate-800">{act.title}</span>
                  <div className="text-slate-500">{act.mode} · {act.detail}</div>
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
