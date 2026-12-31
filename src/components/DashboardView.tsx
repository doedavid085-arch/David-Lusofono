import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Target,
  TrendingUp,
  Clock,
  Award,
  Compass,
  Megaphone,
  Flame,
  BarChart2,
  Pin,
  Film,
  Play,
  X,
  Video,
  Calendar,
  Eye,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  ANNOUNCEMENT_TYPE_LABELS,
  CEFR_LABELS,
  CEFR_LEVELS,
  CHALLENGE_CATEGORY_LABELS,
  type Announcement,
  type CEFRLevel,
  type ChallengeAttempt,
  type DailyChallenge,
  type ExerciseResult,
  type Lesson,
  type LessonProgress,
  type LiveSession,
  type MediaAsset,
  type ThemeMode,
  type UserProfile,
} from '../types';
import { formatDateKey, formatShortDate, isValidHttpsUrl, toMillis } from '../lib/videoUtils';
import { formatLiveDateTime, isSessionActiveNow } from '../lib/liveClassesData';
import { VideoPlayer } from './VideoPlayer';

interface DashboardViewProps {
  profile: UserProfile | null;
  isAuthenticated: boolean;
  lessons: Lesson[];
  progress: LessonProgress[];
  results: ExerciseResult[];
  announcements?: Announcement[];
  activeChallenge?: DailyChallenge | null;
  challengeAttempts?: ChallengeAttempt[];
  mediaAssets?: MediaAsset[];
  liveSessions?: LiveSession[];
  activePollsCount?: number;
  theme: ThemeMode;
  onOpenLesson: (lesson: Lesson) => void;
  onOpenCourses: (level?: CEFRLevel) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onUpdateDailyGoal: (goal: number) => Promise<void>;
  onNavigate?: (view: 'courses' | 'challenges' | 'polls' | 'support' | 'live' | 'news' | 'progress' | 'results') => void;
}

const MasteryRing: React.FC<{ percent: number; size?: number }> = ({ percent, size = 76 }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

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
          className="text-forest-100 dark:text-forest-800/80"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="text-forest-600 dark:text-emerald-400 transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-mono text-sm font-semibold tabular-nums text-stone-900 dark:text-stone-50">
          {clamped}%
        </span>
      </div>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  isAuthenticated,
  lessons,
  progress,
  results,
  announcements = [],
  activeChallenge = null,
  challengeAttempts = [],
  mediaAssets = [],
  liveSessions = [],
  activePollsCount = 0,
  theme,
  onOpenLesson,
  onOpenCourses,
  onOpenAuth,
  onUpdateDailyGoal,
  onNavigate,
}) => {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(profile?.dailyGoalLessons ?? 1);
  const [playingVideo, setPlayingVideo] = useState<MediaAsset | null>(null);

  React.useEffect(() => {
    setGoalInput(profile?.dailyGoalLessons ?? 1);
  }, [profile?.dailyGoalLessons]);

  const completedProgress = useMemo(
    () => progress.filter((p) => p.status === 'completed'),
    [progress],
  );

  const visibleLessons = useMemo(() => {
    const pref = profile?.preferredVariant;
    if (!pref) return lessons.filter((l) => l.published);
    return lessons.filter((l) => l.published && (l.variant === 'BOTH' || l.variant === pref));
  }, [lessons, profile?.preferredVariant]);

  const completionPercent = useMemo(() => {
    const total = visibleLessons.length;
    if (total === 0) return 0;
    const completedIds = new Set(completedProgress.map((p) => p.lessonId));
    const done = visibleLessons.filter((l) => completedIds.has(l.id)).length;
    return Math.round((done / total) * 100);
  }, [visibleLessons, completedProgress]);

  const passedLessonIds = useMemo(
    () => new Set(results.filter((r) => r.scorePercent >= 60).map((r) => r.lessonId)),
    [results],
  );

  const todayKey = formatDateKey();
  const completedTodayCount = useMemo(() => {
    const uniqueLessonIds = new Set(
      results.filter((r) => r.dateKey === todayKey).map((r) => r.lessonId),
    );
    return uniqueLessonIds.size;
  }, [results, todayKey]);

  const dailyGoal = profile?.dailyGoalLessons ?? 1;
  const currentLevel: CEFRLevel = profile?.currentLevel ?? 'A1';

  const lastLesson = useMemo(() => {
    if (progress.length > 0) {
      const sorted = [...progress].sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      const matched = lessons.find((l) => l.id === sorted[0].lessonId);
      if (matched) return matched;
    }
    return visibleLessons[0] || lessons[0] || null;
  }, [progress, lessons, visibleLessons]);

  const recentlyConsultedLessons = useMemo(() => {
    const sorted = [...progress].sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
    const out: { lesson: Lesson; prog: LessonProgress }[] = [];
    for (const p of sorted) {
      const match = lessons.find((l) => l.id === p.lessonId);
      if (match && !out.some((x) => x.lesson.id === match.id)) {
        out.push({ lesson: match, prog: p });
      }
      if (out.length >= 4) break;
    }
    return out;
  }, [progress, lessons]);

  const chartData = useMemo(() => {
    if (results.length === 0) return [];
    const chronological = [...results].sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
    return chronological.slice(-12).map((r, idx) => ({
      index: idx + 1,
      label: r.dateKey.slice(5).replace('-', '/'),
      score: r.scorePercent,
      lesson: r.lessonTitle,
    }));
  }, [results]);

  const latestScores = useMemo(() => results.slice(0, 5), [results]);

  const upcomingLive = useMemo(
    () =>
      liveSessions
        .filter((s) => isSessionActiveNow(s) || s.status === 'scheduled')
        .slice(0, 3),
    [liveSessions],
  );

  const publishedNews = useMemo(
    () =>
      [...announcements]
        .filter((a) => a.published)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || toMillis(b.createdAt) - toMillis(a.createdAt))
        .slice(0, 3),
    [announcements],
  );

  const recentActivities = useMemo(() => {
    const items: { id: string; title: string; meta: string; ts: number }[] = [];
    for (const r of results.slice(0, 4)) {
      items.push({
        id: `res-${r.id}`,
        title: `Évaluation · ${r.lessonTitle}`,
        meta: `${r.scorePercent} % · ${r.correctCount}/${r.totalQuestions} réussis · ${formatShortDate(r.createdAt)}`,
        ts: toMillis(r.createdAt),
      });
    }
    for (const p of progress.slice(0, 4)) {
      items.push({
        id: `prog-${p.id}`,
        title: `${p.status === 'completed' ? 'Leçon terminée' : 'Leçon ouverte'} · ${p.lessonTitle}`,
        meta: `${p.level} · ${p.variant} · ${formatShortDate(p.updatedAt)}`,
        ts: toMillis(p.updatedAt),
      });
    }
    return items.sort((a, b) => b.ts - a.ts).slice(0, 5);
  }, [results, progress]);

  const saveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const clamped = Math.max(1, Math.min(20, Number(goalInput) || 1));
    await onUpdateDailyGoal(clamped);
    setEditingGoal(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-4xl space-y-6 dl-fade-up">
        <div>
          <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 mb-1">
            Espace apprenant · Portugais européen &amp; brésilien
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
            Votre tableau de bord personnel
          </h1>
          <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400 mt-2 max-w-2xl leading-relaxed">
            Connectez-vous pour enregistrer vos cours terminés, suivre votre objectif quotidien et consulter vos graphiques de progression basés exclusivement sur vos véritables résultats.
          </p>
        </div>
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Aucune statistique inventée
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              Votre espace démarre à 0 % et reflète uniquement votre travail réel.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              Créer un compte
            </button>
            <button
              type="button"
              onClick={() => onOpenCourses()}
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-emerald-900/70 hover:bg-forest-50 dark:hover:bg-elevated-dark rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              Explorer les cours
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 dl-fade-up">
      {/* Hero Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-forest-800 dark:bg-forest-900 text-stone-50 p-6 sm:p-8 border border-forest-700/60 dark:border-emerald-900/60 dl-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 w-72 h-72 rounded-full bg-forest-600/35 blur-3xl"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-medium text-emerald-200/90">
              {profile?.preferredVariant === 'PT-BR' ? 'Portugais brésilien (PT-BR)' : 'Portugais européen (PT-PT)'}
              <span aria-hidden="true" className="mx-2 opacity-60">·</span>
              Niveau {currentLevel} ({CEFR_LABELS[currentLevel].name})
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Olá, {profile?.displayName || 'Apprenant'}
            </h1>
            <p className="text-sm text-stone-200/90 leading-relaxed">
              {lastLesson
                ? `Reprenez là où vous vous êtes arrêté : « ${lastLesson.title} » (${lastLesson.level}, ${lastLesson.durationMinutes} min).`
                : 'Choisissez votre première leçon dans le catalogue pour démarrer votre progression réelle.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {lastLesson ? (
              <button
                type="button"
                onClick={() => onOpenLesson(lastLesson)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-sm"
              >
                Reprendre le dernier cours
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenCourses(currentLevel)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-sm"
              >
                Parcourir les cours
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Real KPI Strip + Visual Mastery Ring */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs text-stone-500 dark:text-stone-400">Progression réelle</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
              {completedProgress.length}
              <span className="text-sm font-normal text-stone-400 ml-1">/ {visibleLessons.length}</span>
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400">leçons terminées</p>
          </div>
          <MasteryRing percent={completionPercent} />
        </div>

        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Niveau actuel</span>
            <BookOpen className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-stone-900 dark:text-stone-50 tabular-nums">
            {currentLevel}
          </p>
          <p className="text-xs text-stone-600 dark:text-stone-400 truncate">
            {CEFR_LABELS[currentLevel].name} · {CEFR_LABELS[currentLevel].subtitle}
          </p>
        </div>

        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Exercices réussis</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-stone-900 dark:text-stone-50 tabular-nums">
            {passedLessonIds.size}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            séries validées à 60 % ou plus
          </p>
        </div>

        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Objectif du jour</span>
            <Target className="w-4 h-4 text-terracotta-500 dark:text-terracotta-400" />
          </div>
          {editingGoal ? (
            <form onSubmit={saveGoal} className="flex items-center gap-2 pt-0.5">
              <input
                type="number"
                min={1}
                max={20}
                value={goalInput}
                onChange={(e) => setGoalInput(Number(e.target.value))}
                className="w-16 px-2 py-1.5 text-sm font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900 rounded-lg"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer"
              >
                OK
              </button>
              <button
                type="button"
                onClick={() => setEditingGoal(false)}
                className="text-xs text-stone-500 hover:underline cursor-pointer"
              >
                Annuler
              </button>
            </form>
          ) : (
            <>
              <p className="font-mono text-2xl font-semibold text-stone-900 dark:text-stone-50 tabular-nums">
                {completedTodayCount}
                <span className="text-sm font-normal text-stone-400 ml-1">/ {dailyGoal}</span>
              </p>
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-stone-200/80 dark:bg-elevated-dark overflow-hidden">
                  <div
                    className="h-full bg-terracotta-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.round((completedTodayCount / Math.max(1, dailyGoal)) * 100))}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setEditingGoal(true)}
                  className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Modifier
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* CEFR Level Ladder */}
      <section className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
              Parcours CECRL · A1 à C2
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Cliquez sur un niveau pour ouvrir les cours correspondants.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('progress')}
            className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            Détail de ma progression →
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {CEFR_LEVELS.map((lvl) => {
            const isCurrent = lvl === currentLevel;
            const lvlLessons = visibleLessons.filter((l) => l.level === lvl);
            const lvlPassed = lvlLessons.filter((l) => passedLessonIds.has(l.id)).length;
            const pct = lvlLessons.length > 0 ? Math.round((lvlPassed / lvlLessons.length) * 100) : 0;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onOpenCourses(lvl)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  isCurrent
                    ? 'border-forest-600 bg-forest-50 dark:bg-elevated-dark dark:border-emerald-500'
                    : 'border-stone-200 dark:border-emerald-950/70 hover:bg-canvas-light dark:hover:bg-elevated-dark/60'
                }`}
              >
                <div className="flex items-baseline justify-between gap-1">
                  <span className={`font-mono text-sm font-semibold ${isCurrent ? 'text-forest-600 dark:text-emerald-400' : 'text-stone-900 dark:text-stone-100'}`}>
                    {lvl}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                    {lvlPassed}/{lvlLessons.length}
                  </span>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-400 truncate mt-0.5">
                  {CEFR_LABELS[lvl].name}
                </p>
                <div className="mt-2 h-1 w-full bg-stone-200/80 dark:bg-forest-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-forest-600 dark:bg-emerald-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Feature Split: Daily Challenge + Upcoming Live Classes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-terracotta-50 dark:bg-terracotta-600/20 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 text-terracotta-500 dark:text-terracotta-400" />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-terracotta-600 dark:text-terracotta-400">
                    Défi du jour · Série : {profile?.streakCurrent ?? 0} j
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                    {activeChallenge ? activeChallenge.title : 'Aucun défi publié pour aujourd’hui'}
                  </h2>
                </div>
              </div>
            </div>

            {activeChallenge ? (
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Niveau {activeChallenge.level} · {CHALLENGE_CATEGORY_LABELS[activeChallenge.category]} ·{' '}
                {activeChallenge.questions.length} question{activeChallenge.questions.length > 1 ? 's' : ''}
                {(() => {
                  const done = challengeAttempts.find((a) => a.dateKey === activeChallenge.dateKey);
                  return done
                    ? ` · Déjà réalisé (${done.correctCount}/${done.totalQuestions}, ${done.scorePercent} %)`
                    : ' · Prêt à démarrer';
                })()}
              </p>
            ) : (
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Consultez les anciens défis pour vous entraîner librement en attendant la prochaine publication.
              </p>
            )}

            {challengeAttempts.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {challengeAttempts.slice(0, 3).map((att) => (
                  <div
                    key={att.id}
                    className="p-3 rounded-xl bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-stone-800 dark:text-stone-200 truncate">
                        {att.challengeTitle || `Défi ${att.dateKey}`}
                      </p>
                      <p className="text-[11px] font-mono text-stone-500">{att.dateKey}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-forest-600 dark:text-emerald-400 tabular-nums shrink-0">
                      {att.correctCount}/{att.totalQuestions}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate?.('challenges')}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              {activeChallenge
                ? challengeAttempts.some((a) => a.dateKey === activeChallenge.dateKey)
                  ? 'Revoir le défi'
                  : 'Commencer le défi'
                : 'Voir les défis'}
              <ArrowRight className="w-4 h-4" />
            </button>
            {activePollsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate?.('polls')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-emerald-900/70 hover:bg-forest-50 dark:hover:bg-elevated-dark rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <BarChart2 className="w-3.5 h-3.5 text-iris-600 dark:text-iris-400" />
                {activePollsCount} sondage{activePollsCount > 1 ? 's' : ''}
              </button>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Video className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                Cours en direct
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('live')}
              className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Tout voir →
            </button>
          </div>

          {upcomingLive.length === 0 ? (
            <div className="flex-1 flex flex-col justify-center rounded-xl bg-canvas-light dark:bg-canvas-dark border border-dashed border-stone-300 dark:border-emerald-900/60 p-5 text-center space-y-1.5">
              <Calendar className="w-5 h-5 text-stone-400 mx-auto" />
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                Aucune séance programmée
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Les prochaines classes animées par David apparaîtront ici.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-emerald-950/70 flex-1">
              {upcomingLive.map((s) => {
                const liveNow = isSessionActiveNow(s);
                return (
                  <div key={s.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {liveNow ? 'En direct maintenant' : formatLiveDateTime(s.scheduledAt)} · {s.level}
                        </span>
                      </p>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate mt-0.5">
                        {s.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate?.('live')}
                      className={`px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                        liveNow
                          ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                          : 'bg-forest-50 dark:bg-elevated-dark text-forest-600 dark:text-emerald-400 border border-forest-200 dark:border-emerald-800'
                      }`}
                    >
                      {liveNow ? 'Rejoindre' : 'Détails'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recently Consulted Lessons */}
      <section className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              {recentlyConsultedLessons.length > 0 ? 'Cours récemment consultés' : 'Commencer votre parcours'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenCourses()}
            className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            Bibliothèque →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(recentlyConsultedLessons.length > 0
            ? recentlyConsultedLessons
            : visibleLessons.slice(0, 4).map((l) => ({ lesson: l, prog: null as LessonProgress | null }))
          ).map(({ lesson, prog }) => {
            const passed = Boolean(prog && prog.bestScore >= 60);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => onOpenLesson(lesson)}
                className="p-4 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark hover:border-forest-500 dark:hover:border-emerald-600 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 group"
              >
                <div className="space-y-1.5">
                  <p className="text-xs font-mono text-forest-600 dark:text-emerald-400">
                    {lesson.level} · {lesson.variant === 'BOTH' ? 'PT-PT / PT-BR' : lesson.variant}
                  </p>
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 group-hover:text-forest-600 dark:group-hover:text-emerald-400 line-clamp-2">
                    {lesson.title}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 pt-1">
                  <span className="inline-flex items-center gap-1">
                    {passed ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          {prog?.bestScore}%
                        </span>
                      </>
                    ) : prog?.status === 'completed' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          Terminée
                        </span>
                      </>
                    ) : prog ? (
                      <>
                        <Eye className="w-3.5 h-3.5 text-iris-600 dark:text-iris-400" />
                        <span className="text-iris-600 dark:text-iris-400">Consultée</span>
                      </>
                    ) : (
                      <span>{lesson.durationMinutes} min</span>
                    )}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Evolution Chart + Latest Scores */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                Évolution de vos résultats
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Courbe construite uniquement à partir de vos évaluations terminées
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
          </div>

          {chartData.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-stone-300 dark:border-emerald-900/60 rounded-xl p-6 bg-canvas-light dark:bg-canvas-dark">
              <Award className="w-6 h-6 text-stone-400 mb-3" />
              <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
                Votre graphique apparaîtra dès votre première évaluation
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-sm">
                Terminez une série d’exercices pour suivre votre progression réelle en pourcentage.
              </p>
              {lastLesson && (
                <button
                  type="button"
                  onClick={() => onOpenLesson(lastLesson)}
                  className="mt-4 px-4 py-2 text-xs font-medium text-forest-600 dark:text-emerald-400 border border-forest-200 dark:border-emerald-800 hover:bg-forest-50 dark:hover:bg-elevated-dark rounded-lg transition-colors cursor-pointer"
                >
                  Ouvrir « {lastLesson.title} »
                </button>
              )}
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={theme === 'dark' ? '#34D399' : '#185138'}
                        stopOpacity={0.28}
                      />
                      <stop
                        offset="95%"
                        stopColor={theme === 'dark' ? '#34D399' : '#185138'}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={theme === 'dark' ? '#1E2E26' : '#E5E3DC'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#A8A29E' : '#57534E' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#A8A29E' : '#57534E' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#131D18' : '#FDFCF9',
                      borderColor: theme === 'dark' ? '#1F362B' : '#D6D3CB',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${String(value)} %`, 'Score']}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke={theme === 'dark' ? '#34D399' : '#185138'}
                    strokeWidth={2.25}
                    fillOpacity={1}
                    fill="url(#scoreFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-4 dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Dernières notes
            </h2>
            <button
              type="button"
              onClick={() => onNavigate?.('results')}
              className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Tout voir
            </button>
          </div>
          {latestScores.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 my-auto py-8 text-center">
              Aucun résultat enregistré pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
              {latestScores.map((r) => (
                <div key={r.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                      {r.lessonTitle}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {r.level} · {r.correctCount}/{r.totalQuestions} · {formatShortDate(r.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                      r.scorePercent >= 60
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-terracotta-600 dark:text-terracotta-400'
                    }`}
                  >
                    {r.scorePercent} %
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Split: Pedagogical News & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-iris-600 dark:text-iris-400" />
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                Actualités pédagogiques
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('news')}
              className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Tout lire →
            </button>
          </div>
          {publishedNews.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 py-4">
              Les nouvelles leçons, défis et annonces publiés par David s’afficheront ici.
            </p>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
              {publishedNews.map((ann) => {
                const target = ann.actionTarget as 'courses' | 'challenges' | 'polls' | 'support' | 'live' | undefined;
                const canNavigate = target && ['courses', 'challenges', 'polls', 'support', 'live'].includes(target);
                return (
                  <div key={ann.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      {ann.pinned && (
                        <span className="inline-flex items-center gap-1 font-medium text-terracotta-600 dark:text-terracotta-400">
                          <Pin className="w-3 h-3" />
                          À la une
                        </span>
                      )}
                      <span className="font-medium text-iris-600 dark:text-iris-400">
                        {ANNOUNCEMENT_TYPE_LABELS[ann.type]}
                      </span>
                      {ann.createdAt ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatShortDate(ann.createdAt)}</span>
                        </>
                      ) : null}
                    </div>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{ann.title}</p>
                    <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 line-clamp-2">{ann.body}</p>
                    {ann.actionLabel && canNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate?.(target)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline pt-1 cursor-pointer"
                      >
                        {ann.actionLabel}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Activité récente
            </h2>
          </div>
          {recentActivities.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 py-4">
              Vos ouvertures de leçons et évaluations récentes apparaîtront ici.
            </p>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
              {recentActivities.map((act) => (
                <div key={act.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium text-stone-800 dark:text-stone-200">{act.title}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{act.meta}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Pedagogical Videos */}
      {(() => {
        const videoAssets = mediaAssets.filter(
          (m) => m.published && (m.kind === 'video' || m.kind === 'external_link'),
        );
        if (videoAssets.length === 0) return null;
        return (
          <section className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                Vidéos pédagogiques
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {videoAssets.slice(0, 6).map((vid) => {
                const linkedLesson = vid.linkedLessonId
                  ? lessons.find((l) => l.id === vid.linkedLessonId)
                  : undefined;
                return (
                  <div
                    key={vid.id}
                    className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPlayingVideo(vid)}
                      className="relative aspect-video bg-forest-900 flex items-center justify-center overflow-hidden cursor-pointer group"
                    >
                      {vid.thumbnailUrl && isValidHttpsUrl(vid.thumbnailUrl) ? (
                        <img
                          src={vid.thumbnailUrl}
                          alt={vid.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Film className="w-8 h-8 text-emerald-200/50" />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition-colors">
                        <span className="w-11 h-11 rounded-full bg-surface-light/95 text-forest-700 flex items-center justify-center shadow-sm">
                          <Play className="w-5 h-5 ml-0.5" />
                        </span>
                      </span>
                    </button>
                    <div className="p-3.5 space-y-1.5 flex-1 flex flex-col">
                      <p className="text-[11px] font-mono text-forest-600 dark:text-emerald-400">
                        {vid.level} · {vid.variant}
                      </p>
                      <p className="text-sm font-medium text-stone-900 dark:text-stone-100 line-clamp-2 flex-1">
                        {vid.title}
                      </p>
                      {linkedLesson && (
                        <button
                          type="button"
                          onClick={() => onOpenLesson(linkedLesson)}
                          className="text-xs font-medium text-terracotta-600 dark:text-terracotta-400 hover:underline text-left cursor-pointer pt-1"
                        >
                          Ouvrir la leçon →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Video Modal */}
      {playingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-3xl bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-900/70 rounded-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto dl-card">
            <button
              type="button"
              onClick={() => setPlayingVideo(null)}
              className="absolute top-3.5 right-3.5 w-10 h-10 flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="pr-10">
              <p className="text-xs font-mono text-forest-600 dark:text-emerald-400">
                {playingVideo.level} · {playingVideo.variant}
              </p>
              <h3 className="font-display text-2xl font-semibold mt-0.5 text-stone-900 dark:text-stone-50">
                {playingVideo.title}
              </h3>
            </div>
            <VideoPlayer
              url={playingVideo.url}
              title={playingVideo.title}
              thumbnailUrl={playingVideo.thumbnailUrl}
            />
            {(playingVideo.pedagogicalNote || playingVideo.description) && (
              <p className="text-sm text-stone-600 dark:text-stone-300 whitespace-pre-line leading-relaxed">
                {playingVideo.pedagogicalNote || playingVideo.description}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
