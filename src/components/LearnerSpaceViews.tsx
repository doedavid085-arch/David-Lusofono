import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  Mail,
  Moon,
  Save,
  Sun,
  TrendingUp,
  User,
} from 'lucide-react';
import {
  CEFR_LABELS,
  CEFR_LEVELS,
  type CEFRLevel,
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

// ---- Ma progression ----

interface ProgressViewProps {
  profile: UserProfile | null;
  isAuthenticated: boolean;
  courses: Course[];
  lessons: Lesson[];
  progress: LessonProgress[];
  results: ExerciseResult[];
  onOpenLesson: (lesson: Lesson) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  profile,
  isAuthenticated,
  courses,
  lessons,
  progress,
  results,
  onOpenLesson,
  onOpenAuth,
}) => {
  const consultedIds = useMemo(() => new Set(progress.map((p) => p.lessonId)), [progress]);
  const passedExerciseLessonIds = useMemo(
    () => new Set(results.filter((r) => r.scorePercent >= 60).map((r) => r.lessonId)),
    [results],
  );
  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.status === 'completed').map((p) => p.lessonId)),
    [progress],
  );

  if (!isAuthenticated) {
    return (
      <div className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-8 space-y-4 max-w-2xl">
        <h1 className="font-display text-3xl font-semibold">Ma progression</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Connectez-vous pour suivre vos leçons consultées et vos exercices réussis par niveau CECRL.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-5 py-2.5 text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-lg cursor-pointer"
        >
          Se connecter
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 mb-1">
          Données réelles uniquement · Niveau {profile?.currentLevel ?? 'A1'} ({CEFR_LABELS[profile?.currentLevel ?? 'A1'].name})
        </p>
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
          Ma progression
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
          Distinction claire entre les leçons consultées et les séries d’exercices réussies (60 % ou plus).
        </p>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-l border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl overflow-hidden">
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 mb-2">
            <span>Leçons consultées</span>
            <BookOpen className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums">
            {consultedIds.size}
            <span className="text-sm font-normal text-stone-400 ml-1">/ {lessons.length}</span>
          </p>
        </div>
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 mb-2">
            <span>Exercices réussis</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums">
            {passedExerciseLessonIds.size}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">Leçons validées à ≥ 60 %</p>
        </div>
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 mb-2">
            <span>Leçons terminées</span>
            <TrendingUp className="w-4 h-4 text-iris-600 dark:text-iris-400" />
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums">
            {completedIds.size}
          </p>
        </div>
      </div>

      {/* By Level */}
      <div className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl divide-y divide-stone-200 dark:divide-emerald-950/70">
        {CEFR_LEVELS.map((lvl) => {
          const levelLessons = lessons.filter((l) => l.level === lvl && l.published);
          const consulted = levelLessons.filter((l) => consultedIds.has(l.id)).length;
          const passed = levelLessons.filter((l) => passedExerciseLessonIds.has(l.id)).length;
          const pct = levelLessons.length > 0 ? Math.round((passed / levelLessons.length) * 100) : 0;

          return (
            <div key={lvl} className="p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-sm font-semibold text-forest-600 dark:text-emerald-400">
                    {lvl}
                  </span>
                  <span className="text-sm font-medium text-stone-900 dark:text-stone-100 ml-2">
                    {CEFR_LABELS[lvl].name}
                  </span>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {CEFR_LABELS[lvl].subtitle}
                  </p>
                </div>
                <div className="text-xs font-mono tabular-nums text-stone-600 dark:text-stone-300">
                  {consulted} consultée{consulted > 1 ? 's' : ''} · {passed} réussie{passed > 1 ? 's' : ''} / {levelLessons.length}
                </div>
              </div>
              <div className="h-2 w-full bg-stone-200/80 dark:bg-elevated-dark rounded-full overflow-hidden">
                <div
                  className="h-full bg-forest-600 dark:bg-emerald-500 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Course breakdown */}
      {courses.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold">Parcours récents</h2>
          <div className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl divide-y divide-stone-200 dark:divide-emerald-950/70">
            {progress.length === 0 ? (
              <p className="p-6 text-sm text-stone-500">
                Ouvrez une première leçon pour voir votre avancement apparaître ici.
              </p>
            ) : (
              progress.slice(0, 10).map((p) => {
                const lessonObj = lessons.find((l) => l.id === p.lessonId);
                const passed = passedExerciseLessonIds.has(p.lessonId);
                return (
                  <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                        {p.lessonTitle}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {p.level} · {p.variant} ·{' '}
                        {passed
                          ? `Exercice réussi (${p.bestScore}%)`
                          : p.status === 'completed'
                            ? 'Leçon terminée'
                            : 'Leçon consultée'}
                      </p>
                    </div>
                    {lessonObj && (
                      <button
                        type="button"
                        onClick={() => onOpenLesson(lessonObj)}
                        className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Ouvrir
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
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
    if (results.length === 0) return { avgPct: 0, passedCount: 0, total: 0 };
    const avgPct = Math.round(results.reduce((s, r) => s + r.scorePercent, 0) / results.length);
    const passedCount = results.filter((r) => r.scorePercent >= 60).length;
    return { avgPct, passedCount, total: results.length };
  }, [results]);

  if (!isAuthenticated) {
    return (
      <div className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-8 space-y-4 max-w-2xl">
        <h1 className="font-display text-3xl font-semibold">Mes résultats</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Connectez-vous pour consulter l’historique de vos évaluations et notes sur 10.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-5 py-2.5 text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-lg cursor-pointer"
        >
          Se connecter
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-iris-600 dark:text-iris-400 mb-1">
          Historique vérifié · Évaluations terminées
        </p>
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
          Mes résultats
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-l border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl overflow-hidden">
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <p className="text-xs text-stone-500">Séries terminées</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{stats.total}</p>
        </div>
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <p className="text-xs text-stone-500">Moyenne réelle</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
            {stats.total > 0 ? `${stats.avgPct} %` : '—'}
          </p>
        </div>
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <p className="text-xs text-stone-500">Séries réussies (≥ 60 %)</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{stats.passedCount}</p>
        </div>
      </div>

      <div className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl overflow-hidden">
        {results.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Award className="w-6 h-6 text-stone-400 mx-auto" />
            <p className="text-sm font-medium">Aucun résultat enregistré pour le moment.</p>
            <p className="text-xs text-stone-500">
              Terminez une série d’exercices dans une leçon pour enregistrer votre score sur 10 et votre pourcentage.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-xs text-stone-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Leçon</th>
                  <th className="py-3 px-4 font-medium">Niveau</th>
                  <th className="py-3 px-4 font-medium text-right">Note / 10</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-4 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-emerald-950/70">
                {results.map((r) => {
                  const score10 =
                    r.totalQuestions > 0
                      ? Math.round((r.correctCount / r.totalQuestions) * 10 * 10) / 10
                      : 0;
                  return (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-medium text-stone-900 dark:text-stone-100">
                        {r.lessonTitle}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-stone-600 dark:text-stone-400">
                        {r.level}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {score10}/10
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                          r.scorePercent >= 60
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-terracotta-600 dark:text-terracotta-400'
                        }`}
                      >
                        {r.scorePercent} %
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-stone-500">
                        {formatShortDate(r.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
      <div className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-8 space-y-4 max-w-2xl">
        <h1 className="font-display text-3xl font-semibold">Mon profil</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Connectez-vous pour gérer votre profil d’apprentissage.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-5 py-2.5 text-sm font-medium text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-lg cursor-pointer"
        >
          Se connecter
        </button>
      </div>
    );
  }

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
    <div className="max-w-2xl space-y-6">
      <div>
        <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 mb-1">
          {isAdmin ? 'Administrateur principal' : 'Compte apprenant'} · {profile.email}
        </p>
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
          Mon profil
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-stone-200 dark:border-emerald-950/70">
          <div className="w-11 h-11 rounded-full bg-forest-50 dark:bg-elevated-dark flex items-center justify-center text-forest-600 dark:text-emerald-400">
            <User className="w-5 h-5" />
          </div>
          <div>
            <p className="font-medium text-stone-900 dark:text-stone-100">{profile.displayName}</p>
            <p className="text-xs text-stone-500">{profile.email}</p>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-600 dark:text-stone-300">Nom affiché</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">Variante</span>
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as VariantChoice)}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="PT-PT">PT-PT · Européen</option>
              <option value="PT-BR">PT-BR · Brésilien</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">Niveau</span>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as CEFRLevel)}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l} · {CEFR_LABELS[l].name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">Objectif / jour</span>
            <input
              type="number"
              min={1}
              max={20}
              value={goal}
              onChange={(e) => setGoal(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
          </label>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          {savedMsg && (
            <span className="text-xs text-emerald-700 dark:text-emerald-400">{savedMsg}</span>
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
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
          Paramètres
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
          Apparence, fuseau horaire et préférences de rappels pédagogiques par e-mail.
        </p>
      </div>

      {/* Appearance */}
      <section className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold">Apparence</h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Mode actuel : {theme === 'light' ? 'Clair (blanc cassé)' : 'Sombre (vert profond)'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-stone-300 dark:border-emerald-900/60 rounded-lg hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          {theme === 'light' ? 'Passer en sombre' : 'Passer en clair'}
        </button>
      </section>

      {/* Inactivity Email Reminders */}
      <section className="border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Mail className="w-5 h-5 text-forest-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold">
              Rappels d’inactivité par e-mail
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              Après <strong>une journée civile complète</strong> sans activité pédagogique (leçon ouverte, exercice terminé ou défi du jour), un rappel bienveillant vous encourage à reprendre votre portugais.
            </p>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 cursor-pointer">
          <span className="text-sm font-medium">Recevoir les rappels d’étude par e-mail</span>
          <input
            type="checkbox"
            checked={reminderPrefs.emailRemindersEnabled}
            onChange={(e) => onUpdateReminderPrefs({ emailRemindersEnabled: e.target.checked })}
            className="w-4 h-4 accent-forest-600"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
            Fuseau horaire de référence
          </span>
          <select
            value={reminderPrefs.timezone}
            onChange={(e) => onUpdateReminderPrefs({ timezone: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          >
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>
        </label>

        <div className="p-3.5 rounded-lg bg-iris-50 dark:bg-iris-600/15 border border-iris-100 dark:border-iris-400/25 text-xs text-stone-700 dark:text-stone-200 space-y-1">
          <p className="font-medium flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-iris-600 dark:text-iris-400" />
            État local : {formatReminderStatusLabel(eligibility)}
          </p>
          <p className="text-stone-600 dark:text-stone-300">
            Dernière activité enregistrée sur cet appareil :{' '}
            {reminderPrefs.lastActivityAtMs
              ? formatShortDate(reminderPrefs.lastActivityAtMs)
              : 'Aucune encore'}{' '}
            ({eligibility.timezone}).
          </p>
          <p className="text-stone-500 dark:text-stone-400">
            Remarque : l’envoi réel d’e-mails automatiques est préparé mais pas encore actif tant qu’un fournisseur gratuit sans carte bancaire (Brevo 300/j ou Resend 100/j) n’est pas connecté. Ces préférences sont enregistrées localement en attendant la publication des règles Firestore.
          </p>
        </div>
      </section>
    </div>
  );
};
