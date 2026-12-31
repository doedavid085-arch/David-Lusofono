import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  Eye,
  Flame,
  Mail,
  Moon,
  Save,
  Sun,
  TrendingUp,
} from 'lucide-react';
import {
  CEFR_LABELS,
  CEFR_LEVELS,
  type CEFRLevel,
  type ChallengeAttempt,
  type Course,
  type ExerciseResult,
  type Lesson,
  type LessonProgress,
  type ThemeMode,
  type UserProfile,
  type VariantChoice,
} from '../types';
import { formatShortDate } from '../lib/videoUtils';
import {
  COMMON_TIMEZONES,
  evaluateInactivityReminder,
  formatReminderStatusLabel,
  type ReminderPreferences,
} from '../lib/inactivityReminders';
import {
  computeSkillMastery,
  getPracticeRecommendations,
  loadPracticeProgress,
} from '../lib/practiceProgress';

// ---- Ma progression ----

interface ProgressViewProps {
  profile: UserProfile | null;
  isAuthenticated: boolean;
  courses: Course[];
  lessons: Lesson[];
  progress: LessonProgress[];
  results: ExerciseResult[];
  challengeAttempts?: ChallengeAttempt[];
  onOpenLesson: (lesson: Lesson) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

const ProgressRing: React.FC<{ percent: number }> = ({ percent }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const size = 92;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (clamped / 100) * circ;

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
          className="text-white/20"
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
          className="text-terracotta-400 transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-mono text-lg font-semibold tabular-nums text-white">{clamped}%</span>
      </div>
    </div>
  );
};

export const ProgressView: React.FC<ProgressViewProps> = ({
  profile,
  isAuthenticated,
  courses,
  lessons,
  progress,
  results,
  challengeAttempts = [],
  onOpenLesson,
  onOpenAuth,
}) => {
  const publishedLessons = useMemo(() => lessons.filter((l) => l.published), [lessons]);
  const consultedIds = useMemo(() => new Set(progress.map((p) => p.lessonId)), [progress]);
  const passedExerciseLessonIds = useMemo(
    () => new Set(results.filter((r) => r.scorePercent >= 60).map((r) => r.lessonId)),
    [results],
  );
  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.status === 'completed').map((p) => p.lessonId)),
    [progress],
  );
  const globalPct = useMemo(() => {
    if (publishedLessons.length === 0) return 0;
    const passed = publishedLessons.filter((l) => passedExerciseLessonIds.has(l.id)).length;
    return Math.round((passed / publishedLessons.length) * 100);
  }, [publishedLessons, passedExerciseLessonIds]);
  const practiceStore = useMemo(
    () => loadPracticeProgress(profile?.uid),
    [profile?.uid],
  );
  const practiceMastery = useMemo(
    () => computeSkillMastery(practiceStore),
    [practiceStore],
  );
  const practiceTips = useMemo(
    () => getPracticeRecommendations(practiceStore),
    [practiceStore],
  );

  if (!isAuthenticated) {
    return (
      <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-8 space-y-4 max-w-2xl dl-fade-up">
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
          Ma progression
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
          Connectez-vous pour suivre vos leçons consultées et vos exercices réussis par niveau CECRL.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer"
        >
          Se connecter
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7 dl-fade-up">
      {/* Distinctive dark forest progression summary header */}
      <section className="dl-card rounded-2xl bg-forest-800 dark:bg-forest-900 text-stone-50 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 border border-forest-700/60 dark:border-emerald-900/60">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-medium text-emerald-200/90">
            Données réelles uniquement · Niveau {profile?.currentLevel ?? 'A1'} ({CEFR_LABELS[profile?.currentLevel ?? 'A1'].name})
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
            Ma progression
          </h1>
          <p className="text-sm text-stone-200/90 leading-relaxed">
            Distinction transparente entre les leçons simplement consultées et les séries d’exercices réellement validées (60 % ou plus).
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <ProgressRing percent={globalPct} />
          <div className="text-xs space-y-1 text-stone-200">
            <p className="font-mono text-base font-semibold text-white tabular-nums">
              {passedExerciseLessonIds.size} / {publishedLessons.length}
            </p>
            <p>exercices validés</p>
          </div>
        </div>
      </section>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="dl-card p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark space-y-1.5">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Leçons consultées</span>
            <Eye className="w-4 h-4 text-iris-600 dark:text-iris-400" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
            {consultedIds.size}
            <span className="text-sm font-normal text-stone-400 ml-1">/ {publishedLessons.length}</span>
          </p>
        </div>
        <div className="dl-card p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark space-y-1.5">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Exercices réussis (≥ 60 %)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
            {passedExerciseLessonIds.size}
          </p>
        </div>
        <div className="dl-card p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark space-y-1.5">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Leçons terminées</span>
            <TrendingUp className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
            {completedIds.size}
          </p>
        </div>
        <div className="dl-card p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark space-y-1.5">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Défis terminés</span>
            <Flame className="w-4 h-4 text-terracotta-500" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
            {challengeAttempts.length}
          </p>
        </div>
      </div>

      {/* Practice Competencies (local real tracking) */}
      <section className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
            Ateliers de pratique &amp; situations réelles
          </h2>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {practiceStore.attempts.length} série(s) de 10 · {practiceStore.completedSituations.length}/15 situations
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {practiceMastery.map((m) => (
            <div
              key={m.skill}
              className="rounded-xl border border-stone-200 dark:border-emerald-950/60 bg-canvas-light/60 dark:bg-canvas-dark/40 p-3 space-y-1"
            >
              <p className="text-[11px] font-medium text-stone-600 dark:text-stone-300 truncate">
                {m.label}
              </p>
              <p className="font-mono text-lg font-semibold text-forest-800 dark:text-emerald-200">
                {m.averagePercent !== null ? `${m.averagePercent}%` : m.attemptsCount > 0 ? `${m.attemptsCount}` : '—'}
              </p>
            </div>
          ))}
        </div>
        {practiceTips.length > 0 && (
          <p className="text-xs text-stone-600 dark:text-stone-300">
            <strong>Conseil :</strong> {practiceTips[0]}
          </p>
        )}
      </section>

      {/* CEFR Level Ladder */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
          Avancement par niveau CECRL
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {CEFR_LEVELS.map((lvl) => {
            const levelLessons = publishedLessons.filter((l) => l.level === lvl);
            const consulted = levelLessons.filter((l) => consultedIds.has(l.id)).length;
            const passed = levelLessons.filter((l) => passedExerciseLessonIds.has(l.id)).length;
            const pct = levelLessons.length > 0 ? Math.round((passed / levelLessons.length) * 100) : 0;
            const isCurrent = profile?.currentLevel === lvl;

            return (
              <div
                key={lvl}
                className={`dl-card p-5 rounded-2xl border space-y-3 ${
                  isCurrent
                    ? 'border-forest-500 bg-forest-50/40 dark:bg-elevated-dark dark:border-emerald-600'
                    : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-semibold text-forest-600 dark:text-emerald-400">
                      {lvl} · {CEFR_LABELS[lvl].name}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      {CEFR_LABELS[lvl].subtitle}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-stone-800 dark:text-stone-100 shrink-0">
                    {pct}%
                  </span>
                </div>
                <div className="h-2 w-full bg-stone-200/80 dark:bg-forest-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-forest-600 dark:bg-emerald-400 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                  {consulted} consultée{consulted > 1 ? 's' : ''} · {passed} validée{passed > 1 ? 's' : ''} / {levelLessons.length}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Progress List */}
      {courses.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
            Parcours récents
          </h2>
          <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70">
            {progress.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <BookOpen className="w-6 h-6 text-stone-400 mx-auto" />
                <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                  Aucune leçon ouverte pour le moment.
                </p>
                <p className="text-xs text-stone-500">
                  Ouvrez une première leçon pour voir votre avancement apparaître ici.
                </p>
              </div>
            ) : (
              progress.slice(0, 10).map((p) => {
                const lessonObj = lessons.find((l) => l.id === p.lessonId);
                const passed = passedExerciseLessonIds.has(p.lessonId);
                return (
                  <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      {passed ? (
                        <CheckCircle2 className="w-4 h-4 mt-1 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Eye className="w-4 h-4 mt-1 shrink-0 text-iris-600 dark:text-iris-400" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {p.lessonTitle}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {p.level} · {p.variant} ·{' '}
                          {passed
                            ? `Exercice réussi (${p.bestScore} %)`
                            : p.status === 'completed'
                              ? 'Leçon terminée'
                              : 'Leçon consultée'}
                        </p>
                      </div>
                    </div>
                    {lessonObj && (
                      <button
                        type="button"
                        onClick={() => onOpenLesson(lessonObj)}
                        className="px-3.5 py-2 min-h-[38px] text-xs font-medium text-forest-600 dark:text-emerald-400 border border-forest-200 dark:border-emerald-800 rounded-lg hover:bg-forest-50 dark:hover:bg-elevated-dark whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Ouvrir
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
};

// ---- Mes résultats ----

interface ResultsViewProps {
  isAuthenticated: boolean;
  results: ExerciseResult[];
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  isAuthenticated,
  results,
  onOpenAuth,
}) => {
  const stats = useMemo(() => {
    if (results.length === 0) return { avgPct: 0, passedCount: 0, bestPct: 0, total: 0 };
    const avgPct = Math.round(results.reduce((s, r) => s + r.scorePercent, 0) / results.length);
    const passedCount = results.filter((r) => r.scorePercent >= 60).length;
    const bestPct = Math.max(...results.map((r) => r.scorePercent));
    return { avgPct, passedCount, bestPct, total: results.length };
  }, [results]);

  if (!isAuthenticated) {
    return (
      <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-8 space-y-4 max-w-2xl dl-fade-up">
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
          Mes résultats
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Connectez-vous pour consulter l’historique de vos évaluations et notes sur 10.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer"
        >
          Se connecter
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7 dl-fade-up">
      <header className="space-y-1.5">
        <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
          Relevé personnel · Évaluations terminées
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
          Mes résultats
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 max-w-2xl">
          Chaque série terminée enregistre votre note sur 10, votre pourcentage et la date exacte.
        </p>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="dl-card p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark">
          <p className="text-xs text-stone-500 dark:text-stone-400">Séries terminées</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-stone-900 dark:text-stone-50">
            {stats.total}
          </p>
        </div>
        <div className="dl-card p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark">
          <p className="text-xs text-stone-500 dark:text-stone-400">Moyenne réelle</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-forest-700 dark:text-emerald-400">
            {stats.total > 0 ? `${stats.avgPct} %` : '—'}
          </p>
        </div>
        <div className="dl-card p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark">
          <p className="text-xs text-stone-500 dark:text-stone-400">Meilleur score</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-iris-600 dark:text-iris-400">
            {stats.total > 0 ? `${stats.bestPct} %` : '—'}
          </p>
        </div>
        <div className="dl-card p-5 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark">
          <p className="text-xs text-stone-500 dark:text-stone-400">Validées (≥ 60 %)</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-stone-900 dark:text-stone-50">
            {stats.passedCount}
          </p>
        </div>
      </div>

      <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl overflow-hidden">
        {results.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Award className="w-7 h-7 text-stone-400 mx-auto" />
            <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              Aucun résultat enregistré pour le moment.
            </p>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              Terminez les 10 questions d’une série d’exercices pour voir apparaître votre relevé détaillé ici.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile-friendly card rows */}
            <div className="md:hidden divide-y divide-stone-200 dark:divide-emerald-950/70">
              {results.map((r) => {
                const score10 =
                  r.totalQuestions > 0
                    ? Math.round((r.correctCount / r.totalQuestions) * 10 * 10) / 10
                    : 0;
                const passed = r.scorePercent >= 60;
                return (
                  <div key={r.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {r.lessonTitle}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {r.level} · {formatShortDate(r.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                          passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-terracotta-600 dark:text-terracotta-400'
                        }`}
                      >
                        {score10}/10
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-1.5 rounded-full bg-stone-200 dark:bg-elevated-dark overflow-hidden">
                        <div
                          className={`h-full ${passed ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-terracotta-500'}`}
                          style={{ width: `${r.scorePercent}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs tabular-nums text-stone-600 dark:text-stone-300">
                        {r.scorePercent} %
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-xs text-stone-500 dark:text-stone-400">
                  <tr>
                    <th className="py-3.5 px-5 font-medium">Leçon</th>
                    <th className="py-3.5 px-4 font-medium">Niveau</th>
                    <th className="py-3.5 px-4 font-medium">Progression</th>
                    <th className="py-3.5 px-4 font-medium text-right">Note / 10</th>
                    <th className="py-3.5 px-4 font-medium text-right">Score</th>
                    <th className="py-3.5 px-5 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-emerald-950/70">
                  {results.map((r) => {
                    const score10 =
                      r.totalQuestions > 0
                        ? Math.round((r.correctCount / r.totalQuestions) * 10 * 10) / 10
                        : 0;
                    const passed = r.scorePercent >= 60;
                    return (
                      <tr key={r.id} className="hover:bg-canvas-light/60 dark:hover:bg-elevated-dark/40 transition-colors">
                        <td className="py-3.5 px-5 font-medium text-stone-900 dark:text-stone-100">
                          {r.lessonTitle}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-stone-600 dark:text-stone-400">
                          {r.level}
                        </td>
                        <td className="py-3.5 px-4 w-36">
                          <div className="h-1.5 rounded-full bg-stone-200 dark:bg-elevated-dark overflow-hidden">
                            <div
                              className={`h-full ${passed ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-terracotta-500'}`}
                              style={{ width: `${r.scorePercent}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-stone-800 dark:text-stone-200">
                          {score10}/10
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-mono font-semibold tabular-nums ${
                            passed
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-terracotta-600 dark:text-terracotta-400'
                          }`}
                        >
                          {r.scorePercent} %
                        </td>
                        <td className="py-3.5 px-5 text-right text-xs text-stone-500">
                          {formatShortDate(r.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// ---- Mon profil ----

interface ProfileViewProps {
  profile: UserProfile | null;
  isAdmin: boolean;
  isAuthenticated: boolean;
  onUpdateProfile: (updates: {
    displayName: string;
    preferredVariant: VariantChoice;
    currentLevel: CEFRLevel;
    dailyGoalLessons: number;
  }) => Promise<void>;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  isAdmin,
  isAuthenticated,
  onUpdateProfile,
  onOpenAuth,
}) => {
  const [name, setName] = useState(profile?.displayName || '');
  const [variant, setVariant] = useState<VariantChoice>(profile?.preferredVariant || 'PT-PT');
  const [level, setLevel] = useState<CEFRLevel>(profile?.currentLevel || 'A1');
  const [goal, setGoal] = useState(profile?.dailyGoalLessons || 1);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  React.useEffect(() => {
    if (profile) {
      setName(profile.displayName);
      setVariant(profile.preferredVariant);
      setLevel(profile.currentLevel);
      setGoal(profile.dailyGoalLessons);
    }
  }, [profile]);

  if (!isAuthenticated || !profile) {
    return (
      <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-8 space-y-4 max-w-2xl dl-fade-up">
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
          Mon profil
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Connectez-vous pour personnaliser votre nom, votre variante de portugais et votre objectif quotidien.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer"
        >
          Se connecter
        </button>
      </div>
    );
  }

  const initials = (profile.displayName || profile.email || 'DL')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await onUpdateProfile({
        displayName: name.trim() || profile.displayName,
        preferredVariant: variant,
        currentLevel: level,
        dailyGoalLessons: Math.max(1, Math.min(20, Number(goal) || 1)),
      });
      setSavedMsg('Profil enregistré.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6 dl-fade-up">
      <header>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
          Mon profil
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
          Vos préférences d’apprentissage sont synchronisées avec votre compte.
        </p>
      </header>

      {/* Identity Card */}
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-forest-700 text-white font-display text-2xl font-semibold flex items-center justify-center shrink-0">
          {initials || 'DL'}
        </div>
        <div className="space-y-1 min-w-0 flex-1">
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50 truncate">
            {profile.displayName}
          </h2>
          <p className="text-sm text-stone-500 dark:text-stone-400 truncate">{profile.email}</p>
          <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 pt-0.5">
            {isAdmin ? 'Administrateur principal' : 'Apprenant DAVID LUSÓFONO'} · Niveau {profile.currentLevel} · {profile.preferredVariant}
          </p>
        </div>
      </div>

      {/* Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-5"
      >
        <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
          Préférences d’étude
        </h3>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-stone-600 dark:text-stone-300">Nom affiché</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[46px] px-3.5 py-2.5 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-900 dark:text-stone-100"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">Variante</span>
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as VariantChoice)}
              className="w-full min-h-[46px] px-3.5 py-2.5 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-900 dark:text-stone-100"
            >
              <option value="PT-PT">PT-PT · Européen</option>
              <option value="PT-BR">PT-BR · Brésilien</option>
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">Niveau CECRL</span>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as CEFRLevel)}
              className="w-full min-h-[46px] px-3.5 py-2.5 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-900 dark:text-stone-100"
            >
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l} · {CEFR_LABELS[l].name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">Objectif / jour</span>
            <input
              type="number"
              min={1}
              max={20}
              value={goal}
              onChange={(e) => setGoal(Number(e.target.value))}
              className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-900 dark:text-stone-100"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[46px] text-sm font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          {savedMsg && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              {savedMsg}
            </span>
          )}
        </div>
      </form>
    </div>
  );
};

// ---- Paramètres ----

interface SettingsViewProps {
  profile: UserProfile | null;
  theme: ThemeMode;
  reminderPrefs: ReminderPreferences;
  onToggleTheme: () => void;
  onUpdateReminderPrefs: (patch: Partial<ReminderPreferences>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  theme,
  reminderPrefs,
  onToggleTheme,
  onUpdateReminderPrefs,
}) => {
  const eligibility = evaluateInactivityReminder({
    uid: profile?.uid || 'guest',
    email: profile?.email || '',
    displayName: profile?.displayName || 'Apprenant',
    emailRemindersEnabled: reminderPrefs.emailRemindersEnabled,
    timezone: reminderPrefs.timezone,
    lastActivityAtMs: reminderPrefs.lastActivityAtMs,
    lastReminderSentDateKey: reminderPrefs.lastReminderSentDateKey,
  });

  return (
    <div className="max-w-3xl space-y-6 dl-fade-up">
      <header>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
          Paramètres
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
          Personnalisez votre confort de lecture et vos préférences de rappels.
        </p>
      </header>

      {/* Appearance with visual theme choice */}
      <section className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
            Apparence
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Choisissez l’ambiance la plus reposante pour vos sessions d’étude.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => theme === 'dark' && onToggleTheme()}
            className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3.5 min-h-[72px] ${
              theme === 'light'
                ? 'border-forest-600 bg-forest-50/70 ring-2 ring-forest-600/15'
                : 'border-stone-200 dark:border-emerald-950/70 hover:border-forest-500/50'
            }`}
          >
            <div className="w-10 h-10 rounded-lg bg-[#F7F6F1] border border-stone-300 flex items-center justify-center shrink-0">
              <Sun className="w-5 h-5 text-terracotta-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">Mode clair</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">Blanc cassé &amp; vert profond</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => theme === 'light' && onToggleTheme()}
            className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3.5 min-h-[72px] ${
              theme === 'dark'
                ? 'border-emerald-500 bg-elevated-dark ring-2 ring-emerald-500/20'
                : 'border-stone-200 dark:border-emerald-950/70 hover:border-forest-500/50'
            }`}
          >
            <div className="w-10 h-10 rounded-lg bg-[#0D1411] border border-emerald-900 flex items-center justify-center shrink-0">
              <Moon className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">Mode sombre</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">Vert nuit reposant</p>
            </div>
          </button>
        </div>
      </section>

      {/* Inactivity Email Reminders */}
      <section className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-forest-50 dark:bg-elevated-dark flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-forest-600 dark:text-emerald-400" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Rappels d’inactivité par e-mail
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              Après <strong>une journée civile complète</strong> sans activité pédagogique (leçon ouverte, exercice terminé ou défi du jour), un rappel bienveillant vous encourage à reprendre votre portugais.
            </p>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 p-4 min-h-[54px] rounded-xl bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 cursor-pointer">
          <span className="text-sm font-medium text-stone-800 dark:text-stone-100">
            Recevoir les rappels d’étude par e-mail
          </span>
          <input
            type="checkbox"
            checked={reminderPrefs.emailRemindersEnabled}
            onChange={(e) => onUpdateReminderPrefs({ emailRemindersEnabled: e.target.checked })}
            className="w-5 h-5 accent-forest-600 shrink-0"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
            Fuseau horaire de référence
          </span>
          <select
            value={reminderPrefs.timezone}
            onChange={(e) => onUpdateReminderPrefs({ timezone: e.target.value })}
            className="w-full min-h-[46px] px-3.5 py-2.5 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-900 dark:text-stone-100"
          >
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>
        </label>

        <div className="p-4 rounded-xl bg-iris-50 dark:bg-iris-600/15 border border-iris-100 dark:border-iris-400/25 text-xs text-stone-700 dark:text-stone-200 space-y-1.5">
          <p className="font-semibold flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-iris-600 dark:text-iris-400" />
            État local : {formatReminderStatusLabel(eligibility)}
          </p>
          <p className="text-stone-600 dark:text-stone-300">
            Dernière activité sur cet appareil :{' '}
            {reminderPrefs.lastActivityAtMs ? formatShortDate(reminderPrefs.lastActivityAtMs) : 'Aucune encore'}{' '}
            ({eligibility.timezone}).
          </p>
          <p className="text-stone-500 dark:text-stone-400">
            L’envoi automatique d’e-mails attend la connexion d’un fournisseur gratuit sans carte bancaire (Brevo 300/j ou Resend 100/j). Ces préférences sont enregistrées localement tant que les nouvelles règles Firestore ne sont pas publiées.
          </p>
        </div>
      </section>
    </div>
  );
};
