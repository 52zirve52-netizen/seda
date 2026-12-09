import React, { useEffect, useMemo, useState } from 'react';
import { Check, Clock, FileText, X, Shuffle, Play, Pause, RotateCcw, Download } from 'lucide-react';
import { AttendanceStatus, BilgeBtLessonTopic, Classroom, LessonSession, Student } from '../types';

interface AttendanceWorkspaceProps {
  classroom: Classroom;
  session: LessonSession;
  topic: BilgeBtLessonTopic;
  onUpdateAttendance: (studentId: string, status: AttendanceStatus, note?: string) => void;
  onMarkAllPresent: () => void;
  onGoToFeedback: (studentId?: string) => void;
  onDownloadStandaloneHtml: () => void;
}

const STATUS_OPTIONS: {
  key: AttendanceStatus;
  label: string;
  activeClass: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    key: 'present',
    label: 'Katıldı',
    activeClass: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    icon: Check,
  },
  {
    key: 'late',
    label: 'Geç',
    activeClass: 'border-amber-300 bg-amber-50 text-amber-800',
    icon: Clock,
  },
  {
    key: 'excused',
    label: 'İzinli',
    activeClass: 'border-sky-300 bg-sky-50 text-sky-800',
    icon: FileText,
  },
  {
    key: 'absent',
    label: 'Katılmadı',
    activeClass: 'border-rose-300 bg-rose-50 text-rose-800',
    icon: X,
  },
];

export const AttendanceWorkspace: React.FC<AttendanceWorkspaceProps> = ({
  classroom,
  session,
  topic,
  onUpdateAttendance,
  onMarkAllPresent,
  onGoToFeedback,
  onDownloadStandaloneHtml,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [pickedStudent, setPickedStudent] = useState<Student | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let excused = 0;
    let absent = 0;
    let unmarked = 0;

    for (const student of classroom.students) {
      const rec = session.attendance[student.id];
      if (!rec) {
        unmarked += 1;
      } else if (rec.status === 'present') {
        present += 1;
      } else if (rec.status === 'late') {
        late += 1;
      } else if (rec.status === 'excused') {
        excused += 1;
      } else {
        absent += 1;
      }
    }
    return { present, late, excused, absent, unmarked };
  }, [classroom.students, session.attendance]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLocaleLowerCase('tr');
    if (!q) return classroom.students;
    return classroom.students.filter(
      (s) =>
        s.fullName.toLocaleLowerCase('tr').includes(q) ||
        s.schoolNumber.includes(q) ||
        s.parentName.toLocaleLowerCase('tr').includes(q)
    );
  }, [classroom.students, searchTerm]);

  function handlePickRandomStudent() {
    const eligible = classroom.students.filter((s) => {
      const st = session.attendance[s.id]?.status;
      return !st || st === 'present' || st === 'late';
    });
    const pool = eligible.length > 0 ? eligible : classroom.students;
    if (pool.length === 0) return;
    const random = pool[Math.floor(Math.random() * pool.length)];
    setPickedStudent(random);
  }

  function formatClock(totalSec: number): string {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Katılan Öğrenci</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {counts.present + counts.late} / {classroom.students.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {counts.late > 0 ? `${counts.late} geç katılım dahil` : 'Tam zamanında katılım'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">İzinli / Katılmayan</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {counts.excused + counts.absent}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {counts.excused} izinli · {counts.absent} yok
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Ders Sonu Feedback</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
            {Object.keys(session.feedbacks).length} / {classroom.students.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">TYMM Dereceli Gözlem</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Aktif BilgeBT Kazanımı</div>
          <div className="mt-1.5 font-mono text-lg font-semibold text-slate-900">{topic.tymmCode}</div>
          <div className="mt-1 truncate text-xs text-slate-500" title={topic.title}>
            {topic.weekRange} · {topic.title}
          </div>
        </div>
      </div>

      {/* Main Split: Attendance Table + BilgeBT In-Class Teacher Tools */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {classroom.name} Sınıf Listesi ve Yoklama
              </h2>
              <p className="text-xs text-slate-500">
                {session.date} · {session.lessonHour} · {topic.title}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Öğrenci veya no ara..."
                className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={onMarkAllPresent}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tümünü Katıldı İşaretle
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="px-6 py-3">No</th>
                  <th className="px-4 py-3">Öğrenci / Veli</th>
                  <th className="px-4 py-3">Yoklama Durumu</th>
                  <th className="px-4 py-3">Ders Notu</th>
                  <th className="px-6 py-3 text-right">Feedback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((student) => {
                  const currentRec = session.attendance[student.id];
                  const currentStatus = currentRec?.status;
                  const hasFeedback = Boolean(session.feedbacks[student.id]);

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                        {student.schoolNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">{student.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {student.parentName} · {student.parentRelation}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {STATUS_OPTIONS.map((opt) => {
                            const Icon = opt.icon;
                            const isSelected = currentStatus === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => onUpdateAttendance(student.id, opt.key, currentRec?.note)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  isSelected
                                    ? opt.activeClass
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <input
                          type="text"
                          value={currentRec?.note || ''}
                          onChange={(e) =>
                            onUpdateAttendance(student.id, currentStatus || 'present', e.target.value)
                          }
                          placeholder="Kısa not..."
                          className="w-32 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onGoToFeedback(student.id)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            hasFeedback
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-blue-700 text-white hover:bg-blue-800'
                          }`}
                        >
                          {hasFeedback ? 'Düzenle' : 'Feedback Ver'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">
                      Arama kriterine uyan öğrenci bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* BilgeBT In-Class Teacher Tools */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-bold text-slate-900">BilgeBT Rastgele Öğrenci Seçici</h3>
            <p className="mt-1 text-xs text-slate-500">
              Derse katılan öğrenciler arasından soru-cevap veya tahta uygulaması için seçim yapın.
            </p>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-center">
              {pickedStudent ? (
                <div>
                  <div className="font-mono text-xs text-slate-500 tabular-nums">
                    No: {pickedStudent.schoolNumber}
                  </div>
                  <div className="mt-1 font-display text-xl font-bold text-blue-700">
                    {pickedStudent.fullName}
                  </div>
                </div>
              ) : (
                <div className="text-sm text-slate-500">Henüz öğrenci seçilmedi</div>
              )}
            </div>

            <button
              type="button"
              onClick={handlePickRandomStudent}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Shuffle className="h-4 w-4" />
              <span>Rastgele Öğrenci Seç</span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-bold text-slate-900">Etkinlik Süre Sayacı</h3>
            <p className="mt-1 text-xs text-slate-500">
              BilgeBT çalışma kağıdı ve kodlama görevleri için sınıf zamanlayıcısı.
            </p>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 py-4 text-center font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {formatClock(timerSeconds)}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{timerRunning ? 'Duraklat' : 'Başlat'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(300);
                }}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>5 dk</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(600);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                10 dk
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-bold text-slate-900">Çevrimdışı Tek Dosya HTML</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Sınıf listesi, yoklama, BilgeBT müfredatı ve veli mesaj aracını akıllı tahtada internetsiz kullanmak için tek HTML dosyası olarak indirin.
            </p>
            <button
              type="button"
              onClick={onDownloadStandaloneHtml}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4 text-blue-700" />
              <span>Tek Dosya HTML İndir (.html)</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
