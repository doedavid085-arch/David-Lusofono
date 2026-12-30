import type { VariantChoice } from '../types';

export type AuthErrorContext = 'email' | 'google' | 'reset';

export const PENDING_GOOGLE_REDIRECT_KEY = 'dl_pending_google_redirect';
export const PENDING_GOOGLE_VARIANT_KEY = 'dl_pending_google_variant';

export function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|LinkedInApp|MicroMessenger|Twitter|TikTok|Snapchat|Pinterest/i.test(
    ua,
  );
}

export function extractAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code: unknown }).code || '');
  }
  return '';
}

export function extractAuthErrorEmail(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'customData' in err) {
    const customData = (err as { customData?: unknown }).customData;
    if (typeof customData === 'object' && customData !== null && 'email' in customData) {
      const email = (customData as { email?: unknown }).email;
      return typeof email === 'string' ? email : '';
    }
  }
  return '';
}

export function isPopupBlockedOrUnsupported(code: string): boolean {
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  );
}

export function mapFirebaseAuthError(
  code: string,
  context: AuthErrorContext = 'email',
  extraEmail?: string,
): string {
  const host =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'ce domaine';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Adresse e-mail ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse e-mail. Essayez de vous connecter (avec votre mot de passe ou avec Google).';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/invalid-email':
      return 'Veuillez saisir une adresse e-mail valide.';
    case 'auth/unauthorized-domain':
      return `Le domaine « ${host} » n’est pas encore autorisé pour la connexion dans Firebase Console (Authentication → Settings → Authorized domains).`;
    case 'auth/popup-blocked':
      return 'La fenêtre pop-up de connexion Google a été bloquée par votre navigateur. Essayez la redirection Google ou autorisez les fenêtres pop-up.';
    case 'auth/cancelled-popup-request':
      return 'Une autre fenêtre de connexion Google a été annulée ou est déjà ouverte. Veuillez réessayer.';
    case 'auth/popup-closed-by-user':
      return 'La fenêtre de connexion Google a été fermée avant la fin.';
    case 'auth/account-exists-with-different-credential':
      return extraEmail
        ? `Un compte existe déjà pour ${extraEmail} avec une autre méthode de connexion (par exemple e-mail et mot de passe). Connectez-vous avec votre méthode habituelle.`
        : 'Un compte existe déjà avec cette adresse e-mail via une autre méthode de connexion (par exemple e-mail et mot de passe). Connectez-vous avec votre méthode habituelle.';
    case 'auth/operation-not-allowed':
      return context === 'google'
        ? 'La connexion avec Google n’est pas activée dans Firebase Console (Authentication → Sign-in method → Google).'
        : 'La connexion par e-mail et mot de passe n’est pas activée dans Firebase Console (Authentication → Sign-in method → Email/Password).';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Ce navigateur ne permet pas la fenêtre pop-up Google ici. Utilisez la redirection Google ou ouvrez l’application dans votre navigateur habituel.';
    case 'auth/web-storage-unsupported':
      return 'Le stockage du navigateur est désactivé (mode privé strict ou cookies bloqués). Autorisez le stockage ou utilisez un autre navigateur pour vous connecter.';
    case 'auth/network-request-failed':
      return 'Erreur réseau. Vérifiez votre connexion internet puis réessayez.';
    case 'auth/internal-error':
      return context === 'google'
        ? `Une erreur interne est survenue pendant la connexion Google. Vérifiez que le domaine « ${host} » et le fournisseur Google sont bien configurés dans Firebase Console.`
        : 'Une erreur temporaire est survenue. Veuillez réessayer dans quelques instants.';
    case 'auth/user-disabled':
      return 'Ce compte a été désactivé. Contactez l’assistance pour en savoir plus.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
    default:
      if (context === 'google') {
        return 'Impossible de finaliser la connexion Google pour le moment. Réessayez ou utilisez la connexion par e-mail.';
      }
      if (context === 'reset') {
        return 'Impossible d’envoyer l’e-mail de réinitialisation pour le moment. Vérifiez l’adresse saisie et réessayez.';
      }
      return 'Impossible de finaliser l’authentification pour le moment.';
  }
}

export function savePendingGoogleRedirect(variant: VariantChoice): void {
  try {
    sessionStorage.setItem(PENDING_GOOGLE_REDIRECT_KEY, '1');
    sessionStorage.setItem(PENDING_GOOGLE_VARIANT_KEY, variant);
  } catch {
    // ignore storage errors
  }
}

export function hasPendingGoogleRedirect(): boolean {
  try {
    return sessionStorage.getItem(PENDING_GOOGLE_REDIRECT_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearPendingGoogleRedirect(): { pending: boolean; variant: VariantChoice } {
  let pending = false;
  let variant: VariantChoice = 'PT-PT';
  try {
    pending = sessionStorage.getItem(PENDING_GOOGLE_REDIRECT_KEY) === '1';
    const rawVariant = sessionStorage.getItem(PENDING_GOOGLE_VARIANT_KEY);
    if (rawVariant === 'PT-BR' || rawVariant === 'PT-PT') {
      variant = rawVariant;
    }
    sessionStorage.removeItem(PENDING_GOOGLE_REDIRECT_KEY);
    sessionStorage.removeItem(PENDING_GOOGLE_VARIANT_KEY);
  } catch {
    // ignore storage errors
  }
  return { pending, variant };
}
