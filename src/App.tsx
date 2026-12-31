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
  Mail,
  CheckCircle2,
  Video,
  Newspaper,
  TrendingUp,
  Award,
  User,
  Settings,
  Languages,
  Target,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthModal, type AuthModalInitialMode } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { CoursesView } from './components/CoursesView';
import { ConjugationView } from './components/ConjugationView';
import { PracticeView } from './components/PracticeView';
import { LessonPlayerView } from './components/LessonPlayerView';
import { isVerbLessonDoc } from './lib/conjugationEngine';
import { isPracticeLessonDoc } from './lib/practiceService';
import { ChallengesView, PollsView } from './components/CommunityViews';
import { NewsView } from './components/NewsView';
import {
  ProfileView,
  ProgressView,
  ResultsView,
  SettingsView,
} from './components/LearnerSpaceViews';
import { AdminView } from './components/AdminView';
import {
  ADMIN_DIAG_BUILD_TAG,
  AdminDiagnosticPanel,
  type AdminDiagnosticState,
} from './components/AdminDiagnosticPanel';
import { SupportView } from './components/SupportView';
import { LiveClassInviteBanner } from './components/LiveClassInviteBanner';
import { LiveClassRoomView } from './components/LiveClassRoomView';
import { LiveClassesLearnerView } from './components/LiveClassesLearnerView';
import {
  isSessionActiveNow,
  joinLiveSessionOnWorker,
  subscribeLiveSessions,
} from './lib/liveClassesData';
import {
  readReminderPrefs,
  recordPedagogicalActivity,
  saveReminderPrefs,
  type ReminderPreferences,
} from './lib/inactivityReminders';
import {
  auth,
  getIdTokenResult,
  getRedirectResult,
  onIdTokenChanged,
  sendEmailVerification,
  signOut,
} from './lib/firebase';
import {
  clearPendingGoogleRedirect,
  extractAuthErrorCode,
  extractAuthErrorEmail,
  hasPendingGoogleRedirect,
  isInsideIframe,
  mapFirebaseAuthError,
} from './lib/authHelpers';
import {
  checkIsAdminUser,
  ensureUserProfile,
  inspectAdminDoc,
  loadCurriculum,
  loadLearnerProgress,
  loadLearnerResults,
  markLessonCompleted,
  recordEvaluationResult,
  recordLessonStarted,
  testAdminsListRead,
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
  type LiveSession,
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
  | 'conjugation'
  | 'practice'
  | 'lesson'
  | 'live'
  | 'live-room'
  | 'challenges'
  | 'news'
  | 'progress'
  | 'results'
  | 'profile'
  | 'settings'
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
  const [adminDiag, setAdminDiag] = useState<AdminDiagnosticState | null>(null);
  const [recheckingAdmin, setRecheckingAdmin] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verificationFeedback, setVerificationFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [adminUnlockedBanner, setAdminUnlockedBanner] = useState(false);
  const sessionSeqRef = useRef(0);
  const forcedReloadUidRef = useRef<string | null>(null);
  const recheckFeedbackPendingRef = useRef(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalInitialMode>('choice');
  const [authModalInitialError, setAuthModalInitialError] = useState('');
  const [redirectAuthBanner, setRedirectAuthBanner] = useState<{
    type: 'error' | 'info' | 'success';
    text: string;
  } | null>(null);
  const redirectHandledRef = useRef(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const regularLessons = useMemo(
    () => lessons.filter((l) => !isVerbLessonDoc(l) && !isPracticeLessonDoc(l)),
    [lessons],
  );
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

  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [dismissedLiveIds, setDismissedLiveIds] = useState<string[]>([]);
  const [joiningLiveId, setJoiningLiveId] = useState<string | null>(null);
  const [liveJoinError, setLiveJoinError] = useState('');
  const [activeLiveRoom, setActiveLiveRoom] = useState<{
    session: LiveSession;
    roomUrl: string;
    token: string;
    expiresAtMs: number;
  } | null>(null);
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPreferences>(() =>
    readReminderPrefs('guest'),
  );

  const isAuthenticated = Boolean(firebaseUser && profile);
  const preferredVariant: VariantChoice = profile?.preferredVariant ?? localVariant;

  useEffect(() => {
    setReminderPrefs(readReminderPrefs(firebaseUser?.uid || 'guest'));
  }, [firebaseUser?.uid]);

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
      recheckFeedbackPendingRef.current = false;
      setFirebaseUser(null);
      setProfile(null);
      setIsAdmin(false);
      setAdminEmailNeedsVerification(false);
      setAdminDiag(null);
      setVerificationFeedback(null);
      setAdminUnlockedBanner(false);
      setResendCooldown(0);
      setProgress([]);
      setResults([]);
      setChallengeAttempts([]);
      setAuthReady(true);
      return;
    }

    const normalizedAdminEmail = ADMIN_EMAIL.trim().toLowerCase();
    const initialEmailRaw = user.email || '';
    const initialEmail = initialEmailRaw.trim().toLowerCase();
    const isAdminCandidate = initialEmail === normalizedAdminEmail;
    const emailVerifiedBeforeReload = Boolean(user.emailVerified);
    let reloadError: string | null = null;
    let tokenError: string | null = null;
    let profileError: string | null = null;
    let didReload = false;

    // Force fresh server reload + ID token at most ONCE per UID when restored as unverified admin candidate
    // (fixes stale IndexedDB auth cache differences between Chrome and Edge without causing an onIdTokenChanged loop).
    const shouldForceRefresh =
      forceRefresh ||
      (isAdminCandidate && !user.emailVerified && forcedReloadUidRef.current !== user.uid);

    if (shouldForceRefresh) {
      forcedReloadUidRef.current = user.uid;
      didReload = true;
      try {
        await user.reload();
      } catch (err) {
        reloadError = err instanceof Error ? err.message.slice(0, 180) : String(err).slice(0, 180);
      }
      if (seq !== sessionSeqRef.current) return;
    }

    const emailVerifiedAfterReload = Boolean(user.emailVerified);
    let claimEmail = '';
    let claimEmailVerified = false;
    let signInProvider = '';
    let tokenResultLoaded = false;
    try {
      let tokenResult = await getIdTokenResult(user, shouldForceRefresh);
      if (seq !== sessionSeqRef.current) return;
      tokenResultLoaded = true;
      claimEmail = typeof tokenResult.claims.email === 'string'
        ? tokenResult.claims.email.trim().toLowerCase()
        : '';
      claimEmailVerified = tokenResult.claims.email_verified === true;
      signInProvider =
        typeof tokenResult.signInProvider === 'string' ? tokenResult.signInProvider : '';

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
        signInProvider =
          typeof tokenResult.signInProvider === 'string' ? tokenResult.signInProvider : signInProvider;
      }
    } catch (err) {
      tokenError = err instanceof Error ? err.message.slice(0, 180) : String(err).slice(0, 180);
    }

    const effectiveEmail = (claimEmail || user.email || '').trim();
    const matchesAdminEmailClaim = effectiveEmail.toLowerCase() === normalizedAdminEmail;
    const claimMatchesAdminEmail = claimEmail === normalizedAdminEmail;
    // Match firestore.rules strictly for ADMIN_EMAIL: require token email_verified claim when token loaded.
    const effectiveVerified =
      tokenResultLoaded && matchesAdminEmailClaim
        ? claimEmailVerified
        : Boolean(claimEmailVerified || user.emailVerified);
    const bootstrapRulePassed = Boolean(claimMatchesAdminEmail && claimEmailVerified);
    const providerIds = Array.isArray(user.providerData)
      ? user.providerData
          .map((p) => (typeof p?.providerId === 'string' ? p.providerId : ''))
          .filter(Boolean)
      : [];

    const info = {
      uid: user.uid,
      email: effectiveEmail,
      displayName: user.displayName || '',
      emailVerified: effectiveVerified,
    };
    setFirebaseUser(info);

    let adminDocDiag: AdminDiagnosticState['adminDoc'] = null;
    let adminListDiag: AdminDiagnosticState['adminListCheck'] = null;
    let finalIsAdmin = false;
    let profileLoaded = false;

    // Run admin verification INDEPENDENTLY from ensureUserProfile so a slow/failing
    // profile write never blocks or hides the Administration space.
    const adminCheckPromise = inspectAdminDoc(info.uid)
      .then(async (docDiag) => {
        if (seq !== sessionSeqRef.current) return;
        adminDocDiag = docDiag;
        const adminStatus = checkIsAdminUser(info.email, info.emailVerified, docDiag.exists);
        finalIsAdmin = adminStatus;
        setIsAdmin(adminStatus);
        const matchesAdminEmail = info.email.trim().toLowerCase() === normalizedAdminEmail;
        setAdminEmailNeedsVerification(Boolean(matchesAdminEmail && !adminStatus));

        // Only run list /admins rule check for admin candidate or confirmed admin (never ordinary learners)
        if (isAdminCandidate || claimMatchesAdminEmail || docDiag.exists || adminStatus) {
          const listDiag = await testAdminsListRead();
          if (seq !== sessionSeqRef.current) return;
          adminListDiag = listDiag;
        }
      })
      .catch((err) => {
        if (seq !== sessionSeqRef.current) return;
        const fallbackStatus = checkIsAdminUser(info.email, info.emailVerified, false);
        finalIsAdmin = fallbackStatus;
        setIsAdmin(fallbackStatus);
        const matchesAdminEmail = info.email.trim().toLowerCase() === normalizedAdminEmail;
        setAdminEmailNeedsVerification(Boolean(matchesAdminEmail && !fallbackStatus));
        adminDocDiag = {
          path: `admins/${info.uid}`,
          exists: false,
          source: 'error',
          uidFieldMatches: null,
          errorCode: 'unexpected',
          errorMessage: err instanceof Error ? err.message.slice(0, 180) : String(err).slice(0, 180),
          serverErrorCode: null,
          serverErrorMessage: null,
        };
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
        profileLoaded = true;
        setProfile(userProfile);
        setTheme(userProfile.themePreference);
      })
      .catch((err) => {
        profileError = err instanceof Error ? err.message.slice(0, 180) : String(err).slice(0, 180);
        console.error('Error loading user profile:', err);
      });

    try {
      await Promise.all([adminCheckPromise, profilePromise]);
    } finally {
      if (seq === sessionSeqRef.current) {
        if (isAdminCandidate || claimMatchesAdminEmail || finalIsAdmin) {
          setAdminDiag({
            buildTag: ADMIN_DIAG_BUILD_TAG,
            checkedAt: new Date().toLocaleTimeString('fr-FR', { hour12: false }),
            origin: typeof window !== 'undefined' ? window.location.origin : '',
            uid: info.uid,
            userEmailRaw: initialEmailRaw,
            userEmailNormalized: initialEmail,
            matchesAdminEmail: isAdminCandidate || matchesAdminEmailClaim,
            emailVerifiedBeforeReload,
            emailVerifiedAfterReload,
            didReload,
            tokenLoaded: tokenResultLoaded,
            claimEmail,
            claimMatchesAdminEmail,
            claimEmailVerified,
            providerIds,
            signInProvider,
            bootstrapRulePassed,
            adminDoc: adminDocDiag,
            adminListCheck: adminListDiag,
            isAdminResult: finalIsAdmin,
            profileLoaded,
            reloadError,
            tokenError,
            profileError,
          });
        } else {
          setAdminDiag(null);
        }

        if (recheckFeedbackPendingRef.current) {
          recheckFeedbackPendingRef.current = false;
          if (finalIsAdmin) {
            setVerificationFeedback(null);
            setAdminUnlockedBanner(true);
          } else if (reloadError || tokenError) {
            setVerificationFeedback({
              type: 'error',
              text: 'Impossible de contacter Firebase pour vérifier votre adresse pour le moment. Vérifiez votre connexion et réessayez.',
            });
          } else {
            setVerificationFeedback({
              type: 'info',
              text: 'Votre adresse e-mail n’est pas encore confirmée par Firebase. Cliquez sur le lien reçu par e-mail (vérifiez vos spams) ou utilisez « Renvoyer l’e-mail de vérification », puis cliquez à nouveau sur « Revérifier ».',
            });
          }
        } else if (finalIsAdmin) {
          setVerificationFeedback(null);
        }

        setAuthReady(true);
      }
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleRecheckAdmin = useCallback(async () => {
    if (!auth.currentUser) return;
    setRecheckingAdmin(true);
    setVerificationFeedback(null);
    recheckFeedbackPendingRef.current = true;
    try {
      await resolveUserSession(auth.currentUser, true);
    } finally {
      setRecheckingAdmin(false);
    }
  }, [resolveUserSession]);

  const handleResendVerification = useCallback(async () => {
    const user = auth.currentUser;
    if (!user || sendingVerification || resendCooldown > 0) return;
    setSendingVerification(true);
    setVerificationFeedback(null);
    try {
      try {
        await user.reload();
      } catch {
        // Continue to attempt sending or surface clear error below
      }
      if (user.emailVerified) {
        recheckFeedbackPendingRef.current = true;
        await resolveUserSession(user, true);
        return;
      }
      auth.languageCode = 'fr';
      await sendEmailVerification(user);
      setResendCooldown(60);
      setVerificationFeedback({
        type: 'success',
        text: `E-mail de vérification envoyé à ${user.email || ADMIN_EMAIL}. Ouvrez le message (pensez à vérifier les courriers indésirables / spams), cliquez sur le lien de confirmation, puis revenez ici et cliquez sur « Revérifier ».`,
      });
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      let text =
        'Impossible d’envoyer l’e-mail de vérification pour le moment. Vous pouvez réessayer dans quelques instants ou vous reconnecter avec Google.';
      if (code === 'auth/too-many-requests') {
        text =
          'Un e-mail de vérification a déjà été demandé récemment. Patientez quelques minutes et vérifiez vos spams avant de réessayer.';
      } else if (code === 'auth/network-request-failed') {
        text = 'Erreur réseau. Vérifiez votre connexion internet puis réessayez.';
      } else if (code === 'auth/user-token-expired' || code === 'auth/requires-recent-login') {
        text =
          'Votre session a expiré. Déconnectez-vous puis reconnectez-vous avant de renvoyer l’e-mail.';
      } else if (code === 'auth/invalid-email') {
        text = 'L’adresse e-mail associée à ce compte est invalide.';
      }
      setVerificationFeedback({ type: 'error', text });
    } finally {
      setSendingVerification(false);
    }
  }, [sendingVerification, resendCooldown, resolveUserSession]);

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

  // Handle Google signInWithRedirect completion (mobile / popup-blocked browsers)
  useEffect(() => {
    if (redirectHandledRef.current) return;
    redirectHandledRef.current = true;

    const pendingBeforeCheck = hasPendingGoogleRedirect();
    if (!pendingBeforeCheck && isInsideIframe()) {
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const result = await getRedirectResult(auth);
        if (cancelled) return;

        if (result?.user) {
          const saved = clearPendingGoogleRedirect();
          await result.user.reload().catch(() => {});
          await result.user.getIdToken(true).catch(() => {});
          try {
            await ensureUserProfile(
              result.user.uid,
              result.user.email || '',
              result.user.displayName || 'Apprenant',
              saved.variant,
              readInitialTheme(),
            );
            setRedirectAuthBanner(null);
          } catch (profileErr) {
            console.error('Profile sync error after Google redirect:', profileErr);
            setRedirectAuthBanner({
              type: 'info',
              text: 'Votre connexion Google a réussi, mais la synchronisation de votre profil a pris plus de temps que prévu. Actualisez la page si nécessaire.',
            });
          }
          await resolveUserSession(result.user, true);
          if (!cancelled) {
            setView('dashboard');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }

        if (pendingBeforeCheck) {
          clearPendingGoogleRedirect();
          if (typeof auth.authStateReady === 'function') {
            await auth.authStateReady().catch(() => {});
          }
          if (!cancelled && !auth.currentUser) {
            setRedirectAuthBanner({
              type: 'info',
              text: 'La redirection Google n’a pas pu être finalisée sur ce navigateur (parfois causé par la protection contre le pistage ou un domaine non autorisé). Réessayez avec Google ou connectez-vous par e-mail.',
            });
          }
        }
      } catch (err: unknown) {
        clearPendingGoogleRedirect();
        if (cancelled) return;
        const code = extractAuthErrorCode(err);
        const extraEmail = extractAuthErrorEmail(err);
        setRedirectAuthBanner({
          type: 'error',
          text: mapFirebaseAuthError(code, 'google', extraEmail),
        });
      }
    })();

    return () => {
      cancelled = true;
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

  // Real-time subscription to live sessions for signed-in learners & admin
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setLiveSessions([]);
      return;
    }
    const unsub = subscribeLiveSessions(
      isAdmin,
      (sessions) => setLiveSessions(sessions),
      () => {
        // Non-blocking before rules are published
        setLiveSessions([]);
      },
    );
    return () => unsub();
  }, [authReady, firebaseUser, isAdmin]);

  // Deep link from Web Push notifications (?view=live)
  useEffect(() => {
    if (!authReady || !firebaseUser || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'live') {
      setView('live');
      params.delete('view');
      params.delete('session');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [authReady, firebaseUser]);

  const activeLiveSessions = useMemo(
    () => liveSessions.filter((s) => isSessionActiveNow(s)),
    [liveSessions],
  );

  const pendingInviteSession = useMemo(
    () =>
      !activeLiveRoom
        ? activeLiveSessions.find((s) => !dismissedLiveIds.includes(s.id)) || null
        : null,
    [activeLiveSessions, dismissedLiveIds, activeLiveRoom],
  );

  const currentLiveRoomSession = useMemo(() => {
    if (!activeLiveRoom) return null;
    return liveSessions.find((s) => s.id === activeLiveRoom.session.id) || activeLiveRoom.session;
  }, [activeLiveRoom, liveSessions]);

  const handleExitLiveRoom = useCallback(() => {
    setActiveLiveRoom(null);
    setView('live');
  }, []);

  const handleJoinLiveSession = useCallback(
    async (session: LiveSession) => {
      if (!firebaseUser) {
        openAuth('login');
        return;
      }
      setJoiningLiveId(session.id);
      setLiveJoinError('');
      try {
        const creds = await joinLiveSessionOnWorker({
          sessionId: session.id,
          displayName: profile?.displayName || firebaseUser.displayName || 'Apprenant',
        });
        setActiveLiveRoom({
          session,
          roomUrl: creds.roomUrl,
          token: creds.token,
          expiresAtMs: creds.expiresAtMs,
        });
        setView('live-room');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        setLiveJoinError(
          err instanceof Error
            ? err.message
            : 'Impossible de rejoindre ce cours en direct.',
        );
        setView('live');
      } finally {
        setJoiningLiveId(null);
      }
    },
    [firebaseUser, profile?.displayName],
  );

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

  const openAuth = (mode: AuthModalInitialMode = 'choice', initialError = '') => {
    setAuthModalMode(mode);
    setAuthModalInitialError(initialError);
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
      setReminderPrefs(recordPedagogicalActivity(profile.uid));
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

  const handleUpdateProfile = async (updates: {
    displayName: string;
    preferredVariant: VariantChoice;
    currentLevel: CEFRLevel;
    dailyGoalLessons: number;
  }) => {
    if (!profile) return;
    setLocalVariant(updates.preferredVariant);
    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
    await updateUserPreferences(profile.uid, updates);
  };

  const handleUpdateReminderPrefs = (patch: Partial<ReminderPreferences>) => {
    const uid = firebaseUser?.uid || 'guest';
    setReminderPrefs(saveReminderPrefs(uid, patch));
  };

  const handleLogout = async () => {
    await signOut(auth);
    setView('landing');
    setMobileMenuOpen(false);
  };

  const navItems = [
    { id: 'dashboard', label: 'Accueil', icon: LayoutDashboard },
    { id: 'courses', label: 'Mes cours', icon: BookOpen },
    { id: 'practice', label: 'Pratique & situations', icon: Target },
    { id: 'conjugation', label: 'Conjugaison', icon: Languages },
    { id: 'live', label: 'Cours en direct', icon: Video, badge: activeLiveSessions.length > 0 },
    { id: 'challenges', label: 'Défi du jour', icon: Flame },
    { id: 'news', label: 'Actualités', icon: Newspaper },
    { id: 'progress', label: 'Ma progression', icon: TrendingUp },
    { id: 'results', label: 'Mes résultats', icon: Award },
    { id: 'profile', label: 'Mon profil', icon: User },
    { id: 'settings', label: 'Paramètres', icon: Settings },
    { id: 'polls', label: 'Sondages', icon: BarChart2 },
    { id: 'support', label: 'Aide', icon: MessageCircle },
    ...(isAdmin ? [{ id: 'admin', label: 'Administration', icon: ShieldCheck }] : []),
  ];

  const mobileBottomNavItems = [
    { id: 'dashboard' as AppView, label: 'Accueil', icon: LayoutDashboard },
    { id: 'courses' as AppView, label: 'Cours', icon: BookOpen },
    { id: 'live' as AppView, label: 'Direct', icon: Video, badge: activeLiveSessions.length > 0 },
    { id: 'news' as AppView, label: 'Actualités', icon: Newspaper },
    { id: 'profile' as AppView, label: 'Profil', icon: User },
  ];

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas-light dark:bg-canvas-dark text-stone-700 dark:text-stone-300 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-forest-600 dark:text-emerald-400" />
          <span>Chargement de DAVID LUSÓFONO…</span>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {view === 'landing' ? (
        <>
          {redirectAuthBanner && (
            <div
              role={redirectAuthBanner.type === 'error' ? 'alert' : 'status'}
              className={`border-b px-4 py-3 text-xs sm:text-sm ${
                redirectAuthBanner.type === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-100'
                  : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100'
              }`}
            >
              <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{redirectAuthBanner.text}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setRedirectAuthBanner(null);
                      openAuth('login');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer"
                  >
                    Réessayer
                  </button>
                  <button
                    type="button"
                    onClick={() => setRedirectAuthBanner(null)}
                    aria-label="Fermer le message"
                    className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
          <LandingPage
            theme={theme}
            onToggleTheme={toggleTheme}
            isAuthenticated={Boolean(firebaseUser)}
            onOpenAuth={(mode) => openAuth(mode)}
            onEnterWorkspace={handleEnterWorkspace}
          />
        </>
      ) : (
        <div className="min-h-screen overflow-x-clip bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100 flex flex-col lg:flex-row">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 border-r border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark sticky top-0 h-screen">
            <div className="p-6 border-b border-stone-200 dark:border-emerald-950/70">
              <button
                type="button"
                onClick={() => setView('landing')}
                className="font-display text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50 hover:text-forest-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
              >
                DAVID LUSÓFONO
              </button>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Aprenda português.
              </p>
            </div>

            <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id || (view === 'lesson' && item.id === 'courses');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setView(item.id as AppView);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-forest-50 dark:bg-elevated-dark text-forest-600 dark:text-emerald-400'
                        : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-elevated-dark/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="flex-1 text-left truncate">{item.label}</span>
                    {'badge' in item && item.badge && (
                      <span
                        className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                        aria-label="Cours en direct actif"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-stone-200 dark:border-emerald-950/70 space-y-1.5">
              {(profile?.email || firebaseUser?.email) && (
                <div className="px-3.5 py-1.5 text-xs text-stone-500 dark:text-stone-400 truncate">
                  {profile?.email || firebaseUser?.email}
                </div>
              )}
              <button
                type="button"
                onClick={toggleTheme}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-elevated-dark/60 rounded-lg transition-colors cursor-pointer"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                {theme === 'light' ? 'Mode sombre' : 'Mode clair'}
              </button>
              <button
                type="button"
                onClick={() => setView('landing')}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-elevated-dark/60 rounded-lg transition-colors cursor-pointer"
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
                  className="w-full px-3.5 py-2.5 text-xs font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg transition-colors cursor-pointer"
                >
                  Se connecter
                </button>
              )}
            </div>
          </aside>

          {/* Mobile Header */}
          <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-stone-200 dark:border-emerald-950/70 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-sm flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('landing')}
              className="font-display text-base font-semibold text-stone-900 dark:text-stone-50"
            >
              DAVID LUSÓFONO
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleTheme}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
                aria-label="Basculer le thème"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
                aria-label="Menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </header>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-b border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 space-y-1">
              {(profile?.email || firebaseUser?.email) && (
                <div className="px-3 py-1.5 text-xs text-stone-500 dark:text-stone-400 truncate border-b border-stone-200 dark:border-emerald-950/70 mb-1">
                  {profile?.email || firebaseUser?.email}
                </div>
              )}
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id || (view === 'lesson' && item.id === 'courses');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setView(item.id as AppView);
                      setMobileMenuOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                      active
                        ? 'bg-forest-50 dark:bg-elevated-dark text-forest-600 dark:text-emerald-400'
                        : 'text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark/60'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {'badge' in item && item.badge && (
                      <span
                        className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                        aria-label="Cours en direct"
                      />
                    )}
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
                  className="w-full py-2.5 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer"
                >
                  Se connecter
                </button>
              )}
            </div>
          )}

          {/* Main Workspace Content */}
          <main className="flex-1 p-5 sm:p-8 lg:p-10 pb-24 lg:pb-10 max-w-6xl w-full mx-auto space-y-6">
            {redirectAuthBanner && (
              <div
                role={redirectAuthBanner.type === 'error' ? 'alert' : 'status'}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border text-xs sm:text-sm ${
                  redirectAuthBanner.type === 'error'
                    ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100'
                    : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{redirectAuthBanner.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRedirectAuthBanner(null)}
                  aria-label="Fermer le message"
                  className="p-1.5 opacity-70 hover:opacity-100 rounded-lg cursor-pointer self-start sm:self-auto"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {adminUnlockedBanner && isAdmin && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-xs sm:text-sm text-emerald-900 dark:text-emerald-100">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
                  <span>
                    Votre adresse <strong>{firebaseUser?.email || ADMIN_EMAIL}</strong> est vérifiée. L’espace Administration est maintenant accessible.
                  </span>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  {view !== 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setView('admin');
                        setAdminUnlockedBanner(false);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Ouvrir l’Administration
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAdminUnlockedBanner(false)}
                    aria-label="Fermer"
                    className="p-1.5 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {adminEmailNeedsVerification && (
              <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-900 dark:text-amber-100 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                    <span>
                      Votre compte <strong>{ADMIN_EMAIL}</strong> est connecté, mais son adresse e-mail n’est pas marquée comme vérifiée sur cette session. Envoyez ou ouvrez le lien de vérification reçu par e-mail (ou reconnectez-vous avec Google), puis cliquez sur <strong>« Revérifier »</strong> pour accéder à l’espace Administration.
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-auto">
                    <button
                      type="button"
                      disabled={sendingVerification || resendCooldown > 0}
                      onClick={handleResendVerification}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {sendingVerification ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Mail className="w-3.5 h-3.5" />
                      )}
                      {resendCooldown > 0
                        ? `Renvoyer (${resendCooldown} s)`
                        : 'Renvoyer l’e-mail de vérification'}
                    </button>
                    <button
                      type="button"
                      disabled={recheckingAdmin}
                      onClick={handleRecheckAdmin}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-surface-light dark:bg-surface-dark border border-amber-300 dark:border-amber-700 rounded-lg hover:bg-amber-100/60 dark:hover:bg-amber-900/40 whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${recheckingAdmin ? 'animate-spin' : ''}`} />
                      Revérifier
                    </button>
                  </div>
                </div>

                {verificationFeedback && (
                  <div
                    className={`flex items-start gap-2 px-3 py-2 rounded-lg text-xs border ${
                      verificationFeedback.type === 'success'
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                        : verificationFeedback.type === 'error'
                          ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200'
                          : 'border-amber-300/80 dark:border-amber-700 bg-surface-light/85 dark:bg-surface-dark text-amber-900 dark:text-amber-100'
                    }`}
                  >
                    {verificationFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{verificationFeedback.text}</span>
                  </div>
                )}
              </div>
            )}

            {adminDiag && (adminDiag.matchesAdminEmail || adminDiag.claimMatchesAdminEmail || isAdmin) && (
              <AdminDiagnosticPanel
                diag={adminDiag}
                activeView={view}
                rechecking={recheckingAdmin}
                onRecheck={handleRecheckAdmin}
              />
            )}

            {isAuthenticated && view !== 'live-room' && pendingInviteSession && (
              <LiveClassInviteBanner
                session={pendingInviteSession}
                onAccept={(s) => void handleJoinLiveSession(s)}
                onDecline={(id) =>
                  setDismissedLiveIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
                }
              />
            )}

            {view === 'dashboard' && (
              <DashboardView
                profile={profile}
                isAuthenticated={isAuthenticated}
                lessons={regularLessons}
                progress={progress}
                results={results}
                announcements={announcements}
                activeChallenge={activeChallenge}
                challengeAttempts={challengeAttempts}
                mediaAssets={mediaAssets}
                liveSessions={liveSessions}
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
                lessons={regularLessons}
                exercises={exercises}
                mediaAssets={mediaAssets}
                progress={progress}
                preferredVariant={preferredVariant}
                initialLevel={courseFilterLevel}
                hasDatabaseContent={hasDatabaseContent}
                onSelectLesson={handleOpenLesson}
                onChangeVariant={handleChangeVariant}
                onOpenConjugation={() => {
                  setView('conjugation');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {view === 'conjugation' && (
              <ConjugationView
                lessons={lessons}
                preferredVariant={preferredVariant}
                isAdmin={isAdmin}
              />
            )}

            {view === 'practice' && (
              <PracticeView
                lessons={lessons}
                userUid={firebaseUser?.uid || null}
                defaultVariant={preferredVariant === 'PT-BR' ? 'PT-BR' : 'PT-PT'}
                isAdmin={isAdmin}
                onOpenConjugationVerb={() => {
                  setView('conjugation');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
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
                  setReminderPrefs(recordPedagogicalActivity(profile.uid));
                  await markLessonCompleted(profile.uid, activeLesson, preferredVariant);
                  await refreshLearnerData(profile.uid);
                }}
                onSaveEvaluation={async (summary) => {
                  if (!profile) return;
                  setReminderPrefs(recordPedagogicalActivity(profile.uid));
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
                  if (firebaseUser) {
                    setReminderPrefs(recordPedagogicalActivity(firebaseUser.uid));
                  }
                  await Promise.all([
                    refreshProfileOnly(),
                    firebaseUser ? refreshLearnerData(firebaseUser.uid) : Promise.resolve(),
                  ]);
                }}
              />
            )}

            {view === 'news' && (
              <NewsView
                announcements={announcements}
                onNavigate={(target) => {
                  setView(target);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {view === 'progress' && (
              <ProgressView
                profile={profile}
                isAuthenticated={isAuthenticated}
                courses={courses}
                lessons={regularLessons}
                progress={progress}
                results={results}
                challengeAttempts={challengeAttempts}
                onOpenLesson={handleOpenLesson}
                onOpenAuth={openAuth}
              />
            )}

            {view === 'results' && (
              <ResultsView
                isAuthenticated={isAuthenticated}
                results={results}
                onOpenAuth={openAuth}
              />
            )}

            {view === 'profile' && (
              <ProfileView
                profile={profile}
                isAdmin={isAdmin}
                isAuthenticated={isAuthenticated}
                onUpdateProfile={handleUpdateProfile}
                onOpenAuth={openAuth}
              />
            )}

            {view === 'settings' && (
              <SettingsView
                profile={profile}
                theme={theme}
                reminderPrefs={reminderPrefs}
                onToggleTheme={toggleTheme}
                onUpdateReminderPrefs={handleUpdateReminderPrefs}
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

            {view === 'live' && (
              <LiveClassesLearnerView
                sessions={liveSessions}
                isAuthenticated={isAuthenticated}
                joiningSessionId={joiningLiveId}
                joinError={liveJoinError}
                onJoinSession={(s) => void handleJoinLiveSession(s)}
                onOpenAuth={openAuth}
              />
            )}

            {view === 'live-room' && activeLiveRoom && currentLiveRoomSession && firebaseUser && (
              <LiveClassRoomView
                session={currentLiveRoomSession}
                roomUrl={activeLiveRoom.roomUrl}
                token={activeLiveRoom.token}
                expiresAtMs={activeLiveRoom.expiresAtMs}
                isAdmin={isAdmin}
                userUid={firebaseUser.uid}
                userName={profile?.displayName || firebaseUser.displayName || 'Apprenant'}
                onLeave={handleExitLiveRoom}
                onSessionEnded={handleExitLiveRoom}
              />
            )}

            {view === 'admin' && isAdmin && firebaseUser && (
              <AdminView
                adminUid={firebaseUser.uid}
                adminName={profile?.displayName || firebaseUser.displayName || 'David'}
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
                liveSessions={liveSessions}
                hasDatabaseContent={hasDatabaseContent}
                onRefresh={() => refreshContent(true)}
                onEnterLiveRoom={(session, creds) => {
                  setActiveLiveRoom({
                    session,
                    roomUrl: creds.roomUrl,
                    token: creds.token,
                    expiresAtMs: creds.expiresAtMs,
                  });
                  setView('live-room');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onJoinExistingLive={(session) => void handleJoinLiveSession(session)}
              />
            )}

            {view === 'support' && <SupportView />}
          </main>

          {/* Responsive Mobile Bottom Navigation */}
          <nav
            aria-label="Navigation principale mobile"
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[64px] pb-safe border-t border-stone-200 dark:border-emerald-950/70 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-sm grid grid-cols-5"
          >
            {mobileBottomNavItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id || (view === 'lesson' && item.id === 'courses');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    setMobileMenuOpen(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-forest-600 dark:text-emerald-400'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="truncate max-w-full px-1">{item.label}</span>
                  {'badge' in item && item.badge && (
                    <span
                      className="absolute top-2 right-[28%] w-2 h-2 rounded-full bg-emerald-500"
                      aria-label="Cours en direct actif"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        initialError={authModalInitialError}
        theme={theme}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthModalInitialError('');
        }}
        onSuccess={() => {
          setRedirectAuthBanner(null);
          setView('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </ErrorBoundary>
  );
}
