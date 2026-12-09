import React, { useMemo, useState } from 'react';
import { ExternalLink, CheckCircle2, BookOpen, HelpCircle } from 'lucide-react';
import tymmCurriculumBannerImg from '../assets/images/tymm_curriculum_banner_1796807856063.jpg';
import { BILGEBT_CURRICULUM } from '../data/bilgebtCurriculum';
import { BilgeBtLessonTopic, GradeLevel } from '../types';

interface CurriculumExplorerProps {
  activeGrade: GradeLevel;
  activeTopicId: string;
  quizSummary: {
    correctCount: number;
    totalParticipants: number;
    selectedSummary: string;
  };
  onSelectTopicForSession: (topicId: string) => void;
  onSaveQuizSummary: (correctCount: number, totalParticipants: number, selectedSummary: string) => void;
}

export const CurriculumExplorer: React.FC<CurriculumExplorerProps> = ({
  activeGrade,
  activeTopicId,
  quizSummary,
  onSelectTopicForSession,
  onSaveQuizSummary,
}) => {
  const [gradeFilter, setGradeFilter] = useState<GradeLevel>(activeGrade);
  const [previewTopicId, setPreviewTopicId] = useState<string>(activeTopicId);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctInput, setCorrectInput] = useState<number>(quizSummary.correctCount || 0);
  const [totalInput, setTotalInput] = useState<number>(quizSummary.totalParticipants || 0);

  const topics = useMemo(
    () => BILGEBT_CURRICULUM.filter((t) => t.grade === gradeFilter),
    [gradeFilter]
  );

  const selectedTopic: BilgeBtLessonTopic =
    BILGEBT_CURRICULUM.find((t) => t.id === previewTopicId) || topics[0];

  function handleSaveClassQuizResult() {
    const ratio = totalInput > 0 ? Math.round((correctInput / totalInput) * 100) : 0;
    const summary = `Sınıf çıkış bileti (${selectedTopic.tymmCode}): ${totalInput} katılımcıdan ${correctInput} doğru (%${ratio}).`;
    onSaveQuizSummary(correctInput, totalInput, summary);
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12">
        <div className="lg:col-span-7 flex flex-col justify-center p-6 sm:p-8">
          <div className="text-xs font-medium text-blue-700">
            bilgebt.com Müfredat Havuzu · Türkiye Yüzyılı Maarif Modeli
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 [text-wrap:balance]">
            TYMM Bilişim Teknolojileri ve Yazılım Tema Haritası
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            5. ve 6. sınıf BilgeBT haftalık içeriklerini, öğrenme çıktılarını, dijital etkinlikleri ve veli katılım görevlerini inceleyip aktif ders oturumuna tek tıkla atayın.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {([5, 6] as GradeLevel[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setGradeFilter(g);
                    const first = BILGEBT_CURRICULUM.find((t) => t.grade === g);
                    if (first) setPreviewTopicId(first.id);
                    setSelectedOption(null);
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    gradeFilter === g
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {g}. Sınıf TYMM
                </button>
              ))}
            </div>

            <a
              href="https://bilgebt.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <span>bilgebt.com Portalını Aç</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[210px] bg-slate-50">
          <img
            src={tymmCurriculumBannerImg}
            alt="BilgeBT donanım, açık kaynak işletim sistemi, algoritma ve siber güvenlik illüstrasyonu"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      {/* Topic Selector + Detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-3">
          {topics.map((item) => {
            const isPreview = item.id === selectedTopic.id;
            const isAssigned = item.id === activeTopicId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPreviewTopicId(item.id);
                  setSelectedOption(null);
                }}
                className={`w-full rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  isPreview
                    ? 'border-blue-600 bg-blue-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {item.grade}. Sınıf · {item.weekRange} · {item.tymmCode}
                  </span>
                  {isAssigned && (
                    <span className="font-semibold text-emerald-700">Aktif Ders Konusu</span>
                  )}
                </div>
                <div className="mt-1 font-display text-base font-bold text-slate-900">
                  {item.title}
                </div>
                <div className="mt-1 text-xs text-slate-600">{item.themeTitle}</div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  {selectedTopic.themeTitle} · {selectedTopic.weekRange} · {selectedTopic.tymmCode}
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
                  {selectedTopic.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => onSelectTopicForSession(selectedTopic.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTopic.id === activeTopicId
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'bg-blue-700 text-white hover:bg-blue-800'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {selectedTopic.id === activeTopicId ? 'Aktif Derste Seçili' : 'Bu Derse Konu Olarak Ata'}
                </span>
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <h4 className="text-xs font-semibold text-slate-500">TYMM Öğrenme Çıktısı</h4>
                <p className="mt-1 text-sm leading-relaxed text-slate-800">
                  {selectedTopic.tymmOutcome}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500">Süreç Bileşenleri</h4>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                  {selectedTopic.tymmProcessComponents.map((comp) => (
                    <li key={comp} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-700" />
                      <span>{comp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500">Eğilimler, Değerler ve Okuryazarlık</h4>
                <div className="mt-1 text-sm text-slate-700">
                  {selectedTopic.tymmValuesAndSkills.join(' · ')}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500">BilgeBT Materyal Havuzu</h4>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {selectedTopic.bilgeBtMaterials.map((mat) => (
                    <a
                      key={mat.label}
                      href={mat.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                    >
                      <div>
                        <div className="font-medium text-slate-900">{mat.label}</div>
                        <div className="text-slate-500">{mat.type}</div>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                  <BookOpen className="h-4 w-4" />
                  <span>Veliyi Sürece Katan Ev Etkinliği</span>
                </div>
                <p className="mt-1.5 text-sm text-slate-800">{selectedTopic.parentHomeTask}</p>
              </div>
            </div>
          </div>

          {/* Interactive End-of-Lesson Class Exit Ticket */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-blue-700" />
              <h3 className="font-display text-base font-bold text-slate-900">
                İnteraktif Ders Sonu Anlama Kontrolü (Akıllı Tahta Çıkış Bileti)
              </h3>
            </div>
            <p className="mt-2 text-sm font-medium text-slate-900">{selectedTopic.exitTicket.question}</p>

            <div className="mt-3 space-y-2">
              {selectedTopic.exitTicket.options.map((option, idx) => {
                const isChosen = selectedOption === idx;
                const isCorrect = idx === selectedTopic.exitTicket.correctIndex;
                let style = 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
                if (selectedOption !== null) {
                  if (isCorrect) {
                    style = 'border-emerald-300 bg-emerald-50 text-emerald-900';
                  } else if (isChosen) {
                    style = 'border-rose-300 bg-rose-50 text-rose-900';
                  }
                }
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSelectedOption(idx)}
                    className={`w-full rounded-lg border px-4 py-2.5 text-left text-sm transition-colors cursor-pointer ${style}`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                {selectedTopic.exitTicket.explanation}
              </p>
            )}

            <div className="mt-5 border-t border-slate-200 pt-4">
              <div className="text-xs font-medium text-slate-700">
                Sınıf Genel Sonucunu Ders Oturumuna İşle
              </div>
              <div className="mt-2 flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-xs text-slate-500">Doğru Yanıt Sayısı</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={correctInput}
                    onChange={(e) => setCorrectInput(Number(e.target.value))}
                    className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500">Katılan Öğrenci</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={totalInput}
                    onChange={(e) => setTotalInput(Number(e.target.value))}
                    className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveClassQuizResult}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  Sınıf Sonucunu Kaydet
                </button>
              </div>
              {quizSummary.selectedSummary && (
                <p className="mt-2 text-xs text-emerald-700">{quizSummary.selectedSummary}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
