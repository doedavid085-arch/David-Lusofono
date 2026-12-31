import React, { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  disablePushNotifications,
  enablePushNotifications,
  getLocalPushSubscriptionState,
  getPushSupportInfo,
  sendTestPushNotification,
} from '../lib/pushNotifications';

interface LivePushCardProps {
  compact?: boolean;
}

export const LivePushCard: React.FC<LivePushCardProps> = ({ compact = false }) => {
  const [info, setInfo] = useState(() => getPushSupportInfo());
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setInfo(getPushSupportInfo());
    void getLocalPushSubscriptionState().then(setSubscribed);
  }, []);

  const handleEnable = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await enablePushNotifications();
      setInfo(getPushSupportInfo());
      if (res.ok) {
        setSubscribed(true);
        setFeedback({ type: 'ok', text: res.message });
      } else {
        setFeedback({ type: 'err', text: res.message });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’activer les notifications.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await disablePushNotifications();
      setSubscribed(false);
      setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await sendTestPushNotification();
      setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Échec de l’envoi du test.',
      });
    } finally {
      setTesting(false);
    }
  };

  const readyToEnable = info.supported && info.workerConfigured && info.vapidConfigured;

  return (
    <div
      className={`dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl ${
        compact ? 'p-4' : 'p-5'
      } space-y-3`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-forest-50 dark:bg-elevated-dark flex items-center justify-center shrink-0">
            {subscribed ? (
              <BellRing className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            ) : (
              <Bell className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              Rappels push des cours en direct
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5 leading-relaxed">
              {subscribed
                ? 'Actifs sur cet appareil (max 5 appareils par compte) : alerte avant le cours, à l’heure prévue et dès que le direct démarre.'
                : info.iosNeedsHomeScreen
                  ? 'Sur iPhone/iPad (iOS 16.4+), ouvrez Partager puis « Sur l’écran d’accueil », relancez l’icône Lusófono, puis activez les notifications (test sur appareil réel requis après déploiement).'
                  : !info.workerConfigured || !info.vapidConfigured
                    ? 'Préparation terminée. Les notifications s’activeront automatiquement après le déploiement du Worker et des clés VAPID.'
                    : 'Recevez un rappel avant le cours, à l’heure prévue et dès que David démarre le direct (max 5 appareils par compte).'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {subscribed ? (
            <>
              <button
                type="button"
                disabled={testing}
                onClick={handleTest}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-forest-700 dark:text-emerald-300 border border-forest-600/30 dark:border-emerald-500/30 hover:bg-forest-50 dark:hover:bg-elevated-dark rounded-xl cursor-pointer disabled:opacity-60 transition-colors"
              >
                {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BellRing className="w-3.5 h-3.5" />}
                Tester
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDisable}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-stone-600 dark:text-stone-300 border border-stone-300 dark:border-emerald-950/80 hover:bg-stone-100 dark:hover:bg-elevated-dark rounded-xl cursor-pointer disabled:opacity-60 transition-colors"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BellOff className="w-3.5 h-3.5" />}
                Désactiver
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy || !readyToEnable}
              onClick={handleEnable}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
              Activer les notifications
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2 px-3 py-2 rounded-lg text-xs border ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
};
