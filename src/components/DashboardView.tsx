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
  CEFR_LABELS,
  type CEFRLevel,
  type ExerciseResult,
  type Lesson,
  type LessonProgress,
  type ThemeMode,
  type UserProfile,
} from '../types';
import { formatDateKey, formatShortDate, toMillis } from '../lib/videoUtils';

interface DashboardViewProps {
  profile: UserProfile | null;
  isAuthenticated: boolean;
  lessons: Lesson[];
  progress: LessonProgress[];
  results: ExerciseResult[];
  theme: ThemeMode;
  onOpenLesson: (lesson: Lesson) => void;
  onOpenCourses: (level?: CEFRLevel) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onUpdateDailyGoal: (goal: number) => Promise<void>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  isAuthenticated,
  lessons,
  progress,
  results,
  theme,
  onOpenLesson,
  onOpenCourses,
  onOpenAuth,
  onUpdateDailyGoal,
}) => {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(profile?.dailyGoalLessons ?? 1);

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
          <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-1">
            Espace apprenant · {profile?.preferredVariant === 'PT-BR' ? 'Portugais brésilien' : 'Portugais européen'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            Bonjour, {profile?.displayName || 'Apprenant'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {lastLesson
              ? `Dernière leçon : ${lastLesson.title} (${lastLesson.level})`
              : 'Sélectionnez votre première leçon pour commencer.'}
          </p>
        </div>

        {lastLesson && (
          <button
            type="button"
            onClick={() => onOpenLesson(lastLesson)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] dark:bg-[#2563A6] dark:hover:bg-[#1B4D89] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Continuer mon apprentissage
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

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
                        stopColor={theme === 'dark' ? '#60A5FA' : '#1B4D89'}
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor={theme === 'dark' ? '#60A5FA' : '#1B4D89'}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={theme === 'dark' ? '#1E293B' : '#E2E8F0'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#0F151E' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${String(value)} %`, 'Score']}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke={theme === 'dark' ? '#60A5FA' : '#1B4D89'}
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
    </div>
  );
};
