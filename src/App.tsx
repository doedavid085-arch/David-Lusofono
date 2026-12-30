import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  ShieldCheck,
  MessageCircle,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Home,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { CoursesView } from './components/CoursesView';
import { LessonPlayerView } from './components/LessonPlayerView';
import { AdminView } from './components/AdminView';
import { SupportView } from './components/SupportView';
import {
  getCurrentLocalProfile,
  getLocalAdminMode,
  loadCurriculum,
  loadLearnerProgress,
  loadLearnerResults,
  markLessonCompleted,
  recordEvaluationResult,
  recordLessonStarted,
  signOutLocalProfile,
  updateUserPreferences,
} from './lib/dataService';
import {
  ADMIN_EMAIL,
  type CEFRLevel,
  type Course,
  type CourseModule,
  type Exercise,
  type ExerciseResult,
  type Lesson,
  type LessonProgress,
  type ThemeMode,
  type UserProfile,
  type VariantChoice,
} from './types';

type AppView = 'landing' | 'dashboard' | 'courses' | 'lesson' | 'admin' | 'support';

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('dl_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [view, setView] = useState<AppView>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(() => getCurrentLocalProfile());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [hasDatabaseContent, setHasDatabaseContent] = useState(true);

  const [progress, setProgress] = useState<LessonProgress[]>([]);
  const [results, setResults] = useState<ExerciseResult[]>([]);

  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [courseFilterLevel, setCourseFilterLevel] = useState<CEFRLevel | 'ALL'>('ALL');
  const [localVariant, setLocalVariant] = useState<VariantChoice>('PT-PT');

  const isAuthenticated = Boolean(profile);
  const isAdmin = Boolean(
    profile && (profile.email.toLowerCase() === ADMIN_EMAIL.toLowerCase() || getLocalAdminMode()),
  );
  const preferredVariant: VariantChoice = profile?.preferredVariant ?? localVariant;

  // Apply Tailwind v4 `.dark` class cleanly to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('dl_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      if (profile) {
        void updateUserPreferences(profile.uid, { themePreference: next });
      }
      return next;
    });
  }, [profile]);

  const refreshCurriculum = useCallback(async (adminFlag: boolean) => {
    const bundle = await loadCurriculum(adminFlag);
    setCourses(bundle.courses);
    setModules(bundle.modules);
    setLessons(bundle.lessons);
    setExercises(bundle.exercises);
    setHasDatabaseContent(bundle.hasDatabaseContent);
  }, []);

  const refreshLearnerData = useCallback(async (uid: string) => {
    const [prog, res] = await Promise.all([
      loadLearnerProgress(uid),
      loadLearnerResults(uid),
    ]);
    setProgress(prog);
    setResults(res);
  }, []);

  useEffect(() => {
    void refreshCurriculum(isAdmin);
    if (profile) {
      void refreshLearnerData(profile.uid);
    } else {
      setProgress([]);
      setResults([]);
    }
  }, [profile, isAdmin, refreshCurriculum, refreshLearnerData]);

  const openAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleEnterWorkspace = (
    targetView: 'dashboard' | 'courses' | 'support' = 'dashboard',
    level?: CEFRLevel,
    variant?: VariantChoice,
  ) => {
    if (level) setCourseFilterLevel(level);
    if (variant) {
      setLocalVariant(variant);
      if (profile) {
        void updateUserPreferences(profile.uid, { preferredVariant: variant }).then((updated) => {
          if (updated) setProfile(updated);
        });
      }
    }
    setView(targetView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLesson = async (lesson: Lesson) => {
    setActiveLesson(lesson);
    setView('lesson');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (profile) {
      await recordLessonStarted(profile.uid, lesson, preferredVariant);
      await refreshLearnerData(profile.uid);
    }
  };

  const handleChangeVariant = async (variant: VariantChoice) => {
    setLocalVariant(variant);
    if (profile) {
      const updated = await updateUserPreferences(profile.uid, { preferredVariant: variant });
      if (updated) setProfile(updated);
    }
  };

  const handleUpdateDailyGoal = async (goal: number) => {
    if (!profile) return;
    const updated = await updateUserPreferences(profile.uid, { dailyGoalLessons: goal });
    if (updated) setProfile(updated);
  };

  const handleLogout = () => {
    signOutLocalProfile();
    setProfile(null);
    setProgress([]);
    setResults([]);
    setView('landing');
    setMobileMenuOpen(false);
  };

  const navItems = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'courses', label: 'Mes cours', icon: BookOpen },
    { id: 'support', label: 'Besoin d’aide ?', icon: MessageCircle },
    ...(isAdmin ? [{ id: 'admin', label: 'Administration', icon: ShieldCheck }] : []),
  ];

  return (
    <ErrorBoundary>
      {view === 'landing' ? (
        <LandingPage
          theme={theme}
          onToggleTheme={toggleTheme}
          isAuthenticated={isAuthenticated}
          onOpenAuth={openAuth}
          onEnterWorkspace={handleEnterWorkspace}
        />
      ) : (
        <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0B1017] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F151E] sticky top-0 h-screen">
            <div className="p-6 border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setView('landing')}
                className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 hover:text-[#1B4D89] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
              >
                DAVID LUSÓFONO
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Aprenda português.
              </p>
            </div>

            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id || (view === 'lesson' && item.id === 'courses');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id as AppView)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F0F5FB] dark:bg-[#1B4D89]/25 text-[#1B4D89] dark:text-[#60A5FA]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-lg transition-colors cursor-pointer"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                {theme === 'light' ? 'Mode sombre' : 'Mode clair'}
              </button>
              <button
                type="button"
                onClick={() => setView('landing')}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-lg transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Accueil public
              </button>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Fermer la session locale
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="w-full px-3.5 py-2.5 text-xs font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors cursor-pointer"
                >
                  Ouvrir mon espace
                </button>
              )}
            </div>
          </aside>

          {/* Mobile Header */}
          <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F151E]/95 backdrop-blur-sm flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('landing')}
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-50"
            >
              DAVID LUSÓFONO
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 text-slate-600 dark:text-slate-300 cursor-pointer"
                aria-label="Basculer le thème"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="p-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                aria-label="Menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </header>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F151E] p-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setView(item.id as AppView);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Déconnexion
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuth('login');
                  }}
                  className="w-full py-2.5 text-sm font-medium text-white bg-[#1B4D89] rounded-lg cursor-pointer"
                >
                  Ouvrir mon espace
                </button>
              )}
            </div>
          )}

          {/* Main Workspace Content */}
          <main className="flex-1 p-6 sm:p-8 lg:p-10 max-w-6xl w-full mx-auto">
            {view === 'dashboard' && (
              <DashboardView
                profile={profile}
                isAuthenticated={isAuthenticated}
                lessons={lessons}
                progress={progress}
                results={results}
                theme={theme}
                onOpenLesson={handleOpenLesson}
                onOpenCourses={(lvl) => {
                  setCourseFilterLevel(lvl || 'ALL');
                  setView('courses');
                }}
                onOpenAuth={openAuth}
                onUpdateDailyGoal={handleUpdateDailyGoal}
              />
            )}

            {view === 'courses' && (
              <CoursesView
                courses={courses}
                modules={modules}
                lessons={lessons}
                exercises={exercises}
                progress={progress}
                preferredVariant={preferredVariant}
                initialLevel={courseFilterLevel}
                hasDatabaseContent={hasDatabaseContent}
                onSelectLesson={handleOpenLesson}
                onChangeVariant={handleChangeVariant}
              />
            )}

            {view === 'lesson' && activeLesson && (
              <LessonPlayerView
                lesson={activeLesson}
                exercises={exercises}
                isAuthenticated={isAuthenticated}
                preferredVariant={preferredVariant}
                isCompleted={progress.some(
                  (p) => p.lessonId === activeLesson.id && p.status === 'completed',
                )}
                bestScore={
                  progress.find((p) => p.lessonId === activeLesson.id)?.bestScore ?? 0
                }
                onBack={() => setView('courses')}
                onOpenAuth={openAuth}
                onMarkCompleted={async () => {
                  if (!profile) return;
                  await markLessonCompleted(profile.uid, activeLesson, preferredVariant);
                  await refreshLearnerData(profile.uid);
                }}
                onSaveEvaluation={async (summary) => {
                  if (!profile) return;
                  await recordEvaluationResult({
                    uid: profile.uid,
                    lesson: activeLesson,
                    variant: preferredVariant,
                    ...summary,
                  });
                  await refreshLearnerData(profile.uid);
                }}
              />
            )}

            {view === 'admin' && isAdmin && profile && (
              <AdminView
                adminUid={profile.uid}
                courses={courses}
                modules={modules}
                lessons={lessons}
                exercises={exercises}
                hasDatabaseContent={hasDatabaseContent}
                onRefresh={() => refreshCurriculum(true)}
              />
            )}

            {view === 'support' && <SupportView />}
          </main>
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        theme={theme}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(newProfile) => {
          setProfile(newProfile);
          setView('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </ErrorBoundary>
  );
}
