import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, ArrowRight, Sparkles } from 'lucide-react';
import { BILGEBT_BADGES, RUBRIC_LEVEL_META } from '../data/bilgebtCurriculum';
import {
  BilgeBtLessonTopic,
  Classroom,
  LessonSession,
  RubricLevel,
  SelfCheckMood,
  StudentFeedback,
} from '../types';
import { formatAttendanceLabel } from '../utils/htmlExporter';

interface FeedbackRubricViewProps {
  classroom: Classroom;
  session: LessonSession;
  topic: BilgeBtLessonTopic;
  initialStudentId?: string;
  onSaveFeedback: (feedback: StudentFeedback) => Promise<void>;
  onGoToParentHub: () => void;
}

const SELF_CHECK_OPTIONS: {
  key: SelfCheckMood;
  label: string;
  hint: string;
  activeClass: string;
}[] = [
  {
    key: 'understood',
    label: 'Konuyu Tam Anladım',
    hint: 'Öğrenci etkinliği bağımsız tamamladı.',
    activeClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
  {
    key: 'partial',
    label: 'Kısmen Anladım',
    hint: 'Örneklerle kısa pekiştirme faydalı olur.',
    activeClass: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  {
    key: 'needs_help',
    label: 'Destek İstiyorum',
    hint: 'Gelecek derste birebir tekrar planlanmalı.',
    activeClass: 'border-rose-300 bg-rose-50 text-rose-900',
  },
];

export const FeedbackRubricView: React.FC<FeedbackRubricViewProps> = ({
  classroom,
  session,
  topic,
  initialStudentId,
  onSaveFeedback,
  onGoToParentHub,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialStudentId || classroom.students[0]?.id || ''
  );

  useEffect(() => {
    if (initialStudentId && classroom.students.some((s) => s.id === initialStudentId)) {
      setSelectedStudentId(initialStudentId);
    } else if (!classroom.students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classroom.students[0]?.id || '');
    }
  }, [initialStudentId, classroom.students, selectedStudentId]);

  const activeStudent = useMemo(
    () => classroom.students.find((s) => s.id === selectedStudentId) || classroom.students[0],
    [classroom.students, selectedStudentId]
  );

  const existingFeedback = activeStudent ? session.feedbacks[activeStudent.id] : undefined;

  const [conceptScore, setConceptScore] = useState<RubricLevel>(3);
  const [practiceScore, setPracticeScore] = useState<RubricLevel>(3);
  const [ethicsCollabScore, setEthicsCollabScore] = useState<RubricLevel>(3);
  const [selfCheck, setSelfCheck] = useState<SelfCheckMood>('understood');
  const [badges, setBadges] = useState<string[]>([]);
  const [teacherNote, setTeacherNote] = useState('');
  const [parentTip, setParentTip] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  useEffect(() => {
    if (existingFeedback) {
      setConceptScore(existingFeedback.conceptScore);
      setPracticeScore(existingFeedback.practiceScore);
      setEthicsCollabScore(existingFeedback.ethicsCollabScore);
      setSelfCheck(existingFeedback.selfCheck);
      setBadges(existingFeedback.badges);
      setTeacherNote(existingFeedback.teacherNote);
      setParentTip(existingFeedback.parentTip);
    } else {
      setConceptScore(3);
      setPracticeScore(3);
      setEthicsCollabScore(3);
      setSelfCheck('understood');
      setBadges([]);
      setTeacherNote(topic.quickCommentTemplates[0] || '');
      setParentTip(topic.parentHomeTask);
    }
    setSavedToast('');
  }, [activeStudent?.id, existingFeedback, topic]);

  if (!activeStudent) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Bu sınıfta henüz öğrenci bulunmuyor. Sınıflar sekmesinden öğrenci ekleyebilirsiniz.
      </div>
    );
  }

  const completedCount = classroom.students.filter((s) => Boolean(session.feedbacks[s.id])).length;
  const progressPercent = classroom.students.length
    ? Math.round((completedCount / classroom.students.length) * 100)
    : 0;
  const attendanceStatus = session.attendance[activeStudent.id]?.status || 'present';

  function toggleBadge(badge: string) {
    setBadges((prev) =>
      prev.includes(badge) ? prev.filter((b) => b !== badge) : prev.length < 4 ? [...prev, badge] : prev
    );
  }

  async function handleSave(moveNext: boolean) {
    if (!activeStudent) return;
    setSaving(true);
    setSavedToast('');
    try {
      await onSaveFeedback({
        studentId: activeStudent.id,
        conceptScore,
        practiceScore,
        ethicsCollabScore,
        selfCheck,
        badges,
        teacherNote: teacherNote.trim(),
        parentTip: parentTip.trim() || topic.parentHomeTask,
        updatedAt: new Date().toISOString(),
      });
      setSavedToast(`${activeStudent.fullName} için ders sonu geri bildirimi kaydedildi.`);
      if (moveNext) {
        const idx = classroom.students.findIndex((s) => s.id === activeStudent.id);
        const nextStudent = classroom.students[(idx + 1) % classroom.students.length];
        if (nextStudent) {
          setSelectedStudentId(nextStudent.id);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  const averageScore = ((conceptScore + practiceScore + ethicsCollabScore) / 3).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Progress Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex-1 min-w-[240px]">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">
              {classroom.name} Ders Sonu Feedback İlerlemesi ({topic.tymmCode})
            </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {completedCount} / {classroom.students.length} Öğrenci (%{progressPercent})
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-700 transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToParentHub}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Veli Bilgilendirmeye Geç</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main Split: Student Selector Rail + Interactive Evaluation Deck */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="font-display text-sm font-bold text-slate-900">Öğrenci Seçimi</h3>
            <p className="text-xs text-slate-500">Her öğrenci için ders sonu gözlemi girin</p>
          </div>
          <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {classroom.students.map((st) => {
              const fb = session.feedbacks[st.id];
              const isSelected = st.id === activeStudent.id;
              const stAtt = session.attendance[st.id]?.status;

              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStudentId(st.id)}
                  className={`flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-500 tabular-nums">{st.schoolNumber}</span>
                      <span className="text-sm font-medium text-slate-900">{st.fullName}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {stAtt ? formatAttendanceLabel(stAtt) : 'Yoklama bekliyor'} · Veli: {st.parentName}
                    </div>
                  </div>
                  {fb ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="font-mono tabular-nums">
                        {((fb.conceptScore + fb.practiceScore + fb.ethicsCollabScore) / 3).toFixed(1)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">Bekliyor</span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs text-slate-500">
                {classroom.name} · No: {activeStudent.schoolNumber} · {formatAttendanceLabel(attendanceStatus)} · Veli: {activeStudent.parentName}
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                {activeStudent.fullName}
              </h2>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-right">
              <div className="text-xs text-slate-500">TYMM Ortalama</div>
              <div className="font-mono text-xl font-semibold text-blue-700 tabular-nums">
                {averageScore} / 4.0
              </div>
            </div>
          </div>

          {/* Step 1: Interactive Student Self-Check */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              1. Öğrenci Ders Sonu Öz-Değerlendirmesi (İnteraktif Anlama Geri Bildirimi)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Ders bitiminde öğrencinin kendi öğrenme durumuna ilişkin seçimini işaretleyin.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {SELF_CHECK_OPTIONS.map((opt) => {
                const isActive = selfCheck === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSelfCheck(opt.key)}
                    className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      isActive ? opt.activeClass : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-semibold">{opt.label}</div>
                    <div className="mt-1 text-xs opacity-80">{opt.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: TYMM Dereceli Gözlem Ölçeği (3 Criteria) */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                2. TYMM Dereceli Gözlem Ölçeği ({topic.tymmCode})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                BilgeBT ders sürecindeki 3 temel gösterge için 1 (Başlangıç) – 4 (İleri Düzey) arası puanlayın.
              </p>
            </div>

            {[
              {
                title: 'Kavramsal Anlama ve Öğrenme Çıktısı',
                value: conceptScore,
                setter: setConceptScore,
              },
              {
                title: 'Uygulama, Dijital Üretim ve Kodlama',
                value: practiceScore,
                setter: setPracticeScore,
              },
              {
                title: 'Bilişim Etiği, İşbirliği ve Katılım',
                value: ethicsCollabScore,
                setter: setEthicsCollabScore,
              },
            ].map((criterion) => (
              <div key={criterion.title} className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900">{criterion.title}</span>
                  <span className="text-xs font-medium text-slate-600">
                    {RUBRIC_LEVEL_META[criterion.value].label}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {([1, 2, 3, 4] as RubricLevel[]).map((lvl) => {
                    const active = criterion.value === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => criterion.setter(lvl)}
                        className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? RUBRIC_LEVEL_META[lvl].colorClass
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {RUBRIC_LEVEL_META[lvl].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Step 3: BilgeBT Badges */}
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Award className="h-4 w-4 text-blue-700" />
              <span>3. Ders İçi Başarı Rozetleri (En fazla 4)</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {BILGEBT_BADGES.map((badge) => {
                const selected = badges.includes(badge);
                return (
                  <button
                    key={badge}
                    type="button"
                    onClick={() => toggleBadge(badge)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-blue-300 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {selected ? `✓ ${badge}` : badge}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 4: Teacher Note & Parent Suggestion */}
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-semibold text-slate-900">
                4. Kişiselleştirilmiş Öğretmen Geri Bildirimi
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {topic.quickCommentTemplates.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setTeacherNote(tpl)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer text-left"
                  >
                    <Sparkles className="h-3 w-3 shrink-0 text-blue-700" />
                    <span>{tpl}</span>
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                placeholder="Öğrencinin ders sonu değerlendirme notunu yazın..."
                className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Veliye Özel Ev Katılım Notu
              </label>
              <textarea
                rows={2}
                value={parentTip}
                onChange={(e) => setParentTip(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          {savedToast && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
              {savedToast}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              Kaydet
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              <span>{saving ? 'Kaydediliyor...' : 'Kaydet ve Sonraki Öğrenciye Geç'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
