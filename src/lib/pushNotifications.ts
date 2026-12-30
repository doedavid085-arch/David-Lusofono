import { isLiveApiConfigured, liveWorkerFetch } from './liveClassesData';

export interface PushSupportInfo {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  vapidConfigured: boolean;
  workerConfigured: boolean;
  iosNeedsHomeScreen: boolean;
}

function getVapidPublicKey(): string {
  return ((import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) || '').trim();
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function detectIosNeedsHomeScreen(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return !isStandalone;
}

export function getPushSupportInfo(): PushSupportInfo {
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  return {
    supported,
    permission: supported ? Notification.permission : 'unsupported',
    vapidConfigured: getVapidPublicKey().length > 20,
    workerConfigured: isLiveApiConfigured(),
    iosNeedsHomeScreen: detectIosNeedsHomeScreen(),
  };
}

export async function getLocalPushSubscriptionState(): Promise<boolean> {
  const info = getPushSupportInfo();
  if (!info.supported) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function enablePushNotifications(): Promise<{
  ok: boolean;
  message: string;
}> {
  const info = getPushSupportInfo();
  if (!info.supported) {
    return {
      ok: false,
      message: info.iosNeedsHomeScreen
        ? 'Sur iPhone/iPad, ajoutez d’abord DAVID LUSÓFONO à l’écran d’accueil (Partager → Sur l’écran d’accueil), puis activez les notifications.'
        : 'Votre navigateur ne prend pas en charge les notifications push.',
    };
  }
  if (!info.workerConfigured) {
    return {
      ok: false,
      message:
        'Les notifications push seront activables dès que le Worker Cloudflare sera déployé (VITE_LIVE_API_URL non configuré).',
    };
  }
  if (!info.vapidConfigured) {
    return {
      ok: false,
      message:
        'La clé publique VAPID (VITE_VAPID_PUBLIC_KEY) n’est pas encore renseignée dans l’environnement.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      message:
        permission === 'denied'
          ? 'Les notifications sont bloquées dans les réglages de votre navigateur. Autorisez-les pour recevoir les rappels.'
          : 'Autorisation de notification annulée.',
    };
  }

  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(getVapidPublicKey()),
    });
  }

  await liveWorkerFetch('/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({ subscription: subscription.toJSON() }),
  });

  return {
    ok: true,
    message:
      'Notifications activées : vous serez alerté 30 minutes avant le cours, à l’heure prévue et dès que le direct démarre.',
  };
}

export async function disablePushNotifications(): Promise<{ ok: boolean; message: string }> {
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    const endpoint = sub?.endpoint || '';
    if (sub) {
      await sub.unsubscribe().catch(() => {});
    }
    if (isLiveApiConfigured() && endpoint) {
      await liveWorkerFetch('/push/subscribe', {
        method: 'DELETE',
        body: JSON.stringify({ endpoint }),
      });
    }
    return { ok: true, message: 'Notifications push désactivées sur cet appareil.' };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Impossible de désactiver les notifications sur le serveur.',
    };
  }
}

export async function sendTestPushNotification(): Promise<{ ok: boolean; message: string }> {
  if (!isLiveApiConfigured()) {
    return {
      ok: false,
      message: 'Le Worker Cloudflare n’est pas encore déployé pour envoyer un test push.',
    };
  }
  const res = await liveWorkerFetch<{
    ok: boolean;
    sent: number;
    failed: number;
    remainingTests?: number;
  }>('/push/test', {
    method: 'POST',
  });
  return res.ok
    ? {
        ok: true,
        message: 'Notification de test envoyée à votre appareil.',
      }
    : {
        ok: false,
        message: 'Aucun appareil abonné ou clé VAPID non configurée sur le Worker.',
      };
}
