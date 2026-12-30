import React, { useEffect, useMemo, useState } from 'react';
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
  Paperclip,
  Clock,
  Volume2,
  Film,
} from 'lucide-react';
import {
  DEFAULT_SERIES_SIZE,
  EXERCISE_TYPE_LABELS,
  type Exercise,
  type Lesson,
  type VariantChoice,
} from '../types';
import { normalizeAnswer } from '../lib/videoUtils';
import { VideoPlayer } from './VideoPlayer';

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
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  // Enforce up to 10 questions per series rule when applicable
  const lessonExercises = useMemo(
    () =>
      exercises
        .filter((e) => e.lessonId === lesson.id && e.published)
        .sort((a, b) => a.order - b.order)
        .slice(0, DEFAULT_SERIES_SIZE),
    [exercises, lesson.id],
  );

  const allSubmitted =
    lessonExercises.length > 0 && lessonExercises.every((ex) => submitted[ex.id]);

  // Optional countdown timer for exercise series
  useEffect(() => {
    if (
      activeTab !== 'exercises' ||
      allSubmitted ||
      !lesson.seriesTimeLimitSeconds ||
      lesson.seriesTimeLimitSeconds <= 0
    ) {
      return;
    }
    if (secondsLeft === null) {
      setSecondsLeft(lesson.seriesTimeLimitSeconds);
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTab, allSubmitted, lesson.seriesTimeLimitSeconds, secondsLeft]);

  // Lesson video is rendered via reusable VideoPlayer (direct MP4/MOV/WebM or YouTube/Vimeo)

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
    setSecondsLeft(lesson.seriesTimeLimitSeconds || null);
  };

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
        className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour aux cours
      </button>

      {/* Header */}
      <div className="space-y-2 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono">
          <span className="text-[#1B4D89] dark:text-[#60A5FA]">{lesson.level}</span>
          {lesson.chapter && (
            <>
              <span aria-hidden="true">·</span>
              <span>{lesson.chapter}</span>
            </>
          )}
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

      {/* Optional Illustration */}
      {lesson.illustrationUrl && (
        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 max-h-80">
          <img
            src={lesson.illustrationUrl}
            alt={lesson.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Lesson Video (direct Firebase Storage video or YouTube/Vimeo embed) */}
      {lesson.videoUrl && (
        <VideoPlayer
          url={lesson.videoUrl}
          title={lesson.title}
          thumbnailUrl={lesson.illustrationUrl}
        />
      )}

      {/* Attachments */}
      {lesson.attachments && lesson.attachments.length > 0 && (
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-4 space-y-2">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Paperclip className="w-3.5 h-3.5" />
            Fichiers joints à la leçon
          </p>
          <div className="flex flex-wrap gap-3">
            {lesson.attachments.map((att, idx) => (
              <a
                key={idx}
                href={att.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline"
              >
                {att.title}
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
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
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 sm:p-8">
        {activeTab === 'lesson' && (
          <div className="space-y-6">
            <h2 className="font-display text-2xl font-semibold">Explication de la leçon</h2>
            <div className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {lesson.explanation}
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-4">
              {lessonExercises.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('exercises')}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer"
                >
                  Passer aux exercices ({lessonExercises.length})
                </button>
              ) : (
                isAuthenticated && (
                  <button
                    type="button"
                    onClick={onMarkCompleted}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Marquer comme terminée
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {activeTab === 'grammar' && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold">Règles grammaticales</h2>
            <div className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line bg-[#FAFBFD] dark:bg-[#0F151E] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              {lesson.grammarRules || 'Aucune règle spécifique renseignée.'}
            </div>
          </div>
        )}

        {activeTab === 'vocab' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {lesson.vocabulary.map((item, i) => (
              <div key={i} className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-4 font-semibold">{item.term}</div>
                <div className="sm:col-span-4 text-sm text-slate-700 dark:text-slate-300">
                  {item.translation}
                </div>
                <div className="sm:col-span-4 text-xs text-slate-500 italic">{item.example}</div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'examples' && (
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
                <p className="font-medium">{ex.pt}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{ex.fr}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'exercises' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold">Série d’exercices</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Jusqu’à {DEFAULT_SERIES_SIZE} questions par série · Correction détaillée automatique
                </p>
              </div>
              <div className="flex items-center gap-4">
                {secondsLeft !== null && !allSubmitted && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-[#9C7222] dark:text-[#D4AD5F]">
                    <Clock className="w-4 h-4" />
                    {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                  </span>
                )}
                {allSubmitted && (
                  <button
                    type="button"
                    onClick={resetExercises}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Recommencer
                  </button>
                )}
              </div>
            </div>

            {lessonExercises.length === 0 ? (
              <p className="text-sm text-slate-500">Aucun exercice rattaché à cette leçon.</p>
            ) : (
              <div className="space-y-5">
                {lessonExercises.map((ex, idx) => {
                  const userVal = answers[ex.id] || '';
                  const isDone = Boolean(submitted[ex.id]);
                  const isRight = isDone && checkIsCorrect(ex, userVal);

                  return (
                    <div
                      key={ex.id}
                      className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0F151E] space-y-3.5"
                    >
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>
                          Question {idx + 1}/{lessonExercises.length} · {EXERCISE_TYPE_LABELS[ex.type]}
                        </span>
                        <span className="font-mono tabular-nums">{ex.points} pts</span>
                      </div>

                      <p className="text-sm sm:text-base font-medium">{ex.prompt}</p>

                      {ex.type === 'dictation' && ex.audioUrl && (
                        <div className="flex items-center gap-2">
                          <Volume2 className="w-4 h-4 text-[#1B4D89] shrink-0" />
                          <audio controls src={ex.audioUrl} className="w-full h-9" />
                        </div>
                      )}

                      {ex.sentenceWithGap && (
                        <p className="font-mono text-sm px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800">
                          {ex.sentenceWithGap}
                        </p>
                      )}

                      {ex.type === 'qcm' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {ex.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              disabled={isDone}
                              onClick={() => setAnswers((prev) => ({ ...prev, [ex.id]: opt }))}
                              className={`text-left px-4 py-2.5 text-sm rounded-lg border transition-colors cursor-pointer ${
                                userVal === opt
                                  ? 'border-[#1B4D89] bg-[#F0F5FB] dark:bg-[#1B4D89]/25 font-medium'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A24]'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          disabled={isDone}
                          value={userVal}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [ex.id]: e.target.value }))}
                          placeholder={
                            ex.type === 'dictation'
                              ? 'Écrivez exactement ce que vous entendez...'
                              : ex.type === 'conjugation'
                              ? 'Forme conjuguée...'
                              : 'Votre réponse...'
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                      )}

                      {/* Explanatory video shown before attempt when configured */}
                      {ex.videoUrl && ex.showVideoAfterAttempt === false && !isDone && (
                        <div className="space-y-2 pt-1">
                          <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] flex items-center gap-1.5">
                            <Film className="w-3.5 h-3.5" />
                            {ex.videoTitle || 'Vidéo explicative'}
                          </p>
                          <VideoPlayer
                            url={ex.videoUrl}
                            title={ex.videoTitle || ex.prompt}
                            thumbnailUrl={ex.videoThumbnailUrl}
                            compact
                          />
                        </div>
                      )}

                      {isDone && (
                        <div
                          className={`p-3.5 rounded-lg border text-xs sm:text-sm space-y-2 ${
                            isRight
                              ? 'border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                              : 'border-rose-200 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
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
                                Réponse attendue : {ex.correctAnswer}
                              </>
                            )}
                          </div>
                          {ex.explanation && <p className="opacity-90">{ex.explanation}</p>}
                          {ex.videoUrl && (
                            <div className="pt-2 space-y-2 border-t border-current/15">
                              <p className="text-xs font-semibold flex items-center gap-1.5">
                                <Film className="w-3.5 h-3.5" />
                                {ex.videoTitle || 'Correction vidéo expliquée'}
                              </p>
                              {ex.videoExplanation && (
                                <p className="text-xs opacity-90">{ex.videoExplanation}</p>
                              )}
                              <VideoPlayer
                                url={ex.videoUrl}
                                title={ex.videoTitle || 'Correction vidéo'}
                                thumbnailUrl={ex.videoThumbnailUrl}
                                compact
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {!allSubmitted ? (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    {!isAuthenticated && (
                      <p className="text-xs text-slate-500">
                        <button
                          type="button"
                          onClick={() => onOpenAuth('register')}
                          className="text-[#1B4D89] dark:text-[#60A5FA] font-medium hover:underline cursor-pointer"
                        >
                          Connectez-vous
                        </button>{' '}
                        pour enregistrer votre note.
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={evaluateAll}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer ml-auto"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? 'Enregistrement...' : 'Valider mes réponses'}
                    </button>
                  </div>
                ) : (
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F0F5FB]/70 dark:bg-[#1A2433] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA]">
                        Note finale
                      </p>
                      <p className="font-display text-2xl font-semibold tabular-nums mt-0.5">
                        {summaryStats.percent}% · {summaryStats.correct}/{lessonExercises.length} réussis
                      </p>
                      {savedSuccess && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                          Résultat enregistré dans Firestore.
                        </p>
                      )}
                      {saveError && <p className="text-xs text-rose-600 mt-1">{saveError}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={onBack}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] rounded-lg cursor-pointer"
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
