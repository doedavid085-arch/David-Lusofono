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
  AlertCircle,
  FileText,
} from 'lucide-react';
import {
  DEFAULT_SERIES_SIZE,
  EXERCISE_TYPE_LABELS,
  type Exercise,
  type Lesson,
  type VariantChoice,
} from '../types';
import { isPdfUrl } from '../lib/videoUtils';
import {
  evaluateExerciseSeries,
  getUnansweredQuestionNumbers,
  isExerciseAnswerCorrect,
} from '../lib/exerciseEval';
import {
  extractQuotedPortugueseSegments,
  stopAllPronunciation,
} from '../lib/pronunciation';
import { PdfPreview, VideoPlayer } from './VideoPlayer';
import { AudioPronounceButton } from './AudioPronounceButton';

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
  const [incompleteNotice, setIncompleteNotice] = useState('');
  const [openPdfUrl, setOpenPdfUrl] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [audioVariant, setAudioVariant] = useState<VariantChoice>(
    lesson.variant === 'PT-PT' || lesson.variant === 'PT-BR'
      ? lesson.variant
      : preferredVariant,
  );

  useEffect(() => {
    setAudioVariant(
      lesson.variant === 'PT-PT' || lesson.variant === 'PT-BR'
        ? lesson.variant
        : preferredVariant,
    );
    return () => {
      stopAllPronunciation();
    };
  }, [lesson.id, lesson.variant, preferredVariant]);

  const explanationExpressions = useMemo(
    () => extractQuotedPortugueseSegments(lesson.explanation),
    [lesson.explanation],
  );
  const grammarExpressions = useMemo(
    () => extractQuotedPortugueseSegments(lesson.grammarRules),
    [lesson.grammarRules],
  );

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

  const unansweredNumbers = useMemo(
    () => getUnansweredQuestionNumbers(lessonExercises, answers),
    [lessonExercises, answers],
  );

  const checkIsCorrect = (ex: Exercise, userRaw: string): boolean =>
    isExerciseAnswerCorrect(ex, userRaw);

  const evaluateAll = async () => {
    if (lessonExercises.length === 0) return;

    // Require learners to answer every question in the series before seeing final results
    const missing = getUnansweredQuestionNumbers(lessonExercises, answers);
    if (missing.length > 0) {
      setIncompleteNotice(
        `Veuillez répondre à toutes les questions avant de terminer. Question(s) restante(s) : ${missing.join(', ')}.`,
      );
      return;
    }
    setIncompleteNotice('');

    const nextSubmitted: Record<string, boolean> = {};
    for (const ex of lessonExercises) {
      nextSubmitted[ex.id] = true;
    }
    setSubmitted(nextSubmitted);

    const evalSummary = evaluateExerciseSeries(lessonExercises, answers);

    if (isAuthenticated) {
      setSaving(true);
      setSaveError('');
      try {
        await onSaveEvaluation({
          scorePercent: evalSummary.scorePercent,
          pointsEarned: evalSummary.pointsEarned,
          pointsTotal: evalSummary.pointsTotal,
          correctCount: evalSummary.correctCount,
          totalQuestions: evalSummary.totalQuestions,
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
    setIncompleteNotice('');
    setSecondsLeft(lesson.seriesTimeLimitSeconds || null);
  };

  const seriesEval = useMemo(
    () => evaluateExerciseSeries(lessonExercises, answers),
    [lessonExercises, answers],
  );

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
        <div className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-4 space-y-3">
          <p className="text-xs font-semibold text-stone-600 dark:text-stone-300 flex items-center gap-1.5">
            <Paperclip className="w-3.5 h-3.5" />
            Fichiers joints à la leçon
          </p>
          <div className="flex flex-wrap gap-3">
            {lesson.attachments.map((att, idx) => {
              const isPdf = att.kind === 'pdf' || isPdfUrl(att.url);
              return isPdf ? (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setOpenPdfUrl((prev) => (prev === att.url ? null : att.url))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-iris-600 dark:text-iris-400 bg-iris-50 dark:bg-iris-600/15 border border-iris-100 dark:border-iris-400/30 rounded-lg hover:underline cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {openPdfUrl === att.url ? `Masquer ${att.title}` : `Lire le PDF : ${att.title}`}
                </button>
              ) : (
                <a
                  key={idx}
                  href={att.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline"
                >
                  {att.title}
                  <ExternalLink className="w-3 h-3" />
                </a>
              );
            })}
          </div>
          {openPdfUrl && (
            <PdfPreview
              url={openPdfUrl}
              title={lesson.attachments.find((a) => a.url === openPdfUrl)?.title || 'Support PDF'}
            />
          )}
        </div>
      )}

      {/* Tabs & Pronunciation Variant Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 rounded-lg self-start sm:self-auto"
          role="group"
          aria-label="Variante de prononciation audio"
        >
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2 flex items-center gap-1 whitespace-nowrap">
            <Volume2 className="w-3.5 h-3.5" />
            Audio
          </span>
          {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setAudioVariant(v)}
              aria-pressed={audioVariant === v}
              className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                audioVariant === v
                  ? 'bg-white dark:bg-[#1B4D89] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 sm:p-8">
        {activeTab === 'lesson' && (
          <div className="space-y-6">
            <h2 className="font-display text-2xl font-semibold">Explication de la leçon</h2>
            <div className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {lesson.explanation}
            </div>
            {explanationExpressions.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Écouter les expressions clés ({audioVariant})
                </p>
                <div className="flex flex-wrap gap-2">
                  {explanationExpressions.map((expr) => (
                    <AudioPronounceButton
                      key={expr}
                      text={expr}
                      variant={audioVariant}
                      size="sm"
                      label={expr}
                    />
                  ))}
                </div>
              </div>
            )}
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
            {grammarExpressions.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Écouter les exemples de grammaire ({audioVariant})
                </p>
                <div className="flex flex-wrap gap-2">
                  {grammarExpressions.map((expr) => (
                    <AudioPronounceButton
                      key={expr}
                      text={expr}
                      variant={audioVariant}
                      size="sm"
                      label={expr}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'vocab' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {lesson.vocabulary.map((item, i) => {
              const sources = {
                audioUrl: item.audioUrl,
                audioUrlPtPt: item.audioUrlPtPt,
                audioUrlPtBr: item.audioUrlPtBr,
              };
              return (
                <div
                  key={i}
                  className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-start"
                >
                  <div className="sm:col-span-4 flex items-start justify-between sm:justify-start gap-2.5">
                    <span className="font-semibold text-slate-900 dark:text-slate-50">
                      {item.term}
                    </span>
                    <AudioPronounceButton
                      text={item.term}
                      variant={audioVariant}
                      sources={sources}
                      size="icon"
                      showVariantLabel
                    />
                  </div>
                  <div className="sm:col-span-3 text-sm text-slate-700 dark:text-slate-300">
                    {item.translation}
                    {item.note && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.note}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-5 text-xs text-slate-600 dark:text-slate-400 italic flex items-start justify-between gap-2">
                    <span>{item.example}</span>
                    {item.example && (
                      <AudioPronounceButton
                        text={item.example}
                        variant={audioVariant}
                        size="icon"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'examples' && (
          <div className="space-y-4">
            {lesson.examples.map((ex, i) => {
              const ctx = (ex.context || '').trim().toUpperCase();
              const exVariant: VariantChoice =
                ctx === 'PT-PT' ? 'PT-PT' : ctx === 'PT-BR' ? 'PT-BR' : audioVariant;
              return (
                <div
                  key={i}
                  className="p-4 rounded-lg bg-[#FAFBFD] dark:bg-[#0F151E] border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {ex.context && (
                        <p className="text-xs font-mono text-[#1B4D89] dark:text-[#60A5FA] mb-1">
                          {ex.context}
                        </p>
                      )}
                      <p className="font-medium text-slate-900 dark:text-slate-50">{ex.pt}</p>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{ex.fr}</p>
                    </div>
                    <AudioPronounceButton
                      text={ex.pt}
                      variant={exVariant}
                      sources={{
                        audioUrl: ex.audioUrl,
                        audioUrlPtPt: ex.audioUrlPtPt,
                        audioUrlPtBr: ex.audioUrlPtBr,
                      }}
                      size="sm"
                      showVariantLabel
                    />
                  </div>
                </div>
              );
            })}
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

                      {ex.type === 'dictation' && !ex.audioUrl && (ex.audioText || ex.correctAnswer) && (
                        <div>
                          <AudioPronounceButton
                            text={ex.audioText || ex.correctAnswer}
                            variant={audioVariant}
                            sources={{
                              audioUrl: ex.audioUrl,
                              audioUrlPtPt: ex.audioUrlPtPt,
                              audioUrlPtBr: ex.audioUrlPtBr,
                            }}
                            size="md"
                            label="Écouter la dictée"
                            showVariantLabel
                          />
                        </div>
                      )}

                      {ex.type !== 'dictation' &&
                        (ex.audioText || ex.audioUrl || ex.audioUrlPtPt || ex.audioUrlPtBr) && (
                          <div>
                            <AudioPronounceButton
                              text={ex.audioText || ''}
                              variant={audioVariant}
                              sources={{
                                audioUrl: ex.audioUrl,
                                audioUrlPtPt: ex.audioUrlPtPt,
                                audioUrlPtBr: ex.audioUrlPtBr,
                              }}
                              size="sm"
                              label="Écouter l’audio"
                              showVariantLabel
                            />
                          </div>
                        )}

                      {ex.sentenceWithGap && (
                        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800">
                          <p className="font-mono text-sm">{ex.sentenceWithGap}</p>
                          {!ex.sentenceWithGap.includes('_') && (
                            <AudioPronounceButton
                              text={ex.sentenceWithGap}
                              variant={audioVariant}
                              size="icon"
                              showVariantLabel
                            />
                          )}
                        </div>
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
                          <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                            <span className="inline-flex items-center gap-2">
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
                            </span>
                            {ex.correctAnswer && (
                              <AudioPronounceButton
                                text={ex.correctAnswer}
                                variant={audioVariant}
                                sources={{
                                  audioUrl: ex.audioUrl,
                                  audioUrlPtPt: ex.audioUrlPtPt,
                                  audioUrlPtBr: ex.audioUrlPtBr,
                                }}
                                size="sm"
                                showVariantLabel
                              />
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
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-400">
                      <span className="font-mono tabular-nums">
                        Progression : {lessonExercises.length - unansweredNumbers.length}/{lessonExercises.length} question{lessonExercises.length > 1 ? 's' : ''} répondue{lessonExercises.length - unansweredNumbers.length > 1 ? 's' : ''}
                      </span>
                      {unansweredNumbers.length > 0 && (
                        <span>
                          Répondez à toutes les questions pour voir vos résultats finaux.
                        </span>
                      )}
                    </div>

                    {incompleteNotice && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 p-3 rounded-lg border border-terracotta-400/50 bg-terracotta-50 dark:bg-terracotta-600/15 text-xs text-terracotta-600 dark:text-terracotta-400"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{incompleteNotice}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-4">
                      {!isAuthenticated && (
                        <p className="text-xs text-stone-500">
                          <button
                            type="button"
                            onClick={() => onOpenAuth('register')}
                            className="text-forest-600 dark:text-emerald-400 font-medium hover:underline cursor-pointer"
                          >
                            Connectez-vous
                          </button>{' '}
                          pour enregistrer votre note.
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={saving || unansweredNumbers.length > 0}
                        onClick={evaluateAll}
                        title={
                          unansweredNumbers.length > 0
                            ? `Questions restantes : ${unansweredNumbers.join(', ')}`
                            : undefined
                        }
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-lg cursor-pointer ml-auto disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Save className="w-4 h-4" />
                        {saving ? 'Enregistrement…' : 'Terminer et voir mes résultats'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-xl border border-forest-200 dark:border-emerald-900 bg-forest-50/70 dark:bg-elevated-dark space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-forest-600 dark:text-emerald-400">
                          Résultats finaux de la série
                        </p>
                        <p className="font-display text-3xl font-semibold tabular-nums mt-0.5 text-stone-900 dark:text-stone-50">
                          {seriesEval.scoreOutOf10}/10 · {seriesEval.scorePercent} %
                        </p>
                        <p className="text-xs text-stone-600 dark:text-stone-300 mt-1">
                          {seriesEval.correctCount} bonne{seriesEval.correctCount > 1 ? 's' : ''} réponse{seriesEval.correctCount > 1 ? 's' : ''} · {seriesEval.incorrectCount} erreur{seriesEval.incorrectCount > 1 ? 's' : ''} sur {seriesEval.totalQuestions} questions
                        </p>
                        {savedSuccess && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                            Résultat enregistré dans votre historique.
                          </p>
                        )}
                        {saveError && <p className="text-xs text-rose-600 mt-1">{saveError}</p>}
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={resetExercises}
                          className="px-4 py-2.5 text-xs font-medium border border-stone-300 dark:border-emerald-800 rounded-lg bg-surface-light dark:bg-surface-dark hover:bg-stone-100 dark:hover:bg-forest-900 cursor-pointer"
                        >
                          Refaire la série
                        </button>
                        <button
                          type="button"
                          onClick={onBack}
                          className="px-5 py-2.5 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer"
                        >
                          Retour aux cours
                        </button>
                      </div>
                    </div>

                    {seriesEval.reviewPoints.length > 0 && (
                      <div className="pt-4 border-t border-forest-200/80 dark:border-emerald-900/70 space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-700 dark:text-stone-200">
                          Points à réviser
                        </h3>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-stone-700 dark:text-stone-300 list-disc pl-5">
                          {seriesEval.reviewPoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="pt-4 border-t border-forest-200/80 dark:border-emerald-900/70 space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-iris-600 dark:text-iris-400">
                        Suggestions de révision
                      </h3>
                      <ul className="space-y-1 text-xs sm:text-sm text-stone-700 dark:text-stone-300 list-disc pl-5">
                        {seriesEval.revisionSuggestions.map((sg, i) => (
                          <li key={i}>{sg}</li>
                        ))}
                      </ul>
                    </div>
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
