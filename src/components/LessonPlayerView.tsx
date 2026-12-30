import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  BookOpen,
  PenLine,
  List,
  MessageSquareQuote,
  RotateCcw,
  Save,
  ExternalLink,
} from 'lucide-react';
import type { Exercise, ExerciseType, Lesson, VariantChoice } from '../types';
import { getSafeVideoEmbedUrl, normalizeAnswer } from '../lib/videoUtils';

interface LessonPlayerViewProps {
  lesson: Lesson;
  exercises: Exercise[];
  isAuthenticated: boolean;
  preferredVariant: VariantChoice;
  isCompleted: boolean;
  bestScore: number;
  onBack: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onMarkCompleted: () => Promise<void>;
  onSaveEvaluation: (summary: {
    scorePercent: number;
    pointsEarned: number;
    pointsTotal: number;
    correctCount: number;
    totalQuestions: number;
  }) => Promise<void>;
}

const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  qcm: 'QCM',
  translation: 'Traduction',
  fill_blank: 'Phrase à compléter',
  error_correction: 'Correction d’erreur',
};

export const LessonPlayerView: React.FC<LessonPlayerViewProps> = ({
  lesson,
  exercises,
  isAuthenticated,
  preferredVariant,
  isCompleted,
  bestScore,
  onBack,
  onOpenAuth,
  onMarkCompleted,
  onSaveEvaluation,
}) => {
  const [activeTab, setActiveTab] = useState<'lesson' | 'grammar' | 'vocab' | 'examples' | 'exercises'>('lesson');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const lessonExercises = useMemo(
    () =>
      exercises
        .filter((e) => e.lessonId === lesson.id && e.published)
        .sort((a, b) => a.order - b.order),
    [exercises, lesson.id],
  );

  const embedUrl = useMemo(() => getSafeVideoEmbedUrl(lesson.videoUrl), [lesson.videoUrl]);

  const checkIsCorrect = (ex: Exercise, userRaw: string): boolean => {
    const normalized = normalizeAnswer(userRaw);
    if (!normalized) return false;
    const pool = [ex.correctAnswer, ...(ex.acceptedAnswers || [])];
    return pool.some((candidate) => normalizeAnswer(candidate) === normalized);
  };

  const evaluateAll = async () => {
    if (lessonExercises.length === 0) return;
    const nextSubmitted: Record<string, boolean> = {};
    let correctCount = 0;
    let pointsEarned = 0;
    let pointsTotal = 0;

    for (const ex of lessonExercises) {
      nextSubmitted[ex.id] = true;
      pointsTotal += ex.points;
      if (checkIsCorrect(ex, answers[ex.id] || '')) {
        correctCount += 1;
        pointsEarned += ex.points;
      }
    }

    setSubmitted(nextSubmitted);
    const scorePercent = pointsTotal > 0 ? Math.round((pointsEarned / pointsTotal) * 100) : 0;

    if (isAuthenticated) {
      setSaving(true);
      setSaveError('');
      try {
        await onSaveEvaluation({
          scorePercent,
          pointsEarned,
          pointsTotal,
          correctCount,
          totalQuestions: lessonExercises.length,
        });
        setSavedSuccess(true);
      } catch {
        setSaveError('Impossible d’enregistrer la note pour le moment.');
      } finally {
        setSaving(false);
      }
    }
  };

  const resetExercises = () => {
    setAnswers({});
    setSubmitted({});
    setSavedSuccess(false);
    setSaveError('');
  };

  const allSubmitted =
    lessonExercises.length > 0 && lessonExercises.every((ex) => submitted[ex.id]);
  const summaryStats = useMemo(() => {
    let correct = 0;
    let earned = 0;
    let total = 0;
    for (const ex of lessonExercises) {
      total += ex.points;
      if (submitted[ex.id] && checkIsCorrect(ex, answers[ex.id] || '')) {
        correct += 1;
        earned += ex.points;
      }
    }
    const percent = total > 0 ? Math.round((earned / total) * 100) : 0;
    return { correct, earned, total, percent };
  }, [lessonExercises, submitted, answers]);

  return (
    <div className="max-w-4xl space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour aux cours
      </button>

      {/* Lesson Header */}
      <div className="space-y-2 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
          <span className="text-[#1B4D89] dark:text-[#60A5FA]">{lesson.level}</span>
          <span aria-hidden="true">·</span>
          <span>{lesson.variant === 'BOTH' ? `PT-PT / PT-BR (${preferredVariant})` : lesson.variant}</span>
          <span aria-hidden="true">·</span>
          <span>{lesson.durationMinutes} min</span>
          {isCompleted && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Terminée {bestScore > 0 ? `(${bestScore}%)` : ''}
              </span>
            </>
          )}
        </div>
        <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
          {lesson.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
          {lesson.summary}
        </p>
      </div>

      {/* Optional Embedded Video */}
      {embedUrl && (
        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 aspect-video">
          <iframe
            src={embedUrl}
            title={lesson.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full"
          />
        </div>
      )}
      {!embedUrl && lesson.videoUrl && (
        <a
          href={lesson.videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline"
        >
          Ouvrir la ressource vidéo
          <ExternalLink className="w-4 h-4" />
        </a>
      )}

      {/* Segmented Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 rounded-lg">
        {[
          { id: 'lesson', label: 'Explications', icon: BookOpen },
          { id: 'grammar', label: 'Grammaire', icon: PenLine },
          { id: 'vocab', label: `Vocabulaire (${lesson.vocabulary.length})`, icon: List },
          { id: 'examples', label: `Exemples (${lesson.examples.length})`, icon: MessageSquareQuote },
          { id: 'exercises', label: `Exercices (${lessonExercises.length})`, icon: CheckCircle2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white dark:bg-[#1B4D89] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 sm:p-8">
        {activeTab === 'lesson' && (
          <div className="space-y-6">
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
              Explication de la leçon
            </h2>
            <div className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {lesson.explanation}
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              {lessonExercises.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('exercises')}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors cursor-pointer"
                >
                  Passer aux exercices ({lessonExercises.length})
                </button>
              ) : (
                isAuthenticated && (
                  <button
                    type="button"
                    onClick={onMarkCompleted}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Marquer cette leçon comme terminée
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {activeTab === 'grammar' && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
              Règles grammaticales
            </h2>
            <div className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line bg-[#FAFBFD] dark:bg-[#0F151E] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              {lesson.grammarRules || 'Aucune règle spécifique renseignée pour cette leçon.'}
            </div>
          </div>
        )}

        {activeTab === 'vocab' && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
              Vocabulaire clé
            </h2>
            {lesson.vocabulary.length === 0 ? (
              <p className="text-sm text-slate-500">Aucun mot enregistré.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {lesson.vocabulary.map((item, i) => (
                  <div key={i} className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-50">{item.term}</p>
                      {item.note && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.note}</p>
                      )}
                    </div>
                    <div className="sm:col-span-4 text-sm text-slate-700 dark:text-slate-300">
                      {item.translation}
                    </div>
                    <div className="sm:col-span-4 text-xs text-slate-500 dark:text-slate-400 italic">
                      {item.example}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'examples' && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
              Exemples authentiques
            </h2>
            {lesson.examples.length === 0 ? (
              <p className="text-sm text-slate-500">Aucun exemple renseigné.</p>
            ) : (
              <div className="space-y-4">
                {lesson.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-lg bg-[#FAFBFD] dark:bg-[#0F151E] border border-slate-200 dark:border-slate-800"
                  >
                    {ex.context && (
                      <p className="text-xs font-mono text-[#1B4D89] dark:text-[#60A5FA] mb-1">
                        {ex.context}
                      </p>
                    )}
                    <p className="text-base font-medium text-slate-900 dark:text-slate-50">
                      {ex.pt}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{ex.fr}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'exercises' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  Exercices et évaluation
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Répondez aux questions puis validez pour afficher la correction et enregistrer votre note.
                </p>
              </div>
              {allSubmitted && (
                <button
                  type="button"
                  onClick={resetExercises}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Recommencer
                </button>
              )}
            </div>

            {lessonExercises.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Aucun exercice n’est encore rattaché à cette leçon.
              </p>
            ) : (
              <div className="space-y-6">
                {lessonExercises.map((ex, idx) => {
                  const userVal = answers[ex.id] || '';
                  const isDone = Boolean(submitted[ex.id]);
                  const isRight = isDone && checkIsCorrect(ex, userVal);

                  return (
                    <div
                      key={ex.id}
                      className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0F151E] space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          Exercice {idx + 1} · {EXERCISE_TYPE_LABELS[ex.type]}
                        </span>
                        <span className="font-mono tabular-nums">{ex.points} pts</span>
                      </div>

                      <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100">
                        {ex.prompt}
                      </p>

                      {ex.sentenceWithGap && (
                        <p className="font-mono text-sm px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                          {ex.sentenceWithGap}
                        </p>
                      )}

                      {ex.type === 'qcm' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {ex.options.map((opt) => {
                            const selected = userVal === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={isDone}
                                onClick={() => setAnswers((prev) => ({ ...prev, [ex.id]: opt }))}
                                className={`text-left px-4 py-2.5 text-sm rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${
                                  selected
                                    ? 'border-[#1B4D89] bg-[#F0F5FB] dark:border-[#60A5FA] dark:bg-[#1B4D89]/25 text-slate-900 dark:text-white font-medium'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A24] text-slate-700 dark:text-slate-300 hover:border-slate-400'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          type="text"
                          disabled={isDone}
                          value={userVal}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [ex.id]: e.target.value }))}
                          placeholder={
                            ex.type === 'translation'
                              ? 'Saisissez votre traduction en portugais...'
                              : ex.type === 'fill_blank'
                              ? 'Saisissez le mot ou groupe manquant...'
                              : 'Réécrivez la phrase corrigée...'
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1B4D89]/40 disabled:opacity-75"
                        />
                      )}

                      {isDone && (
                        <div
                          className={`p-3.5 rounded-lg border text-xs sm:text-sm space-y-1 ${
                            isRight
                              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                              : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 font-medium">
                            {isRight ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                Bonne réponse (+{ex.points} pts)
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4 shrink-0" />
                                Réponse attendue : <span className="font-semibold">{ex.correctAnswer}</span>
                              </>
                            )}
                          </div>
                          {ex.explanation && (
                            <p className="opacity-90 leading-relaxed">{ex.explanation}</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Evaluation Footer */}
                {!allSubmitted ? (
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    {!isAuthenticated && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <button
                          type="button"
                          onClick={() => onOpenAuth('register')}
                          className="text-[#1B4D89] dark:text-[#60A5FA] font-medium hover:underline cursor-pointer"
                        >
                          Connectez-vous
                        </button>{' '}
                        pour enregistrer automatiquement votre note.
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={evaluateAll}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors cursor-pointer disabled:opacity-60 ml-auto"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? 'Enregistrement...' : 'Valider mes réponses'}
                    </button>
                  </div>
                ) : (
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F0F5FB]/70 dark:bg-[#1A2433] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA]">
                        Résultat de l’évaluation
                      </p>
                      <p className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums mt-0.5">
                        {summaryStats.percent}% · {summaryStats.correct}/{lessonExercises.length} réussis
                      </p>
                      {savedSuccess && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                          Résultat et progression enregistrés dans votre compte.
                        </p>
                      )}
                      {saveError && (
                        <p className="text-xs text-rose-700 dark:text-rose-400 mt-1">{saveError}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onBack}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Retour au parcours
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
