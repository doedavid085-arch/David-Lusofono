import React, { useState } from 'react';
import { X, Mail, User, AlertCircle } from 'lucide-react';
import { signInLocalProfile } from '../lib/dataService';
import type { ThemeMode, UserProfile, VariantChoice } from '../types';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'register';
  theme: ThemeMode;
  onClose: () => void;
  onSuccess: (profile: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  theme,
  onClose,
  onSuccess,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [preferredVariant, setPreferredVariant] = useState<VariantChoice>('PT-PT');
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open) {
      setError('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Veuillez saisir une adresse e-mail valide.');
      return;
    }
    if (initialMode === 'register' && displayName.trim().length < 2) {
      setError('Veuillez indiquer votre prénom ou nom complet.');
      return;
    }

    const profile = signInLocalProfile({
      displayName: displayName.trim() || cleanEmail.split('@')[0],
      email: cleanEmail,
      preferredVariant,
      themePreference: theme,
    });
    onSuccess(profile);
    onClose();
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
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
          aria-label="Fermer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <p className="font-display text-xs font-semibold tracking-wider text-[#1B4D89] dark:text-[#60A5FA] mb-1">
            DAVID LUSÓFONO
          </p>
          <h2 id="auth-modal-title" className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
            Ouvrir mon espace local
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Votre profil, vos notes et votre progression sont enregistrés sur cet appareil.
          </p>
        </div>

        <div className="mb-5 p-3 rounded-lg bg-[#F0F5FB] dark:bg-[#1B4D89]/15 border border-[#1B4D89]/20 dark:border-[#60A5FA]/20 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          Mode local actif (aucune base cloud connectée). Aucun mot de passe n’est stocké dans votre navigateur. Vous pourrez connecter Supabase ou Firebase ultérieurement pour la synchronisation multi-appareils et la connexion Google.
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Nom complet
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ex. Marie Laurent"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1B4D89]/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Adresse e-mail
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1B4D89]/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Variante souhaitée
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-[#0F151E] rounded-lg border border-slate-200 dark:border-slate-800">
              {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setPreferredVariant(v)}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    preferredVariant === v
                      ? 'bg-white dark:bg-[#1B4D89] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {v === 'PT-PT' ? 'Portugais européen' : 'Portugais brésilien'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] dark:bg-[#2563A6] dark:hover:bg-[#1B4D89] rounded-lg transition-colors cursor-pointer"
          >
            Accéder à mon espace
          </button>
        </form>
      </div>
    </div>
  );
};
