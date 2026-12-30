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
    <div className="max-w-4xl space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-1">
            Gratuit &amp; ouvert à tous les apprenants inscrits
          </p>
          <h1 className="font-display text-3xl font-semibold">Défi du jour</h1>
        </div>
        <div className="flex items-center gap-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl px-5 py-3">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#9C7222] dark:text-[#D4AD5F]" />
            <div>
              <p className="text-[11px] text-slate-500">Série actuelle</p>
              <p className="font-mono text-base font-semibold tabular-nums">
                {profile?.streakCurrent || 0} j
              </p>
            </div>
          </div>
          <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />
          <div>
            <p className="text-[11px] text-slate-500">Record</p>
            <p className="font-mono text-base font-semibold tabular-nums">
              {profile?.streakBest || 0} j
            </p>
          </div>
        </div>
      </div>

      {!activeChallenge ? (
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-10 text-center space-y-2">
          <Calendar className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-sm font-medium">Aucun défi quotidien publié pour le moment.</p>
          <p className="text-xs text-slate-500">
            Revenez bientôt : l’administrateur peut publier un nouveau défi de 10 questions depuis le Studio.
          </p>
        </div>
      ) : (
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#1B4D89] dark:text-[#60A5FA]">
                {activeChallenge.dateKey} · {CHALLENGE_CATEGORY_LABELS[activeChallenge.category]} ·{' '}
                Niveau {activeChallenge.level} · {totalQuestions} questions
              </p>
              <h2 className="font-display text-2xl font-semibold">{activeChallenge.title}</h2>
              {activeChallenge.description && (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {activeChallenge.description}
                </p>
              )}
              {alreadyAttempted && !submitted && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 pt-1">
                  Participation déjà enregistrée : {alreadyAttempted.correctCount}/{alreadyAttempted.totalQuestions} ({alreadyAttempted.scorePercent}%). Vous pouvez refaire ce défi pour réviser.
                </p>
              )}
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div
                className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0F151E] border border-slate-200 dark:border-slate-800 rounded-lg"
                role="group"
                aria-label="Variante de prononciation du défi"
              >
                {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAudioVariant(v)}
                    aria-pressed={audioVariant === v}
                    className={`px-2 py-1 text-[11px] font-mono font-medium rounded transition-colors cursor-pointer ${
                      audioVariant === v
                        ? 'bg-white dark:bg-[#1B4D89] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {!submitted && (
                <div className="text-right">
                  <p className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                    {answeredCount}/{totalQuestions} répondues
                  </p>
                  <div className="w-28 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mt-1.5 ml-auto">
                    <div
                      className="h-full bg-[#1B4D89] dark:bg-[#60A5FA] transition-all"
                      style={{ width: `${totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Challenge overall video */}
          {activeChallenge.videoUrl && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#1B4D89] dark:text-[#60A5FA] flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5" />
                Vidéo du défi
              </p>
              <VideoPlayer
                url={activeChallenge.videoUrl}
                title={activeChallenge.title}
                thumbnailUrl={activeChallenge.videoThumbnailUrl}
              />
              {activeChallenge.videoExplanation && (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {activeChallenge.videoExplanation}
                </p>
              )}
            </div>
          )}

          {/* Final Result Summary (strictly hidden until all questions answered & validated) */}
          {submitted && finalScore && (
            <div className="p-5 rounded-xl border border-[#1B4D89]/30 bg-[#F0F5FB] dark:bg-[#1B4D89]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#1B4D89] dark:text-[#60A5FA]">
                  Résultat définitif
                </p>
                <p className="font-display text-3xl font-semibold tabular-nums mt-0.5">
                  {finalScore.correct}/{finalScore.total}{' '}
                  <span className="text-lg font-mono text-slate-600 dark:text-slate-300">
                    ({finalScore.percent}%)
                  </span>
                </p>
                {isAuthenticated && !saveError && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                    {saving ? 'Enregistrement en cours…' : 'Score et série enregistrés dans Firestore.'}
                  </p>
                )}
                {saveError && <p className="text-xs text-rose-600 mt-1">{saveError}</p>}
              </div>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                  setValidationWarning('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131A24] rounded-lg cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Recommencer pour réviser
              </button>
            </div>
          )}

          {/* Questions */}
          <div className="space-y-5">
            {activeChallenge.questions.map((q, idx) => {
              const val = answers[q.id] || '';
              const isRight =
                submitted && normalizeAnswer(val) === normalizeAnswer(q.correctAnswer);
              return (
                <div
                  key={q.id}
                  className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0F151E] space-y-3"
                >
                  <p className="text-sm font-medium">
                    <span className="font-mono text-[#1B4D89] dark:text-[#60A5FA] mr-1.5">
                      {idx + 1}/{totalQuestions}.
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          disabled={submitted}
                          onClick={() => {
                            setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                            setValidationWarning('');
                          }}
                          className={`text-left px-3.5 py-2.5 text-sm rounded-lg border transition-colors cursor-pointer ${
                            val === opt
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
                      disabled={submitted}
                      value={val}
                      onChange={(e) => {
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                        setValidationWarning('');
                      }}
                      placeholder="Votre réponse..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  )}

                  {/* Per-question explanation & video ONLY revealed after final validation */}
                  {submitted && (
                    <div
                      className={`text-xs sm:text-sm p-3.5 rounded-lg border space-y-2 ${
                        isRight
                          ? 'border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                          : 'border-rose-200 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          {isRight ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className="font-medium">
                              {isRight ? 'Correct' : `Réponse attendue : ${q.correctAnswer}`}
                            </p>
                            {q.explanation && <p className="mt-0.5 opacity-90">{q.explanation}</p>}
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
                        <div className="pt-2 border-t border-current/15 space-y-1.5">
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
            <div className="space-y-3 pt-2">
              {validationWarning && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{validationWarning}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {!isAuthenticated ? (
                  <p className="text-xs text-slate-500">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="text-[#1B4D89] dark:text-[#60A5FA] font-medium hover:underline cursor-pointer"
                    >
                      Inscrivez-vous ou connectez-vous
                    </button>{' '}
                    pour enregistrer votre note sur 10 et votre série.
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    Les résultats s’afficheront après validation des {totalQuestions} réponses.
                  </p>
                )}
                <button
                  type="button"
                  disabled={saving || !allAnswered}
                  onClick={evaluate}
                  className="px-6 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ml-auto"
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
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
            <h3 className="font-display text-xl font-semibold">Revoir les anciens défis</h3>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {pastChallenges.map((ch) => {
              const pastAttempt = attempts.find((a) => a.dateKey === ch.dateKey);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => switchChallenge(ch.id)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:text-[#1B4D89] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{ch.title}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      {ch.dateKey} · {ch.level} · {ch.questions.length} q.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#1B4D89] dark:text-[#60A5FA] shrink-0">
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
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3">
          <h3 className="font-display text-xl font-semibold">Mon historique de participation</h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {attempts.map((a) => (
              <div key={a.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium">{a.challengeTitle || `Défi du ${a.dateKey}`}</p>
                  <p className="text-xs text-slate-500 font-mono">
                    {a.dateKey}
                  </p>
                </div>
                <span className="font-mono font-semibold text-[#1B4D89] dark:text-[#60A5FA] tabular-nums">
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
    <div className="max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-1">
          Votre avis compte
        </p>
        <h1 className="font-display text-3xl font-semibold">Sondages</h1>
      </div>

      {visiblePolls.length === 0 ? (
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-10 text-center space-y-2">
          <BarChart2 className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-sm font-medium">Aucun sondage actif pour le moment.</p>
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
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-4"
            >
              <div>
                <p className="text-xs font-mono text-slate-500">
                  {poll.startDate} → {poll.endDate} · {isOpen ? 'Ouvert' : 'Terminé'} · {total} vote
                  {total > 1 ? 's' : ''}
                </p>
                <h2 className="font-display text-xl font-semibold mt-1">{poll.question}</h2>
                {poll.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    {poll.description}
                  </p>
                )}
              </div>

              {showResults ? (
                <div className="space-y-2.5">
                  {poll.options.map((opt) => {
                    const count = pVotes.filter((v) => v.optionIds.includes(opt.id)).length;
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                    return (
                      <div key={opt.id} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span>{opt.label}</span>
                          <span className="font-mono text-xs tabular-nums text-slate-500">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#1B4D89] dark:bg-[#60A5FA]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {myVote && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 pt-1">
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
                        className={`w-full text-left px-4 py-2.5 text-sm rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1B4D89] bg-[#F0F5FB] dark:bg-[#1B4D89]/25 font-medium'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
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
                    className="px-5 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer disabled:opacity-50"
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
