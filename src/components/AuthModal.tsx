import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Eye,
  EyeOff,
  ArrowRight,
  UserPlus,
  LogIn,
  RefreshCw,
} from 'lucide-react';
import {
  auth,
  createUserWithEmailAndPassword,
  googleProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
} from '../lib/firebase';
import {
  clearPendingGoogleRedirect,
  extractAuthErrorCode,
  extractAuthErrorEmail,
  isInAppBrowser,
  isInsideIframe,
  isPopupBlockedOrUnsupported,
  mapFirebaseAuthError,
  savePendingGoogleRedirect,
} from '../lib/authHelpers';
import { ensureUserProfile } from '../lib/dataService';
import type { ThemeMode, VariantChoice } from '../types';

export type AuthModalInitialMode = 'choice' | 'login' | 'register';
type AuthModalMode = 'choice' | 'login' | 'register' | 'reset' | 'verify-email';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthModalInitialMode;
  initialError?: string;
  theme: ThemeMode;
  onClose: () => void;
  onSuccess: () => void;
}

const GoogleLogo: React.FC = () => (
  <svg
    className="w-4 h-4 shrink-0"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  initialError = '',
  theme,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [preferredVariant, setPreferredVariant] = useState<VariantChoice>('PT-PT');

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const [registeredEmail, setRegisteredEmail] = useState('');
  const [verificationSent, setVerificationSent] = useState(true);
  const [signupProfileWarning, setSignupProfileWarning] = useState('');
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setMode(initialMode);
      setError(initialError);
      setInfo('');
      setShowRedirectFallback(false);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setSignupProfileWarning('');
      setResendCooldown(0);
    }
    wasOpenRef.current = open;
  }, [open, initialMode, initialError]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading && !googleLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, googleLoading, onClose]);

  if (!open) return null;

  const isBusy = loading || googleLoading;

  const switchMode = (nextMode: AuthModalMode) => {
    if (isBusy) return;
    setMode(nextMode);
    setError('');
    setInfo('');
    setShowRedirectFallback(false);
  };

  const startGoogleRedirect = async () => {
    setError('');
    setInfo('Redirection sécurisée vers Google en cours…');
    setGoogleLoading(true);
    try {
      auth.languageCode = 'fr';
      savePendingGoogleRedirect(preferredVariant);
      await signInWithRedirect(auth, googleProvider);
      // Browser navigates away on success.
    } catch (err: unknown) {
      clearPendingGoogleRedirect();
      const code = extractAuthErrorCode(err);
      const extraEmail = extractAuthErrorEmail(err);
      setInfo('');
      setError(mapFirebaseAuthError(code, 'google', extraEmail));
      setGoogleLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setInfo('');
    setShowRedirectFallback(false);

    const insideIframe = isInsideIframe();
    // On mobile in-app browsers (WhatsApp, Instagram, Facebook...) popups routinely fail.
    if (isInAppBrowser() && !insideIframe) {
      await startGoogleRedirect();
      return;
    }

    setGoogleLoading(true);
    let signedInUser: typeof auth.currentUser = null;
    try {
      auth.languageCode = 'fr';
      const cred = await signInWithPopup(auth, googleProvider);
      signedInUser = cred.user;
    } catch (err: unknown) {
      const code = extractAuthErrorCode(err);
      const extraEmail = extractAuthErrorEmail(err);

      if (isPopupBlockedOrUnsupported(code)) {
        if (!insideIframe) {
          setGoogleLoading(false);
          await startGoogleRedirect();
          return;
        }
        setError(
          'La fenêtre pop-up Google est bloquée dans cet aperçu intégré. Autorisez les fenêtres pop-up ou ouvrez l’application dans un onglet complet pour vous connecter avec Google.',
        );
        setGoogleLoading(false);
        return;
      }

      if (code !== 'auth/popup-closed-by-user' && !insideIframe) {
        setShowRedirectFallback(true);
      }
      setError(mapFirebaseAuthError(code, 'google', extraEmail));
      setGoogleLoading(false);
      return;
    }

    // Google authentication succeeded — handle profile loading separately so
    // a transient Firestore issue is never misreported as a Google Auth error.
    try {
      await signedInUser.reload().catch(() => {});
      await signedInUser.getIdToken(true).catch(() => {});
      await ensureUserProfile(
        signedInUser.uid,
        signedInUser.email || '',
        signedInUser.displayName || 'Apprenant',
        preferredVariant,
        theme,
      );
      onSuccess();
      onClose();
    } catch (profileErr) {
      console.error('Profile sync error after Google sign-in:', profileErr);
      setError(
        'Votre connexion Google a réussi, mais le chargement de votre profil a rencontré un problème. Veuillez actualiser la page ou accéder à votre tableau de bord.',
      );
      onSuccess();
      onClose();
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleResendSignupVerification = async () => {
    const user = auth.currentUser;
    if (!user || resendingEmail || resendCooldown > 0) return;
    setResendingEmail(true);
    setError('');
    setInfo('');
    try {
      auth.languageCode = 'fr';
      await sendEmailVerification(user);
      setVerificationSent(true);
      setResendCooldown(60);
      setInfo(
        `Un nouvel e-mail de vérification a été envoyé à ${registeredEmail || user.email}. Pensez à vérifier vos courriers indésirables (spams).`,
      );
    } catch (err: unknown) {
      const code = extractAuthErrorCode(err);
      setError(
        code === 'auth/too-many-requests'
          ? 'Un e-mail de vérification vient déjà d’être envoyé. Patientez quelques minutes avant de réessayer.'
          : 'Impossible de renvoyer l’e-mail de vérification pour le moment. Réessayez dans quelques instants.',
      );
    } finally {
      setResendingEmail(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim();

    if (mode === 'register') {
      const cleanFirst = firstName.trim();
      const cleanLast = lastName.trim();
      if (!cleanFirst || !cleanLast) {
        setError('Veuillez saisir votre prénom et votre nom.');
        return;
      }
      if (cleanFirst.length + cleanLast.length < 2) {
        setError('Veuillez saisir un prénom et un nom valides.');
        return;
      }
      if (password.length < 6) {
        setError('Le mot de passe doit contenir au moins 6 caractères.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Les deux mots de passe ne correspondent pas.');
        return;
      }

      setLoading(true);
      let createdUser: typeof auth.currentUser = null;
      const fullName = `${cleanFirst} ${cleanLast}`.trim();
      try {
        auth.languageCode = 'fr';
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        createdUser = cred.user;
      } catch (err: unknown) {
        const code = extractAuthErrorCode(err);
        setError(mapFirebaseAuthError(code, 'email'));
        setLoading(false);
        return;
      }

      // Account creation succeeded: update profile, create Firestore doc, send verification email.
      let emailSentOk = false;
      try {
        await updateProfile(createdUser, { displayName: fullName });
      } catch (profileNameErr) {
        console.error('Could not update displayName:', profileNameErr);
      }

      try {
        await ensureUserProfile(
          createdUser.uid,
          createdUser.email || cleanEmail,
          fullName,
          preferredVariant,
          theme,
        );
        setSignupProfileWarning('');
      } catch (profileErr) {
        console.error('Could not create Firestore user profile:', profileErr);
        setSignupProfileWarning(
          'Votre compte est créé, mais la synchronisation initiale de votre profil a pris plus de temps que prévu. Elle se terminera automatiquement à l’ouverture de votre espace.',
        );
      }

      try {
        auth.languageCode = 'fr';
        await sendEmailVerification(createdUser);
        emailSentOk = true;
        setResendCooldown(60);
      } catch (verifyErr) {
        console.error('Could not send verification email:', verifyErr);
        emailSentOk = false;
      }

      setRegisteredEmail(createdUser.email || cleanEmail);
      setVerificationSent(emailSentOk);
      setPassword('');
      setConfirmPassword('');
      setMode('verify-email');
      setLoading(false);
      return;
    }

    if (mode === 'login') {
      setLoading(true);
      let signedInUser: typeof auth.currentUser = null;
      try {
        auth.languageCode = 'fr';
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        signedInUser = cred.user;
      } catch (err: unknown) {
        const code = extractAuthErrorCode(err);
        setError(mapFirebaseAuthError(code, 'email'));
        setLoading(false);
        return;
      }

      try {
        await signedInUser.reload().catch(() => {});
        await signedInUser.getIdToken(true).catch(() => {});
        await ensureUserProfile(
          signedInUser.uid,
          signedInUser.email || cleanEmail,
          signedInUser.displayName || 'Apprenant',
          preferredVariant,
          theme,
        );
      } catch (profileErr) {
        console.error('Profile sync error after email sign-in:', profileErr);
      } finally {
        setLoading(false);
        onSuccess();
        onClose();
      }
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        auth.languageCode = 'fr';
        await sendPasswordResetEmail(auth, cleanEmail);
        setInfo(
          'Un e-mail de réinitialisation a été envoyé si un compte correspond à cette adresse. Pensez à vérifier vos courriers indésirables.',
        );
      } catch (err: unknown) {
        const code = extractAuthErrorCode(err);
        setError(mapFirebaseAuthError(code, 'reset'));
      } finally {
        setLoading(false);
      }
    }
  };

  const passwordsMismatch =
    mode === 'register' && confirmPassword.length > 0 && password !== confirmPassword;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/65 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-md max-h-[92vh] overflow-y-auto dl-card bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-2xl p-5 sm:p-7 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          disabled={isBusy}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-1.5 text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer disabled:opacity-50"
          aria-label="Fermer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5 pr-7">
          <p className="font-display text-xs font-semibold tracking-wider text-iris-600 dark:text-iris-400 mb-1">
            DAVID LUSÓFONO
          </p>
          <h2
            id="auth-modal-title"
            className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50"
          >
            {mode === 'choice' && 'Bienvenue sur votre espace'}
            {mode === 'login' && 'Se connecter'}
            {mode === 'register' && 'Créer un compte'}
            {mode === 'reset' && 'Mot de passe oublié'}
            {mode === 'verify-email' && 'Vérifiez votre e-mail'}
          </h2>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {mode === 'choice' &&
              'Choisissez comment vous souhaitez commencer votre apprentissage.'}
            {mode === 'login' &&
              'Retrouvez vos cours, défis, notes et progression synchronisés.'}
            {mode === 'register' &&
              'Sauvegardez votre progression sur téléphone et ordinateur.'}
            {mode === 'reset' && 'Recevez un lien sécurisé par e-mail.'}
            {mode === 'verify-email' &&
              'Votre compte a bien été créé. Une dernière étape pour sécuriser votre adresse.'}
          </p>
        </div>

        {(mode === 'login' || mode === 'register') && (
          <div
            className="grid grid-cols-2 gap-1 p-1 mb-5 bg-stone-100 dark:bg-canvas-dark rounded-lg border border-stone-200 dark:border-emerald-950/70"
            role="tablist"
            aria-label="Choix du mode d’authentification"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              disabled={isBusy}
              onClick={() => switchMode('register')}
              className={`py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-surface-light dark:bg-forest-600 text-stone-900 dark:text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              Créer un compte
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              disabled={isBusy}
              onClick={() => switchMode('login')}
              className={`py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-surface-light dark:bg-forest-600 text-stone-900 dark:text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              Se connecter
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-200"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}

        {mode === 'choice' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => switchMode('register')}
              className="w-full text-left p-4 rounded-xl border border-forest-600/30 dark:border-emerald-500/30 bg-forest-50 dark:bg-forest-600/20 hover:border-forest-600 dark:hover:border-emerald-500 transition-colors flex items-center justify-between gap-4 cursor-pointer group"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-forest-600 text-white shrink-0 mt-0.5">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-display text-base font-semibold text-stone-900 dark:text-stone-50">
                    Créer un compte
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">
                    Nouveau ici ? Inscrivez-vous par e-mail ou avec Google pour suivre vos progrès.
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-forest-600 dark:text-emerald-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full text-left p-4 rounded-xl border border-stone-200 dark:border-emerald-900/60 bg-surface-light dark:bg-canvas-dark hover:border-forest-600/60 dark:hover:border-emerald-500/60 transition-colors flex items-center justify-between gap-4 cursor-pointer group"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-stone-100 dark:bg-elevated-dark text-stone-700 dark:text-stone-200 shrink-0 mt-0.5">
                  <LogIn className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-display text-base font-semibold text-stone-900 dark:text-stone-50">
                    Se connecter
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                    Déjà inscrit ? Reprenez vos cours avec votre e-mail ou votre compte Google.
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-forest-600 dark:group-hover:text-emerald-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        )}

        {mode === 'verify-email' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-medium text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Inscription réussie</span>
              </div>
              <p className="text-xs text-emerald-900 dark:text-emerald-100 leading-relaxed">
                {verificationSent ? (
                  <>
                    Un e-mail de confirmation a été envoyé à{' '}
                    <strong className="break-all">{registeredEmail}</strong>. Ouvrez votre boîte
                    de réception (et pensez à vérifier les courriers indésirables / spams), puis
                    cliquez sur le lien pour valider votre adresse.
                  </>
                ) : (
                  <>
                    Votre compte <strong className="break-all">{registeredEmail}</strong> est créé,
                    mais l’e-mail de confirmation n’a pas pu être envoyé automatiquement. Cliquez
                    ci-dessous pour réessayer l’envoi.
                  </>
                )}
              </p>
            </div>

            {signupProfileWarning && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-100">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{signupProfileWarning}</span>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onSuccess();
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors cursor-pointer"
              >
                Accéder à mon espace
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={resendingEmail || resendCooldown > 0}
                onClick={handleResendSignupVerification}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-stone-700 dark:text-stone-200 bg-surface-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 hover:bg-stone-100/70 dark:hover:bg-elevated-dark rounded-lg cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {resendingEmail ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                {resendCooldown > 0
                  ? `Renvoyer l’e-mail (${resendCooldown} s)`
                  : 'Renvoyer l’e-mail de vérification'}
              </button>
            </div>
          </div>
        )}

        {(mode === 'login' || mode === 'register') && (
          <>
            <div className="space-y-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-stone-800 dark:text-stone-100 bg-surface-light dark:bg-elevated-dark border border-stone-300 dark:border-emerald-900/60 hover:bg-stone-100/70 dark:hover:bg-forest-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-forest-600 dark:text-emerald-400" />
                ) : (
                  <GoogleLogo />
                )}
                {mode === 'register' ? 'S’inscrire avec Google' : 'Se connecter avec Google'}
              </button>

              {showRedirectFallback && !isInsideIframe() && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={startGoogleRedirect}
                  className="w-full text-center text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-60 py-1"
                >
                  Problème de fenêtre pop-up ? Essayer avec la redirection Google
                </button>
              )}
            </div>

            <div className="my-4 flex items-center gap-3 text-xs text-stone-400">
              <div className="flex-1 h-px bg-stone-200 dark:bg-elevated-dark" />
              <span>ou par e-mail</span>
              <div className="flex-1 h-px bg-stone-200 dark:bg-elevated-dark" />
            </div>
          </>
        )}

        {(mode === 'login' || mode === 'register' || mode === 'reset') && (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="auth-first-name"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                  >
                    Prénom
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-first-name"
                      type="text"
                      required
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ex. David"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-surface-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-forest-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-last-name"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                  >
                    Nom
                  </label>
                  <input
                    id="auth-last-name"
                    type="text"
                    required
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Ex. Silva"
                    className="w-full px-3 py-2.5 text-sm bg-surface-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-forest-500/40"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
              >
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-surface-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-forest-500/40"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Mot de passe
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => switchMode('reset')}
                      className="text-xs text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Mot de passe oublié ?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mot de passe (6 car. min)"
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-surface-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-forest-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                    aria-label={
                      showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                    }
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                  >
                    Confirmer le mot de passe
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Saisissez à nouveau le mot de passe"
                      className={`w-full pl-9 pr-10 py-2.5 text-sm bg-surface-light dark:bg-canvas-dark border rounded-lg focus:outline-none focus:ring-2 focus:ring-forest-500/40 ${
                        passwordsMismatch
                          ? 'border-rose-400 dark:border-rose-600'
                          : 'border-stone-300 dark:border-emerald-900/60'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                      aria-label={
                        showConfirmPassword
                          ? 'Masquer la confirmation'
                          : 'Afficher la confirmation'
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {passwordsMismatch && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      Les deux mots de passe ne correspondent pas.
                    </p>
                  )}
                </div>

                <div>
                  <span className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Variante préférée
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 dark:bg-canvas-dark rounded-lg border border-stone-200 dark:border-emerald-950/70">
                    {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setPreferredVariant(v)}
                        className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          preferredVariant === v
                            ? 'bg-surface-light dark:bg-forest-600 text-stone-900 dark:text-white shadow-xs'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        {v === 'PT-PT' ? 'Portugais européen' : 'Portugais brésilien'}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'login' && 'Se connecter'}
              {mode === 'register' && 'Créer mon compte'}
              {mode === 'reset' && 'Envoyer le lien'}
            </button>
          </form>
        )}

        {(mode === 'reset' || mode === 'login' || mode === 'register') && (
          <div className="mt-4 text-center text-xs text-stone-500">
            {mode === 'reset' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => switchMode('login')}
                className="font-medium text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Retour à la connexion
              </button>
            )}
            {mode === 'login' && (
              <span>
                Pas encore de compte ?{' '}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => switchMode('register')}
                  className="font-medium text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Créer un compte
                </button>
              </span>
            )}
            {mode === 'register' && (
              <span>
                Vous avez déjà un compte ?{' '}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => switchMode('login')}
                  className="font-medium text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Se connecter
                </button>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
