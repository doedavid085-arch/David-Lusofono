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
      className={`border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl ${
        compact ? 'p-4' : 'p-5'
      } space-y-3`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#F0F5FB] dark:bg-[#1B4D89]/25 flex items-center justify-center shrink-0">
            {subscribed ? (
              <BellRing className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
            ) : (
              <Bell className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Rappels push des cours en direct
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] border border-[#1B4D89]/30 dark:border-[#60A5FA]/30 hover:bg-[#F0F5FB] dark:hover:bg-[#1B4D89]/20 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BellRing className="w-3.5 h-3.5" />}
                Tester
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDisable}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer disabled:opacity-60"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
