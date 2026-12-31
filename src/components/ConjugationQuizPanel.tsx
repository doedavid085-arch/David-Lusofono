import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { CEFR_LEVELS, type CEFRLevel } from '../types';
import type {
  ConjugationQuestion,
  ConjugationSeriesEvaluation,
  VariantDisplayMode,
  VerbCategoryType,
  VerbEntry,
} from '../types/conjugation';
import {
  CONJUGATION_SERIES_SIZE,
  evaluateConjugationSeries,
  EXERCISE_FORMAT_LABELS,
  generateConjugationSeries,
  isQuestionAnswered,
  type ConjugationAnswersMap,
} from '../lib/conjugationExercises';
import { VERB_CATEGORY_LABELS } from '../lib/conjugationEngine';

interface ConjugationQuizPanelProps {
  verbs: VerbEntry[];
  variantMode: VariantDisplayMode;
  focusVerb?: VerbEntry | null;
  onClearFocusVerb?: () => void;
  onOpenVerb?: (verbId: string) => void;
}

export const ConjugationQuizPanel: React.FC<ConjugationQuizPanelProps> = ({
  verbs,
  variantMode,
  focusVerb = null,
  onClearFocusVerb,
  onOpenVerb,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel | 'ALL'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<VerbCategoryType | 'ALL'>('ALL');
  const [quizVariant, setQuizVariant] = useState<'PT-PT' | 'PT-BR'>(
    variantMode === 'PT-BR' ? 'PT-BR' : 'PT-PT',
  );
  const [seriesSeed, setSeriesSeed] = useState<string>(() => `s-${Date.now()}`);
  const [answers, setAnswers] = useState<ConjugationAnswersMap>({});
  const [evaluation, setEvaluation] = useState<ConjugationSeriesEvaluation | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);

  const questions: ConjugationQuestion[] = useMemo(() => {
    return generateConjugationSeries({
      verbs,
      level: selectedLevel,
      variant: quizVariant,
      category: selectedCategory,
      focusVerbId: focusVerb?.id || null,
      seed: `${seriesSeed}|${focusVerb?.id || 'all'}|${selectedLevel}|${selectedCategory}|${quizVariant}`,
    });
  }, [verbs, selectedLevel, selectedCategory, quizVariant, focusVerb, seriesSeed]);

  const answeredCount = useMemo(
    () => questions.filter((q) => isQuestionAnswered(q, answers)).length,
    [questions, answers],
  );
  const allAnswered = questions.length === CONJUGATION_SERIES_SIZE && answeredCount === questions.length;

  const startNewSeries = () => {
    setSeriesSeed(`s-${Date.now()}`);
    setAnswers({});
    setEvaluation(null);
    setCurrentIdx(0);
  };

  const handleValidateAll = () => {
    if (!allAnswered) return;
    setEvaluation(evaluateConjugationSeries(questions, answers));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setTextAnswer = (qId: string, val: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  };

  const setMatchAnswer = (qId: string, pairId: string, rightVal: string) => {
    setAnswers((prev) => {
      const existing =
        prev[qId] && typeof prev[qId] === 'object' && !Array.isArray(prev[qId])
          ? (prev[qId] as Record<string, string>)
          : {};
      return { ...prev, [qId]: { ...existing, [pairId]: rightVal } };
    });
  };

  const toggleOrderToken = (q: ConjugationQuestion, tokenIdx: number) => {
    const tokens = q.tokens || [];
    const tokenKey = `${tokenIdx}::${tokens[tokenIdx]}`;
    setAnswers((prev) => {
      const rawArr = Array.isArray(prev[q.id]) ? (prev[q.id] as string[]) : [];
      // Store canonical plain words for evaluation, tracking selections via separate key
      const trackKey = `__idx_${q.id}`;
      const selectedIndices = Array.isArray(prev[trackKey]) ? (prev[trackKey] as string[]) : [];
      let nextIndices: string[];
      if (selectedIndices.includes(tokenKey)) {
        nextIndices = selectedIndices.filter((k) => k !== tokenKey);
      } else {
        nextIndices = [...selectedIndices, tokenKey];
      }
      const nextWords = nextIndices.map((k) => k.split('::').slice(1).join('::'));
      return { ...prev, [trackKey]: nextIndices, [q.id]: nextWords };
    });
    void rawNoop(rawArrSafe(rawIdxCheck(q.id)));
  };

  function rawIdxCheck(x: string) { return x; }
  function rawArrSafe(x: string) { return x; }
  function rawNoop(_x: string) { /* no-op */ }

  const activeQuestion = questions[currentIdx];

  // After validation — show full results & corrections
  if (evaluation) {
    return (
      <div className="space-y-6">
        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-forest-50 dark:bg-elevated-dark border border-forest-200 dark:border-emerald-900/60 flex items-center justify-center shrink-0">
                <Trophy className="w-7 h-7 text-forest-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
                  Série terminée ({CONJUGATION_SERIES_SIZE} questions) · {quizVariant}
                </p>
                <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
                  {evaluation.correctCount} / {evaluation.total}{' '}
                  <span className="font-mono text-xl text-terracotta-600 dark:text-terracotta-400">
                    ({evaluation.percent}%)
                  </span>
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={startNewSeries}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Nouvelle série de 10
            </button>
          </div>

          {evaluation.reviewPoints.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-1.5">
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Points à revoir :
              </p>
              <p className="text-xs sm:text-sm text-amber-900/90 dark:text-amber-100/90">
                {evaluation.reviewPoints.join(' · ')}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {questions.map((q, idx) => {
            const outcome = evaluation.outcomes[idx];
            return (
              <div
                key={q.id}
                className={`dl-card rounded-2xl border p-4 sm:p-5 space-y-2 ${
                  outcome.isCorrect
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] text-stone-500 dark:text-stone-400">
                      Question {idx + 1}/{CONJUGATION_SERIES_SIZE} · {EXERCISE_FORMAT_LABELS[q.format]}
                    </p>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                      {q.prompt}
                    </p>
                  </div>
                  {outcome.isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                </div>

                <div className="text-xs sm:text-sm space-y-1 pt-1">
                  <p className={outcome.isCorrect ? 'text-emerald-800 dark:text-emerald-200' : 'text-rose-800 dark:text-rose-200'}>
                    Votre réponse : <strong>{outcome.userAnswerSummary}</strong>
                  </p>
                  {!outcome.isCorrect && (
                    <p className="text-stone-800 dark:text-stone-200">
                      Bonne réponse : <strong>{outcome.correctAnswerSummary}</strong>
                    </p>
                  )}
                  <p className="text-stone-600 dark:text-stone-400">{q.explanation}</p>
                </div>

                {onOpenVerb && (
                  <button
                    type="button"
                    onClick={() => onOpenVerb(q.verbId)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-forest-700 dark:text-emerald-400 hover:underline cursor-pointer pt-1"
                  >
                    Revoir la fiche de « {q.verbInfinitive} »
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Configuration Bar */}
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-terracotta-500" />
              Entraînement — Série de 10 questions
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Les résultats et corrections s’affichent uniquement après validation des 10 réponses.
            </p>
          </div>
          <button
            type="button"
            onClick={startNewSeries}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-950/70 text-stone-700 dark:text-stone-200 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Regénérer
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {focusVerb ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-terracotta-50 dark:bg-terracotta-950/40 border border-terracotta-200 dark:border-terracotta-800 text-xs font-medium text-terracotta-800 dark:text-terracotta-200">
              Ciblé sur : <strong>{focusVerb.infinitive}</strong>
              {onClearFocusVerb && (
                <button
                  type="button"
                  onClick={onClearFocusVerb}
                  className="underline cursor-pointer"
                >
                  Tous les verbes
                </button>
              )}
            </div>
          ) : (
            <>
              <select
                aria-label="Niveau CECRL"
                value={selectedLevel}
                onChange={(e) => {
                  setSelectedLevel(e.target.value as CEFRLevel | 'ALL');
                  setAnswers({});
                  setCurrentIdx(0);
                }}
                className="px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
              >
                <option value="ALL">Tous niveaux (A1–C2)</option>
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    Niveau {lvl}
                  </option>
                ))}
              </select>

              <select
                aria-label="Type de verbe"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value as VerbCategoryType | 'ALL');
                  setAnswers({});
                  setCurrentIdx(0);
                }}
                className="px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
              >
                <option value="ALL">Tous types de verbes</option>
                {(Object.keys(VERB_CATEGORY_LABELS) as VerbCategoryType[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {VERB_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </>
          )}

          <div className="inline-flex items-center p-1 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark">
            {(['PT-PT', 'PT-BR'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setQuizVariant(v);
                  setAnswers({});
                  setCurrentIdx(0);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg cursor-pointer ${
                  quizVariant === v ? 'bg-forest-600 text-white' : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* Question Navigation Strip 1..10 */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-100 dark:border-emerald-950/60">
          {questions.map((q, idx) => {
            const done = isQuestionAnswered(q, answers);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                aria-label={`Question ${idx + 1}${done ? ' (répondue)' : ''}`}
                className={`w-9 h-9 rounded-xl text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                  currentIdx === idx
                    ? 'bg-forest-600 text-white border-forest-600'
                    : done
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                      : 'bg-canvas-light dark:bg-canvas-dark text-stone-600 dark:text-stone-300 border-stone-200 dark:border-emerald-950/70 hover:border-forest-400'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
          <span className="ml-auto font-mono text-xs text-stone-500 dark:text-stone-400">
            {answeredCount} / {CONJUGATION_SERIES_SIZE} répondues
          </span>
        </div>
      </div>

      {/* Active Question Card */}
      {activeQuestion && (
        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-7 space-y-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300">
                Question {currentIdx + 1} / {CONJUGATION_SERIES_SIZE}
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-iris-50 dark:bg-iris-950/40 text-iris-700 dark:text-iris-300">
                {EXERCISE_FORMAT_LABELS[activeQuestion.format]}
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300">
                {activeQuestion.level}
              </span>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400 pt-1">
              {activeQuestion.instruction}
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-stone-900 dark:text-stone-50 pt-1">
              {activeQuestion.prompt}
            </h3>
            {activeQuestion.contextHint && (
              <p className="text-xs text-stone-500 dark:text-stone-400 italic">
                Indice : {activeQuestion.contextHint}
              </p>
            )}
          </div>

          {activeQuestion.erroneousSentence && (
            <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/50 px-4 py-3 font-mono text-sm text-rose-900 dark:text-rose-200">
              {activeQuestion.erroneousSentence}
            </div>
          )}

          {/* Options (MCQ) */}
          {activeQuestion.options && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeQuestion.options.map((opt) => {
                const selected = answers[activeQuestion.id] === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setTextAnswer(activeQuestion.id, opt)}
                    className={`text-left px-4 py-3 min-h-[46px] rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-forest-600 bg-forest-600 text-white'
                        : 'border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100 hover:border-forest-400'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {/* Direct typed answer (conjugate_form / correct_error) */}
          {!activeQuestion.options &&
            !activeQuestion.pairs &&
            !activeQuestion.tokens && (
              <input
                type="text"
                value={typeof answers[activeQuestion.id] === 'string' ? (answers[activeQuestion.id] as string) : ''}
                onChange={(e) => setTextAnswer(activeQuestion.id, e.target.value)}
                placeholder="Saisissez votre réponse ici…"
                className="w-full px-4 py-3 min-h-[46px] rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-forest-500/40"
              />
            )}

          {/* Match pronouns & forms */}
          {activeQuestion.pairs && (
            <div className="space-y-2.5">
              {activeQuestion.pairs.map((pair) => {
                const currentMap = (
                  answers[activeQuestion.id] &&
                  typeof answers[activeQuestion.id] === 'object' &&
                  !Array.isArray(answers[activeQuestion.id])
                    ? answers[activeQuestion.id]
                    : {}
                ) as Record<string, string>;
                const allRightOptions = activeQuestion.pairs!.map((p) => p.right).sort((a, b) => a.localeCompare(b));
                return (
                  <div
                    key={pair.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/50 px-4 py-2.5"
                  >
                    <span className="text-sm font-semibold text-stone-800 dark:text-stone-100">
                      {pair.left}
                    </span>
                    <select
                      aria-label={`Associer ${pair.left}`}
                      value={currentMap[pair.id] || ''}
                      onChange={(e) => setMatchAnswer(activeQuestion.id, pair.id, e.target.value)}
                      className="px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-stone-900 dark:text-stone-100"
                    >
                      <option value="">Choisir une forme…</option>
                      {allRightOptions.map((rOpt) => (
                        <option key={rOpt} value={rOpt}>
                          {rOpt}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          )}

          {/* Order sentence */}
          {activeQuestion.tokens && (
            <div className="space-y-3">
              <div className="min-h-[54px] rounded-xl border-2 border-dashed border-stone-300 dark:border-emerald-900/70 bg-canvas-light/60 dark:bg-canvas-dark/40 p-3 flex flex-wrap gap-2 items-center">
                {Array.isArray(answers[`__idx_${activeQuestion.id}`]) &&
                (answers[`__idx_${activeQuestion.id}`] as string[]).length > 0 ? (
                  (answers[`__idx_${activeQuestion.id}`] as string[]).map((key) => {
                    const idxNum = Number(key.split('::')[0]);
                    const word = key.split('::').slice(1).join('::');
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleOrderToken(activeQuestion, idxNum)}
                        className="px-3 py-1.5 text-sm font-medium rounded-lg bg-forest-600 text-white cursor-pointer"
                      >
                        {word}
                      </button>
                    );
                  })
                ) : (
                  <span className="text-xs text-stone-400">
                    Cliquez sur les mots ci-dessous dans le bon ordre…
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {activeQuestion.tokens.map((tok, tIdx) => {
                  const tokenKey = `${tIdx}::${tok}`;
                  const selected =
                    Array.isArray(answers[`__idx_${activeQuestion.id}`]) &&
                    (answers[`__idx_${activeQuestion.id}`] as string[]).includes(tokenKey);
                  return (
                    <button
                      key={tokenKey}
                      type="button"
                      disabled={selected}
                      onClick={() => toggleOrderToken(activeQuestion, tIdx)}
                      className={`px-3 py-1.5 text-sm font-medium rounded-lg border transition-colors ${
                        selected
                          ? 'opacity-35 border-stone-200 dark:border-emerald-950/60 cursor-default'
                          : 'border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-elevated-dark text-stone-800 dark:text-stone-100 hover:border-forest-500 cursor-pointer'
                      }`}
                    >
                      {tok}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-100 dark:border-emerald-950/60">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 min-h-[40px] text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-950/70 text-stone-700 dark:text-stone-200 disabled:opacity-40 cursor-pointer"
            >
              Précédente
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer"
              >
                Suivante
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!allAnswered}
                onClick={handleValidateAll}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-4 h-4" />
                Valider les 10 questions ({answeredCount}/10)
              </button>
            )}
          </div>
        </div>
      )}

      {/* Always-accessible final validate button once all 10 answered */}
      {allAnswered && currentIdx < questions.length - 1 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleValidateAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Valider la série (10/10 répondues)
          </button>
        </div>
      )}
    </div>
  );
};
