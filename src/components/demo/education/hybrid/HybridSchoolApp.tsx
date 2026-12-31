import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { INITIAL_HYBRID_STATE, loadHybridState, saveHybridState } from './data';
import { OverviewView } from './OverviewView';
import { StudentDashboardView } from './StudentDashboardView';
import { OnlineLearningView } from './OnlineLearningView';
import { ExamEngineView } from './ExamEngineView';
import { ParentDashboardView } from './ParentDashboardView';
import { TeacherDashboardView } from './TeacherDashboardView';
import { AdminConsoleView } from './AdminConsoleView';
import type {
  AttendanceStatus,
  BranchItem,
  EducationLevel,
  ExamAttempt,
  HybridPlatformState,
  LearningMaterial,
  QuestionItem,
  TeacherFeedback,
  UserRole,
} from './types';

type ActiveSection =
  | 'overview'
  | 'student'
  | 'learn'
  | 'exams'
  | 'parent'
  | 'teacher'
  | 'admin';

interface HybridSchoolAppProps {
  onConsult?: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  onNotify?: (msg: string) => void;
}

export const HybridSchoolApp: React.FC<HybridSchoolAppProps> = ({
  onConsult,
  onNotify,
}) => {
  const [state, setState] = useState<HybridPlatformState>(() => loadHybridState());
  const [section, setSection] = useState<ActiveSection>('overview');
  const [activeStudentId, setActiveStudentId] = useState<string>('STD-01');
  const [activeParentId, setActiveParentId] = useState<string>('PRT-01');
  const [activeTeacherId, setActiveTeacherId] = useState<string>('TCH-01');
  const [learnLevel, setLearnLevel] = useState<EducationLevel | 'ALL'>('ALL');
  const [learnLessonId, setLearnLessonId] = useState<string | undefined>(undefined);
  const [targetExamId, setTargetExamId] = useState<string | undefined>(undefined);

  useEffect(() => {
    saveHybridState(state);
  }, [state]);

  const activeStudent = state.students.find((s) => s.id === activeStudentId) || state.students[0];
  const activeParent = state.parents.find((p) => p.id === activeParentId) || state.parents[0];
  const activeTeacher = state.teachers.find((t) => t.id === activeTeacherId) || state.teachers[0];

  const notify = (msg: string) => onNotify?.(msg);

  const handleToggleLessonComplete = (lessonId: string) => {
    const lesson = state.videoLessons.find((v) => v.id === lessonId);
    setState((prev) => {
      const curr = prev.completedLessonIds[activeStudent.id] || [];
      const exists = curr.includes(lessonId);
      const next = exists ? curr.filter((id) => id !== lessonId) : [...curr, lessonId];
      return {
        ...prev,
        completedLessonIds: { ...prev.completedLessonIds, [activeStudent.id]: next },
        activities: exists
          ? prev.activities
          : [
              {
                id: `ACT-${Date.now().toString(36).toUpperCase()}`,
                studentId: activeStudent.id,
                dateIso: new Date().toISOString().slice(0, 10),
                mode: 'Video Lesson',
                title: `Menyelesaikan: ${lesson?.title || 'Video Pelajaran'}`,
                detail: `${lesson?.subjectName || ''} · ${lesson?.durationLabel || ''}`,
              },
              ...prev.activities,
            ],
      };
    });
    notify('Progres belajar online diperbarui pada profil siswa.');
  };

  const handleDownloadMaterial = (materialId: string) => {
    const mat = state.materials.find((m) => m.id === materialId);
    setState((prev) => {
      const curr = prev.downloadedMaterialIds[activeStudent.id] || [];
      const next = curr.includes(materialId) ? curr : [...curr, materialId];
      return {
        ...prev,
        downloadedMaterialIds: { ...prev.downloadedMaterialIds, [activeStudent.id]: next },
        activities: [
          {
            id: `ACT-${Date.now().toString(36).toUpperCase()}`,
            studentId: activeStudent.id,
            dateIso: new Date().toISOString().slice(0, 10),
            mode: 'Module Download',
            title: `Mengunduh: ${mat?.title || 'Modul'}`,
            detail: `${mat?.subjectName || ''} · ${mat?.type || ''}`,
          },
          ...prev.activities,
        ],
      };
    });
    notify('File materi simulasi berhasil diunduh.');
  };

  const handleSubmitAttempt = (attempt: ExamAttempt) => {
    setState((prev) => ({
      ...prev,
      attempts: [attempt, ...prev.attempts],
      activities: [
        {
          id: `ACT-${Date.now().toString(36).toUpperCase()}`,
          studentId: attempt.studentId,
          dateIso: new Date().toISOString().slice(0, 10),
          mode: 'Quiz / Exam',
          title: `Mengumpulkan: ${attempt.examTitle}`,
          detail: `Skor objektif ${attempt.objectiveScore}/${attempt.objectiveMax} · ${attempt.status}`,
        },
        ...prev.activities,
      ],
    }));
    notify(`Ujian tersimpan. Status: ${attempt.status}`);
  };

  const handleRecordAttendance = (
    studentId: string,
    groupId: string,
    subjectName: string,
    status: AttendanceStatus
  ) => {
    setState((prev) => ({
      ...prev,
      attendance: [
        {
          id: `ATD-${Date.now().toString(36).toUpperCase()}`,
          dateIso: new Date().toISOString().slice(0, 10),
          personType: 'student',
          personId: studentId,
          groupId,
          subjectName,
          status,
        },
        ...prev.attendance,
      ],
    }));
  };

  const handleAddMaterial = (mat: LearningMaterial) => {
    setState((prev) => ({ ...prev, materials: [mat, ...prev.materials] }));
  };

  const handleAddQuestion = (q: QuestionItem) => {
    setState((prev) => ({ ...prev, questionBank: [q, ...prev.questionBank] }));
  };

  const handleGradeEssay = (attemptId: string, essayScore: number, teacherNote: string) => {
    setState((prev) => ({
      ...prev,
      attempts: prev.attempts.map((a) => {
        if (a.id !== attemptId) return a;
        const maxTotal = a.objectiveMax + a.essayMax || 1;
        const totalPercent = Math.round(((a.objectiveScore + essayScore) / maxTotal) * 100);
        return { ...a, essayScore, teacherNote, totalPercent, status: 'Graded' };
      }),
    }));
  };

  const handleSendFeedback = (fb: TeacherFeedback) => {
    setState((prev) => ({
      ...prev,
      feedback: [fb, ...prev.feedback],
      activities: [
        {
          id: `ACT-${Date.now().toString(36).toUpperCase()}`,
          studentId: fb.studentId,
          dateIso: fb.dateIso,
          mode: 'Teacher Feedback',
          title: `Umpan Balik Guru · ${fb.subjectName}`,
          detail: fb.message.slice(0, 80),
        },
        ...prev.activities,
      ],
    }));
  };

  const handleAddBranch = (b: BranchItem) => {
    setState((prev) => ({ ...prev, branches: [...prev.branches, b] }));
    notify(`Cabang "${b.name}" ditambahkan ke data demo.`);
  };

  const handleResetDemo = () => {
    setState(INITIAL_HYBRID_STATE);
    setSection('overview');
    notify('Seluruh data demo CendekiaEdu dikembalikan ke kondisi awal.');
  };

  const goRole = (role: UserRole) => {
    setSection(role === 'overview' ? 'overview' : role);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: ActiveSection; label: string }> = [
    { id: 'overview', label: 'Beranda' },
    { id: 'student', label: 'Siswa' },
    { id: 'learn', label: 'Belajar Online' },
    { id: 'exams', label: 'Ujian & Soal' },
    { id: 'parent', label: 'Orang Tua' },
    { id: 'teacher', label: 'Guru' },
    { id: 'admin', label: 'Admin' },
  ];

  return (
    <div
      className="min-h-screen bg-[#F7F9FC] text-slate-900 flex flex-col"
      style={{ fontFamily: "'Plus Jakarta Sans', 'DM Sans', system-ui, sans-serif" }}
    >
      {/* Clean Single-Row Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setSection('overview')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            CendekiaEdu
          </button>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  if (item.id !== 'learn') setLearnLessonId(undefined);
                  if (item.id !== 'exams') setTargetExamId(undefined);
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  section === item.id
                    ? 'border-blue-700 text-blue-700 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onConsult?.('Konsultasi Proyek')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Konsultasi Platform
            </button>
          </div>
        </div>

        {/* Mobile horizontal nav */}
        <div className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                section === item.id ? 'bg-blue-700 text-white' : 'text-slate-600 bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-200 pb-3">
          <span>
            Mode Demonstrasi Interaktif · Seluruh siswa, orang tua, guru, nilai, dan presensi adalah data simulasi.
          </span>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Data Demo</span>
          </button>
        </div>

        {section === 'overview' && (
          <OverviewView
            state={state}
            onSelectRole={goRole}
            onOpenLearningLevel={(lvl) => {
              setLearnLevel(lvl);
              setSection('learn');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {section === 'student' && (
          <StudentDashboardView
            state={state}
            student={activeStudent}
            onChangeStudent={setActiveStudentId}
            onOpenLesson={(lessonId) => {
              setLearnLevel(activeStudent.level);
              setLearnLessonId(lessonId);
              setSection('learn');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenExams={(examId) => {
              setTargetExamId(examId);
              setSection('exams');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {section === 'learn' && (
          <OnlineLearningView
            state={state}
            student={activeStudent}
            initialLevel={learnLevel}
            initialLessonId={learnLessonId}
            onToggleLessonComplete={handleToggleLessonComplete}
            onDownloadMaterial={handleDownloadMaterial}
            onOpenExam={(examId) => {
              setTargetExamId(examId);
              setSection('exams');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {section === 'exams' && (
          <ExamEngineView
            state={state}
            student={activeStudent}
            initialExamId={targetExamId}
            onSubmitAttempt={handleSubmitAttempt}
          />
        )}

        {section === 'parent' && (
          <ParentDashboardView
            state={state}
            parent={activeParent}
            onChangeParent={setActiveParentId}
          />
        )}

        {section === 'teacher' && (
          <TeacherDashboardView
            state={state}
            teacher={activeTeacher}
            onChangeTeacher={setActiveTeacherId}
            onRecordAttendance={handleRecordAttendance}
            onAddMaterial={handleAddMaterial}
            onAddQuestion={handleAddQuestion}
            onGradeEssay={handleGradeEssay}
            onSendFeedback={handleSendFeedback}
          />
        )}

        {section === 'admin' && (
          <AdminConsoleView state={state} onAddBranch={handleAddBranch} />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>CendekiaEdu — Demo Platform Bimbingan Belajar Hybrid (SD · SMP · SMA)</span>
          <span>Dikembangkan oleh PT. SmartTech Digital Indonesia</span>
        </div>
      </footer>
    </div>
  );
};
