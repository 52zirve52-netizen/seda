import React, { useMemo, useState } from 'react';
import { Send, Copy, Check, Download, MessageSquare, CheckCircle2, Eye } from 'lucide-react';
import {
  BilgeBtLessonTopic,
  Classroom,
  LessonSession,
  NotificationStatus,
  ParentNotification,
  Student,
} from '../types';
import {
  buildWhatsAppMessage,
  downloadParentReportHtml,
  formatAttendanceLabel,
  formatSelfCheckLabel,
} from '../utils/htmlExporter';

interface ParentCommunicationHubProps {
  classroom: Classroom;
  session: LessonSession;
  topic: BilgeBtLessonTopic;
  notifications: ParentNotification[];
  onPublishNotifications: (items: Partial<ParentNotification>[]) => Promise<void>;
  onPreviewParentPortal: (accessCode: string) => void;
}

const STATUS_BADGE_META: Record<NotificationStatus, { label: string; style: string }> = {
  draft: { label: 'Hazır · Gönderilmedi', style: 'text-slate-600' },
  sent: { label: 'Veli Portalına Gönderildi', style: 'text-blue-700' },
  read: { label: 'Veli Okudu / Onayladı', style: 'text-amber-700' },
  replied: { label: 'Veli Yanıtladı & Katıldı', style: 'text-emerald-700' },
};

export const ParentCommunicationHub: React.FC<ParentCommunicationHubProps> = ({
  classroom,
  session,
  topic,
  notifications,
  onPublishNotifications,
  onPreviewParentPortal,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const portalBaseUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const rows = useMemo(() => {
    return classroom.students.map((student) => {
      const att = session.attendance[student.id]?.status || 'present';
      const fb = session.feedbacks[student.id];
      const notifId = `notif-${session.id}-${student.id}`;
      const existing = notifications.find((n) => n.id === notifId);

      const conceptScore = fb?.conceptScore || 3;
      const practiceScore = fb?.practiceScore || 3;
      const ethicsCollabScore = fb?.ethicsCollabScore || 3;
      const averageRubric = Number(((conceptScore + practiceScore + ethicsCollabScore) / 3).toFixed(2));

      const compiled: ParentNotification = existing || {
        id: notifId,
        sessionId: session.id,
        studentId: student.id,
        classId: classroom.id,
        topicId: topic.id,
        date: session.date,
        lessonHour: session.lessonHour,
        attendanceStatus: att,
        averageRubric,
        conceptScore,
        practiceScore,
        ethicsCollabScore,
        selfCheck: fb?.selfCheck || 'understood',
        badges: fb?.badges || [],
        teacherNote:
          fb?.teacherNote ||
          (att === 'absent'
            ? 'Öğrencimiz bugünkü derse katılamamıştır. BilgeBT ders özetini veli portalından inceleyebilirsiniz.'
            : 'Derse katılım sağladı ve BilgeBT etkinliklerini tamamladı.'),
        parentHomeTask: fb?.parentTip || topic.parentHomeTask,
        status: 'draft',
        acknowledgedByParent: false,
        homeTaskCompleted: false,
        parentNote: '',
      };

      return {
        student,
        hasFeedback: Boolean(fb),
        compiled: {
          ...compiled,
          attendanceStatus: att,
          conceptScore,
          practiceScore,
          ethicsCollabScore,
          averageRubric,
          selfCheck: fb?.selfCheck || compiled.selfCheck,
          badges: fb?.badges || compiled.badges,
          teacherNote: fb?.teacherNote || compiled.teacherNote,
          parentHomeTask: fb?.parentTip || topic.parentHomeTask,
        },
      };
    });
  }, [classroom.students, classroom.id, session, topic, notifications]);

  const stats = useMemo(() => {
    const sent = rows.filter((r) => r.compiled.status !== 'draft').length;
    const acked = rows.filter((r) => r.compiled.acknowledgedByParent).length;
    const homeDone = rows.filter((r) => r.compiled.homeTaskCompleted).length;
    const replied = rows.filter((r) => r.compiled.parentNote.trim().length > 0).length;
    return { sent, acked, homeDone, replied };
  }, [rows]);

  async function handlePublishBatch(targets: ParentNotification[]) {
    if (targets.length === 0) return;
    setPublishing(true);
    setStatusMessage('');
    try {
      await onPublishNotifications(targets);
      setStatusMessage(`${targets.length} öğrenci için veli bilgilendirmesi Veli Portalına yayınlandı.`);
    } finally {
      setPublishing(false);
    }
  }

  async function handleCopyMessage(student: Student, notif: ParentNotification) {
    const text = buildWhatsAppMessage(student, classroom, topic, notif, portalBaseUrl);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(student.id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setStatusMessage('Pano erişimi engellendi; lütfen metni manuel kopyalayın.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Yayınlanan Bilgilendirme</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
            {stats.sent} / {rows.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Veli portalında aktif</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Veli Onayı</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.acked}
          </div>
          <div className="mt-1 text-xs text-slate-500">Okudum &amp; onayladım</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Ev Etkinliği Tamamlanan</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {stats.homeDone}
          </div>
          <div className="mt-1 text-xs text-slate-500">Veli-öğrenci ortak görevi</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Veli Yanıtı / Görüşü</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.replied}
          </div>
          <div className="mt-1 text-xs text-slate-500">Öğretmene gelen notlar</div>
        </div>
      </div>

      {/* Dispatch Header */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {classroom.name} Veli Bilgilendirme ve Katılım Merkezi
            </h2>
            <p className="text-xs text-slate-500">
              {session.date} · {topic.title} ({topic.tymmCode}) · Her öğrenci için rapor yayınlayın veya WhatsApp metni kopyalayın.
            </p>
          </div>
          <button
            type="button"
            disabled={publishing || rows.length === 0}
            onClick={() => handlePublishBatch(rows.map((r) => r.compiled))}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{publishing ? 'Gönderiliyor...' : 'Tüm Sınıfa Veli Portalı Bildirimi Gönder'}</span>
          </button>
        </div>

        {statusMessage && (
          <div className="border-b border-emerald-200 bg-emerald-50 px-6 py-2.5 text-xs font-medium text-emerald-800">
            {statusMessage}
          </div>
        )}

        <div className="divide-y divide-slate-100">
          {rows.map(({ student, hasFeedback, compiled }) => {
            const badgeMeta = STATUS_BADGE_META[compiled.status];
            return (
              <div key={student.id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">No: {student.schoolNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>Veli: {student.parentName} ({student.parentRelation})</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-700">{student.accessCode}</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                      {student.fullName}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span>{formatAttendanceLabel(compiled.attendanceStatus)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        TYMM Ortalama: {compiled.averageRubric.toFixed(1)} / 4.0
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatSelfCheckLabel(compiled.selfCheck)}</span>
                      {!hasFeedback && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700">Varsayılan ders özeti</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-xs font-semibold mr-2 ${badgeMeta.style}`}>
                      {badgeMeta.label}
                    </span>

                    <button
                      type="button"
                      onClick={() => handlePublishBatch([compiled])}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{compiled.status === 'draft' ? 'Portala Gönder' : 'Güncelle'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyMessage(student, compiled)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedId === student.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                          <span>Kopyalandı</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>WhatsApp Metni</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadParentReportHtml(student, classroom, topic, compiled)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>HTML Karne</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPreviewParentPortal(student.accessCode)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Veli Gözüyle Aç</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <div className="font-semibold text-slate-700">Öğretmen Notu</div>
                    <p className="mt-1 text-slate-700 leading-relaxed">{compiled.teacherNote}</p>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
                    <div className="font-semibold text-emerald-800">Evde Veli Katılım Görevi</div>
                    <p className="mt-1 text-slate-700 leading-relaxed">{compiled.parentHomeTask}</p>
                  </div>
                </div>

                {(compiled.acknowledgedByParent || compiled.homeTaskCompleted || compiled.parentNote) && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3 font-medium text-blue-900">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                        {compiled.acknowledgedByParent ? 'Veli bilgilendirmeyi onayladı' : 'Onay bekliyor'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {compiled.homeTaskCompleted ? 'Ev etkinliği tamamlandı' : 'Ev etkinliği devam ediyor'}
                      </span>
                    </div>
                    {compiled.parentNote && (
                      <div className="flex items-start gap-2 text-slate-800 pt-1">
                        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" />
                        <p>
                          <span className="font-semibold">{student.parentName}:</span> {compiled.parentNote}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
