import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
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
  Award,
  LayoutList,
  Focus,
} from 'lucide-react';
import {
  DEFAULT_SERIES_SIZE,
  type Exercise,
  type Lesson,
  type VariantChoice,
} from '../types';
import { isPdfUrl } from '../lib/videoUtils';
import {
  evaluateExerciseSeries,
  getUnansweredQuestionNumbers,
  isExerciseAnswerCorrect,
  isExerciseAnswered,
} from '../lib/exerciseEval';
import {
  deterministicShuffle,
  encodeMatchingAnswer,
  formatMatchingCorrectDisplay,
  getLogicalExerciseHint,
  getLogicalExerciseType,
  LOGICAL_EXERCISE_TYPE_LABELS,
  parseMatchingAnswer,
  parseMatchingPairs,
  parseOrderingSegments,
} from '../lib/exerciseFormats';
import {
  extractQuotedPortugueseSegments,
  stopAllPronunciation,
} from '../lib/pronunciation';
import { PdfPreview, VideoPlayer } from './VideoPlayer';
import { AudioPronounceButton } from './AudioPronounceButton';
import { LessonStructuredContentView, RichTextBlock } from './RichContentRenderer';
import { TeacherVoicePlayer } from './TeacherVoicePlayer';
import {
  parseLessonStructuredContent,
  splitLessonAttachments,
  TEACHING_MODE_META,
} from '../lib/courseStudio';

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

type LessonTab = 'lesson' | 'grammar' | 'vocab' | 'examples' | 'exercises';
const TAB_ORDER: LessonTab[] = ['lesson', 'grammar', 'vocab', 'examples', 'exercises'];

const ScoreRing: React.FC<{ percent: number }> = ({ percent }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const size = 92;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (clamped / 100) * circ;
  const passed = clamped >= 60;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-stone-200 dark:text-forest-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-terracotta-500 dark:text-terracotta-400'}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-lg font-semibold tabular-nums text-stone-900 dark:text-stone-50">
          {clamped}%
        </span>
      </div>
    </div>
  );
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
  const [activeTab, setActiveTab] = useState<LessonTab>('lesson');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [incompleteNotice, setIncompleteNotice] = useState('');
  const [openPdfUrl, setOpenPdfUrl] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [exerciseStepMode, setExerciseStepMode] = useState(true);
  const [currentExIndex, setCurrentExIndex] = useState(0);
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

  useEffect(() => {
    setActiveTab('lesson');
    setCurrentExIndex(0);
    setAnswers({});
    setSubmitted({});
    setSavedSuccess(false);
    setSaveError('');
    setIncompleteNotice('');
    setOpenPdfUrl(null);
    setSecondsLeft(null);
  }, [lesson.id]);

  const parsedLessonContent = useMemo(
    () => parseLessonStructuredContent(lesson.explanation),
    [lesson.explanation],
  );

  const { teacherVoices, documents: lessonDocuments } = useMemo(
    () => splitLessonAttachments(lesson.attachments),
    [lesson.attachments],
  );

  const explanationExpressions = useMemo(() => {
    const cleanText = parsedLessonContent.isStructured
      ? [
          parsedLessonContent.ptText,
          parsedLessonContent.frExplanation,
          parsedLessonContent.ptDifferences,
        ]
          .filter(Boolean)
          .join('\n')
      : parsedLessonContent.frExplanation;
    return extractQuotedPortugueseSegments(cleanText);
  }, [parsedLessonContent]);
  const grammarExpressions = useMemo(
    () => extractQuotedPortugueseSegments(lesson.grammarRules),
    [lesson.grammarRules],
  );

  // Enforce up to 10 questions per series rule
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

  const unansweredNumbers = useMemo(
    () => getUnansweredQuestionNumbers(lessonExercises, answers),
    [lessonExercises, answers],
  );

  const answeredCount = lessonExercises.length - unansweredNumbers.length;

  const checkIsCorrect = (ex: Exercise, userRaw: string): boolean =>
    isExerciseAnswerCorrect(ex, userRaw);

  const evaluateAll = async () => {
    if (lessonExercises.length === 0) return;

    // Require answering EVERY question before displaying results
    const missing = getUnansweredQuestionNumbers(lessonExercises, answers);
    if (missing.length > 0) {
      setIncompleteNotice(
        `Veuillez répondre à toutes les questions avant de voir vos résultats. Question(s) restante(s) : ${missing.join(', ')}.`,
      );
      if (exerciseStepMode) {
        setCurrentExIndex(missing[0] - 1);
      }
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetExercises = () => {
    setAnswers({});
    setSubmitted({});
    setSavedSuccess(false);
    setSaveError('');
    setIncompleteNotice('');
    setCurrentExIndex(0);
    setSecondsLeft(lesson.seriesTimeLimitSeconds || null);
  };

  const seriesEval = useMemo(
    () => evaluateExerciseSeries(lessonExercises, answers),
    [lessonExercises, answers],
  );

  const tabItems: { id: LessonTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'lesson', label: 'Explications', shortLabel: 'Leçon', icon: BookOpen },
    { id: 'grammar', label: 'Grammaire', shortLabel: 'Grammaire', icon: PenLine },
    { id: 'vocab', label: `Vocabulaire (${lesson.vocabulary.length})`, shortLabel: 'Lexique', icon: List },
    { id: 'examples', label: `Exemples (${lesson.examples.length})`, shortLabel: 'Exemples', icon: MessageSquareQuote },
    { id: 'exercises', label: `Exercices (${lessonExercises.length})`, shortLabel: 'Exercices', icon: CheckCircle2 },
  ];

  const currentTabIdx = TAB_ORDER.indexOf(activeTab);
  const stepPct = Math.round(((currentTabIdx + 1) / TAB_ORDER.length) * 100);
  const prevTab = currentTabIdx > 0 ? TAB_ORDER[currentTabIdx - 1] : null;
  const nextTab = currentTabIdx < TAB_ORDER.length - 1 ? TAB_ORDER[currentTabIdx + 1] : null;

  const goToTab = (target: LessonTab) => {
    setActiveTab(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderExerciseCard = (ex: Exercise, idx: number) => {
    const userVal = answers[ex.id] || '';
    const isDone = Boolean(submitted[ex.id]);
    const isRight = isDone && checkIsCorrect(ex, userVal);
    const logicalType = getLogicalExerciseType(ex);
    const displayHint = getLogicalExerciseHint(ex);
    const matchingPairs = logicalType === 'matching' ? parseMatchingPairs(ex) : [];
    const shuffledRights =
      logicalType === 'matching'
        ? deterministicShuffle(
            matchingPairs.map((p) => p.right),
            `${ex.id}-match`,
          )
        : [];
    const currentMapping = logicalType === 'matching' ? parseMatchingAnswer(userVal) : {};
    const orderedLefts = matchingPairs.map((p) => p.left);

    const orderingSegments = logicalType === 'ordering' ? parseOrderingSegments(ex) : [];
    const shuffledSegments =
      logicalType === 'ordering'
        ? deterministicShuffle(orderingSegments, `${ex.id}-order`)
        : [];
    const selectedOrder =
      logicalType === 'ordering' && userVal.trim()
        ? userVal.split(' ').filter(Boolean)
        : [];

    // Track remaining occurrences so duplicate words stay selectable cleanly
    const usedCounts = new Map<string, number>();
    if (logicalType === 'ordering') {
      for (const word of selectedOrder) {
        usedCounts.set(word, (usedCounts.get(word) || 0) + 1);
      }
    }
    const availablePool: { seg: string; used: boolean; key: string }[] = [];
    if (logicalType === 'ordering') {
      const seen = new Map<string, number>();
      shuffledSegments.forEach((seg, si) => {
        const occ = (seen.get(seg) || 0) + 1;
        seen.set(seg, occ);
        const isUsed = occ <= (usedCounts.get(seg) || 0);
        availablePool.push({ seg, used: isUsed, key: `${seg}-${si}` });
      });
    }

    return (
      <div
        key={ex.id}
        className="p-5 sm:p-6 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
          <span className="font-medium text-forest-600 dark:text-emerald-400">
            Question {idx + 1} / {lessonExercises.length} · {LOGICAL_EXERCISE_TYPE_LABELS[logicalType]}
          </span>
          <span className="font-mono tabular-nums">{ex.points} pt{ex.points > 1 ? 's' : ''}</span>
        </div>

        <p className="font-display text-lg sm:text-xl font-semibold text-stone-900 dark:text-stone-50 leading-snug">
          {ex.prompt}
        </p>

        {ex.type === 'dictation' && ex.audioUrl && (
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-forest-600 dark:text-emerald-400 shrink-0" />
            <audio controls src={ex.audioUrl} className="w-full h-10" />
          </div>
        )}

        {ex.type === 'dictation' && !ex.audioUrl && (ex.audioText || ex.correctAnswer) && (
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
        )}

        {ex.type !== 'dictation' &&
          (ex.audioText || ex.audioUrl || ex.audioUrlPtPt || ex.audioUrlPtBr) && (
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
          )}

        {displayHint && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70">
            <p className="font-mono text-sm sm:text-base text-stone-900 dark:text-stone-100">
              {displayHint}
            </p>
            {!displayHint.includes('_') && logicalType !== 'matching' && logicalType !== 'ordering' && (
              <AudioPronounceButton
                text={displayHint}
                variant={audioVariant}
                size="icon"
                showVariantLabel
              />
            )}
          </div>
        )}

        {logicalType === 'matching' ? (
          <div className="space-y-2.5 pt-1">
            {matchingPairs.map((pair) => {
              const chosen = currentMapping[pair.left] || '';
              return (
                <div
                  key={pair.left}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark"
                >
                  <span className="sm:col-span-5 text-sm font-semibold text-stone-900 dark:text-stone-50">
                    {pair.left}
                  </span>
                  <span className="hidden sm:block sm:col-span-1 text-center text-stone-400">
                    →
                  </span>
                  <select
                    disabled={isDone}
                    value={chosen}
                    onChange={(e) => {
                      const nextMap = { ...currentMapping };
                      if (e.target.value) nextMap[pair.left] = e.target.value;
                      else delete nextMap[pair.left];
                      setAnswers((prev) => ({
                        ...prev,
                        [ex.id]: encodeMatchingAnswer(nextMap, orderedLefts),
                      }));
                      setIncompleteNotice('');
                    }}
                    className="sm:col-span-6 w-full min-h-[42px] px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/70 rounded-lg text-stone-900 dark:text-stone-100"
                  >
                    <option value="">Choisir la correspondance…</option>
                    {shuffledRights.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        ) : logicalType === 'ordering' ? (
          <div className="space-y-3 pt-1">
            <div className="min-h-[54px] p-3 rounded-xl border-2 border-dashed border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark flex flex-wrap gap-2 items-center">
              {selectedOrder.length === 0 ? (
                <span className="text-xs text-stone-400">
                  Touchez les mots ci-dessous dans le bon ordre…
                </span>
              ) : (
                selectedOrder.map((seg, si) => (
                  <button
                    key={`${seg}-sel-${si}`}
                    type="button"
                    disabled={isDone}
                    onClick={() => {
                      const next = selectedOrder.filter((_, idxRm) => idxRm !== si);
                      setAnswers((prev) => ({ ...prev, [ex.id]: next.join(' ') }));
                      setIncompleteNotice('');
                    }}
                    className="px-3 py-1.5 text-sm font-semibold rounded-lg bg-forest-600 text-white hover:bg-forest-700 cursor-pointer disabled:cursor-default"
                  >
                    {seg}
                  </button>
                ))
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {availablePool.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  disabled={isDone || item.used}
                  onClick={() => {
                    const next = [...selectedOrder, item.seg];
                    setAnswers((prev) => ({ ...prev, [ex.id]: next.join(' ') }));
                    setIncompleteNotice('');
                  }}
                  className={`px-3 py-2 min-h-[40px] text-sm font-medium rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${
                    item.used
                      ? 'opacity-30 border-stone-200 dark:border-emerald-950/60 bg-stone-100 dark:bg-canvas-dark text-stone-400'
                      : 'border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-stone-900 dark:text-stone-100 hover:border-forest-500'
                  }`}
                >
                  {item.seg}
                </button>
              ))}
            </div>

            {!isDone && selectedOrder.length > 0 && (
              <button
                type="button"
                onClick={() => setAnswers((prev) => ({ ...prev, [ex.id]: '' }))}
                className="text-xs text-stone-500 hover:underline cursor-pointer"
              >
                Réinitialiser l’ordre
              </button>
            )}
          </div>
        ) : ex.type === 'qcm' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {ex.options.map((opt, optIdx) => {
              const selected = userVal === opt;
              const letter = String.fromCharCode(65 + optIdx);
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={isDone}
                  onClick={() => {
                    setAnswers((prev) => ({ ...prev, [ex.id]: opt }));
                    setIncompleteNotice('');
                  }}
                  className={`flex items-center gap-3 text-left px-4 py-3.5 min-h-[52px] text-sm rounded-xl border transition-all cursor-pointer disabled:cursor-default ${
                    selected
                      ? 'border-forest-600 bg-forest-50 dark:bg-elevated-dark dark:border-emerald-400 font-semibold text-stone-900 dark:text-stone-50 shadow-xs'
                      : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-200 hover:border-forest-400/70'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg font-mono text-xs font-semibold flex items-center justify-center shrink-0 ${
                      selected
                        ? 'bg-forest-600 text-white'
                        : 'bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="flex-1 min-w-0">{opt}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <input
            type="text"
            disabled={isDone}
            value={userVal}
            onChange={(e) => {
              setAnswers((prev) => ({ ...prev, [ex.id]: e.target.value }));
              setIncompleteNotice('');
            }}
            placeholder={
              ex.type === 'dictation'
                ? 'Écrivez exactement ce que vous entendez…'
                : ex.type === 'conjugation'
                ? 'Saisissez la forme conjuguée…'
                : 'Votre réponse…'
            }
            className="w-full min-h-[48px] px-4 py-3 text-sm sm:text-base bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
          />
        )}

        {ex.videoUrl && ex.showVideoAfterAttempt === false && !isDone && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 flex items-center gap-1.5">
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

        {/* Correction shown STRICTLY after full series validation */}
        {isDone && (
          <div
            className={`p-4 rounded-xl border text-xs sm:text-sm space-y-2.5 ${
              isRight
                ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100'
                : 'border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
              <span className="inline-flex items-center gap-2">
                {isRight ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Bonne réponse (+{ex.points} pt{ex.points > 1 ? 's' : ''})
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 shrink-0" />
                    Réponse attendue :{' '}
                    {logicalType === 'matching'
                      ? formatMatchingCorrectDisplay(ex)
                      : ex.correctAnswer}
                  </>
                )}
              </span>
              {ex.correctAnswer && logicalType !== 'matching' && (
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
            {ex.explanation && <p className="opacity-95 leading-relaxed">{ex.explanation}</p>}
            {ex.videoUrl && (
              <div className="pt-2 space-y-2 border-t border-current/15">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5" />
                  {ex.videoTitle || 'Correction vidéo expliquée'}
                </p>
                {ex.videoExplanation && <p className="text-xs opacity-90">{ex.videoExplanation}</p>}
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
  };

  return (
    <div className="max-w-4xl space-y-6 dl-fade-up">
      {/* Top Return + Lesson Step Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[40px] text-sm font-medium text-stone-600 dark:text-stone-400 hover:text-forest-600 dark:hover:text-emerald-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour aux cours
        </button>

        <div className="flex items-center gap-2.5 text-xs text-stone-500 dark:text-stone-400">
          <span className="font-mono tabular-nums">
            Étape {currentTabIdx + 1}/{TAB_ORDER.length}
          </span>
          <div className="w-24 h-1.5 rounded-full bg-stone-200 dark:bg-elevated-dark overflow-hidden">
            <div
              className="h-full bg-forest-600 dark:bg-emerald-400 transition-all duration-300"
              style={{ width: `${stepPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Lesson Header */}
      <header className="space-y-3 pb-6 border-b border-stone-200 dark:border-emerald-950/70">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500 dark:text-stone-400 font-mono">
          <span className="font-semibold text-forest-600 dark:text-emerald-400">{lesson.level}</span>
          {lesson.chapter && (
            <>
              <span aria-hidden="true">·</span>
              <span>{lesson.chapter}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{lesson.variant === 'BOTH' ? `PT-PT / PT-BR (${preferredVariant})` : lesson.variant}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {lesson.durationMinutes} min
          </span>
          {isCompleted && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Terminée {bestScore > 0 ? `(${bestScore}%)` : ''}
              </span>
            </>
          )}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
          {lesson.title}
        </h1>
        <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed max-w-2xl">
          {lesson.summary}
        </p>
      </header>

      {/* Optional Illustration */}
      {lesson.illustrationUrl && (
        <div className="rounded-2xl overflow-hidden border border-stone-200 dark:border-emerald-950/70 max-h-80 dl-card">
          <img
            src={lesson.illustrationUrl}
            alt={lesson.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Lesson Video */}
      {lesson.videoUrl && (
        <VideoPlayer
          url={lesson.videoUrl}
          title={lesson.title}
          thumbnailUrl={lesson.illustrationUrl}
        />
      )}

      {/* Teaching mode context (only when explicitly voice mode) */}
      {parsedLessonContent.teachingMode === 'voice' && teacherVoices.length > 0 && (
        <div className="rounded-xl border border-iris-200 dark:border-iris-400/30 bg-iris-50/50 dark:bg-iris-600/10 px-4 py-2.5 text-xs font-medium text-iris-700 dark:text-iris-300">
          {TEACHING_MODE_META.voice.label} · Écoutez l’explication de l’enseignant ci-dessous.
        </div>
      )}

      {/* Teacher Voice Explanations (clearly distinct from PT pronunciation buttons) */}
      {teacherVoices.length > 0 && (
        <div className="space-y-3">
          {teacherVoices.map((voice, idx) => (
            <TeacherVoicePlayer key={`${voice.url}-${idx}`} voice={voice} />
          ))}
        </div>
      )}

      {/* Attachments / PDF Viewer */}
      {lessonDocuments.length > 0 && (
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-4 sm:p-5 space-y-3">
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
            <Paperclip className="w-3.5 h-3.5 text-iris-600 dark:text-iris-400" />
            Supports et documents PDF joints à la leçon
          </p>
          <div className="flex flex-wrap gap-2.5">
            {lessonDocuments.map((att, idx) => {
              const isPdf = att.kind === 'pdf' || isPdfUrl(att.url);
              return isPdf ? (
                <button
                  key={`${att.url}-${idx}`}
                  type="button"
                  onClick={() => setOpenPdfUrl((prev) => (prev === att.url ? null : att.url))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-iris-600 dark:text-iris-400 bg-iris-50 dark:bg-iris-600/15 border border-iris-100 dark:border-iris-400/30 rounded-xl hover:opacity-90 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {openPdfUrl === att.url ? `Masquer ${att.title}` : `Lire le PDF : ${att.title}`}
                </button>
              ) : (
                <a
                  key={`${att.url}-${idx}`}
                  href={att.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-forest-600 dark:text-emerald-400 bg-forest-50 dark:bg-elevated-dark border border-forest-100 dark:border-emerald-900 rounded-xl hover:underline"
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
              title={lessonDocuments.find((a) => a.url === openPdfUrl)?.title || 'Support PDF'}
            />
          )}
        </div>
      )}

      {/* Navigation Tabs + Audio Variant Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="overflow-x-auto no-scrollbar -mx-1 px-1">
          <div className="inline-flex items-center gap-1 p-1 bg-stone-100 dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-xl">
            {tabItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-forest-600 text-white shadow-xs'
                      : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-stone-100 dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-xl self-start md:self-auto shrink-0"
          role="group"
          aria-label="Variante de prononciation audio"
        >
          <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 px-2 flex items-center gap-1 whitespace-nowrap">
            <Volume2 className="w-3.5 h-3.5" />
            Audio
          </span>
          {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setAudioVariant(v)}
              aria-pressed={audioVariant === v}
              className={`px-2.5 py-1.5 min-h-[34px] text-[11px] font-mono font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                audioVariant === v
                  ? 'bg-forest-600 text-white'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Panel */}
      <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-5 sm:p-8 space-y-6">
        {activeTab === 'lesson' && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 mb-1">
                Partie 1 · Comprendre l’essentiel
              </p>
              <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                Explication de la leçon
              </h2>
            </div>
            <div className="max-w-3xl">
              <LessonStructuredContentView explanation={lesson.explanation} />
            </div>
            {explanationExpressions.length > 0 && (
              <div className="pt-5 border-t border-stone-200 dark:border-emerald-950/70 space-y-3">
                <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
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
          </div>
        )}

        {activeTab === 'grammar' && (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-medium text-iris-600 dark:text-iris-400 mb-1">
                Partie 2 · Structure &amp; conjugaison
              </p>
              <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                Règles grammaticales
              </h2>
            </div>
            <div className="bg-iris-50/50 dark:bg-canvas-dark border border-iris-100 dark:border-iris-400/20 rounded-2xl p-5 sm:p-6">
              {lesson.grammarRules ? (
                <RichTextBlock content={lesson.grammarRules} />
              ) : (
                <p className="text-sm text-stone-500">Aucune règle spécifique renseignée pour cette leçon.</p>
              )}
            </div>
            {grammarExpressions.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                  Écouter les formes et exemples ({audioVariant})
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
          <div className="space-y-5">
            <div>
              <p className="text-xs font-medium text-terracotta-600 dark:text-terracotta-400 mb-1">
                Partie 3 · Mots &amp; expressions à retenir
              </p>
              <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                Vocabulaire ({lesson.vocabulary.length})
              </h2>
            </div>

            {lesson.vocabulary.length === 0 ? (
              <p className="text-sm text-stone-500">Aucun mot de vocabulaire ajouté pour le moment.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {lesson.vocabulary.map((item, i) => {
                  const sources = {
                    audioUrl: item.audioUrl,
                    audioUrlPtPt: item.audioUrlPtPt,
                    audioUrlPtBr: item.audioUrlPtBr,
                  };
                  return (
                    <div
                      key={i}
                      className="p-4 rounded-xl bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-stone-900 dark:text-stone-50">
                            {item.term}
                          </p>
                          <p className="text-sm text-forest-700 dark:text-emerald-400 font-medium">
                            {item.translation}
                          </p>
                        </div>
                        <AudioPronounceButton
                          text={item.term}
                          variant={audioVariant}
                          sources={sources}
                          size="icon"
                          showVariantLabel
                        />
                      </div>
                      {item.note && (
                        <p className="text-xs text-stone-500 dark:text-stone-400">{item.note}</p>
                      )}
                      {item.example && (
                        <div className="pt-2 border-t border-stone-200/80 dark:border-emerald-950/70 flex items-start justify-between gap-2 text-xs text-stone-600 dark:text-stone-300 italic">
                          <span>{item.example}</span>
                          <AudioPronounceButton
                            text={item.example}
                            variant={audioVariant}
                            size="icon"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'examples' && (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 mb-1">
                Partie 4 · Phrases en contexte
              </p>
              <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                Exemples portugais &amp; traductions
              </h2>
            </div>

            {lesson.examples.length === 0 ? (
              <p className="text-sm text-stone-500">Aucun exemple ajouté pour le moment.</p>
            ) : (
              <div className="space-y-3.5">
                {lesson.examples.map((ex, i) => {
                  const ctx = (ex.context || '').trim().toUpperCase();
                  const exVariant: VariantChoice =
                    ctx === 'PT-PT' ? 'PT-PT' : ctx === 'PT-BR' ? 'PT-BR' : audioVariant;
                  return (
                    <div
                      key={i}
                      className="p-4 sm:p-5 rounded-xl bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        {ex.context && (
                          <p className="text-[11px] font-mono font-medium text-iris-600 dark:text-iris-400">
                            {ex.context}
                          </p>
                        )}
                        <p className="text-base font-semibold text-stone-900 dark:text-stone-50">
                          {ex.pt}
                        </p>
                        <p className="text-sm text-stone-600 dark:text-stone-400">{ex.fr}</p>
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
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'exercises' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-terracotta-600 dark:text-terracotta-400 mb-1">
                  Partie 5 · Mise en pratique (résultats après la dernière question)
                </p>
                <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                  Série d’exercices
                </h2>
              </div>

              <div className="flex items-center gap-3">
                {secondsLeft !== null && !allSubmitted && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-terracotta-600 dark:text-terracotta-400">
                    <Clock className="w-4 h-4" />
                    {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                  </span>
                )}
                {lessonExercises.length > 1 && !allSubmitted && (
                  <button
                    type="button"
                    onClick={() => setExerciseStepMode((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border border-stone-200 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-700 dark:text-stone-200 cursor-pointer"
                  >
                    {exerciseStepMode ? (
                      <>
                        <LayoutList className="w-3.5 h-3.5" />
                        Tout voir
                      </>
                    ) : (
                      <>
                        <Focus className="w-3.5 h-3.5" />
                        Pas à pas
                      </>
                    )}
                  </button>
                )}
                {allSubmitted && (
                  <button
                    type="button"
                    onClick={resetExercises}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Recommencer
                  </button>
                )}
              </div>
            </div>

            {lessonExercises.length === 0 ? (
              <div className="rounded-xl bg-canvas-light dark:bg-canvas-dark border border-dashed border-stone-300 dark:border-emerald-900/60 p-8 text-center space-y-3">
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  Aucun exercice rattaché à cette leçon pour le moment.
                </p>
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={onMarkCompleted}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Marquer la leçon comme terminée
                  </button>
                )}
              </div>
            ) : allSubmitted ? (
              /* Elegant Final Results Screen */
              <div className="space-y-6">
                <div className="p-6 sm:p-8 rounded-2xl border border-forest-200 dark:border-emerald-900 bg-forest-50/70 dark:bg-elevated-dark space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                    <ScoreRing percent={seriesEval.scorePercent} />
                    <div className="flex-1 space-y-1.5">
                      <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 flex items-center gap-1.5">
                        <Award className="w-4 h-4" />
                        {seriesEval.passed ? 'Série validée !' : 'À consolider'}
                      </p>
                      <h3 className="font-display text-3xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                        {seriesEval.scoreOutOf10} / 10
                      </h3>
                      <p className="text-sm text-stone-600 dark:text-stone-300">
                        {seriesEval.correctCount} bonne{seriesEval.correctCount > 1 ? 's' : ''} réponse{seriesEval.correctCount > 1 ? 's' : ''} · {seriesEval.incorrectCount} erreur{seriesEval.incorrectCount > 1 ? 's' : ''} sur {seriesEval.totalQuestions} question{seriesEval.totalQuestions > 1 ? 's' : ''}
                      </p>
                      {savedSuccess && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                          Résultat enregistré dans votre historique.
                        </p>
                      )}
                      {saveError && <p className="text-xs text-rose-600">{saveError}</p>}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={resetExercises}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-xs font-medium border border-stone-300 dark:border-emerald-800 rounded-xl bg-surface-light dark:bg-surface-dark hover:bg-stone-100 dark:hover:bg-forest-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Refaire la série
                    </button>
                    <button
                      type="button"
                      onClick={onBack}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer"
                    >
                      Retour aux cours
                    </button>
                  </div>

                  {seriesEval.reviewPoints.length > 0 && (
                    <div className="pt-4 border-t border-forest-200/80 dark:border-emerald-900/70 space-y-2">
                      <h4 className="text-xs font-semibold text-stone-800 dark:text-stone-100">
                        Points à réviser
                      </h4>
                      <ul className="space-y-1.5 text-xs sm:text-sm text-stone-700 dark:text-stone-300 list-disc pl-5">
                        {seriesEval.reviewPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-4 border-t border-forest-200/80 dark:border-emerald-900/70 space-y-2">
                    <h4 className="text-xs font-semibold text-iris-600 dark:text-iris-400">
                      Suggestions de révision
                    </h4>
                    <ul className="space-y-1 text-xs sm:text-sm text-stone-700 dark:text-stone-300 list-disc pl-5">
                      {seriesEval.revisionSuggestions.map((sg, i) => (
                        <li key={i}>{sg}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Detailed correction list */}
                <div className="space-y-4">
                  <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                    Correction détaillée
                  </h3>
                  {lessonExercises.map((ex, idx) => renderExerciseCard(ex, idx))}
                </div>
              </div>
            ) : (
              /* Active Exercises (1–10 Progress Strip + Focused or All View) */
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
                    <span className="font-mono tabular-nums">
                      Progression : {answeredCount}/{lessonExercises.length} répondues
                    </span>
                    <span>
                      {unansweredNumbers.length > 0
                        ? `Correction à la fin des ${lessonExercises.length} questions`
                        : 'Prêt à valider !'}
                    </span>
                  </div>
                  {lessonExercises.length < DEFAULT_SERIES_SIZE && (
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      Cette série contient actuellement {lessonExercises.length} question{lessonExercises.length > 1 ? 's' : ''} publiée{lessonExercises.length > 1 ? 's' : ''} sur la cible standard de {DEFAULT_SERIES_SIZE}.
                    </p>
                  )}
                  {secondsLeft === 0 && !allSubmitted && (
                    <div
                      role="status"
                      className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-100"
                    >
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>Temps imparti écoulé : terminez vos réponses puis cliquez sur « Valider » pour voir la correction.</span>
                    </div>
                  )}
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                    {lessonExercises.map((ex, i) => {
                      const hasAns = isExerciseAnswered(ex, answers[ex.id] || '');
                      const isCurrent = exerciseStepMode && i === currentExIndex;
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => {
                            if (exerciseStepMode) {
                              setCurrentExIndex(i);
                            }
                          }}
                          className={`h-9 rounded-lg font-mono text-xs font-semibold tabular-nums border transition-colors cursor-pointer ${
                            isCurrent
                              ? 'border-terracotta-500 bg-terracotta-500 text-white'
                              : hasAns
                                ? 'border-forest-600 bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-400'
                                : 'border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-500 dark:text-stone-400'
                          }`}
                          aria-label={`Question ${i + 1}${hasAns ? ' répondue' : ''}`}
                        >
                          {i + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {incompleteNotice && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3.5 rounded-xl border border-terracotta-400/50 bg-terracotta-50 dark:bg-terracotta-600/15 text-xs sm:text-sm text-terracotta-600 dark:text-terracotta-400"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{incompleteNotice}</span>
                  </div>
                )}

                {exerciseStepMode ? (
                  <>
                    {renderExerciseCard(lessonExercises[currentExIndex], currentExIndex)}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        disabled={currentExIndex === 0}
                        onClick={() => setCurrentExIndex((i) => Math.max(0, i - 1))}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-700 dark:text-stone-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        Précédent
                      </button>

                      {currentExIndex < lessonExercises.length - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentExIndex((i) => Math.min(lessonExercises.length - 1, i + 1))
                          }
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer"
                        >
                          Question suivante
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={saving || unansweredNumbers.length > 0}
                          onClick={evaluateAll}
                          className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Save className="w-4 h-4" />
                          {saving ? 'Enregistrement…' : 'Terminer et voir mes résultats'}
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    {lessonExercises.map((ex, idx) => renderExerciseCard(ex, idx))}
                  </div>
                )}

                {(!exerciseStepMode || unansweredNumbers.length === 0) && (
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-stone-200 dark:border-emerald-950/70">
                    {!isAuthenticated ? (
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
                    ) : (
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        Les corrections et la note sur 10 apparaissent après validation.
                      </span>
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
                      className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer ml-auto disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? 'Enregistrement…' : 'Terminer et voir mes résultats'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Lesson Footer: Previous / Continue Navigation */}
        <div className="pt-5 border-t border-stone-200 dark:border-emerald-950/70 flex flex-wrap items-center justify-between gap-3">
          {prevTab ? (
            <button
              type="button"
              onClick={() => goToTab(prevTab)}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Précédent
            </button>
          ) : (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Tous les cours
            </button>
          )}

          {nextTab && (
            <button
              type="button"
              onClick={() => goToTab(nextTab)}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer ml-auto"
            >
              Continuer
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
