import { getTopicById } from '../data/bilgebtCurriculum';
import { INITIAL_CLASSROOM_STATE } from '../data/initialClassroomData';
import {
  Classroom,
  ClassroomAppState,
  GradeLevel,
  LessonSession,
  ParentNotification,
  ParentPortalPayload,
  Student,
} from '../types';

const STATIC_STATE_KEY = 'bilgetymm_static_state_v1';
const STATIC_AUTH_KEY = 'bilgetymm_static_auth_v1';
const DEFAULT_TEACHER_USERNAME = 'Seda_DRKY';

type RuntimeMode = 'server' | 'static';

let detectedMode: RuntimeMode | null = null;

interface StaticAuthRecord {
  username: string;
  salt: string;
  hash: string;
}

let memoryStaticState: ClassroomAppState | null = null;
let memoryStaticAuth: StaticAuthRecord | null = null;

function cloneInitialState(): ClassroomAppState {
  return JSON.parse(JSON.stringify(INITIAL_CLASSROOM_STATE)) as ClassroomAppState;
}

function loadStaticState(): ClassroomAppState {
  if (memoryStaticState) return memoryStaticState;
  try {
    const raw = localStorage.getItem(STATIC_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ClassroomAppState;
      if (parsed && Array.isArray(parsed.classes)) {
        memoryStaticState = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to initial data
  }
  const initial = cloneInitialState();
  saveStaticState(initial);
  return initial;
}

function saveStaticState(state: ClassroomAppState): void {
  memoryStaticState = state;
  try {
    localStorage.setItem(STATIC_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function loadStaticAuth(): StaticAuthRecord | null {
  if (memoryStaticAuth) return memoryStaticAuth;
  try {
    const raw = localStorage.getItem(STATIC_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaticAuthRecord;
    if (parsed && parsed.username && parsed.salt && parsed.hash) {
      memoryStaticAuth = parsed;
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveStaticAuth(record: StaticAuthRecord): void {
  memoryStaticAuth = record;
  try {
    localStorage.setItem(STATIC_AUTH_KEY, JSON.stringify(record));
  } catch {
    // ignore
  }
}

async function sha256WithSalt(salt: string, username: string, password: string): Promise<string> {
  const input = `${salt}:${username}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0');
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

async function safeJsonResponse<T>(res: Response): Promise<T | null> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getAuthStatus(): Promise<{
  defaultUsername: string;
  needsSetup: boolean;
  mode: RuntimeMode;
}> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? window.setTimeout(() => controller.abort(), 2500) : null;

  try {
    const res = await fetch('./api/auth/status', {
      signal: controller?.signal,
    });
    const data = await safeJsonResponse<{
      defaultUsername?: string;
      needsSetup?: boolean;
    }>(res);

    if (res.ok && data) {
      detectedMode = 'server';
      return {
        defaultUsername: data.defaultUsername || DEFAULT_TEACHER_USERNAME,
        needsSetup: Boolean(data.needsSetup),
        mode: 'server',
      };
    }
  } catch {
    // Static hosting (GitHub Pages) has no /api server
  } finally {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
  }

  detectedMode = 'static';
  const authRecord = loadStaticAuth();
  return {
    defaultUsername: DEFAULT_TEACHER_USERNAME,
    needsSetup: !authRecord,
    mode: 'static',
  };
}

export async function setupTeacherAccount(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const trimmedUser = username.trim();
  if (detectedMode === null) {
    await getAuthStatus();
  }

  if (detectedMode === 'server') {
    const res = await fetch('./api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: trimmedUser, password }),
    });
    const data = await safeJsonResponse<{ token?: string; username?: string; error?: string }>(res);
    if (!res.ok || !data?.token) {
      throw new Error(data?.error || 'Kurulum tamamlanamadı.');
    }
    return { token: data.token, username: data.username || trimmedUser };
  }

  if (trimmedUser !== DEFAULT_TEACHER_USERNAME) {
    throw new Error(`Kullanıcı adı "${DEFAULT_TEACHER_USERNAME}" olmalıdır.`);
  }
  if (password.length < 6) {
    throw new Error('Şifre en az 6 karakter olmalıdır.');
  }
  if (loadStaticAuth()) {
    throw new Error('Öğretmen hesabı zaten tanımlanmış. Giriş yapabilirsiniz.');
  }

  const salt = generateSalt();
  const hash = await sha256WithSalt(salt, trimmedUser, password);
  saveStaticAuth({ username: trimmedUser, salt, hash });
  return { token: `static-${generateSalt()}`, username: trimmedUser };
}

export async function loginTeacher(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const trimmedUser = username.trim();
  if (detectedMode === null) {
    await getAuthStatus();
  }

  if (detectedMode === 'server') {
    const res = await fetch('./api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: trimmedUser, password }),
    });
    const data = await safeJsonResponse<{ token?: string; username?: string; error?: string }>(res);
    if (!res.ok || !data?.token) {
      throw new Error(data?.error || 'Kullanıcı adı veya şifre hatalı.');
    }
    return { token: data.token, username: data.username || trimmedUser };
  }

  const record = loadStaticAuth();
  if (!record) {
    throw new Error('İlk kurulum henüz tamamlanmamış.');
  }
  const actualHash = await sha256WithSalt(record.salt, trimmedUser, password);
  if (trimmedUser !== record.username || actualHash !== record.hash) {
    throw new Error('Kullanıcı adı veya şifre hatalı.');
  }
  return { token: `static-${generateSalt()}`, username: record.username };
}

export async function fetchClassroomState(token: string): Promise<ClassroomAppState> {
  if (detectedMode === 'server') {
    const res = await fetch('./api/state', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      throw new Error('UNAUTHORIZED');
    }
    const data = await safeJsonResponse<ClassroomAppState>(res);
    if (res.ok && data) {
      return data;
    }
  }
  return loadStaticState();
}

export async function upsertSession(token: string, session: LessonSession): Promise<void> {
  if (detectedMode === 'server') {
    await fetch('./api/sessions/upsert', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ session }),
    });
    return;
  }

  const state = loadStaticState();
  const idx = state.sessions.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    state.sessions[idx] = session;
  } else {
    state.sessions.unshift(session);
  }
  saveStaticState(state);
}

export async function publishNotifications(
  token: string,
  items: Partial<ParentNotification>[]
): Promise<ParentNotification[]> {
  if (detectedMode === 'server') {
    const res = await fetch('./api/notifications/publish', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ notifications: items }),
    });
    const data = await safeJsonResponse<{ notifications?: ParentNotification[] }>(res);
    if (res.ok && data?.notifications) {
      return data.notifications;
    }
  }

  const state = loadStaticState();
  const now = new Date().toISOString();
  for (const item of items) {
    if (!item.id || !item.sessionId || !item.studentId || !item.classId || !item.topicId) continue;
    const idx = state.notifications.findIndex((n) => n.id === item.id);
    const existing = idx >= 0 ? state.notifications[idx] : null;
    const concept = item.conceptScore || 3;
    const practice = item.practiceScore || 3;
    const ethics = item.ethicsCollabScore || 3;
    const record: ParentNotification = {
      id: item.id,
      sessionId: item.sessionId,
      studentId: item.studentId,
      classId: item.classId,
      topicId: item.topicId,
      date: item.date || now.slice(0, 10),
      lessonHour: item.lessonHour || '1. Ders',
      attendanceStatus: item.attendanceStatus || 'present',
      averageRubric: Number(((concept + practice + ethics) / 3).toFixed(2)),
      conceptScore: concept,
      practiceScore: practice,
      ethicsCollabScore: ethics,
      selfCheck: item.selfCheck || 'understood',
      badges: item.badges || [],
      teacherNote: item.teacherNote || '',
      parentHomeTask: item.parentHomeTask || '',
      status: existing?.status === 'replied' ? 'replied' : existing?.status === 'read' ? 'read' : 'sent',
      sentAt: existing?.sentAt || now,
      readAt: existing?.readAt,
      acknowledgedByParent: existing?.acknowledgedByParent ?? false,
      homeTaskCompleted: existing?.homeTaskCompleted ?? false,
      parentNote: existing?.parentNote ?? '',
      parentRepliedAt: existing?.parentRepliedAt,
    };
    if (idx >= 0) {
      state.notifications[idx] = record;
    } else {
      state.notifications.unshift(record);
    }
  }
  saveStaticState(state);
  return state.notifications;
}

export async function createClass(
  token: string,
  name: string,
  grade: GradeLevel
): Promise<{ classroom: Classroom; classes: Classroom[] }> {
  if (detectedMode === 'server') {
    const res = await fetch('./api/classes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name, grade }),
    });
    const data = await safeJsonResponse<{
      classroom?: Classroom;
      classes?: Classroom[];
      error?: string;
    }>(res);
    if (!res.ok || !data?.classroom || !data?.classes) {
      throw new Error(data?.error || 'Sınıf oluşturulamadı.');
    }
    return { classroom: data.classroom, classes: data.classes };
  }

  const state = loadStaticState();
  const newClass: Classroom = {
    id: `cls-${Date.now().toString(36)}`,
    name: name.trim(),
    grade,
    academicYear: '2026-2027',
    students: [],
  };
  state.classes.push(newClass);
  saveStaticState(state);
  return { classroom: newClass, classes: state.classes };
}

export async function addStudent(
  token: string,
  classId: string,
  payload: {
    schoolNumber: string;
    fullName: string;
    parentName: string;
    parentRelation: string;
    parentPhone: string;
  }
): Promise<Classroom[]> {
  if (detectedMode === 'server') {
    const res = await fetch(`./api/classes/${encodeURIComponent(classId)}/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await safeJsonResponse<{ classes?: Classroom[]; error?: string }>(res);
    if (!res.ok || !data?.classes) {
      throw new Error(data?.error || 'Öğrenci eklenemedi.');
    }
    return data.classes;
  }

  const state = loadStaticState();
  const cls = state.classes.find((c) => c.id === classId);
  if (!cls) throw new Error('Sınıf bulunamadı.');
  const slug =
    payload.fullName
      .trim()
      .split(/\s+/)[0]
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'OGR';
  const classCode = cls.name.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const newStudent: Student = {
    id: `std-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    schoolNumber: payload.schoolNumber.trim(),
    fullName: payload.fullName.trim(),
    parentName: payload.parentName.trim(),
    parentRelation: payload.parentRelation.trim() || 'Veli',
    parentPhone: payload.parentPhone.trim(),
    accessCode: `${classCode}-${slug}-${payload.schoolNumber.trim()}`,
  };
  cls.students.push(newStudent);
  saveStaticState(state);
  return state.classes;
}

export async function removeStudent(
  token: string,
  classId: string,
  studentId: string
): Promise<Classroom[]> {
  if (detectedMode === 'server') {
    const res = await fetch(
      `./api/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const data = await safeJsonResponse<{ classes?: Classroom[] }>(res);
    if (res.ok && data?.classes) {
      return data.classes;
    }
  }

  const state = loadStaticState();
  const cls = state.classes.find((c) => c.id === classId);
  if (cls) {
    cls.students = cls.students.filter((s) => s.id !== studentId);
    saveStaticState(state);
  }
  return state.classes;
}

export async function fetchParentPortal(accessCode: string): Promise<ParentPortalPayload> {
  if (detectedMode === null) {
    await getAuthStatus();
  }

  if (detectedMode === 'server') {
    const res = await fetch('./api/parent/access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessCode: accessCode.trim() }),
    });
    const data = await safeJsonResponse<ParentPortalPayload & { error?: string }>(res);
    if (!res.ok || !data) {
      throw new Error(data?.error || 'Erişim kodu doğrulanamadı.');
    }
    return data;
  }

  const normalized = accessCode.trim().toUpperCase();
  const state = loadStaticState();
  let foundStudent: Student | null = null;
  let foundClass: Classroom | null = null;

  for (const cls of state.classes) {
    const match = cls.students.find((s) => s.accessCode.toUpperCase() === normalized);
    if (match) {
      foundStudent = match;
      foundClass = cls;
      break;
    }
  }

  if (!foundStudent || !foundClass) {
    throw new Error('Erişim kodu bulunamadı. Lütfen öğretmeninizden aldığınız kodu kontrol edin.');
  }

  const attendanceHistory = state.sessions
    .filter((s) => s.classId === foundClass!.id && s.attendance[foundStudent!.id])
    .map((s) => {
      const topic = getTopicById(s.topicId);
      return {
        sessionId: s.id,
        date: s.date,
        lessonHour: s.lessonHour,
        topicTitle: topic.title,
        themeTitle: topic.themeTitle,
        status: s.attendance[foundStudent!.id].status,
      };
    });

  const notifications = state.notifications
    .filter((n) => n.studentId === foundStudent!.id)
    .map((n) => {
      const topic = getTopicById(n.topicId);
      return {
        ...n,
        topicTitle: topic.title,
        themeTitle: topic.themeTitle,
        tymmCode: topic.tymmCode,
        tymmOutcome: topic.tymmOutcome,
      };
    });

  return {
    student: foundStudent,
    classroom: {
      id: foundClass.id,
      name: foundClass.name,
      grade: foundClass.grade,
      academicYear: foundClass.academicYear,
    },
    teacherName: state.teacherName,
    schoolName: state.schoolName,
    attendanceHistory,
    notifications,
  };
}

export async function submitParentResponse(payload: {
  accessCode: string;
  notificationId: string;
  acknowledgedByParent: boolean;
  homeTaskCompleted: boolean;
  parentNote: string;
}): Promise<void> {
  if (detectedMode === 'server') {
    const res = await fetch('./api/parent/respond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error('Yanıt gönderilemedi.');
    }
    return;
  }

  const state = loadStaticState();
  const notif = state.notifications.find((n) => n.id === payload.notificationId);
  if (!notif) throw new Error('Bildirim bulunamadı.');
  const now = new Date().toISOString();
  notif.acknowledgedByParent = payload.acknowledgedByParent;
  notif.homeTaskCompleted = payload.homeTaskCompleted;
  notif.parentNote = payload.parentNote.trim().slice(0, 600);
  notif.readAt = notif.readAt || now;
  if (notif.parentNote.length > 0 || notif.homeTaskCompleted) {
    notif.status = 'replied';
    notif.parentRepliedAt = now;
  } else if (notif.acknowledgedByParent) {
    notif.status = 'read';
  }
  saveStaticState(state);
}
