export type GradeLevel = 5 | 6;

export type AttendanceStatus = 'present' | 'late' | 'excused' | 'absent';

export type RubricLevel = 1 | 2 | 3 | 4;

export type SelfCheckMood = 'understood' | 'partial' | 'needs_help';

export type NotificationStatus = 'draft' | 'sent' | 'read' | 'replied';

export interface BilgeBtQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface BilgeBtLessonTopic {
  id: string;
  grade: GradeLevel;
  themeNumber: number;
  themeTitle: string;
  weekRange: string;
  title: string;
  tymmCode: string;
  tymmOutcome: string;
  tymmProcessComponents: string[];
  tymmValuesAndSkills: string[];
  bilgeBtMaterials: {
    label: string;
    type: 'Sunum' | 'Etkinlik Kağıdı' | 'Dijital Oyun' | 'Mini Test' | 'Farklılaştırma' | 'Ölçek';
    url: string;
  }[];
  parentHomeTask: string;
  quickCommentTemplates: string[];
  exitTicket: BilgeBtQuizQuestion;
}

export interface Student {
  id: string;
  schoolNumber: string;
  fullName: string;
  parentName: string;
  parentRelation: string;
  parentPhone: string;
  accessCode: string;
}

export interface Classroom {
  id: string;
  name: string;
  grade: GradeLevel;
  academicYear: string;
  students: Student[];
}

export interface AttendanceRecord {
  status: AttendanceStatus;
  note?: string;
  updatedAt: string;
}

export interface StudentFeedback {
  studentId: string;
  conceptScore: RubricLevel;
  practiceScore: RubricLevel;
  ethicsCollabScore: RubricLevel;
  selfCheck: SelfCheckMood;
  badges: string[];
  teacherNote: string;
  parentTip: string;
  updatedAt: string;
}

export interface ParentNotification {
  id: string;
  sessionId: string;
  studentId: string;
  classId: string;
  topicId: string;
  date: string;
  lessonHour: string;
  attendanceStatus: AttendanceStatus;
  averageRubric: number;
  conceptScore: RubricLevel;
  practiceScore: RubricLevel;
  ethicsCollabScore: RubricLevel;
  selfCheck: SelfCheckMood;
  badges: string[];
  teacherNote: string;
  parentHomeTask: string;
  status: NotificationStatus;
  sentAt?: string;
  readAt?: string;
  acknowledgedByParent: boolean;
  homeTaskCompleted: boolean;
  parentNote: string;
  parentRepliedAt?: string;
}

export interface LessonSession {
  id: string;
  classId: string;
  date: string;
  lessonHour: string;
  topicId: string;
  attendance: Record<string, AttendanceRecord>;
  feedbacks: Record<string, StudentFeedback>;
  quizResponses: {
    correctCount: number;
    totalParticipants: number;
    selectedSummary: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ClassroomAppState {
  teacherName: string;
  schoolName: string;
  classes: Classroom[];
  sessions: LessonSession[];
  notifications: ParentNotification[];
}

export interface ParentPortalPayload {
  student: Student;
  classroom: {
    id: string;
    name: string;
    grade: GradeLevel;
    academicYear: string;
  };
  teacherName: string;
  schoolName: string;
  attendanceHistory: {
    sessionId: string;
    date: string;
    lessonHour: string;
    topicTitle: string;
    themeTitle: string;
    status: AttendanceStatus;
  }[];
  notifications: (ParentNotification & {
    topicTitle: string;
    themeTitle: string;
    tymmCode: string;
    tymmOutcome: string;
  })[];
}
