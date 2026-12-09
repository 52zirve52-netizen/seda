import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, Send, ArrowLeft, BookOpen } from 'lucide-react';
import { ParentPortalPayload } from '../types';
import { getTopicById, RUBRIC_LEVEL_META } from '../data/bilgebtCurriculum';
import {
  downloadParentReportHtml,
  formatAttendanceLabel,
  formatSelfCheckLabel,
} from '../utils/htmlExporter';

interface ParentPortalViewProps {
  accessCode: string;
  onExitPortal: () => void;
  isTeacherPreview?: boolean;
}

export const ParentPortalView: React.FC<ParentPortalViewProps> = ({
  accessCode,
  onExitPortal,
  isTeacherPreview = false,
}) => {
  const [payload, setPayload] = useState<ParentPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [draftAck, setDraftAck] = useState<Record<string, boolean>>({});
  const [draftHomeDone, setDraftHomeDone] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/parent/access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessCode }),
        });
        const data = (await res.json()) as ParentPortalPayload & { error?: string };
        if (!res.ok) {
          if (active) setError(data.error || 'Veli raporu yüklenemedi.');
          return;
        }
        if (active) {
          setPayload(data);
          const notes: Record<string, string> = {};
          const acks: Record<string, boolean> = {};
          const homes: Record<string, boolean> = {};
          for (const n of data.notifications) {
            notes[n.id] = n.parentNote || '';
            acks[n.id] = n.acknowledgedByParent;
            homes[n.id] = n.homeTaskCompleted;
          }
          setDraftNotes(notes);
          setDraftAck(acks);
          setDraftHomeDone(homes);
        }
      } catch {
        if (active) setError('Sunucuya bağlanılamadı.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [accessCode]);

  async function handleSubmitResponse(notificationId: string) {
    setSavingId(notificationId);
    setSavedNoticeId(null);
    try {
      const res = await fetch('/api/parent/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessCode,
          notificationId,
          acknowledgedByParent: draftAck[notificationId] ?? true,
          homeTaskCompleted: draftHomeDone[notificationId] ?? false,
          parentNote: draftNotes[notificationId] || '',
        }),
      });
      if (res.ok) {
        setSavedNoticeId(notificationId);
        setPayload((prev) =>
          prev
            ? {
                ...prev,
                notifications: prev.notifications.map((n) =>
                  n.id === notificationId
                    ? {
                        ...n,
                        acknowledgedByParent: draftAck[notificationId] ?? true,
                        homeTaskCompleted: draftHomeDone[notificationId] ?? false,
                        parentNote: draftNotes[notificationId] || '',
                      }
                    : n
                ),
              }
            : prev
        );
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            BilgeTYMM
          </span>
          <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500">
            <span>Veli Bilgilendirme ve Katılım Portalı</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-800">{accessCode}</span>
          </div>
          <button
            type="button"
            onClick={onExitPortal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{isTeacherPreview ? 'Öğretmen Paneline Dön' : 'Çıkış Yap'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Öğrenci ders bilgileri yükleniyor...
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
            {error}
          </div>
        )}

        {payload && (
          <>
            {/* Student Header */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="text-xs text-slate-500">
                {payload.schoolName} · {payload.teacherName}
              </div>
              <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    {payload.student.fullName}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {payload.classroom.name} Sınıfı · Okul No: {payload.student.schoolNumber} · Sayın {payload.student.parentName} ({payload.student.parentRelation})
                  </p>
                </div>
                <div className="text-xs text-slate-500">
                  Kayıtlı Ders Oturumu: <strong className="font-mono text-slate-900">{payload.attendanceHistory.length}</strong>
                </div>
              </div>
            </section>

            {/* Attendance History */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-900">Yoklama Geçmişi</h2>
              {payload.attendanceHistory.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Henüz yoklama kaydı bulunmuyor.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {payload.attendanceHistory.map((item) => (
                    <div key={item.sessionId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <div>
                        <div className="font-medium text-slate-900">{item.topicTitle}</div>
                        <div className="text-xs text-slate-500">
                          {item.date} · {item.lessonHour} · {item.themeTitle}
                        </div>
                      </div>
                      <span className="font-medium text-xs text-slate-800">
                        {formatAttendanceLabel(item.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Lesson Reports & Parent Engagement */}
            <section className="space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Ders Sonu TYMM Raporları ve Veli Katılımı
              </h2>

              {payload.notifications.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  Öğretmeniniz tarafından henüz veli bilgilendirme raporu yayınlanmamıştır.
                </div>
              ) : (
                payload.notifications.map((notif) => {
                  const topic = getTopicById(notif.topicId);
                  return (
                    <article key={notif.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                        <div>
                          <div className="text-xs text-slate-500">
                            {notif.date} · {notif.lessonHour} · {notif.tymmCode} · {formatAttendanceLabel(notif.attendanceStatus)}
                          </div>
                          <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
                            {notif.topicTitle}
                          </h3>
                          <p className="mt-1 text-xs text-slate-600">{notif.tymmOutcome}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            downloadParentReportHtml(
                              payload.student,
                              {
                                id: payload.classroom.id,
                                name: payload.classroom.name,
                                grade: payload.classroom.grade,
                                academicYear: payload.classroom.academicYear,
                                students: [payload.student],
                              },
                              topic,
                              notif
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>HTML Rapor İndir</span>
                        </button>
                      </div>

                      {/* Rubric Summary */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                          <div className="text-xs text-slate-500">Kavramsal Anlama</div>
                          <div className="mt-1 font-semibold text-sm text-slate-900">
                            {notif.conceptScore}/4 · {RUBRIC_LEVEL_META[notif.conceptScore].label}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                          <div className="text-xs text-slate-500">Uygulama &amp; Kodlama</div>
                          <div className="mt-1 font-semibold text-sm text-slate-900">
                            {notif.practiceScore}/4 · {RUBRIC_LEVEL_META[notif.practiceScore].label}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                          <div className="text-xs text-slate-500">Etik &amp; İşbirliği</div>
                          <div className="mt-1 font-semibold text-sm text-slate-900">
                            {notif.ethicsCollabScore}/4 · {RUBRIC_LEVEL_META[notif.ethicsCollabScore].label}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                          <div className="text-xs text-slate-500">Öğrenci Öz-Değerlendirmesi</div>
                          <div className="mt-1 font-semibold text-sm text-blue-700">
                            {formatSelfCheckLabel(notif.selfCheck)}
                          </div>
                        </div>
                      </div>

                      {notif.badges.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
                          <Award className="h-4 w-4 text-blue-700" />
                          <span className="font-semibold">Kazanılan Rozetler:</span>
                          <span>{notif.badges.join(' · ')}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4">
                          <div className="text-xs font-semibold text-blue-900">Öğretmen Geri Bildirimi</div>
                          <p className="mt-1 text-sm text-slate-800 leading-relaxed">{notif.teacherNote}</p>
                        </div>

                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>Evde Birlikte Yapılacak Veli-Öğrenci Etkinliği</span>
                          </div>
                          <p className="mt-1 text-sm text-slate-800 leading-relaxed">{notif.parentHomeTask}</p>
                        </div>
                      </div>

                      {/* Parent Participation Form */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                        <div className="text-sm font-semibold text-slate-900">
                          Veli Onayı ve Katılım Geri Bildirimi
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
                          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draftAck[notif.id] ?? false}
                              onChange={(e) =>
                                setDraftAck((prev) => ({ ...prev, [notif.id]: e.target.checked }))
                              }
                              className="h-4 w-4 rounded border-slate-300 text-blue-700"
                            />
                            <span>Ders bilgilendirmesini okudum ve onaylıyorum</span>
                          </label>

                          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draftHomeDone[notif.id] ?? false}
                              onChange={(e) =>
                                setDraftHomeDone((prev) => ({ ...prev, [notif.id]: e.target.checked }))
                              }
                              className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                            />
                            <span>Evde önerilen BilgeBT etkinliğini çocuğumla tamamladık</span>
                          </label>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Seda Öğretmene Veli Görüşü / Ev Gözlemi
                          </label>
                          <textarea
                            rows={2}
                            value={draftNotes[notif.id] ?? ''}
                            onChange={(e) =>
                              setDraftNotes((prev) => ({ ...prev, [notif.id]: e.target.value }))
                            }
                            placeholder="Evdeki çalışma süreciniz veya sormak istediğiniz konular hakkında kısa bir not yazabilirsiniz..."
                            className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          {savedNoticeId === notif.id ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" />
                              <span>Yanıtınız Seda Öğretmene iletildi.</span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">
                              Onay ve notlarınız öğretmenin Veli Katılımı ekranında anında görünür.
                            </span>
                          )}

                          <button
                            type="button"
                            disabled={savingId === notif.id}
                            onClick={() => handleSubmitResponse(notif.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>{savingId === notif.id ? 'Gönderiliyor...' : 'Yanıtı Gönder'}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};
