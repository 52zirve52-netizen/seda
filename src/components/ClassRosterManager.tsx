import React, { useState } from 'react';
import { UserPlus, Trash2, Copy, Check, Plus } from 'lucide-react';
import { Classroom, GradeLevel } from '../types';

interface ClassRosterManagerProps {
  classes: Classroom[];
  activeClassId: string;
  onSelectClass: (classId: string) => void;
  onCreateClass: (name: string, grade: GradeLevel) => Promise<void>;
  onAddStudent: (
    classId: string,
    payload: {
      schoolNumber: string;
      fullName: string;
      parentName: string;
      parentRelation: string;
      parentPhone: string;
    }
  ) => Promise<void>;
  onRemoveStudent: (classId: string, studentId: string) => Promise<void>;
}

export const ClassRosterManager: React.FC<ClassRosterManagerProps> = ({
  classes,
  activeClassId,
  onSelectClass,
  onCreateClass,
  onAddStudent,
  onRemoveStudent,
}) => {
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState<GradeLevel>(5);
  const [creatingClass, setCreatingClass] = useState(false);

  const [schoolNumber, setSchoolNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentRelation, setParentRelation] = useState('Anne');
  const [parentPhone, setParentPhone] = useState('');
  const [addingStudent, setAddingStudent] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState('');

  const activeClass = classes.find((c) => c.id === activeClassId) || classes[0];

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setError('');
    setCreatingClass(true);
    try {
      await onCreateClass(newClassName.trim(), newClassGrade);
      setNewClassName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sınıf oluşturulamadı.');
    } finally {
      setCreatingClass(false);
    }
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!activeClass || !schoolNumber.trim() || !fullName.trim() || !parentName.trim()) return;
    setError('');
    setAddingStudent(true);
    try {
      await onAddStudent(activeClass.id, {
        schoolNumber: schoolNumber.trim(),
        fullName: fullName.trim(),
        parentName: parentName.trim(),
        parentRelation,
        parentPhone: parentPhone.trim(),
      });
      setSchoolNumber('');
      setFullName('');
      setParentName('');
      setParentPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Öğrenci eklenemedi.');
    } finally {
      setAddingStudent(false);
    }
  }

  async function handleCopyInvite(code: string) {
    const inviteLink = `${window.location.origin}/?veli=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Class Selector + New Class */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Sınıflarım</h2>
            <div className="mt-3 space-y-2">
              {classes.map((cls) => {
                const selected = cls.id === activeClass?.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => onSelectClass(cls.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50/60 text-blue-950'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-display font-bold text-sm">{cls.name}</div>
                      <div className="text-xs text-slate-500">
                        {cls.grade}. Sınıf · {cls.academicYear}
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {cls.students.length} öğrenci
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleCreateClass} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900">Yeni Şube / Sınıf Ekle</h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Şube Adı</label>
              <input
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="Örn: 6/B"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">TYMM Düzeyi</label>
              <select
                value={newClassGrade}
                onChange={(e) => setNewClassGrade(Number(e.target.value) as GradeLevel)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value={5}>5. Sınıf Bilişim Teknolojileri</option>
                <option value={6}>6. Sınıf Bilişim Teknolojileri</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingClass}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Sınıfı Oluştur</span>
            </button>
          </form>
        </aside>

        {/* Right: Student Roster & Add Form */}
        <div className="lg:col-span-8 space-y-6">
          {activeClass && (
            <>
              <form
                onSubmit={handleAddStudent}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-blue-700" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {activeClass.name} Sınıfına Yeni Öğrenci ve Veli Ekle
                  </h3>
                </div>

                {error && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Okul No</label>
                    <input
                      type="text"
                      value={schoolNumber}
                      onChange={(e) => setSchoolNumber(e.target.value)}
                      placeholder="Örn: 135"
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Öğrenci Adı Soyadı</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Örn: Yağız Yılmaz"
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Veli Adı Soyadı</label>
                    <input
                      type="text"
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      placeholder="Örn: Sevgi Yılmaz"
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Yakınlık</label>
                    <select
                      value={parentRelation}
                      onChange={(e) => setParentRelation(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="Anne">Anne</option>
                      <option value="Baba">Baba</option>
                      <option value="Vasi">Vasi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Veli Telefonu</label>
                    <input
                      type="text"
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      placeholder="05XX XXX XX XX"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={addingStudent}
                      className="w-full rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
                    >
                      {addingStudent ? 'Ekleniyor...' : 'Öğrenciyi Kaydet'}
                    </button>
                  </div>
                </div>
              </form>

              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 px-6 py-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {activeClass.name} Öğrenci ve Veli Erişim Kodları
                  </h3>
                  <p className="text-xs text-slate-500">
                    Her veli kendi çocuğuna ait özel erişim kodu veya davet bağlantısı ile portala giriş yapabilir.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                        <th className="px-6 py-3">No</th>
                        <th className="px-4 py-3">Öğrenci</th>
                        <th className="px-4 py-3">Veli Bilgisi</th>
                        <th className="px-4 py-3">Veli Erişim Kodu</th>
                        <th className="px-6 py-3 text-right">İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeClass.students.map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3 font-mono text-xs text-slate-600 tabular-nums">
                            {st.schoolNumber}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">{st.fullName}</td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <div>
                              {st.parentName} · {st.parentRelation}
                            </div>
                            {st.parentPhone && <div className="text-slate-400">{st.parentPhone}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs font-medium text-blue-700">{st.accessCode}</span>
                          </td>
                          <td className="px-6 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyInvite(st.accessCode)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                {copiedCode === st.accessCode ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                                    <span>Link Kopyalandı</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" />
                                    <span>Veli Linki</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveStudent(activeClass.id, st.id)}
                                title="Öğrenciyi çıkar"
                                className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
