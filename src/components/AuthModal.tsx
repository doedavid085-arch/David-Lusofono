import React, { useState } from 'react';
import { X, Mail, Lock, User, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import {
  auth,
  createUserWithEmailAndPassword,
  googleProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from '../lib/firebase';
import { ensureUserProfile } from '../lib/dataService';
import type { ThemeMode, VariantChoice } from '../types';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'register';
  theme: ThemeMode;
  onClose: () => void;
  onSuccess: () => void;
}

function mapFirebaseAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Adresse e-mail ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse e-mail.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/invalid-email':
      return 'Veuillez saisir une adresse e-mail valide.';
    case 'auth/popup-closed-by-user':
      return 'La fenêtre de connexion Google a été fermée avant la fin.';
    case 'auth/operation-not-allowed':
      return 'Activez Email/Password dans la console Firebase (Authentication → Sign-in method), ou connectez-vous directement avec Google.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
    default:
      return 'Impossible de finaliser l’authentification pour le moment.';
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  theme,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredVariant, setPreferredVariant] = useState<VariantChoice>('PT-PT');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
      setInfo('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await cred.user.reload().catch(() => {});
      await cred.user.getIdToken(true).catch(() => {});
      await ensureUserProfile(
        cred.user.uid,
        cred.user.email || '',
        cred.user.displayName || 'Apprenant',
        preferredVariant,
        theme,
      );
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      setError(mapFirebaseAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await cred.user.reload().catch(() => {});
        await cred.user.getIdToken(true).catch(() => {});
        await ensureUserProfile(
          cred.user.uid,
          cred.user.email || email.trim(),
          cred.user.displayName || 'Apprenant',
          preferredVariant,
          theme,
        );
        onSuccess();
        onClose();
      } else if (mode === 'register') {
        if (displayName.trim().length < 2) {
          setError('Veuillez indiquer votre prénom ou nom complet.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        await ensureUserProfile(
          cred.user.uid,
          cred.user.email || email.trim(),
          displayName.trim(),
          preferredVariant,
          theme,
        );
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-blocking
        }
        onSuccess();
        onClose();
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setInfo('Un e-mail de réinitialisation a été envoyé si ce compte existe.');
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      setError(mapFirebaseAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          aria-label="Fermer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <p className="font-display text-xs font-semibold tracking-wider text-[#1B4D89] dark:text-[#60A5FA] mb-1">
            DAVID LUSÓFONO
          </p>
          <h2 id="auth-modal-title" className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
            {mode === 'login' && 'Connexion à votre espace'}
            {mode === 'register' && 'Créer votre compte'}
            {mode === 'reset' && 'Mot de passe oublié'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {mode === 'login' && 'Retrouvez vos cours, défis, notes et progression synchronisés.'}
            {mode === 'register' && 'Sauvegardez votre progression sur tous vos appareils.'}
            {mode === 'reset' && 'Recevez un lien sécurisé par e-mail.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}

        {mode !== 'reset' && (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-[#1A2433] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#223045] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              Continuer avec Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
              <span>ou par e-mail</span>
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nom complet"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.com"
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex justify-end mb-1">
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                    }}
                    className="text-xs text-[#1B4D89] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Mot de passe oublié ?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mot de passe (6 car. min)"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-[#0F151E] rounded-lg border border-slate-200 dark:border-slate-800">
              {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setPreferredVariant(v)}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    preferredVariant === v
                      ? 'bg-white dark:bg-[#1B4D89] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {v === 'PT-PT' ? 'Portugais européen' : 'Portugais brésilien'}
                </button>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' && 'Se connecter'}
            {mode === 'register' && 'Créer mon compte'}
            {mode === 'reset' && 'Envoyer le lien'}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-slate-500">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => setMode('register')}
              className="font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              Créer un compte
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              Retour à la connexion
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
