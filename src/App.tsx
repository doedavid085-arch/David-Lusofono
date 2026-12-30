import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Flame,
  BarChart2,
  ShieldCheck,
  MessageCircle,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Home,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { CoursesView } from './components/CoursesView';
import { LessonPlayerView } from './components/LessonPlayerView';
import { ChallengesView, PollsView } from './components/CommunityViews';
import { AdminView } from './components/AdminView';
import { SupportView } from './components/SupportView';
import { auth, getIdTokenResult, onIdTokenChanged, signOut } from './lib/firebase';
import {
  checkAdminDocExists,
  checkIsAdminUser,
  ensureUserProfile,
  loadCurriculum,
  loadLearnerProgress,
  loadLearnerResults,
  markLessonCompleted,
  recordEvaluationResult,
  recordLessonStarted,
  updateUserPreferences,
} from './lib/dataService';
import {
  loadAnnouncements,
  loadChallengeAttemptsForUser,
  loadDailyChallenges,
  loadMediaAssets,
  loadPolls,
  loadPollVotes,
} from './lib/communityData';
import { formatDateKey } from './lib/videoUtils';
import {
  ADMIN_EMAIL,
  type Announcement,
  type Category,
  type CEFRLevel,
  type ChallengeAttempt,
  type Course,
  type CourseModule,
  type DailyChallenge,
  type Exercise,
  type ExerciseResult,
  type Lesson,
  type LessonProgress,
  type MediaAsset,
  type Poll,
  type PollVote,
  type ThemeMode,
  type UserProfile,
  type VariantChoice,
} from './types';

type AppView =
  | 'landing'
  | 'dashboard'
  | 'courses'
  | 'lesson'
  | 'challenges'
  | 'polls'
  | 'admin'
  | 'support';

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

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<{
    uid: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
  } | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminEmailNeedsVerification, setAdminEmailNeedsVerification] = useState(false);
  const [recheckingAdmin, setRecheckingAdmin] = useState(false);
  const sessionSeqRef = useRef(0);
  const forcedReloadUidRef = useRef<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  const [categories, setCategories] = useState<Category[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [hasDatabaseContent, setHasDatabaseContent] = useState(true);

  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [challenges, setChallenges] = useState<DailyChallenge[]>([]);
  const [challengeAttempts, setChallengeAttempts] = useState<ChallengeAttempt[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [pollVotes, setPollVotes] = useState<PollVote[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const [progress, setProgress] = useState<LessonProgress[]>([]);
  const [results, setResults] = useState<ExerciseResult[]>([]);

  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [courseFilterLevel, setCourseFilterLevel] = useState<CEFRLevel | 'ALL'>('ALL');
  const [localVariant, setLocalVariant] = useState<VariantChoice>('PT-PT');

  const isAuthenticated = Boolean(firebaseUser && profile);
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

  const refreshContent = useCallback(async (adminFlag: boolean) => {
    const [bundle, media, chals, pollList, votes, anns] = await Promise.all([
      loadCurriculum(adminFlag),
      loadMediaAssets(adminFlag),
      loadDailyChallenges(adminFlag),
      loadPolls(adminFlag),
      loadPollVotes(),
      loadAnnouncements(adminFlag),
    ]);
    setCategories(bundle.categories);
    setCourses(bundle.courses);
    setModules(bundle.modules);
    setLessons(bundle.lessons);
    setExercises(bundle.exercises);
    setHasDatabaseContent(bundle.hasDatabaseContent);
    setMediaAssets(media);
    setChallenges(chals);
    setPolls(pollList);
    setPollVotes(votes);
    setAnnouncements(anns);
  }, []);

  const refreshLearnerData = useCallback(async (uid: string) => {
    const [prog, res, attempts] = await Promise.all([
      loadLearnerProgress(uid),
      loadLearnerResults(uid),
      loadChallengeAttemptsForUser(uid),
    ]);
    setProgress(prog);
    setResults(res);
    setChallengeAttempts(attempts);
  }, []);

  const refreshProfileOnly = useCallback(async () => {
    if (!firebaseUser) return;
    const updated = await ensureUserProfile(
      firebaseUser.uid,
      firebaseUser.email,
      firebaseUser.displayName,
      localVariant,
      theme,
    );
    setProfile(updated);
  }, [firebaseUser, localVariant, theme]);

  const resolveUserSession = useCallback(async (user: typeof auth.currentUser, forceRefresh = false) => {
    const seq = ++sessionSeqRef.current;

    if (!user) {
      forcedReloadUidRef.current = null;
      setFirebaseUser(null);
      setProfile(null);
      setIsAdmin(false);
      setAdminEmailNeedsVerification(false);
      setProgress([]);
      setResults([]);
      setChallengeAttempts([]);
      setAuthReady(true);
      return;
    }

    const normalizedAdminEmail = ADMIN_EMAIL.trim().toLowerCase();
    const initialEmail = (user.email || '').trim().toLowerCase();
    const isAdminCandidate = initialEmail === normalizedAdminEmail;

    // Force fresh server reload + ID token at most ONCE per UID when restored as unverified admin candidate
    // (fixes stale IndexedDB auth cache differences between Chrome and Edge without causing an onIdTokenChanged loop).
    const shouldForceRefresh =
      forceRefresh ||
      (isAdminCandidate && !user.emailVerified && forcedReloadUidRef.current !== user.uid);

    if (shouldForceRefresh) {
      forcedReloadUidRef.current = user.uid;
      try {
        await user.reload();
      } catch {
        // Keep current user snapshot if offline
      }
      if (seq !== sessionSeqRef.current) return;
    }

    let claimEmail = '';
    let claimEmailVerified = false;
    let tokenResultLoaded = false;
    try {
      let tokenResult = await getIdTokenResult(user, shouldForceRefresh);
      if (seq !== sessionSeqRef.current) return;
      tokenResultLoaded = true;
      claimEmail = typeof tokenResult.claims.email === 'string'
        ? tokenResult.claims.email.trim().toLowerCase()
        : '';
      claimEmailVerified = tokenResult.claims.email_verified === true;

      // If the user object reports verified email but the cached ID token is stale,
      // refresh the token once so claims match firestore.rules.
      if (
        !shouldForceRefresh &&
        isAdminCandidate &&
        user.emailVerified &&
        !claimEmailVerified &&
        forcedReloadUidRef.current !== user.uid
      ) {
        forcedReloadUidRef.current = user.uid;
        tokenResult = await getIdTokenResult(user, true);
        if (seq !== sessionSeqRef.current) return;
        claimEmail = typeof tokenResult.claims.email === 'string'
          ? tokenResult.claims.email.trim().toLowerCase()
          : claimEmail;
        claimEmailVerified = tokenResult.claims.email_verified === true;
      }
    } catch {
      // Fallback to user object fields if offline
    }

    const effectiveEmail = (claimEmail || user.email || '').trim();
    const matchesAdminEmailClaim = effectiveEmail.toLowerCase() === normalizedAdminEmail;
    // Match firestore.rules strictly for ADMIN_EMAIL: require token email_verified claim when token loaded.
    const effectiveVerified =
      tokenResultLoaded && matchesAdminEmailClaim
        ? claimEmailVerified
        : Boolean(claimEmailVerified || user.emailVerified);
    const info = {
      uid: user.uid,
      email: effectiveEmail,
      displayName: user.displayName || '',
      emailVerified: effectiveVerified,
    };
    setFirebaseUser(info);

    // Run admin verification INDEPENDENTLY from ensureUserProfile so a slow/failing
    // profile write never blocks or hides the Administration space.
    const adminCheckPromise = checkAdminDocExists(info.uid)
      .then((hasAdminDoc) => {
        if (seq !== sessionSeqRef.current) return;
        const adminStatus = checkIsAdminUser(info.email, info.emailVerified, hasAdminDoc);
        setIsAdmin(adminStatus);
        const matchesAdminEmail = info.email.trim().toLowerCase() === normalizedAdminEmail;
        setAdminEmailNeedsVerification(Boolean(matchesAdminEmail && !adminStatus));
      })
      .catch(() => {
        if (seq !== sessionSeqRef.current) return;
        const adminStatus = checkIsAdminUser(info.email, info.emailVerified, false);
        setIsAdmin(adminStatus);
        const matchesAdminEmail = info.email.trim().toLowerCase() === normalizedAdminEmail;
        setAdminEmailNeedsVerification(Boolean(matchesAdminEmail && !adminStatus));
      });

    const profilePromise = ensureUserProfile(
      info.uid,
      info.email,
      info.displayName,
      'PT-PT',
      readInitialTheme(),
    )
      .then((userProfile) => {
        if (seq !== sessionSeqRef.current) return;
        setProfile(userProfile);
        setTheme(userProfile.themePreference);
      })
      .catch((err) => {
        console.error('Error loading user profile:', err);
      });

    try {
      await Promise.all([adminCheckPromise, profilePromise]);
    } finally {
      if (seq === sessionSeqRef.current) {
        setAuthReady(true);
      }
    }
  }, []);

  const handleRecheckAdmin = useCallback(async () => {
    if (!auth.currentUser) return;
    setRecheckingAdmin(true);
    try {
      await resolveUserSession(auth.currentUser, true);
    } finally {
      setRecheckingAdmin(false);
    }
  }, [resolveUserSession]);

  // Listen to Firebase Auth ID token changes (fires on restore, login, logout, and token refresh)
  useEffect(() => {
    const unsub = onIdTokenChanged(auth, (user) => {
      void resolveUserSession(user, false);
    });

    return () => {
      sessionSeqRef.current += 1;
      unsub();
    };
  }, [resolveUserSession]);

  // Load Firestore data whenever auth or admin status settles
  useEffect(() => {
    if (!authReady) return;
    void refreshContent(isAdmin);
    if (firebaseUser) {
      void refreshLearnerData(firebaseUser.uid);
    }
  }, [authReady, firebaseUser, isAdmin, refreshContent, refreshLearnerData]);

  const activeChallenge = useMemo(() => {
    const today = formatDateKey();
    const publishedPastOrToday = challenges
      .filter((c) => c.published && c.dateKey <= today)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    return publishedPastOrToday[0] || null;
  }, [challenges]);

  const activePollsCount = useMemo(() => {
    const today = formatDateKey();
    return polls.filter((p) => {
      if (!p.published) return false;
      const started = !p.startDate || p.startDate <= today;
      const notEnded = !p.endDate || p.endDate >= today;
      return started && notEnded;
    }).length;
  }, [polls]);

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
        const uid = profile.uid;
        setProfile((prev) => (prev ? { ...prev, preferredVariant: variant } : prev));
        void updateUserPreferences(uid, { preferredVariant: variant });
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
      setProfile((prev) => (prev ? { ...prev, preferredVariant: variant } : prev));
      await updateUserPreferences(profile.uid, { preferredVariant: variant });
    }
  };

  const handleUpdateDailyGoal = async (goal: number) => {
    if (!profile) return;
    setProfile((prev) => (prev ? { ...prev, dailyGoalLessons: goal } : prev));
    await updateUserPreferences(profile.uid, { dailyGoalLessons: goal });
  };

  const handleLogout = async () => {
    await signOut(auth);
    setView('landing');
    setMobileMenuOpen(false);
  };

  const navItems = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'courses', label: 'Mes cours', icon: BookOpen },
    { id: 'challenges', label: 'Défi quotidien', icon: Flame },
    { id: 'polls', label: 'Sondages', icon: BarChart2 },
    { id: 'support', label: 'Besoin d’aide ?', icon: MessageCircle },
    ...(isAdmin ? [{ id: 'admin', label: 'Administration', icon: ShieldCheck }] : []),
  ];

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0B1017] text-slate-700 dark:text-slate-300 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-[#1B4D89] dark:text-[#60A5FA]" />
          <span>Chargement de DAVID LUSÓFONO…</span>
        </div>
      </div>
    );
  }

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
              {profile && (
                <div className="px-3.5 py-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                  {profile.email}
                </div>
              )}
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
                  Se déconnecter
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="w-full px-3.5 py-2.5 text-xs font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors cursor-pointer"
                >
                  Se connecter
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
                  Se connecter
                </button>
              )}
            </div>
          )}

          {/* Main Workspace Content */}
          <main className="flex-1 p-6 sm:p-8 lg:p-10 max-w-6xl w-full mx-auto space-y-6">
            {adminEmailNeedsVerification && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-900 dark:text-amber-100">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                  <span>
                    Votre compte <strong>{ADMIN_EMAIL}</strong> est connecté, mais son adresse e-mail n’est pas marquée comme vérifiée sur cette session. Validez le lien de vérification reçu par e-mail ou reconnectez-vous avec Google pour afficher l’espace Administration.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={recheckingAdmin}
                  onClick={handleRecheckAdmin}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#131A24] border border-amber-300 dark:border-amber-700 rounded-lg hover:bg-amber-100/60 dark:hover:bg-amber-900/40 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${recheckingAdmin ? 'animate-spin' : ''}`} />
                  Revérifier
                </button>
              </div>
            )}

            {view === 'dashboard' && (
              <DashboardView
                profile={profile}
                isAuthenticated={isAuthenticated}
                lessons={lessons}
                progress={progress}
                results={results}
                announcements={announcements}
                activeChallenge={activeChallenge}
                challengeAttempts={challengeAttempts}
                mediaAssets={mediaAssets}
                activePollsCount={activePollsCount}
                theme={theme}
                onOpenLesson={handleOpenLesson}
                onOpenCourses={(lvl) => {
                  setCourseFilterLevel(lvl || 'ALL');
                  setView('courses');
                }}
                onOpenAuth={openAuth}
                onUpdateDailyGoal={handleUpdateDailyGoal}
                onNavigate={(target) => {
                  setView(target);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {view === 'courses' && (
              <CoursesView
                categories={categories}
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

            {view === 'challenges' && (
              <ChallengesView
                profile={profile}
                challenges={challenges}
                attempts={challengeAttempts}
                isAuthenticated={isAuthenticated}
                onOpenAuth={openAuth}
                onRefresh={async () => {
                  await Promise.all([
                    refreshProfileOnly(),
                    firebaseUser ? refreshLearnerData(firebaseUser.uid) : Promise.resolve(),
                  ]);
                }}
              />
            )}

            {view === 'polls' && (
              <PollsView
                userId={profile?.uid || null}
                polls={polls}
                votes={pollVotes}
                onOpenAuth={openAuth}
                onRefresh={async () => {
                  const votes = await loadPollVotes();
                  setPollVotes(votes);
                }}
              />
            )}

            {view === 'admin' && isAdmin && firebaseUser && (
              <AdminView
                adminUid={firebaseUser.uid}
                categories={categories}
                courses={courses}
                modules={modules}
                lessons={lessons}
                exercises={exercises}
                mediaAssets={mediaAssets}
                challenges={challenges}
                polls={polls}
                pollVotes={pollVotes}
                announcements={announcements}
                hasDatabaseContent={hasDatabaseContent}
                onRefresh={() => refreshContent(true)}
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
        onSuccess={() => {
          setView('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </ErrorBoundary>
  );
}
