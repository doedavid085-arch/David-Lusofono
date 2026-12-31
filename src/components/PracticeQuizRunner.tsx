import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { CEFRLevel } from '../types';
import type {
  PracticeQuestion,
  PracticeSkillKey,
  PracticeVariant,
  PracticeWorkshopId,
} from '../types/practice';
import {
  getPronunciationState,
  stopAllPronunciation,
  subscribePronunciation,
  togglePronunciation,
  type PronunciationState,
} from '../lib/pronunciation';

interface PracticeQuizRunnerProps {
  title: string;
  subtitle?: string;
  workshop: PracticeWorkshopId;
  skill: PracticeSkillKey;
  levelLabel: CEFRLevel | 'ALL';
  questions: PracticeQuestion[]; // MUST be exactly 10
  variant: PracticeVariant;
  enableTimerOption?: boolean;
  onComplete: (result: {
    score: number;
    total: number;
    missedPrompts: string[];
    recommendationFr: string;
  }) => void;
  onRestart: () => void;
}

function normalizeAnswer(val: string): string {
  return val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?;:"'«»]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isQuestionAnswerCorrect(q: PracticeQuestion, userAnswer: string): boolean {
  const nUser = normalizeAnswer(userAnswer);
  if (!nUser) return false;
  if (nUser === normalizeAnswer(q.correctAnswer)) return true;
  if (q.acceptedAnswers && q.acceptedAnswers.some((a) => normalizeAnswer(a) === nUser)) {
    return true;
  }
  return false;
}

export const PracticeQuizRunner: React.FC<PracticeQuizRunnerProps> = ({
  title,
  subtitle,
  levelLabel,
  questions,
  variant,
  enableTimerOption = false,
  onComplete,
  onRestart,
}) => {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [speedMode, setSpeedMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioState, setAudioState] = useState<PronunciationState>(() => getPronunciationState());
  const savedCompletionRef = useRef(false);

  useEffect(() => {
    const unsub = subscribePronunciation(() => setAudioState(getPronunciationState()));
    return () => {
      unsub();
      stopAllPronunciation();
    };
  }, []);

  useEffect(() => {
    setIndex(0);
    setAnswers({});
    setSubmitted(false);
    setElapsedSec(0);
    savedCompletionRef.current = false;
  }, [questions]);

  useEffect(() => {
    if (!speedMode || submitted) return undefined;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [speedMode, submitted]);

  const safeQuestions = useMemo(() => questions.slice(0, 10), [questions]);
  const total = safeQuestions.length;
  const current = safeQuestions[index];

  const answeredCount = useMemo(
    () => safeQuestions.filter((q) => (answers[q.id] || '').trim().length > 0).length,
    [safeQuestions, answers],
  );

  const speakText = (id: string, textPt: string, textPtBr?: string) => {
    const text = variant === 'PT-BR' && textPtBr ? textPtBr : textPt;
    void togglePronunciation({ id, text, variant });
  };

  const renderAfterAudioBtn = (id: string, textPt?: string, textPtBr?: string, label = 'Écouter') => {
    if (!textPt) return null;
    const active = audioState.activeId === id && audioState.status === 'playing';
    return (
      <button
        type="button"
        aria-label={active ? 'Arrêter la lecture' : `${label} (${variant})`}
        title={active ? 'Arrêter' : `${label} (${variant} — voix du navigateur)`}
        onClick={() => speakText(id, textPt, textPtBr)}
        className={`inline-flex items-center justify-center ml-1.5 w-7 h-7 rounded-full border align-middle transition-colors cursor-pointer shrink-0 ${
          active
            ? 'bg-terracotta-500 border-terracotta-500 text-white'
            : 'border-stone-200 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-forest-700 dark:text-emerald-300 hover:bg-forest-50 dark:hover:bg-elevated-dark'
        }`}
      >
        {active ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
      </button>
    );
  };

  const evaluation = useMemo(() => {
    if (!submitted) return null;
    const details = safeQuestions.map((q) => {
      const userAns = answers[q.id] || '';
      const ok = isQuestionAnswerCorrect(q, userAns);
      return { question: q, userAns, ok };
    });
    const score = details.filter((d) => d.ok).length;
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;
    const missed = details.filter((d) => !d.ok);
    const recommendationFr =
      percent >= 90
        ? 'Maîtrise remarquable ! Passez au niveau supérieur ou testez le mode défi.'
        : percent >= 70
          ? 'Très bonne base. Relisez les explications ci-dessous puis tentez une nouvelle série.'
          : 'Prenez le temps de revoir les points marqués en rouge (nuances, prépositions et accords) avant de relancer la série.';
    return { details, score, percent, missed, recommendationFr };
  }, [submitted, safeQuestions, answers, total]);

  const handleValidateAll = () => {
    if (answeredCount < total) return;
    stopAllPronunciation();
    setSubmitted(true);
    if (!savedCompletionRef.current) {
      const details = safeQuestions.map((q) => ({
        q,
        ok: isQuestionAnswerCorrect(q, answers[q.id] || ''),
      }));
      const score = details.filter((d) => d.ok).length;
      const percent = total > 0 ? Math.round((score / total) * 100) : 0;
      const recommendationFr =
        percent >= 90
          ? 'Excellent niveau ! Poursuivez vers un atelier de niveau supérieur.'
          : percent >= 70
            ? 'Bonne progression : consolidez les quelques erreurs relevées.'
            : 'Révisez les explications de cette série avant de recommencer.';
      savedCompletionRef.current = true;
      onComplete({
        score,
        total,
        missedPrompts: details.filter((d) => !d.ok).map((d) => d.q.promptFr),
        recommendationFr,
      });
    }
  };

  if (total === 0) {
    return (
      <div className="rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-6 text-sm text-stone-600 dark:text-stone-300">
        Aucune question disponible pour cet atelier.
      </div>
    );
  }

  // ==================== FINAL REPORT (ONLY AFTER ALL 10 VALIDATED) ====================
  if (submitted && evaluation) {
    return (
      <div className="space-y-5">
        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
                Bilan complet de la série · {total} questions validées
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50">
                {evaluation.score} / {total} ({evaluation.percent}%)
              </h3>
              {speedMode && (
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Temps total : {elapsedSec} s
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Nouvelle série de 10 questions
            </button>
          </div>

          <div className="w-full h-2.5 rounded-full bg-stone-200 dark:bg-emerald-950 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                evaluation.percent >= 70
                  ? 'bg-emerald-600'
                  : evaluation.percent >= 50
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
              }`}
              style={{ width: `${evaluation.percent}%` }}
            />
          </div>

          <div className="rounded-xl border border-forest-200 dark:border-emerald-900/60 bg-forest-50/70 dark:bg-emerald-950/30 p-3.5 text-xs sm:text-sm text-forest-900 dark:text-emerald-100">
            <strong>Recommandation de révision :</strong> {evaluation.recommendationFr}
          </div>
        </div>

        <div className="space-y-3">
          {evaluation.details.map((d, i) => (
            <div
              key={d.question.id}
              className={`rounded-2xl border p-4 space-y-2 ${
                d.ok
                  ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-rose-200 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {d.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-50">
                    Q{i + 1}. {d.question.promptFr}
                    {d.question.promptPt && (
                      <span className="ml-1.5 font-medium text-forest-700 dark:text-emerald-300">
                        « {variant === 'PT-BR' && d.question.promptPtBr ? d.question.promptPtBr : d.question.promptPt} »
                        {renderAfterAudioBtn(`rev-${d.question.id}`, d.question.audioTextPt || d.question.promptPt, d.question.audioTextPtBr || d.question.promptPtBr)}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-stone-700 dark:text-stone-300">
                    <strong>Votre réponse :</strong> {d.userAns || '—'}
                  </p>
                  {!d.ok && (
                    <p className="text-xs text-emerald-800 dark:text-emerald-300">
                      <strong>Bonne réponse :</strong> {d.question.correctAnswer}
                    </p>
                  )}
                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed pt-0.5">
                    {d.question.explanationFr}
                  </p>
                  {d.question.ptVsBrNote && (
                    <p className="text-[11px] text-iris-700 dark:text-iris-300">
                      Variantes : {d.question.ptVsBrNote}
                    </p>
                  )}
                  {d.question.revisionHintFr && !d.ok && (
                    <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                      À revoir : {d.question.revisionHintFr}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== ACTIVE 10-QUESTION RUNNER ====================
  const currentVal = answers[current.id] || '';
  const hasOptions = Array.isArray(current.options) && current.options.length > 0;
  const hasWordChips = Array.isArray(current.wordChips) && current.wordChips.length > 0;
  const selectedTokens = currentVal ? currentVal.split(' ').filter(Boolean) : [];

  return (
    <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
            {levelLabel === 'ALL' ? 'Tous niveaux A1–C2' : `Priorité niveau ${levelLabel}`} · Correction complète après la 10ᵉ question
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-stone-900 dark:text-stone-50">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {enableTimerOption && (
            <button
              type="button"
              onClick={() => setSpeedMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border cursor-pointer ${
                speedMode
                  ? 'bg-terracotta-500 text-white border-terracotta-500'
                  : 'border-stone-200 dark:border-emerald-900/70 text-stone-600 dark:text-stone-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {speedMode ? `${elapsedSec} s` : 'Défi chrono (optionnel)'}
            </button>
          )}
          <span className="font-mono text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-forest-50 dark:bg-emerald-950/50 text-forest-800 dark:text-emerald-200 border border-forest-200 dark:border-emerald-900/60">
            Q {index + 1} / {total}
          </span>
        </div>
      </div>

      {/* Progress dots for all 10 questions */}
      <div className="grid grid-cols-10 gap-1.5" role="navigation" aria-label="Progression des 10 questions">
        {safeQuestions.map((q, i) => {
          const isCurrent = i === index;
          const isAnswered = (answers[q.id] || '').trim().length > 0;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Aller à la question ${i + 1}`}
              className={`h-2.5 rounded-full transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-terracotta-500'
                  : isAnswered
                    ? 'bg-forest-600 dark:bg-emerald-500'
                    : 'bg-stone-200 dark:bg-emerald-950'
              }`}
            />
          );
        })}
      </div>

      {/* Passage if present */}
      {(current.passagePt || current.passageFr) && (
        <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/70 dark:bg-canvas-dark/50 p-3.5 text-sm text-stone-800 dark:text-stone-100 leading-relaxed">
          {current.passagePt && (
            <p className="font-medium">
              « {variant === 'PT-BR' && current.passagePtBr ? current.passagePtBr : current.passagePt} »
              {renderAfterAudioBtn(`psg-${current.id}`, current.passagePt, current.passagePtBr, 'Écouter le passage')}
            </p>
          )}
          {current.passageFr && <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">{current.passageFr}</p>}
        </div>
      )}

      {/* Question Prompt */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-iris-50 dark:bg-iris-950/40 text-iris-700 dark:text-iris-300 border border-iris-200 dark:border-iris-800/60">
            {current.level}
          </span>
          {current.kind === 'dictation' && (
            <span className="text-[11px] font-medium text-terracotta-700 dark:text-terracotta-300">
              Dictée audio ({variant} — voix du navigateur)
            </span>
          )}
        </div>

        <p className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-50 leading-snug">
          {current.promptFr}
        </p>

        {/* Inline Portuguese prompt or dictation player */}
        {(current.promptPt || current.audioTextPt) && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/40 px-3.5 py-2.5">
            {current.kind !== 'dictation' && current.promptPt && (
              <span className="text-sm font-medium text-forest-800 dark:text-emerald-200">
                {variant === 'PT-BR' && current.promptPtBr ? current.promptPtBr : current.promptPt}
              </span>
            )}
            {current.kind === 'dictation' && (
              <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
                Cliquez pour écouter ou réécouter la phrase :
              </span>
            )}
            {renderAfterAudioBtn(
              `q-audio-${current.id}`,
              current.audioTextPt || current.promptPt,
              current.audioTextPtBr || current.promptPtBr,
              current.kind === 'dictation' ? 'Écouter la dictée' : 'Écouter',
            )}
          </div>
        )}
      </div>

      {/* Answer Input */}
      {hasOptions ? (
        <div className="grid grid-cols-1 gap-2.5">
          {current.options!.map((opt) => {
            const selected = currentVal === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setAnswers((prev) => ({ ...prev, [current.id]: opt }))}
                className={`text-left px-4 py-3 rounded-xl border text-sm transition-colors cursor-pointer ${
                  selected
                    ? 'border-terracotta-500 bg-terracotta-50 dark:bg-terracotta-950/35 text-terracotta-900 dark:text-terracotta-100 font-semibold'
                    : 'border-stone-200 dark:border-emerald-950/70 bg-canvas-light/50 dark:bg-canvas-dark/40 text-stone-800 dark:text-stone-100 hover:bg-forest-50/70 dark:hover:bg-elevated-dark'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      ) : hasWordChips ? (
        <div className="space-y-3">
          <div className="min-h-[48px] rounded-xl border border-dashed border-stone-300 dark:border-emerald-800 bg-canvas-light/50 dark:bg-canvas-dark/40 px-3 py-2 flex flex-wrap gap-2 items-center">
            {selectedTokens.length === 0 ? (
              <span className="text-xs text-stone-400">Cliquez sur les mots ci-dessous dans l’ordre…</span>
            ) : (
              selectedTokens.map((tok, tIdx) => (
                <button
                  key={`${tok}-${tIdx}`}
                  type="button"
                  onClick={() => {
                    const copy = [...selectedTokens];
                    copy.splice(tIdx, 1);
                    setAnswers((prev) => ({ ...prev, [current.id]: copy.join(' ') }));
                  }}
                  className="px-2.5 py-1 text-sm font-medium rounded-lg bg-forest-600 text-white cursor-pointer"
                >
                  {tok} ×
                </button>
              ))
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {current.wordChips!.map((chip, cIdx) => {
              const usedCount = selectedTokens.filter((t) => t === chip).length;
              const chipTotal = current.wordChips!.filter((t) => t === chip).length;
              const disabled = usedCount >= chipTotal;
              return (
                <button
                  key={`${chip}-${cIdx}`}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      [current.id]: [...selectedTokens, chip].join(' '),
                    }))
                  }
                  className="px-3 py-1.5 text-sm font-medium rounded-lg border border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-100 disabled:opacity-35 cursor-pointer"
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <input
          type="text"
          value={currentVal}
          onChange={(e) => setAnswers((prev) => ({ ...prev, [current.id]: e.target.value }))}
          placeholder="Saisissez votre réponse en portugais…"
          className="w-full px-4 py-3 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
        />
      )}

      {(audioState.notice || audioState.error) && (
        <p className="text-[11px] text-amber-800 dark:text-amber-300">
          {audioState.error || audioState.notice}
        </p>
      )}

      {/* Navigation & Deferred Validation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100 dark:border-emerald-950/60">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-900/70 text-stone-700 dark:text-stone-200 disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Précédente
        </button>

        <span className="text-xs text-stone-500 dark:text-stone-400">
          {answeredCount} / {total} réponses renseignées
        </span>

        {index < total - 1 ? (
          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-forest-600 hover:bg-forest-700 text-white cursor-pointer"
          >
            Suivante
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={answeredCount < total}
            onClick={handleValidateAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white disabled:opacity-45 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Valider les {total} réponses
          </button>
        )}
      </div>
    </div>
  );
};
