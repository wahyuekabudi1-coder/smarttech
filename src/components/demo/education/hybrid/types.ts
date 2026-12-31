export type EducationLevel = 'SD' | 'SMP' | 'SMA';
export type UserRole = 'overview' | 'student' | 'parent' | 'teacher' | 'admin';
export type AttendanceStatus = 'Present' | 'Late' | 'Excused' | 'Absent';
export type QuestionType =
  | 'multiple_choice'
  | 'multiple_answer'
  | 'true_false'
  | 'short_answer'
  | 'essay';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';
export type ExamCategory =
  | 'Daily Quiz'
  | 'School Exam'
  | 'Semester Exam'
  | 'University Entrance';

export interface SubjectItem {
  id: string;
  name: string;
  level: EducationLevel;
  grades: number[];
  curriculum: string;
  chapters: string[];
  description: string;
}

export interface BranchItem {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  operatingHours: string;
  classroomsCount: number;
  activeStudents: number;
}

export interface ClassroomItem {
  id: string;
  branchId: string;
  name: string;
  capacity: number;
  facilities: string;
  status: 'Available' | 'In Use' | 'Maintenance';
}

export interface TeacherProfile {
  id: string;
  name: string;
  nip: string;
  subjects: string[];
  levels: EducationLevel[];
  branchId: string;
  experienceYears: number;
  education: string;
  email: string;
  attendanceRate: number;
}

export interface ParentProfile {
  id: string;
  name: string;
  relation: 'Father' | 'Mother' | 'Guardian';
  email: string;
  phone: string;
  childIds: string[];
}

export interface StudentProfile {
  id: string;
  name: string;
  nis: string;
  school: string;
  level: EducationLevel;
  grade: number;
  stream?: 'IPA' | 'IPS' | 'General';
  branchId: string;
  groupId: string;
  parentId: string;
  enrolledSubjectIds: string[];
  email: string;
  avatarInitials: string;
}

export interface LearningGroup {
  id: string;
  name: string;
  level: EducationLevel;
  grade: number;
  branchId: string;
  classroomId: string;
  teacherId: string;
  subjectIds: string[];
  scheduleLabel: string;
  studentIds: string[];
  capacity: number;
}

export interface OfflineScheduleItem {
  id: string;
  groupId: string;
  branchId: string;
  classroomId: string;
  teacherId: string;
  subjectName: string;
  topic: string;
  dayLabel: string;
  dateIso: string;
  timeRange: string;
  linkedLessonId?: string;
}

export interface LearningMaterial {
  id: string;
  title: string;
  level: EducationLevel;
  grade: number;
  subjectId: string;
  subjectName: string;
  chapter: string;
  type: 'PDF Module' | 'Formula Sheet' | 'Worksheet' | 'Slide Deck';
  pages: number;
  teacherId: string;
  summary: string;
  downloadContent: string;
  uploadedAt: string;
}

export interface VideoLesson {
  id: string;
  title: string;
  level: EducationLevel;
  grade: number;
  subjectId: string;
  subjectName: string;
  chapter: string;
  durationSec: number;
  durationLabel: string;
  teacherId: string;
  thumbnailKey: 'classroom' | 'mathVideo' | 'scienceLab' | 'elementaryStudy';
  summary: string;
  keyPoints: string[];
  linkedMaterialId?: string;
  linkedExamId?: string;
}

export interface QuestionItem {
  id: string;
  level: EducationLevel;
  grade: number;
  subjectName: string;
  chapter: string;
  topic: string;
  difficulty: DifficultyLevel;
  type: QuestionType;
  prompt: string;
  options?: string[];
  correctIndex?: number;
  correctIndices?: number[];
  correctBoolean?: boolean;
  correctText?: string;
  rubric?: string;
  explanation: string;
  points: number;
}

export interface ExamItem {
  id: string;
  title: string;
  category: ExamCategory;
  level: EducationLevel;
  grade: number;
  subjectName: string;
  durationMinutes: number;
  passingScore: number;
  randomizeQuestions: boolean;
  questionIds: string[];
  description: string;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  subjectName: string;
  studentId: string;
  submittedAt: string;
  durationSpentSec: number;
  answers: Record<string, string | number | number[] | boolean>;
  objectiveScore: number;
  objectiveMax: number;
  essayScore?: number;
  essayMax: number;
  totalPercent: number;
  status: 'Graded' | 'Pending Essay Review';
  teacherNote?: string;
}

export interface AttendanceRecord {
  id: string;
  dateIso: string;
  personType: 'student' | 'teacher';
  personId: string;
  groupId: string;
  subjectName: string;
  status: AttendanceStatus;
  note?: string;
}

export interface TeacherFeedback {
  id: string;
  studentId: string;
  teacherId: string;
  subjectName: string;
  dateIso: string;
  message: string;
  recommendation: string;
  category: 'Praise' | 'Improvement' | 'Exam Prep';
}

export interface ActivityEntry {
  id: string;
  studentId: string;
  dateIso: string;
  mode: 'Offline Class' | 'Video Lesson' | 'Module Download' | 'Quiz / Exam' | 'Teacher Feedback';
  title: string;
  detail: string;
}

export interface HybridPlatformState {
  subjects: SubjectItem[];
  branches: BranchItem[];
  classrooms: ClassroomItem[];
  teachers: TeacherProfile[];
  parents: ParentProfile[];
  students: StudentProfile[];
  groups: LearningGroup[];
  schedules: OfflineScheduleItem[];
  materials: LearningMaterial[];
  videoLessons: VideoLesson[];
  questionBank: QuestionItem[];
  exams: ExamItem[];
  attempts: ExamAttempt[];
  attendance: AttendanceRecord[];
  feedback: TeacherFeedback[];
  activities: ActivityEntry[];
  completedLessonIds: Record<string, string[]>;
  downloadedMaterialIds: Record<string, string[]>;
  curriculumNotes: Array<{ id: string; level: EducationLevel; name: string; version: string; focus: string }>;
}
