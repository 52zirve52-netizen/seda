import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopBar, WorkspaceTab } from './components/TopBar';
import { LoginView } from './components/LoginView';
import { AttendanceWorkspace } from './components/AttendanceWorkspace';
import { CurriculumExplorer } from './components/CurriculumExplorer';
import { FeedbackRubricView } from './components/FeedbackRubricView';
import { ParentCommunicationHub } from './components/ParentCommunicationHub';
import { ClassRosterManager } from './components/ClassRosterManager';
import { ParentPortalView } from './components/ParentPortalView';
import { BILGEBT_CURRICULUM, getTopicById } from './data/bilgebtCurriculum';
import {
  AttendanceStatus,
  ClassroomAppState,
  GradeLevel,
  LessonSession,
  ParentNotification,
  StudentFeedback,
} from './types';
import { downloadStandaloneAppHtml } from './utils/htmlExporter';

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function App() {
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [defaultUsername, setDefaultUsername] = useState('Seda_DRKY');
  const [needsSetup, setNeedsSetup] = useState(false);

  // Token held strictly in React memory (never localStorage)
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [teacherUsername, setTeacherUsername] = useState<string>('Seda_DRKY');
  const [parentAccessCode, setParentAccessCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('veli');
    return code ? code.trim().toUpperCase() : null;
  });

  const [appState, setAppState] = useState<ClassroomAppState | null>(null);
  const [loadingState, setLoadingState] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('attendance');
  const [activeClassId, setActiveClassId] = useState<string>('cls-5a');
  const [activeDate, setActiveDate] = useState<string>('2026-12-09');
  const [activeLessonHour, setActiveLessonHour] = useState<string>('1-2. Ders');
  const [feedbackStudentId, setFeedbackStudentId] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    async function fetchStatus() {
      try {
        const res = await fetch('/api/auth/status');
        if (res.ok) {
          const data = (await res.json()) as {
            defaultUsername?: string;
            needsSetup?: boolean;
          };
          if (active) {
            if (data.defaultUsername) setDefaultUsername(data.defaultUsername);
            setNeedsSetup(Boolean(data.needsSetup));
          }
        }
      } finally {
        if (active) setAuthStatusLoading(false);
      }
    }
    fetchStatus();
    return () => {
      active = false;
    };
  }, []);

  const loadTeacherState = useCallback(async (token: string) => {
    setLoadingState(true);
    try {
      const res = await fetch('/api/state', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setTeacherToken(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as ClassroomAppState;
        setAppState(data);
        if (data.classes.length > 0) {
          setActiveClassId((prev) =>
            data.classes.some((c) => c.id === prev) ? prev : data.classes[0].id
          );
        }
      }
    } finally {
      setLoadingState(false);
    }
  }, []);

  useEffect(() => {
    if (teacherToken) {
      loadTeacherState(teacherToken);
    }
  }, [teacherToken, loadTeacherState]);

  const activeClass = useMemo(() => {
    if (!appState || appState.classes.length === 0) return null;
    return appState.classes.find((c) => c.id === activeClassId) || appState.classes[0];
  }, [appState, activeClassId]);

  const gradeTopics = useMemo(() => {
    if (!activeClass) return BILGEBT_CURRICULUM;
    return BILGEBT_CURRICULUM.filter((t) => t.grade === activeClass.grade);
  }, [activeClass]);

  const activeSession: LessonSession | null = useMemo(() => {
    if (!appState || !activeClass) return null;
    const found = appState.sessions.find(
      (s) => s.classId === activeClass.id && s.date === activeDate
    );
    if (found) return found;

    const defaultTopic = gradeTopics[0] || BILGEBT_CURRICULUM[0];
    return {
      id: `ses-${activeClass.id}-${activeDate}`,
      classId: activeClass.id,
      date: activeDate,
      lessonHour: activeLessonHour,
      topicId: defaultTopic.id,
      attendance: {},
      feedbacks: {},
      quizResponses: {
        correctCount: 0,
        totalParticipants: 0,
        selectedSummary: '',
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [appState, activeClass, activeDate, activeLessonHour, gradeTopics]);

  const activeTopic = useMemo(() => {
    if (!activeSession) return BILGEBT_CURRICULUM[0];
    return getTopicById(activeSession.topicId);
  }, [activeSession]);

  async function persistSession(nextSession: LessonSession) {
    if (!teacherToken) return;
    setAppState((prev) => {
      if (!prev) return prev;
      const idx = prev.sessions.findIndex((s) => s.id === nextSession.id);
      const nextSessions =
        idx >= 0
          ? prev.sessions.map((s, i) => (i === idx ? nextSession : s))
          : [nextSession, ...prev.sessions];
      return { ...prev, sessions: nextSessions };
    });

    await fetch('/api/sessions/upsert', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ session: nextSession }),
    });
  }

  function handleUpdateAttendance(studentId: string, status: AttendanceStatus, note?: string) {
    if (!activeSession) return;
    const nextSession: LessonSession = {
      ...activeSession,
      attendance: {
        ...activeSession.attendance,
        [studentId]: {
          status,
          note,
          updatedAt: new Date().toISOString(),
        },
      },
      updatedAt: new Date().toISOString(),
    };
    persistSession(nextSession);
  }

  function handleMarkAllPresent() {
    if (!activeSession || !activeClass) return;
    const updatedAtt = { ...activeSession.attendance };
    const now = new Date().toISOString();
    for (const student of activeClass.students) {
      updatedAtt[student.id] = {
        status: 'present',
        note: updatedAtt[student.id]?.note,
        updatedAt: now,
      };
    }
    persistSession({
      ...activeSession,
      attendance: updatedAtt,
      updatedAt: now,
    });
  }

  function handleSelectTopicForSession(topicId: string) {
    if (!activeSession) return;
    persistSession({
      ...activeSession,
      topicId,
      updatedAt: new Date().toISOString(),
    });
  }

  function handleSaveQuizSummary(correctCount: number, totalParticipants: number, selectedSummary: string) {
    if (!activeSession) return;
    persistSession({
      ...activeSession,
      quizResponses: { correctCount, totalParticipants, selectedSummary },
      updatedAt: new Date().toISOString(),
    });
  }

  async function handleSaveFeedback(feedback: StudentFeedback) {
    if (!activeSession) return;
    const nextSession: LessonSession = {
      ...activeSession,
      feedbacks: {
        ...activeSession.feedbacks,
        [feedback.studentId]: feedback,
      },
      updatedAt: new Date().toISOString(),
    };
    await persistSession(nextSession);
  }

  async function handlePublishNotifications(items: Partial<ParentNotification>[]) {
    if (!teacherToken) return;
    const res = await fetch('/api/notifications/publish', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ notifications: items }),
    });
    if (res.ok) {
      const data = (await res.json()) as { notifications: ParentNotification[] };
      setAppState((prev) => (prev ? { ...prev, notifications: data.notifications } : prev));
    }
  }

  async function handleCreateClass(name: string, grade: GradeLevel) {
    if (!teacherToken) return;
    const res = await fetch('/api/classes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ name, grade }),
    });
    const data = (await res.json()) as { classroom?: { id: string }; classes?: ClassroomAppState['classes']; error?: string };
    if (!res.ok) throw new Error(data.error || 'Sınıf oluşturulamadı.');
    if (data.classes) {
      setAppState((prev) => (prev ? { ...prev, classes: data.classes! } : prev));
      if (data.classroom) setActiveClassId(data.classroom.id);
    }
  }

  async function handleAddStudent(
    classId: string,
    payload: {
      schoolNumber: string;
      fullName: string;
      parentName: string;
      parentRelation: string;
      parentPhone: string;
    }
  ) {
    if (!teacherToken) return;
    const res = await fetch(`/api/classes/${encodeURIComponent(classId)}/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { classes?: ClassroomAppState['classes']; error?: string };
    if (!res.ok) throw new Error(data.error || 'Öğrenci eklenemedi.');
    if (data.classes) {
      setAppState((prev) => (prev ? { ...prev, classes: data.classes! } : prev));
    }
  }

  async function handleRemoveStudent(classId: string, studentId: string) {
    if (!teacherToken) return;
    const res = await fetch(
      `/api/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${teacherToken}` },
      }
    );
    if (res.ok) {
      const data = (await res.json()) as { classes: ClassroomAppState['classes'] };
      setAppState((prev) => (prev ? { ...prev, classes: data.classes } : prev));
    }
  }

  if (parentAccessCode) {
    return (
      <ParentPortalView
        accessCode={parentAccessCode}
        isTeacherPreview={Boolean(teacherToken)}
        onExitPortal={() => {
          setParentAccessCode(null);
          if (typeof window !== 'undefined' && window.location.search.includes('veli=')) {
            window.history.replaceState({}, '', window.location.pathname);
          }
          if (teacherToken) {
            loadTeacherState(teacherToken);
          }
        }}
      />
    );
  }

  if (authStatusLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        BilgeTYMM hazırlanıyor...
      </div>
    );
  }

  if (!teacherToken) {
    return (
      <LoginView
        defaultUsername={defaultUsername}
        needsSetup={needsSetup}
        onTeacherAuthSuccess={(token, uname) => {
          setTeacherToken(token);
          setTeacherUsername(uname);
          setNeedsSetup(false);
        }}
        onParentLoginSuccess={(code) => setParentAccessCode(code)}
      />
    );
  }

  if (loadingState || !appState || !activeClass || !activeSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Sınıf verileri yükleniyor...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        onLogout={() => {
          setTeacherToken(null);
          setAppState(null);
        }}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-6 space-y-6">
        {/* Session Context Toolbar */}
        <section className="no-print rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs text-slate-500">
                {appState.schoolName} · Öğretmen: {teacherUsername}
              </div>
              <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900">
                Aktif Ders Çalışma Alanı
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => setActiveDate(getTodayDateString())}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Bugünün Tarihine Git
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="session-class" className="block text-xs font-medium text-slate-600 mb-1">
                Sınıf / Şube
              </label>
              <select
                id="session-class"
                value={activeClass.id}
                onChange={(e) => setActiveClassId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {appState.classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.grade}. Sınıf · {cls.students.length} öğrenci)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="session-date" className="block text-xs font-medium text-slate-600 mb-1">
                Ders Tarihi
              </label>
              <input
                id="session-date"
                type="date"
                value={activeDate}
                onChange={(e) => setActiveDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="session-hour" className="block text-xs font-medium text-slate-600 mb-1">
                Ders Saati
              </label>
              <select
                id="session-hour"
                value={activeLessonHour}
                onChange={(e) => {
                  setActiveLessonHour(e.target.value);
                  persistSession({
                    ...activeSession,
                    lessonHour: e.target.value,
                    updatedAt: new Date().toISOString(),
                  });
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                <option value="1-2. Ders">1-2. Ders</option>
                <option value="3-4. Ders">3-4. Ders</option>
                <option value="5-6. Ders">5-6. Ders</option>
                <option value="7. Ders">7. Ders</option>
              </select>
            </div>

            <div>
              <label htmlFor="session-topic" className="block text-xs font-medium text-slate-600 mb-1">
                BilgeBT / TYMM Konusu
              </label>
              <select
                id="session-topic"
                value={activeTopic.id}
                onChange={(e) => handleSelectTopicForSession(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {gradeTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.weekRange} · {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {activeTab === 'attendance' && (
          <AttendanceWorkspace
            classroom={activeClass}
            session={activeSession}
            topic={activeTopic}
            onUpdateAttendance={handleUpdateAttendance}
            onMarkAllPresent={handleMarkAllPresent}
            onGoToFeedback={(studentId) => {
              setFeedbackStudentId(studentId);
              setActiveTab('feedback');
            }}
            onDownloadStandaloneHtml={() => downloadStandaloneAppHtml(appState)}
          />
        )}

        {activeTab === 'curriculum' && (
          <CurriculumExplorer
            activeGrade={activeClass.grade}
            activeTopicId={activeTopic.id}
            quizSummary={activeSession.quizResponses}
            onSelectTopicForSession={handleSelectTopicForSession}
            onSaveQuizSummary={handleSaveQuizSummary}
          />
        )}

        {activeTab === 'feedback' && (
          <FeedbackRubricView
            classroom={activeClass}
            session={activeSession}
            topic={activeTopic}
            initialStudentId={feedbackStudentId}
            onSaveFeedback={handleSaveFeedback}
            onGoToParentHub={() => setActiveTab('parents')}
          />
        )}

        {activeTab === 'parents' && (
          <ParentCommunicationHub
            classroom={activeClass}
            session={activeSession}
            topic={activeTopic}
            notifications={appState.notifications}
            onPublishNotifications={handlePublishNotifications}
            onPreviewParentPortal={(code) => setParentAccessCode(code)}
          />
        )}

        {activeTab === 'classes' && (
          <ClassRosterManager
            classes={appState.classes}
            activeClassId={activeClass.id}
            onSelectClass={(cid) => setActiveClassId(cid)}
            onCreateClass={handleCreateClass}
            onAddStudent={handleAddStudent}
            onRemoveStudent={handleRemoveStudent}
          />
        )}
      </main>
    </div>
  );
}
