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
    if (!pref) return lessons;
    return lessons.filter((l) => l.variant === 'BOTH' || l.variant === pref);
  }, [lessons, profile?.preferredVariant]);

  const completionPercent = useMemo(() => {
    const total = visibleLessons.length;
    if (total === 0) return 0;
    const completedIds = new Set(completedProgress.map((p) => p.lessonId));
    const done = visibleLessons.filter((l) => completedIds.has(l.id)).length;
    return Math.round((done / total) * 100);
  }, [visibleLessons, completedProgress]);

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

  // Real chart series built STRICTLY from the learner's real evaluation results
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

  const recentActivities = useMemo(() => {
    const items: { id: string; title: string; meta: string; ts: number }[] = [];
    for (const r of results.slice(0, 5)) {
      items.push({
        id: `res-${r.id}`,
        title: `Évaluation · ${r.lessonTitle}`,
        meta: `${r.scorePercent}% · ${r.correctCount}/${r.totalQuestions} réussis · ${formatShortDate(r.createdAt)}`,
        ts: toMillis(r.createdAt),
      });
    }
    for (const p of progress.slice(0, 5)) {
      items.push({
        id: `prog-${p.id}`,
        title: `${p.status === 'completed' ? 'Leçon terminée' : 'Leçon ouverte'} · ${p.lessonTitle}`,
        meta: `${p.level} · ${p.variant} · ${formatShortDate(p.updatedAt)}`,
        ts: toMillis(p.updatedAt),
      });
    }
    return items.sort((a, b) => b.ts - a.ts).slice(0, 6);
  }, [results, progress]);

  const newestLessons = useMemo(() => {
    return [...visibleLessons]
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
      .slice(0, 4);
  }, [visibleLessons]);

  const saveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const clamped = Math.max(1, Math.min(20, Number(goalInput) || 1));
    await onUpdateDailyGoal(clamped);
    setEditingGoal(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            Votre tableau de bord personnel
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
            Connectez-vous pour enregistrer vos cours terminés, suivre votre objectif quotidien et consulter vos graphiques de progression basés sur vos véritables résultats.
          </p>
        </div>
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
              Aucune statistique inventée
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Votre espace personnel démarre à 0 % et reflète uniquement votre travail réel.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Créer un compte
            </button>
            <button
              type="button"
              onClick={() => onOpenCourses()}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Voir les cours
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Personalized Welcome Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 mb-1">
            Espace apprenant · {profile?.preferredVariant === 'PT-BR' ? 'Portugais brésilien' : 'Portugais européen'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
            Bonjour, {profile?.displayName || 'Apprenant'}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
            {lastLesson
              ? `Dernier cours consulté : ${lastLesson.title} (${lastLesson.level})`
              : 'Sélectionnez votre première leçon pour commencer.'}
          </p>
        </div>

        {lastLesson && (
          <button
            type="button"
            onClick={() => onOpenLesson(lastLesson)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reprendre le dernier cours
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* CEFR Journey Strip */}
      <section className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
            Votre parcours CECRL (A1 à C2)
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.('progress')}
            className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            Voir ma progression →
          </button>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {CEFR_LEVELS.map((lvl) => {
            const isCurrent = lvl === currentLevel;
            const lvlLessons = visibleLessons.filter((l) => l.level === lvl);
            const lvlPassed = lvlLessons.filter((l) =>
              results.some((r) => r.lessonId === l.id && r.scorePercent >= 60),
            ).length;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onOpenCourses(lvl)}
                className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  isCurrent
                    ? 'border-forest-600 bg-forest-50 dark:bg-elevated-dark dark:border-emerald-500'
                    : 'border-stone-200 dark:border-emerald-950/70 hover:bg-canvas-light dark:hover:bg-elevated-dark/60'
                }`}
              >
                <p className={`font-mono text-sm font-semibold ${isCurrent ? 'text-forest-600 dark:text-emerald-400' : 'text-stone-800 dark:text-stone-200'}`}>
                  {lvl}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                  {lvlPassed}/{lvlLessons.length}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Upcoming Live Classes Card */}
      <section className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Prochains cours en direct
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('live')}
            className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            Voir tous les directs →
          </button>
        </div>
        {(() => {
          const upcoming = liveSessions
            .filter((s) => isSessionActiveNow(s) || s.status === 'scheduled')
            .slice(0, 3);
          if (upcoming.length === 0) {
            return (
              <p className="text-sm text-stone-500 dark:text-stone-400">
                Aucun cours en direct n’est programmé pour le moment. Les prochaines séances créées par David s’afficheront ici.
              </p>
            );
          }
          return (
            <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
              {upcoming.map((s) => {
                const liveNow = isSessionActiveNow(s);
                return (
                  <div key={s.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium flex items-center gap-1.5 text-stone-500 dark:text-stone-400">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>{liveNow ? 'En direct maintenant' : formatLiveDateTime(s.scheduledAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{s.level}</span>
                      </p>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate mt-0.5">
                        {s.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate?.('live')}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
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
          );
        })()}
      </section>

      {/* Real 4-Column Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl overflow-hidden">
        <div className="p-5 border-r border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Niveau actuel</span>
            <BookOpen className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {currentLevel}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {CEFR_LABELS[currentLevel].name}
          </p>
        </div>

        <div className="p-5 border-r border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Progression globale</span>
            <TrendingUp className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {completionPercent}%
          </p>
          <div className="mt-2 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1B4D89] dark:bg-[#60A5FA] transition-all duration-300"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>

        <div className="p-5 border-r border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Leçons terminées</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {completedProgress.length}
            <span className="text-sm font-normal text-slate-400 ml-1">
              / {visibleLessons.length}
            </span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Enregistrées sur votre compte
          </p>
        </div>

        <div className="p-5 border-r border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Objectif quotidien</span>
            <Target className="w-4 h-4 text-[#9C7222] dark:text-[#D4AD5F]" />
          </div>
          {editingGoal ? (
            <form onSubmit={saveGoal} className="flex items-center gap-2 mt-1">
              <input
                type="number"
                min={1}
                max={20}
                value={goalInput}
                onChange={(e) => setGoalInput(Number(e.target.value))}
                className="w-16 px-2 py-1 text-sm font-mono bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-md"
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-xs font-medium text-white bg-[#1B4D89] rounded-md cursor-pointer"
              >
                OK
              </button>
              <button
                type="button"
                onClick={() => setEditingGoal(false)}
                className="text-xs text-slate-500 hover:underline cursor-pointer"
              >
                Annuler
              </button>
            </form>
          ) : (
            <>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {completedTodayCount}
                <span className="text-sm font-normal text-slate-400 ml-1">
                  / {dailyGoal} aujourd’hui
                </span>
              </p>
              <button
                type="button"
                onClick={() => setEditingGoal(true)}
                className="text-xs text-[#1B4D89] dark:text-[#60A5FA] hover:underline mt-1 cursor-pointer"
              >
                Modifier l’objectif
              </button>
            </>
          )}
        </div>
      </div>

      {/* Prominent Daily Challenge Section */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-[#9C7222] dark:text-[#D4AD5F]" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium text-[#9C7222] dark:text-[#D4AD5F]">
                Défi du jour · Gratuit pour tous · Série : {profile?.streakCurrent ?? 0} j
              </p>
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50 truncate">
                {activeChallenge ? activeChallenge.title : 'Aucun défi publié pour aujourd’hui'}
              </h2>
              {activeChallenge ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Niveau {activeChallenge.level} · {CHALLENGE_CATEGORY_LABELS[activeChallenge.category]} ·{' '}
                  {activeChallenge.questions.length} question{activeChallenge.questions.length > 1 ? 's' : ''}
                  {(() => {
                    const done = challengeAttempts.find((a) => a.dateKey === activeChallenge.dateKey);
                    return done
                      ? ` · Participé : ${done.correctCount}/${done.totalQuestions} (${done.scorePercent}%)`
                      : ' · Pas encore réalisé';
                  })()}
                </p>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Consultez vos participations passées ou revenez bientôt pour le prochain défi.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activePollsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate?.('polls')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <BarChart2 className="w-3.5 h-3.5 text-[#1B4D89] dark:text-[#60A5FA]" />
                {activePollsCount} sondage{activePollsCount > 1 ? 's' : ''}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate?.('challenges')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] dark:bg-[#2563A6] dark:hover:bg-[#1B4D89] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {activeChallenge
                ? challengeAttempts.some((a) => a.dateKey === activeChallenge.dateKey)
                  ? 'Revoir le défi'
                  : 'Commencer le défi'
                : 'Voir l’historique'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Recent Challenge History */}
        {challengeAttempts.length > 0 && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Derniers défis réalisés
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {challengeAttempts.slice(0, 3).map((att) => (
                <div
                  key={att.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0F151E] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {att.challengeTitle || `Défi ${att.dateKey}`}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">{att.dateKey}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#1B4D89] dark:text-[#60A5FA] tabular-nums shrink-0">
                    {att.correctCount}/{att.totalQuestions}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Announcements Section */}
      {announcements.filter((a) => a.published).length > 0 && (
        <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-iris-600 dark:text-iris-400" />
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                Actualités récentes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('news')}
              className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Toutes les actualités →
            </button>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
            {[...announcements]
              .filter((a) => a.published)
              .sort((a, b) => Number(b.pinned) - Number(a.pinned) || toMillis(b.createdAt) - toMillis(a.createdAt))
              .slice(0, 4)
              .map((ann) => {
                const target = ann.actionTarget as 'courses' | 'challenges' | 'polls' | 'support' | 'live' | undefined;
                const canNavigate = target && ['courses', 'challenges', 'polls', 'support', 'live'].includes(target);
                return (
                  <div key={ann.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        {ann.pinned && (
                          <span className="inline-flex items-center gap-1 text-terracotta-600 dark:text-terracotta-400 font-medium">
                            <Pin className="w-3 h-3" />
                            Épinglé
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
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {ann.title}
                      </p>
                      <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed whitespace-pre-line">
                        {ann.body}
                      </p>
                    </div>
                    {ann.actionLabel && canNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate?.(target)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 self-start cursor-pointer"
                      >
                        {ann.actionLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* Main Split: Real Evolution Chart + Latest Scores */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                Évolution de vos résultats
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Courbe alimentée exclusivement par vos évaluations terminées
              </p>
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6">
              <Award className="w-6 h-6 text-slate-400 mb-3" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Votre graphique apparaîtra dès votre première évaluation
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                Terminez les exercices d’une leçon pour suivre l’évolution réelle de vos scores.
              </p>
              {lastLesson && (
                <button
                  type="button"
                  onClick={() => onOpenLesson(lastLesson)}
                  className="mt-4 px-4 py-2 text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] border border-[#1B4D89]/30 dark:border-[#60A5FA]/30 hover:bg-[#F0F5FB] dark:hover:bg-[#1B4D89]/20 rounded-lg transition-colors cursor-pointer"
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
                        stopOpacity={0.25}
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
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#57534E' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#57534E' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#131D18' : '#FDFCF9',
                      borderColor: theme === 'dark' ? '#1F362B' : '#D6D3CB',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${String(value)} %`, 'Score']}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke={theme === 'dark' ? '#34D399' : '#185138'}
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#scoreFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Dernières notes */}
        <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 flex flex-col">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50 mb-4">
            Dernières notes
          </h2>
          {latestScores.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 my-auto py-8 text-center">
              Aucun résultat enregistré pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {latestScores.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {r.lessonTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {r.level} · {r.correctCount}/{r.totalQuestions} · {formatShortDate(r.createdAt)}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#1B4D89] dark:text-[#60A5FA] tabular-nums shrink-0">
                    {r.scorePercent}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Split: Recent Activities & New Lessons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
              Dernières activités
            </h2>
          </div>
          {recentActivities.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              Vos ouvertures de leçons et évaluations récentes s’afficheront ici.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {recentActivities.map((act) => (
                <div key={act.id} className="py-3">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {act.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {act.meta}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                Cours disponibles
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenCourses()}
              className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              Tout voir
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {newestLessons.map((lesson) => (
              <button
                key={lesson.id}
                type="button"
                onClick={() => onOpenLesson(lesson)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:text-[#1B4D89] dark:hover:text-[#60A5FA] transition-colors cursor-pointer group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-[#1B4D89] dark:group-hover:text-[#60A5FA] truncate">
                    {lesson.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {lesson.level} · {lesson.variant === 'BOTH' ? 'PT-PT / PT-BR' : lesson.variant} · {lesson.durationMinutes} min
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Pedagogical Videos & Associated Lessons/Exercises */}
      {(() => {
        const videoAssets = mediaAssets.filter(
          (m) => m.published && (m.kind === 'video' || m.kind === 'external_link'),
        );
        if (videoAssets.length === 0) return null;
        return (
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                Vidéos pédagogiques &amp; exercices associés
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
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0F151E] overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPlayingVideo(vid)}
                      className="relative aspect-video bg-slate-900 flex items-center justify-center overflow-hidden cursor-pointer group"
                    >
                      {vid.thumbnailUrl && isValidHttpsUrl(vid.thumbnailUrl) ? (
                        <img
                          src={vid.thumbnailUrl}
                          alt={vid.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <Film className="w-8 h-8 text-slate-600" />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition-colors">
                        <span className="w-11 h-11 rounded-full bg-white/95 text-[#1B4D89] flex items-center justify-center shadow-sm">
                          <Play className="w-5 h-5 ml-0.5" />
                        </span>
                      </span>
                    </button>
                    <div className="p-3.5 space-y-2 flex-1 flex flex-col">
                      <div className="flex-1">
                        <p className="text-[11px] font-mono text-[#1B4D89] dark:text-[#60A5FA]">
                          {vid.level} · {vid.variant}
                        </p>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2 mt-0.5">
                          {vid.title}
                        </p>
                      </div>
                      {linkedLesson && (
                        <button
                          type="button"
                          onClick={() => onOpenLesson(linkedLesson)}
                          className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline text-left cursor-pointer"
                        >
                          Ouvrir la leçon associée →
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

      {/* In-app Video Player Modal */}
      {playingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="relative w-full max-w-3xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setPlayingVideo(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="pr-8">
              <p className="text-xs font-mono text-[#1B4D89] dark:text-[#60A5FA]">
                {playingVideo.level} · {playingVideo.variant}
              </p>
              <h3 className="font-display text-2xl font-semibold mt-0.5">{playingVideo.title}</h3>
            </div>
            <VideoPlayer
              url={playingVideo.url}
              title={playingVideo.title}
              thumbnailUrl={playingVideo.thumbnailUrl}
            />
            {(playingVideo.pedagogicalNote || playingVideo.description) && (
              <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {playingVideo.pedagogicalNote || playingVideo.description}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
