import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Flame,
  Calendar,
  BarChart2,
  Film,
  History,
  RotateCcw,
} from 'lucide-react';
import {
  CHALLENGE_CATEGORY_LABELS,
  type ChallengeAttempt,
  type DailyChallenge,
  type Poll,
  type PollVote,
  type UserProfile,
  type VariantChoice,
} from '../types';
import { castPollVote, submitChallengeAttempt } from '../lib/communityData';
import { formatDateKey, normalizeAnswer } from '../lib/videoUtils';
import { stopAllPronunciation } from '../lib/pronunciation';
import { VideoPlayer } from './VideoPlayer';
import { AudioPronounceButton } from './AudioPronounceButton';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface ChallengesViewProps {
  profile: UserProfile | null;
  challenges: DailyChallenge[];
  attempts: ChallengeAttempt[];
  isAuthenticated: boolean;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onRefresh: () => Promise<void>;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  profile,
  challenges,
  attempts,
  isAuthenticated,
  onOpenAuth,
  onRefresh,
}) => {
  const today = formatDateKey();
  const [selectedChallengeId, setSelectedChallengeId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [validationWarning, setValidationWarning] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [audioVariant, setAudioVariant] = useState<VariantChoice>(
    profile?.preferredVariant || 'PT-PT',
  );

  const publishedChallenges = useMemo(
    () =>
      challenges
        .filter((c) => c.published && c.dateKey <= today)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [challenges, today],
  );

  const activeChallenge = useMemo(() => {
    if (selectedChallengeId) {
      const found = publishedChallenges.find((c) => c.id === selectedChallengeId);
      if (found) return found;
    }
    return publishedChallenges[0] || null;
  }, [publishedChallenges, selectedChallengeId]);

  React.useEffect(() => {
    if (!activeChallenge) return;
    if (activeChallenge.variant === 'PT-PT' || activeChallenge.variant === 'PT-BR') {
      setAudioVariant(activeChallenge.variant);
    } else if (profile?.preferredVariant) {
      setAudioVariant(profile.preferredVariant);
    }
    return () => {
      stopAllPronunciation();
    };
  }, [activeChallenge?.id, activeChallenge?.variant, profile?.preferredVariant]);

  const pastChallenges = useMemo(
    () => publishedChallenges.filter((c) => c.id !== activeChallenge?.id),
    [publishedChallenges, activeChallenge],
  );

  const alreadyAttempted = useMemo(() => {
    if (!activeChallenge) return null;
    return attempts.find((a) => a.dateKey === activeChallenge.dateKey) || null;
  }, [attempts, activeChallenge]);

  const answeredCount = useMemo(() => {
    if (!activeChallenge) return 0;
    return activeChallenge.questions.filter((q) => (answers[q.id] || '').trim().length > 0).length;
  }, [activeChallenge, answers]);

  const totalQuestions = activeChallenge?.questions.length || 0;
  const allAnswered = totalQuestions > 0 && answeredCount === totalQuestions;

  const finalScore = useMemo(() => {
    if (!activeChallenge || !submitted) return null;
    let correct = 0;
    for (const q of activeChallenge.questions) {
      if (normalizeAnswer(answers[q.id] || '') === normalizeAnswer(q.correctAnswer)) {
        correct += 1;
      }
    }
    const percent = Math.round((correct / activeChallenge.questions.length) * 100);
    return { correct, total: activeChallenge.questions.length, percent };
  }, [activeChallenge, submitted, answers]);

  const switchChallenge = (id: string) => {
    setSelectedChallengeId(id);
    setAnswers({});
    setSubmitted(false);
    setValidationWarning('');
    setSaveError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToQuestion = (qId: string) => {
    const el = document.getElementById(`challenge-q-${qId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const evaluate = async () => {
    if (!activeChallenge) return;
    if (!allAnswered) {
      setValidationWarning(
        `Veuillez répondre aux ${totalQuestions} questions avant la validation finale (${answeredCount}/${totalQuestions} répondues).`,
      );
      return;
    }
    setValidationWarning('');
    setSubmitted(true);
    setSaveError('');

    let correct = 0;
    for (const q of activeChallenge.questions) {
      if (normalizeAnswer(answers[q.id] || '') === normalizeAnswer(q.correctAnswer)) {
        correct += 1;
      }
    }
    const percent = Math.round((correct / activeChallenge.questions.length) * 100);

    if (profile) {
      setSaving(true);
      try {
        await submitChallengeAttempt({
          profile,
          challenge: activeChallenge,
          scorePercent: percent,
          correctCount: correct,
          totalQuestions: activeChallenge.questions.length,
        });
        await onRefresh();
      } catch {
        setSaveError('Impossible d’enregistrer votre résultat dans Firestore pour le moment.');
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="max-w-4xl space-y-7 dl-fade-up">
      {/* Header with Streak Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-iris-600 dark:text-iris-400 mb-1">
            Gratuit &amp; ouvert à tous les apprenants inscrits
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50 tracking-tight">
            Défi du jour
          </h1>
        </div>
        <div className="dl-card flex items-center gap-6 border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-terracotta-50 dark:bg-terracotta-500/15 flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4 text-terracotta-600 dark:text-terracotta-400" />
            </div>
            <div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">Série actuelle</p>
              <p className="font-mono text-base font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {profile?.streakCurrent || 0} j
              </p>
            </div>
          </div>
          <div className="h-8 w-px bg-stone-200 dark:bg-emerald-950/70" />
          <div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">Record</p>
            <p className="font-mono text-base font-semibold tabular-nums text-forest-700 dark:text-emerald-400">
              {profile?.streakBest || 0} j
            </p>
          </div>
        </div>
      </div>

      {!activeChallenge ? (
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-10 text-center space-y-2">
          <Calendar className="w-7 h-7 text-stone-400 mx-auto" />
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
            Aucun défi quotidien publié pour le moment.
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Revenez bientôt : l’administrateur peut publier un nouveau défi de 10 questions depuis le Studio.
          </p>
        </div>
      ) : (
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-mono text-forest-700 dark:text-emerald-400">
                {activeChallenge.dateKey} · {CHALLENGE_CATEGORY_LABELS[activeChallenge.category]} ·{' '}
                Niveau {activeChallenge.level} · {totalQuestions} questions
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50 leading-tight">
                {activeChallenge.title}
              </h2>
              {activeChallenge.description && (
                <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  {activeChallenge.description}
                </p>
              )}
              {alreadyAttempted && !submitted && (
                <p className="text-xs text-forest-700 dark:text-emerald-400 pt-1">
                  Participation déjà enregistrée : {alreadyAttempted.correctCount}/{alreadyAttempted.totalQuestions} ({alreadyAttempted.scorePercent}%). Vous pouvez refaire ce défi pour réviser.
                </p>
              )}
            </div>

            <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
              <div
                className="inline-flex items-center gap-1 p-1 bg-stone-100 dark:bg-elevated-dark border border-stone-200 dark:border-emerald-950/70 rounded-xl"
                role="group"
                aria-label="Variante de prononciation du défi"
              >
                {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAudioVariant(v)}
                    aria-pressed={audioVariant === v}
                    className={`px-3 py-1.5 min-h-[36px] text-[11px] font-mono font-medium rounded-lg transition-colors cursor-pointer ${
                      audioVariant === v
                        ? 'bg-forest-600 text-white shadow-xs'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {!submitted && (
                <div className="text-right">
                  <p className="font-mono text-xs font-semibold tabular-nums text-stone-700 dark:text-stone-300">
                    {answeredCount}/{totalQuestions} répondues
                  </p>
                  <div className="w-28 h-2 bg-stone-200 dark:bg-elevated-dark rounded-full overflow-hidden mt-1.5 ml-auto">
                    <div
                      className="h-full bg-forest-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
                      style={{
                        width: `${totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Numbered 1-to-N Progress & Quick-Jump Strip */}
          {totalQuestions > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-200 dark:border-emerald-950/70">
              {activeChallenge.questions.map((q, idx) => {
                const answered = (answers[q.id] || '').trim().length > 0;
                const isRight =
                  submitted &&
                  normalizeAnswer(answers[q.id] || '') === normalizeAnswer(q.correctAnswer);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => scrollToQuestion(q.id)}
                    aria-label={`Aller à la question ${idx + 1}`}
                    className={`min-w-[36px] h-9 rounded-lg font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      submitted
                        ? isRight
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                        : answered
                          ? 'bg-forest-600 text-white'
                          : 'bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-emerald-950/70 hover:border-forest-600/50'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          )}

          {/* Challenge overall video */}
          {activeChallenge.videoUrl && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-forest-700 dark:text-emerald-400 flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5" />
                Vidéo du défi
              </p>
              <VideoPlayer
                url={activeChallenge.videoUrl}
                title={activeChallenge.title}
                thumbnailUrl={activeChallenge.videoThumbnailUrl}
              />
              {activeChallenge.videoExplanation && (
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  {activeChallenge.videoExplanation}
                </p>
              )}
            </div>
          )}

          {/* Final Result Summary (strictly hidden until all questions answered & validated) */}
          {submitted && finalScore && (
            <div className="p-5 sm:p-6 rounded-2xl bg-forest-700 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-emerald-200">
                  Résultat définitif
                </p>
                <p className="font-display text-3xl sm:text-4xl font-semibold tabular-nums mt-0.5">
                  {finalScore.correct}/{finalScore.total}{' '}
                  <span className="text-lg font-mono text-emerald-200">
                    ({finalScore.percent}%)
                  </span>
                </p>
                {isAuthenticated && !saveError && (
                  <p className="text-xs text-emerald-100/90 mt-1.5">
                    {saving ? 'Enregistrement en cours…' : 'Score et série enregistrés dans Firestore.'}
                  </p>
                )}
                {saveError && <p className="text-xs text-rose-200 mt-1.5">{saveError}</p>}
              </div>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                  setValidationWarning('');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-forest-800 bg-white hover:bg-stone-100 rounded-xl cursor-pointer self-start sm:self-auto transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Recommencer pour réviser
              </button>
            </div>
          )}

          {/* Questions */}
          <div className="space-y-4">
            {activeChallenge.questions.map((q, idx) => {
              const val = answers[q.id] || '';
              const isRight =
                submitted && normalizeAnswer(val) === normalizeAnswer(q.correctAnswer);
              return (
                <div
                  key={q.id}
                  id={`challenge-q-${q.id}`}
                  className="p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/70 dark:bg-canvas-dark/60 space-y-3.5"
                >
                  <p className="text-sm sm:text-base font-medium text-stone-900 dark:text-stone-50 leading-snug">
                    <span className="font-mono text-xs font-semibold text-terracotta-600 dark:text-terracotta-400 mr-2">
                      {idx + 1}/{totalQuestions}
                    </span>
                    {q.prompt}
                  </p>

                  {(q.audioText || q.audioUrl || q.audioUrlPtPt || q.audioUrlPtBr) && (
                    <div>
                      <AudioPronounceButton
                        text={q.audioText || ''}
                        variant={audioVariant}
                        sources={{
                          audioUrl: q.audioUrl,
                          audioUrlPtPt: q.audioUrlPtPt,
                          audioUrlPtBr: q.audioUrlPtBr,
                        }}
                        size="sm"
                        label="Écouter l’extrait"
                        showVariantLabel
                      />
                    </div>
                  )}

                  {q.type === 'qcm' && q.options && q.options.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = val === opt;
                        const isCorrectOpt =
                          submitted && normalizeAnswer(opt) === normalizeAnswer(q.correctAnswer);
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={submitted}
                            onClick={() => {
                              setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                              setValidationWarning('');
                            }}
                            className={`text-left px-3.5 py-3 min-h-[48px] text-sm rounded-xl border transition-all flex items-center gap-3 cursor-pointer disabled:cursor-default ${
                              submitted
                                ? isCorrectOpt
                                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-100 font-medium'
                                  : isSelected
                                    ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/35 text-rose-900 dark:text-rose-100'
                                    : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-500 dark:text-stone-400'
                                : isSelected
                                  ? 'border-forest-600 bg-forest-50 dark:bg-elevated-dark text-forest-800 dark:text-emerald-200 font-medium shadow-xs'
                                  : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-100 hover:border-forest-600/50'
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-lg font-mono text-xs font-semibold flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-forest-600 text-white'
                                  : 'bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300'
                              }`}
                            >
                              {LETTERS[optIdx] || optIdx + 1}
                            </span>
                            <span className="leading-snug">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      disabled={submitted}
                      value={val}
                      onChange={(e) => {
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                        setValidationWarning('');
                      }}
                      placeholder="Votre réponse..."
                      className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-950/70 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  )}

                  {/* Per-question explanation & video ONLY revealed after final validation */}
                  {submitted && (
                    <div
                      className={`text-xs sm:text-sm p-4 rounded-xl border space-y-2.5 ${
                        isRight
                          ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100'
                          : 'border-rose-200 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          {isRight ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                          )}
                          <div>
                            <p className="font-semibold">
                              {isRight ? 'Correct' : `Réponse attendue : ${q.correctAnswer}`}
                            </p>
                            {q.explanation && <p className="mt-0.5 opacity-90 leading-relaxed">{q.explanation}</p>}
                          </div>
                        </div>
                        {q.correctAnswer && (
                          <AudioPronounceButton
                            text={q.correctAnswer}
                            variant={audioVariant}
                            sources={{
                              audioUrl: q.audioUrl,
                              audioUrlPtPt: q.audioUrlPtPt,
                              audioUrlPtBr: q.audioUrlPtBr,
                            }}
                            size="sm"
                            showVariantLabel
                          />
                        )}
                      </div>
                      {q.videoUrl && (
                        <div className="pt-2.5 border-t border-current/15 space-y-1.5">
                          <p className="text-xs font-semibold flex items-center gap-1.5">
                            <Film className="w-3.5 h-3.5" />
                            Explication vidéo
                          </p>
                          {q.videoExplanation && (
                            <p className="text-xs opacity-90">{q.videoExplanation}</p>
                          )}
                          <VideoPlayer
                            url={q.videoUrl}
                            title={`Correction question ${idx + 1}`}
                            thumbnailUrl={q.videoThumbnailUrl}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!submitted && (
            <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-emerald-950/70">
              {validationWarning && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{validationWarning}</p>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {!isAuthenticated ? (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="text-forest-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                    >
                      Inscrivez-vous ou connectez-vous
                    </button>{' '}
                    pour enregistrer votre note sur 10 et votre série.
                  </p>
                ) : (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Les résultats s’afficheront après validation des {totalQuestions} réponses.
                  </p>
                )}
                <button
                  type="button"
                  disabled={saving || !allAnswered}
                  onClick={evaluate}
                  className="px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors sm:ml-auto whitespace-nowrap"
                >
                  {saving
                    ? 'Enregistrement...'
                    : `Valider mes ${totalQuestions} réponses`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Past challenges archive for revision */}
      {pastChallenges.length > 0 && (
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Revoir les anciens défis
            </h3>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
            {pastChallenges.map((ch) => {
              const pastAttempt = attempts.find((a) => a.dateKey === ch.dateKey);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => switchChallenge(ch.id)}
                  className="w-full py-3.5 min-h-[48px] flex items-center justify-between gap-4 text-left hover:text-forest-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                      {ch.title}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 font-mono mt-0.5">
                      {ch.dateKey} · {ch.level} · {ch.questions.length} q.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-forest-700 dark:text-emerald-400 shrink-0 tabular-nums">
                    {pastAttempt
                      ? `${pastAttempt.correctCount}/${pastAttempt.totalQuestions} (${pastAttempt.scorePercent}%)`
                      : 'Ouvrir'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Participation History */}
      {attempts.length > 0 && (
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
            Mon historique de participation
          </h3>
          <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
            {attempts.map((a) => (
              <div key={a.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-stone-900 dark:text-stone-100 truncate">
                    {a.challengeTitle || `Défi du ${a.dateKey}`}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 font-mono">
                    {a.dateKey}
                  </p>
                </div>
                <span className="font-mono font-semibold text-forest-700 dark:text-emerald-400 tabular-nums shrink-0">
                  {a.correctCount}/{a.totalQuestions} · {a.scorePercent}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface PollsViewProps {
  userId: string | null;
  polls: Poll[];
  votes: PollVote[];
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onRefresh: () => Promise<void>;
}

export const PollsView: React.FC<PollsViewProps> = ({
  userId,
  polls,
  votes,
  onOpenAuth,
  onRefresh,
}) => {
  const today = formatDateKey();
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [votingId, setVotingId] = useState<string | null>(null);

  const visiblePolls = polls.filter((p) => p.published);

  const toggleOption = (poll: Poll, optId: string) => {
    setSelected((prev) => {
      const curr = prev[poll.id] || [];
      if (!poll.allowMultiple) return { ...prev, [poll.id]: [optId] };
      return {
        ...prev,
        [poll.id]: curr.includes(optId) ? curr.filter((id) => id !== optId) : [...curr, optId],
      };
    });
  };

  const handleVote = async (poll: Poll) => {
    if (!userId) {
      onOpenAuth('login');
      return;
    }
    const choice = selected[poll.id] || [];
    if (choice.length === 0) return;
    setVotingId(poll.id);
    try {
      await castPollVote({ poll, userId, optionIds: choice });
      await onRefresh();
    } finally {
      setVotingId(null);
    }
  };

  return (
    <div className="max-w-4xl space-y-6 dl-fade-up">
      <div>
        <p className="text-xs font-medium text-iris-600 dark:text-iris-400 mb-1">
          Votre avis compte
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50 tracking-tight">
          Sondages
        </h1>
      </div>

      {visiblePolls.length === 0 ? (
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-10 text-center space-y-2">
          <BarChart2 className="w-7 h-7 text-stone-400 mx-auto" />
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
            Aucun sondage actif pour le moment.
          </p>
        </div>
      ) : (
        visiblePolls.map((poll) => {
          const pVotes = votes.filter((v) => v.pollId === poll.id);
          const myVote = userId ? pVotes.find((v) => v.userId === userId) : null;
          const isOpen = today >= poll.startDate && today <= poll.endDate;
          const showResults = Boolean(myVote && poll.oneResponsePerUser) || !isOpen;
          const total = pVotes.length;

          return (
            <div
              key={poll.id}
              className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div>
                <p className="text-xs font-mono text-stone-500 dark:text-stone-400">
                  {poll.startDate} → {poll.endDate} · {isOpen ? 'Ouvert' : 'Terminé'} · {total} vote
                  {total > 1 ? 's' : ''}
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-stone-900 dark:text-stone-50 mt-1 leading-snug">
                  {poll.question}
                </h2>
                {poll.description && (
                  <p className="text-sm text-stone-600 dark:text-stone-300 mt-1.5 leading-relaxed">
                    {poll.description}
                  </p>
                )}
              </div>

              {showResults ? (
                <div className="space-y-3">
                  {poll.options.map((opt) => {
                    const count = pVotes.filter((v) => v.optionIds.includes(opt.id)).length;
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                    return (
                      <div key={opt.id} className="space-y-1.5">
                        <div className="flex justify-between text-sm text-stone-800 dark:text-stone-100">
                          <span>{opt.label}</span>
                          <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400 shrink-0 ml-2">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-stone-100 dark:bg-elevated-dark rounded-full overflow-hidden">
                          <div
                            className="h-full bg-forest-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {myVote && (
                    <p className="text-xs text-forest-700 dark:text-emerald-400 pt-1">
                      Merci, votre vote est enregistré.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {poll.options.map((opt) => {
                    const active = (selected[poll.id] || []).includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleOption(poll, opt.id)}
                        className={`w-full text-left px-4 py-3 min-h-[46px] text-sm rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'border-forest-600 bg-forest-50 dark:bg-elevated-dark text-forest-800 dark:text-emerald-200 font-medium'
                            : 'border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/40 text-stone-800 dark:text-stone-100 hover:border-forest-600/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={votingId === poll.id || (selected[poll.id] || []).length === 0}
                    onClick={() => handleVote(poll)}
                    className="px-6 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors mt-1"
                  >
                    {votingId === poll.id ? 'Envoi...' : 'Voter'}
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
