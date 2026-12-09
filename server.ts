import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { INITIAL_CLASSROOM_STATE } from './src/data/initialClassroomData.ts';
import type {
  AttendanceRecord,
  Classroom,
  ClassroomAppState,
  LessonSession,
  ParentNotification,
  ParentPortalPayload,
  Student,
  StudentFeedback,
} from './src/types.ts';
import { getTopicById } from './src/data/bilgebtCurriculum.ts';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'classroom-state.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredAuthRecord {
  username: string;
  salt: string;
  passwordHash: string;
  claimedAt: string;
}

interface PersistedEnvelope {
  teacherAuth: StoredAuthRecord | null;
  classroomState: ClassroomAppState;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadEnvelope(): PersistedEnvelope {
  ensureDataDir();
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedEnvelope>;
      if (parsed && parsed.classroomState && Array.isArray(parsed.classroomState.classes)) {
        return {
          teacherAuth: parsed.teacherAuth ?? null,
          classroomState: parsed.classroomState,
        };
      }
    } catch {
      // Fallback to fresh initial state if file is unreadable
    }
  }
  const initial: PersistedEnvelope = {
    teacherAuth: null,
    classroomState: structuredClone(INITIAL_CLASSROOM_STATE),
  };
  saveEnvelope(initial);
  return initial;
}

function saveEnvelope(envelope: PersistedEnvelope): void {
  ensureDataDir();
  const tempFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(envelope, null, 2), 'utf8');
  fs.renameSync(tempFile, STATE_FILE);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPasswordAgainstRecord(password: string, salt: string, expectedHex: string): boolean {
  const actualBuf = Buffer.from(hashPassword(password, salt), 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function verifyConstantString(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function signTeacherToken(username: string): string {
  const payloadObj = {
    sub: username,
    role: 'teacher',
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyTeacherToken(authHeader: string | undefined): { username: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0) {
    return null;
  }
  const payload = token.slice(0, dotIndex);
  const sig = token.slice(dotIndex + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (decoded.role !== 'teacher' || !decoded.sub || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return { username: decoded.sub };
  } catch {
    return null;
  }
}

function isNonEmptyString(val: unknown, maxLen = 400): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.length <= maxLen;
}

function isValidAttendanceStatus(val: unknown): val is AttendanceRecord['status'] {
  return val === 'present' || val === 'late' || val === 'excused' || val === 'absent';
}

function isValidRubricScore(val: unknown): val is 1 | 2 | 3 | 4 {
  return val === 1 || val === 2 || val === 3 || val === 4;
}

function isValidSelfCheck(val: unknown): val is StudentFeedback['selfCheck'] {
  return val === 'understood' || val === 'partial' || val === 'needs_help';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  let store = loadEnvelope();

  const configuredUsername = (process.env.TEACHER_USERNAME || 'Seda_DRKY').trim();

  function requireTeacher(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ): void {
    const verified = verifyTeacherToken(req.headers.authorization);
    if (!verified) {
      res.status(401).json({ error: 'Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.' });
      return;
    }
    next();
  }

  // Auth status endpoint (never exposes secrets or hashes)
  app.get('/api/auth/status', (_req, res) => {
    const envPasswordConfigured = Boolean(process.env.TEACHER_PASSWORD && process.env.TEACHER_PASSWORD.trim().length > 0);
    const claimed = Boolean(store.teacherAuth);
    res.json({
      defaultUsername: configuredUsername,
      envConfigured: envPasswordConfigured,
      needsSetup: !envPasswordConfigured && !claimed,
    });
  });

  // One-time bootstrap route when TEACHER_PASSWORD env secret is not configured
  app.post('/api/auth/setup', (req, res) => {
    const envPasswordConfigured = Boolean(process.env.TEACHER_PASSWORD && process.env.TEACHER_PASSWORD.trim().length > 0);
    if (envPasswordConfigured || store.teacherAuth) {
      res.status(409).json({ error: 'Öğretmen hesabı zaten etkinleştirilmiş. Giriş sekmesini kullanın.' });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown };
    if (!isNonEmptyString(body.username, 64) || !isNonEmptyString(body.password, 128)) {
      res.status(400).json({ error: 'Geçerli bir kullanıcı adı ve en az 6 karakterli şifre girin.' });
      return;
    }

    const username = body.username.trim();
    const password = body.password;
    if (password.length < 6) {
      res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır.' });
      return;
    }
    if (!verifyConstantString(username, configuredUsername)) {
      res.status(403).json({ error: `Kullanıcı adı "${configuredUsername}" olmalıdır.` });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    store.teacherAuth = {
      username: configuredUsername,
      salt,
      passwordHash,
      claimedAt: new Date().toISOString(),
    };
    saveEnvelope(store);

    const token = signTeacherToken(configuredUsername);
    res.status(201).json({ token, username: configuredUsername });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as { username?: unknown; password?: unknown };
    if (!isNonEmptyString(body.username, 64) || !isNonEmptyString(body.password, 128)) {
      res.status(400).json({ error: 'Kullanıcı adı ve şifre zorunludur.' });
      return;
    }

    const username = body.username.trim();
    const password = body.password;

    const envPassword = process.env.TEACHER_PASSWORD?.trim();
    if (envPassword && envPassword.length > 0) {
      const userOk = verifyConstantString(username, configuredUsername);
      const passOk = verifyConstantString(password, envPassword);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
        return;
      }
      const token = signTeacherToken(configuredUsername);
      res.json({ token, username: configuredUsername });
      return;
    }

    if (!store.teacherAuth) {
      res.status(412).json({ error: 'İlk kurulum henüz tamamlanmamış.' });
      return;
    }

    const userOk = verifyConstantString(username, store.teacherAuth.username);
    const passOk = verifyPasswordAgainstRecord(password, store.teacherAuth.salt, store.teacherAuth.passwordHash);
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
      return;
    }

    const token = signTeacherToken(store.teacherAuth.username);
    res.json({ token, username: store.teacherAuth.username });
  });

  app.get('/api/auth/verify', requireTeacher, (req, res) => {
    const verified = verifyTeacherToken(req.headers.authorization);
    res.json({ ok: true, username: verified?.username });
  });

  // Teacher protected state read
  app.get('/api/state', requireTeacher, (_req, res) => {
    res.json(store.classroomState);
  });

  // Update active session (attendance, topic, quiz summary)
  app.put('/api/sessions/upsert', requireTeacher, (req, res) => {
    const body = req.body as { session?: Partial<LessonSession> };
    const incoming = body?.session;
    if (
      !incoming ||
      !isNonEmptyString(incoming.id, 80) ||
      !isNonEmptyString(incoming.classId, 80) ||
      !isNonEmptyString(incoming.date, 20) ||
      !isNonEmptyString(incoming.lessonHour, 40) ||
      !isNonEmptyString(incoming.topicId, 80)
    ) {
      res.status(400).json({ error: 'Geçersiz ders oturumu verisi.' });
      return;
    }

    const targetClass = store.classroomState.classes.find((c) => c.id === incoming.classId);
    if (!targetClass) {
      res.status(404).json({ error: 'Sınıf bulunamadı.' });
      return;
    }

    const cleanAttendance: Record<string, AttendanceRecord> = {};
    if (incoming.attendance && typeof incoming.attendance === 'object') {
      for (const [studentId, rec] of Object.entries(incoming.attendance)) {
        if (rec && isValidAttendanceStatus(rec.status)) {
          cleanAttendance[studentId] = {
            status: rec.status,
            note: typeof rec.note === 'string' ? rec.note.slice(0, 200) : undefined,
            updatedAt: new Date().toISOString(),
          };
        }
      }
    }

    const cleanFeedbacks: Record<string, StudentFeedback> = {};
    if (incoming.feedbacks && typeof incoming.feedbacks === 'object') {
      for (const [studentId, fb] of Object.entries(incoming.feedbacks)) {
        if (
          fb &&
          isValidRubricScore(fb.conceptScore) &&
          isValidRubricScore(fb.practiceScore) &&
          isValidRubricScore(fb.ethicsCollabScore) &&
          isValidSelfCheck(fb.selfCheck)
        ) {
          cleanFeedbacks[studentId] = {
            studentId,
            conceptScore: fb.conceptScore,
            practiceScore: fb.practiceScore,
            ethicsCollabScore: fb.ethicsCollabScore,
            selfCheck: fb.selfCheck,
            badges: Array.isArray(fb.badges)
              ? fb.badges.filter((b): b is string => typeof b === 'string').slice(0, 6)
              : [],
            teacherNote: typeof fb.teacherNote === 'string' ? fb.teacherNote.slice(0, 500) : '',
            parentTip: typeof fb.parentTip === 'string' ? fb.parentTip.slice(0, 500) : '',
            updatedAt: new Date().toISOString(),
          };
        }
      }
    }

    const existingIdx = store.classroomState.sessions.findIndex((s) => s.id === incoming.id);
    const now = new Date().toISOString();
    const updatedSession: LessonSession = {
      id: incoming.id,
      classId: incoming.classId,
      date: incoming.date,
      lessonHour: incoming.lessonHour,
      topicId: incoming.topicId,
      attendance: cleanAttendance,
      feedbacks: cleanFeedbacks,
      quizResponses: {
        correctCount: Number(incoming.quizResponses?.correctCount ?? 0),
        totalParticipants: Number(incoming.quizResponses?.totalParticipants ?? 0),
        selectedSummary:
          typeof incoming.quizResponses?.selectedSummary === 'string'
            ? incoming.quizResponses.selectedSummary.slice(0, 240)
            : '',
      },
      createdAt: existingIdx >= 0 ? store.classroomState.sessions[existingIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      store.classroomState.sessions[existingIdx] = updatedSession;
    } else {
      store.classroomState.sessions.unshift(updatedSession);
    }
    saveEnvelope(store);
    res.json({ session: updatedSession });
  });

  // Publish / update parent notifications (single or batch)
  app.post('/api/notifications/publish', requireTeacher, (req, res) => {
    const body = req.body as { notifications?: Partial<ParentNotification>[] };
    if (!Array.isArray(body?.notifications) || body.notifications.length === 0) {
      res.status(400).json({ error: 'Gönderilecek bildirim listesi boş.' });
      return;
    }

    const now = new Date().toISOString();
    const updatedList: ParentNotification[] = [];

    for (const item of body.notifications) {
      if (
        !isNonEmptyString(item.id, 100) ||
        !isNonEmptyString(item.sessionId, 80) ||
        !isNonEmptyString(item.studentId, 80) ||
        !isNonEmptyString(item.classId, 80) ||
        !isNonEmptyString(item.topicId, 80) ||
        !isValidAttendanceStatus(item.attendanceStatus) ||
        !isValidRubricScore(item.conceptScore) ||
        !isValidRubricScore(item.practiceScore) ||
        !isValidRubricScore(item.ethicsCollabScore) ||
        !isValidSelfCheck(item.selfCheck)
      ) {
        continue;
      }

      const existingIdx = store.classroomState.notifications.findIndex((n) => n.id === item.id);
      const existing = existingIdx >= 0 ? store.classroomState.notifications[existingIdx] : null;
      const avg = Number(((item.conceptScore + item.practiceScore + item.ethicsCollabScore) / 3).toFixed(2));

      const record: ParentNotification = {
        id: item.id,
        sessionId: item.sessionId,
        studentId: item.studentId,
        classId: item.classId,
        topicId: item.topicId,
        date: isNonEmptyString(item.date, 20) ? item.date : now.slice(0, 10),
        lessonHour: isNonEmptyString(item.lessonHour, 40) ? item.lessonHour : '1. Ders',
        attendanceStatus: item.attendanceStatus,
        averageRubric: avg,
        conceptScore: item.conceptScore,
        practiceScore: item.practiceScore,
        ethicsCollabScore: item.ethicsCollabScore,
        selfCheck: item.selfCheck,
        badges: Array.isArray(item.badges)
          ? item.badges.filter((b): b is string => typeof b === 'string').slice(0, 6)
          : [],
        teacherNote: typeof item.teacherNote === 'string' ? item.teacherNote.slice(0, 500) : '',
        parentHomeTask: typeof item.parentHomeTask === 'string' ? item.parentHomeTask.slice(0, 500) : '',
        status: existing?.status === 'replied' ? 'replied' : existing?.status === 'read' ? 'read' : 'sent',
        sentAt: existing?.sentAt || now,
        readAt: existing?.readAt,
        acknowledgedByParent: existing?.acknowledgedByParent ?? false,
        homeTaskCompleted: existing?.homeTaskCompleted ?? false,
        parentNote: existing?.parentNote ?? '',
        parentRepliedAt: existing?.parentRepliedAt,
      };

      if (existingIdx >= 0) {
        store.classroomState.notifications[existingIdx] = record;
      } else {
        store.classroomState.notifications.unshift(record);
      }
      updatedList.push(record);
    }

    saveEnvelope(store);
    res.json({ notifications: store.classroomState.notifications, publishedCount: updatedList.length });
  });

  // Class & student roster management
  app.post('/api/classes', requireTeacher, (req, res) => {
    const body = req.body as { name?: unknown; grade?: unknown };
    if (!isNonEmptyString(body.name, 20) || (body.grade !== 5 && body.grade !== 6)) {
      res.status(400).json({ error: 'Sınıf adı ve 5 veya 6. sınıf düzeyi gereklidir.' });
      return;
    }

    const newClass: Classroom = {
      id: `cls-${Date.now().toString(36)}`,
      name: body.name.trim(),
      grade: body.grade,
      academicYear: '2026-2027',
      students: [],
    };
    store.classroomState.classes.push(newClass);
    saveEnvelope(store);
    res.status(201).json({ classroom: newClass, classes: store.classroomState.classes });
  });

  app.post('/api/classes/:classId/students', requireTeacher, (req, res) => {
    const { classId } = req.params;
    const classroom = store.classroomState.classes.find((c) => c.id === classId);
    if (!classroom) {
      res.status(404).json({ error: 'Sınıf bulunamadı.' });
      return;
    }

    const body = req.body as Partial<Student>;
    if (
      !isNonEmptyString(body.fullName, 80) ||
      !isNonEmptyString(body.schoolNumber, 20) ||
      !isNonEmptyString(body.parentName, 80)
    ) {
      res.status(400).json({ error: 'Öğrenci adı, okul numarası ve veli adı zorunludur.' });
      return;
    }

    const slug = body.fullName
      .trim()
      .split(/\s+/)[0]
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'OGR';
    const classCode = classroom.name.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const accessCode = `${classCode}-${slug}-${body.schoolNumber.trim()}`;

    const newStudent: Student = {
      id: `std-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      schoolNumber: body.schoolNumber.trim(),
      fullName: body.fullName.trim(),
      parentName: body.parentName.trim(),
      parentRelation: isNonEmptyString(body.parentRelation, 30) ? body.parentRelation.trim() : 'Veli',
      parentPhone: isNonEmptyString(body.parentPhone, 30) ? body.parentPhone.trim() : '',
      accessCode,
    };

    classroom.students.push(newStudent);
    saveEnvelope(store);
    res.status(201).json({ student: newStudent, classes: store.classroomState.classes });
  });

  app.delete('/api/classes/:classId/students/:studentId', requireTeacher, (req, res) => {
    const { classId, studentId } = req.params;
    const classroom = store.classroomState.classes.find((c) => c.id === classId);
    if (!classroom) {
      res.status(404).json({ error: 'Sınıf bulunamadı.' });
      return;
    }
    classroom.students = classroom.students.filter((s) => s.id !== studentId);
    saveEnvelope(store);
    res.json({ classes: store.classroomState.classes });
  });

  // Scoped Parent Portal access by unique student access code
  app.post('/api/parent/access', (req, res) => {
    const body = req.body as { accessCode?: unknown };
    if (!isNonEmptyString(body.accessCode, 40)) {
      res.status(400).json({ error: 'Lütfen veli erişim kodunu girin.' });
      return;
    }
    const normalized = body.accessCode.trim().toUpperCase();

    let foundStudent: Student | null = null;
    let foundClass: Classroom | null = null;

    for (const cls of store.classroomState.classes) {
      const match = cls.students.find((s) => s.accessCode.toUpperCase() === normalized);
      if (match) {
        foundStudent = match;
        foundClass = cls;
        break;
      }
    }

    if (!foundStudent || !foundClass) {
      res.status(404).json({ error: 'Erişim kodu bulunamadı. Lütfen öğretmeninizden aldığınız kodu kontrol edin.' });
      return;
    }

    const attendanceHistory = store.classroomState.sessions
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

    const studentNotifications = store.classroomState.notifications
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

    const payload: ParentPortalPayload = {
      student: foundStudent,
      classroom: {
        id: foundClass.id,
        name: foundClass.name,
        grade: foundClass.grade,
        academicYear: foundClass.academicYear,
      },
      teacherName: store.classroomState.teacherName,
      schoolName: store.classroomState.schoolName,
      attendanceHistory,
      notifications: studentNotifications,
    };

    res.json(payload);
  });

  // Scoped Parent Portal interaction (acknowledge, mark home task, write parent comment)
  app.post('/api/parent/respond', (req, res) => {
    const body = req.body as {
      accessCode?: unknown;
      notificationId?: unknown;
      acknowledgedByParent?: unknown;
      homeTaskCompleted?: unknown;
      parentNote?: unknown;
    };

    if (!isNonEmptyString(body.accessCode, 40) || !isNonEmptyString(body.notificationId, 100)) {
      res.status(400).json({ error: 'Erişim kodu ve bildirim bilgisi zorunludur.' });
      return;
    }

    const normalized = body.accessCode.trim().toUpperCase();
    let foundStudent: Student | null = null;
    for (const cls of store.classroomState.classes) {
      const match = cls.students.find((s) => s.accessCode.toUpperCase() === normalized);
      if (match) {
        foundStudent = match;
        break;
      }
    }

    if (!foundStudent) {
      res.status(403).json({ error: 'Erişim kodu doğrulanamadı.' });
      return;
    }

    const notif = store.classroomState.notifications.find(
      (n) => n.id === body.notificationId && n.studentId === foundStudent!.id
    );
    if (!notif) {
      res.status(404).json({ error: 'İlgili ders bilgilendirmesi bulunamadı.' });
      return;
    }

    const now = new Date().toISOString();
    notif.acknowledgedByParent = Boolean(body.acknowledgedByParent);
    notif.homeTaskCompleted = Boolean(body.homeTaskCompleted);
    notif.parentNote = typeof body.parentNote === 'string' ? body.parentNote.trim().slice(0, 600) : '';
    notif.readAt = notif.readAt || now;
    if (notif.parentNote.length > 0 || notif.homeTaskCompleted) {
      notif.status = 'replied';
      notif.parentRepliedAt = now;
    } else if (notif.acknowledgedByParent) {
      notif.status = 'read';
    }

    saveEnvelope(store);
    res.json({ notification: notif });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BilgeTYMM sunucusu http://localhost:${PORT} adresinde çalışıyor`);
  });
}

startServer();
