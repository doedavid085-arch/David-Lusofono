import React, { useCallback, useEffect, useState } from 'react';
import {
  Video,
  Calendar,
  Play,
  PhoneOff,
  Trash2,
  RefreshCw,
  Loader2,
  AlertTriangle,
  ShieldCheck,
  Bell,
  Users,
  Clock,
  XCircle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  CEFR_LEVELS,
  LIVE_MAX_DURATION_MINUTES,
  LIVE_MAX_PARTICIPANTS,
  LIVE_MONTHLY_CAP_MINUTES,
  LIVE_SESSION_STATUS_LABELS,
  type CEFRLevelOrAll,
  type ContentVariant,
  type LiveSession,
  type LiveUsageSummary,
} from '../../types';
import {
  adminCancelScheduledSession,
  adminCreateScheduledSession,
  adminDeleteLiveSession,
  adminMarkSessionEndedInFirestore,
  adminMarkSessionLiveInFirestore,
  endLiveSessionOnWorker,
  fetchLiveUsage,
  fetchWorkerSessionStatuses,
  formatLiveDateTime,
  getLocalTimeZoneLabel,
  isLiveApiConfigured,
  isSessionActiveNow,
  startLiveSessionOnWorker,
  toDatetimeLocalInput,
  type WorkerSessionStatus,
} from '../../lib/liveClassesData';
import { LivePushCard } from '../LivePushCard';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminLiveClassesTabProps {
  adminUid: string;
  adminName: string;
  sessions: LiveSession[];
  onEnterRoom: (session: LiveSession, credentials: { roomUrl: string; token: string; expiresAtMs: number }) => void;
  onJoinExistingLive: (session: LiveSession) => void;
  notify: (type: 'ok' | 'err', text: string) => void;
}

export const AdminLiveClassesTab: React.FC<AdminLiveClassesTabProps> = ({
  adminUid,
  adminName,
  sessions,
  onEnterRoom,
  onJoinExistingLive,
  notify,
}) => {
  const apiConfigured = isLiveApiConfigured();

  // Consumption dashboard state
  const [usage, setUsage] = useState<LiveUsageSummary | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState('');
  const [workerStatuses, setWorkerStatuses] = useState<Record<string, WorkerSessionStatus>>({});
  const [pendingCleanupsCount, setPendingCleanupsCount] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<LiveSession | null>(null);
  const localTimeZone = getLocalTimeZoneLabel();

  // Schedule form state
  const defaultScheduled = toDatetimeLocalInput(Date.now() + 2 * 60 * 60 * 1000);
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState<CEFRLevelOrAll>('ALL');
  const [variant, setVariant] = useState<ContentVariant>('BOTH');
  const [scheduledLocal, setScheduledLocal] = useState(defaultScheduled);
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [maxParticipants, setMaxParticipants] = useState(10);
  const [creating, setCreating] = useState(false);

  const [busySessionId, setBusySessionId] = useState<string | null>(null);

  const loadUsage = useCallback(async () => {
    if (!apiConfigured) {
      setUsage(null);
      setUsageError('');
      setWorkerStatuses({});
      setPendingCleanupsCount(0);
      return;
    }
    setUsageLoading(true);
    setUsageError('');
    try {
      const [data, statusRes] = await Promise.all([
        fetchLiveUsage(),
        fetchWorkerSessionStatuses().catch(() => null),
      ]);
      setUsage(data);
      if (statusRes) {
        const map: Record<string, WorkerSessionStatus> = {};
        for (const item of statusRes.sessions) {
          map[item.id] = item;
        }
        setWorkerStatuses(map);
        setPendingCleanupsCount(statusRes.pendingCleanupsCount);
      }
    } catch (err) {
      setUsage(null);
      setUsageError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger la consommation Daily.co.',
      );
    } finally {
      setUsageLoading(false);
    }
  }, [apiConfigured]);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage]);

  const worstCaseEstimate = Math.min(LIVE_MAX_DURATION_MINUTES, Math.max(5, durationMinutes)) *
    Math.min(LIVE_MAX_PARTICIPANTS, Math.max(1, maxParticipants));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !theme.trim()) return;
    const scheduledAtMs = new Date(scheduledLocal).getTime();
    if (!Number.isFinite(scheduledAtMs)) {
      notify('err', 'Veuillez choisir une date et une heure valides.');
      return;
    }

    setCreating(true);
    try {
      const res = await adminCreateScheduledSession(adminUid, {
        title,
        theme,
        description,
        level,
        variant,
        scheduledAtMs,
        durationMinutes,
        maxParticipants,
        teacherName: adminName || 'David',
      });
      setTitle('');
      setTheme('');
      setDescription('');
      setScheduledLocal(toDatetimeLocalInput(Date.now() + 2 * 60 * 60 * 1000));
      if (res.workerSynced) {
        notify('ok', `Cours programmé (${localTimeZone}) et synchronisé avec les rappels push (-30 min et heure prévue).`);
      } else if (apiConfigured && res.workerSyncError) {
        notify('err', `Cours enregistré dans Firestore, mais synchronisation push échouée : ${res.workerSyncError}`);
      } else {
        notify('ok', `Cours programmé dans Firestore (${localTimeZone}). Les rappels push seront actifs après déploiement du Worker.`);
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Impossible de programmer le cours.');
    } finally {
      setCreating(false);
    }
  };

  const handleStart = async (session: LiveSession) => {
    if (!apiConfigured) {
      notify(
        'err',
        'Déployez d’abord le Cloudflare Worker et renseignez VITE_LIVE_API_URL pour démarrer un vrai cours vidéo Daily.co.',
      );
      return;
    }
    setBusySessionId(session.id);
    try {
      const started = await startLiveSessionOnWorker({
        sessionId: session.id,
        title: session.title,
        theme: session.theme,
        durationMinutes: session.durationMinutes,
        maxParticipants: session.maxParticipants,
        teacherName: session.teacherName || adminName || 'David',
      });

      const pushSentCount = started.push?.sent ?? 0;
      await adminMarkSessionLiveInFirestore(session.id, {
        roomName: started.roomName,
        roomUrl: started.roomUrl,
        startedAtMs: started.startedAtMs,
        expiresAtMs: started.expiresAtMs,
        durationMinutes: started.durationMinutes,
        maxParticipants: started.maxParticipants,
        liveNotified: pushSentCount > 0,
      });

      let pushMsg = '';
      if (started.push?.skippedReason === 'vapid_not_configured') {
        pushMsg = ' (notifications non envoyées : clés VAPID non configurées)';
      } else if (pushSentCount > 0) {
        pushMsg = ` (${pushSentCount} notification(s) push envoyée(s))`;
      } else {
        pushMsg = ' (aucun appareil abonné ou envoi push non abouti)';
      }
      notify('ok', `Cours en direct démarré${pushMsg}.`);
      void loadUsage();
      onEnterRoom(
        {
          ...session,
          status: 'live',
          roomName: started.roomName,
          roomUrl: started.roomUrl,
        },
        {
          roomUrl: started.roomUrl,
          token: started.token,
          expiresAtMs: started.expiresAtMs,
        },
      );
    } catch (err) {
      notify(
        'err',
        err instanceof Error ? err.message : 'Démarrage du cours refusé par la protection budget.',
      );
      void loadUsage();
    } finally {
      setBusySessionId(null);
    }
  };

  const handleEndAll = async (session: LiveSession) => {
    setBusySessionId(session.id);
    try {
      const closed = await endLiveSessionOnWorker({ sessionId: session.id, roomName: session.roomName });
      try {
        await adminMarkSessionEndedInFirestore(session.id);
      } catch {
        notify(
          'err',
          'Salle Daily.co fermée et participants expulsés, mais la mise à jour Firestore a échoué. Actualisez la page.',
        );
        void loadUsage();
        return;
      }
      const ejectedInfo =
        typeof closed.ejectedCount === 'number' && closed.ejectedCount > 0
          ? ` (${closed.ejectedCount} participant(s) expulsé(s))`
          : '';
      notify('ok', `Fermeture confirmée par Daily.co${ejectedInfo} et cours terminé pour tous.`);
      void loadUsage();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'La fermeture de la salle Daily.co n’a pas pu être confirmée.');
    } finally {
      setBusySessionId(null);
    }
  };

  const handleCancel = async (session: LiveSession) => {
    setBusySessionId(session.id);
    try {
      await adminCancelScheduledSession(session);
      notify('ok', 'Séance annulée (aucun rappel ne sera envoyé).');
      void loadUsage();
    } catch {
      notify('err', 'Impossible d’annuler cette séance.');
    } finally {
      setBusySessionId(null);
    }
  };

  const handleDelete = async (session: LiveSession) => {
    setBusySessionId(session.id);
    try {
      await adminDeleteLiveSession(session.id);
      notify('ok', 'Séance supprimée.');
      void loadUsage();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Impossible de supprimer cette séance.');
    } finally {
      setBusySessionId(null);
    }
  };

  const percent = usage?.usagePercent ?? 0;
  const barColor =
    usage?.alertLevel === 'blocked'
      ? 'bg-rose-600'
      : usage?.alertLevel === 'critical'
        ? 'bg-amber-600'
        : usage?.alertLevel === 'warn'
          ? 'bg-amber-500'
          : 'bg-emerald-600';

  return (
    <div className="space-y-6">
      {/* Admin Budget & Consumption Dashboard */}
      <section className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-iris-600 dark:text-iris-400">
              <ShieldCheck className="w-4 h-4" />
              Suivi budgétaire strict · Réservé à l’administrateur
            </div>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
              Consommation mensuelle Daily.co
            </h2>
          </div>
          <button
            type="button"
            disabled={usageLoading || !apiConfigured}
            onClick={() => void loadUsage()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-emerald-900/60 hover:bg-stone-100 dark:hover:bg-elevated-dark rounded-lg cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${usageLoading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>

        {/* Immutable Safety Rules Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark">
            <p className="text-[11px] text-stone-500">Plafond mensuel verrouillé</p>
            <p className="font-mono text-lg font-semibold text-stone-900 dark:text-stone-50 mt-0.5 tabular-nums">
              {LIVE_MONTHLY_CAP_MINUTES.toLocaleString('fr-FR')} min
            </p>
          </div>
          <div className="p-3.5 rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark">
            <p className="text-[11px] text-stone-500">Participants max / séance</p>
            <p className="font-mono text-lg font-semibold text-stone-900 dark:text-stone-50 mt-0.5 tabular-nums">
              {LIVE_MAX_PARTICIPANTS}
            </p>
          </div>
          <div className="p-3.5 rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark">
            <p className="text-[11px] text-stone-500">Durée max / séance</p>
            <p className="font-mono text-lg font-semibold text-stone-900 dark:text-stone-50 mt-0.5 tabular-nums">
              {LIVE_MAX_DURATION_MINUTES} min
            </p>
          </div>
          <div className="p-3.5 rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark">
            <p className="text-[11px] text-stone-500">Enregistrement cloud</p>
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
              Désactivé (0 €)
            </p>
          </div>
        </div>

        {!apiConfigured ? (
          <div className="p-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-900 dark:text-amber-100 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium">
                En attente du déploiement du Cloudflare Worker (`VITE_LIVE_API_URL` non renseigné).
              </p>
              <p className="text-xs opacity-90">
                Aucune donnée de consommation simulée n’est affichée. Dès le déploiement effectué (voir <code>worker/README.md</code>), ce tableau affichera les minutes réelles Daily.co, les abonnés push et le blocage automatique à 95 %.
              </p>
            </div>
          </div>
        ) : usageError ? (
          <div className="p-4 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs sm:text-sm text-rose-900 dark:text-rose-100 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{usageError}</span>
          </div>
        ) : usage ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-stone-700 dark:text-stone-300">
                  Mois {usage.monthKey} :{' '}
                  <strong className="font-mono">{usage.usedMinutes.toLocaleString('fr-FR')}</strong> min consommées
                  {usage.ongoingReservedMinutes > 0 && (
                    <span className="text-amber-700 dark:text-amber-300">
                      {' '}
                      + {usage.ongoingReservedMinutes} min réservées (en cours)
                    </span>
                  )}
                </span>
                <span className="font-mono font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                  {usage.remainingMinutes.toLocaleString('fr-FR')} min restantes ({usage.usagePercent}%)
                </span>
              </div>
              <div className="h-3 w-full bg-stone-100 dark:bg-elevated-dark rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${Math.min(100, percent)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-stone-500">
                <span>0</span>
                <span>Alerte 70%</span>
                <span>Critique 85%</span>
                <span>Blocage 95% (8 550)</span>
                <span>9 000 max</span>
              </div>
            </div>

            {usage.alertLevel !== 'ok' && (
              <div
                className={`p-3.5 rounded-lg border text-xs flex items-start gap-2 ${
                  usage.alertLevel === 'blocked'
                    ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100'
                    : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {usage.alertLevel === 'blocked'
                    ? 'Seuil de sécurité atteint (>= 95 %). Le démarrage de nouvelles séances est automatiquement bloqué jusqu’au mois prochain.'
                    : usage.alertLevel === 'critical'
                      ? 'Alerte critique (> 85 %) : réduisez la durée ou le nombre de participants de vos prochaines séances.'
                      : 'Alerte préventive (> 70 %) : surveillez les prochaines séances du mois.'}
                </span>
              </div>
            )}

            {pendingCleanupsCount > 0 && (
              <div className="p-3.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs flex items-start gap-2 text-rose-900 dark:text-rose-100">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {pendingCleanupsCount} salle(s) Daily.co en attente de suppression vérifiée. Le Cron automatique retente la fermeture chaque minute.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-stone-200 dark:border-emerald-950/70 flex items-center justify-between">
                <span className="text-stone-500">Réunions ce mois</span>
                <span className="font-mono font-semibold">{usage.meetingsCount}</span>
              </div>
              <div className="p-3 rounded-lg border border-stone-200 dark:border-emerald-950/70 flex items-center justify-between">
                <span className="text-stone-500">Salles actives</span>
                <span className="font-mono font-semibold">{usage.ongoingMeetingsCount}</span>
              </div>
              <div className="p-3 rounded-lg border border-stone-200 dark:border-emerald-950/70 flex items-center justify-between">
                <span className="text-stone-500">Appareils abonnés push</span>
                <span className="font-mono font-semibold">
                  {usage.pushConfigured ? usage.pushSubscribersCount : 'VAPID requis'}
                </span>
              </div>
            </div>

            {usage.recentMeetings.length > 0 && (
              <div className="pt-3 border-t border-stone-200 dark:border-emerald-950/70 space-y-2">
                <p className="text-xs font-semibold text-stone-500">Dernières salles Daily.co ce mois</p>
                <div className="divide-y divide-stone-200 dark:divide-emerald-950/70 text-xs">
                  {usage.recentMeetings.slice(0, 6).map((m, idx) => (
                    <div key={`${m.room}-${idx}`} className="py-2 flex items-center justify-between gap-2">
                      <span className="font-mono truncate text-stone-700 dark:text-stone-300">
                        {m.room} {m.ongoing ? '(en cours)' : ''}
                      </span>
                      <span className="font-mono text-stone-600 dark:text-stone-400 shrink-0 tabular-nums">
                        {m.participantMinutes} min · {m.maxParticipants} max
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-4 text-xs text-stone-500 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Vérification du quota Daily.co…
          </div>
        )}
      </section>

      <LivePushCard compact />

      {/* Schedule Form + Session Management List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-3.5 h-fit"
        >
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            <h3 className="font-display text-xl font-semibold">Programmer un cours en direct</h3>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
              Titre du cours
            </label>
            <input
              type="text"
              required
              maxLength={160}
              placeholder="Ex. Conversation au café à Lisbonne"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
              Thème
            </label>
            <input
              type="text"
              required
              maxLength={120}
              placeholder="Ex. Expressions du quotidien & prononciation"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
              Description (optionnel)
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="Objectifs de la séance, préparation éventuelle…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-stone-600 dark:text-stone-400">Niveau</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as CEFRLevelOrAll)}
                className="w-full px-2.5 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="ALL">Tous niveaux</option>
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-stone-600 dark:text-stone-400">Variante</label>
              <select
                value={variant}
                onChange={(e) => setVariant(e.target.value as ContentVariant)}
                className="w-full px-2.5 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="BOTH">PT-PT &amp; PT-BR</option>
                <option value="PT-PT">Portugais européen</option>
                <option value="PT-BR">Portugais brésilien</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
              Date et heure prévues
            </label>
            <input
              type="datetime-local"
              required
              value={scheduledLocal}
              onChange={(e) => setScheduledLocal(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Fuseau horaire utilisé : <strong className="font-mono text-stone-700 dark:text-stone-300">{localTimeZone}</strong>. Les apprenants voient l’heure convertie dans leur propre fuseau.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                Durée max (5–{LIVE_MAX_DURATION_MINUTES} min)
              </label>
              <input
                type="number"
                min={5}
                max={LIVE_MAX_DURATION_MINUTES}
                value={durationMinutes}
                onChange={(e) =>
                  setDurationMinutes(Math.max(5, Math.min(LIVE_MAX_DURATION_MINUTES, Number(e.target.value) || 30)))
                }
                className="w-full px-3 py-2 text-sm font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                Participants max (1–{LIVE_MAX_PARTICIPANTS})
              </label>
              <input
                type="number"
                min={1}
                max={LIVE_MAX_PARTICIPANTS}
                value={maxParticipants}
                onChange={(e) =>
                  setMaxParticipants(Math.max(1, Math.min(LIVE_MAX_PARTICIPANTS, Number(e.target.value) || 10)))
                }
                className="w-full px-3 py-2 text-sm font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
            </div>
          </div>

          <p className="text-[11px] text-stone-500 dark:text-stone-400 bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 rounded-lg p-2.5 leading-relaxed">
            Impact maximal réservé : <strong className="font-mono">{worstCaseEstimate} min-participants</strong> (si la salle est pleine toute la séance). Rappels push automatiques : <strong>-30 min</strong> (ou minutes restantes si &lt; 25 min), <strong>heure prévue</strong> et <strong>démarrage réel</strong>. Chat intégré Daily.co Prebuilt (sans suppression individuelle de message).
          </p>

          <button
            type="submit"
            disabled={creating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
            Programmer la séance
          </button>
        </form>

        {/* Session List */}
        <div className="lg:col-span-7 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl overflow-hidden h-fit">
          <div className="px-5 py-4 border-b border-stone-200 dark:border-emerald-950/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Video className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
              <h3 className="font-display text-lg font-semibold">
                Séances programmées et historique ({sessions.length})
              </h3>
            </div>
          </div>

          {sessions.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">
              Aucun cours en direct enregistré. Programmez votre première séance à gauche.
            </p>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
              {sessions.map((s) => {
                const isLive = isSessionActiveNow(s);
                const busy = busySessionId === s.id;
                return (
                  <div key={s.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <p
                          className={`text-xs font-semibold ${
                            isLive
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : s.status === 'cancelled'
                                ? 'text-rose-700 dark:text-rose-400'
                                : s.status === 'ended'
                                  ? 'text-stone-500'
                                  : 'text-forest-600 dark:text-emerald-400'
                          }`}
                        >
                          {LIVE_SESSION_STATUS_LABELS[s.status]} · {formatLiveDateTime(s.scheduledAt)} ·{' '}
                          {s.level} · {s.variant === 'BOTH' ? 'PT-PT / PT-BR' : s.variant}
                        </p>
                        <h4 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                          {s.title}
                        </h4>
                        <p className="text-xs text-stone-600 dark:text-stone-400">
                          {s.theme}
                          {s.description ? ` — ${s.description}` : ''}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {s.durationMinutes} min max
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {s.maxParticipants} max
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Bell className="w-3 h-3" />
                            {(() => {
                              const ws = workerStatuses[s.id];
                              if (ws?.pendingCleanup) {
                                return (
                                  <span className="text-rose-700 dark:text-rose-400 font-medium">
                                    Fermeture en cours de vérification…
                                  </span>
                                );
                              }
                              const liveStats = ws?.livePushStats;
                              if (liveStats) {
                                if (liveStats.status === 'vapid_missing') {
                                  return 'Direct lancé · push non envoyé (VAPID manquant)';
                                }
                                if (liveStats.status === 'no_subscribers') {
                                  return 'Direct lancé · 0 appareil abonné';
                                }
                                if (liveStats.status === 'failed') {
                                  return `Direct lancé · échec push (${liveStats.failed})`;
                                }
                                return (
                                  <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-0.5">
                                    <CheckCircle2 className="w-3 h-3" /> Direct notifié ({liveStats.sent} envoyé{liveStats.sent > 1 ? 's' : ''}{liveStats.deferred > 0 ? `, ${liveStats.deferred} différé(s)` : ''})
                                  </span>
                                );
                              }
                              if (ws?.reminderStartSent) {
                                const st = ws.reminderStartStats;
                                if (st?.status === 'vapid_missing') return 'Rappel heure · VAPID manquant';
                                if (st?.status === 'no_subscribers') return 'Rappel heure · 0 abonné';
                                return `Rappel heure (${st?.sent ?? 0} envoyé${(st?.sent ?? 0) > 1 ? 's' : ''})`;
                              }
                              if (ws?.reminder30mSent) {
                                const st = ws.reminder30mStats;
                                if (st?.status === 'vapid_missing') return 'Rappel avant cours · VAPID manquant';
                                if (st?.status === 'no_subscribers') return 'Rappel avant cours · 0 abonné';
                                return `Rappel avant cours (${st?.sent ?? 0} envoyé${(st?.sent ?? 0) > 1 ? 's' : ''})`;
                              }
                              if (s.liveNotified) {
                                return (
                                  <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-0.5">
                                    <CheckCircle2 className="w-3 h-3" /> Notifié au direct
                                  </span>
                                );
                              }
                              if (!apiConfigured) return 'Rappels en attente (Worker non relié)';
                              return 'Rappels programmés (vérifiés par le Worker)';
                            })()}
                          </span>
                        </div>
                        {workerStatuses[s.id]?.lastCloseError && (
                          <p className="text-[11px] text-rose-700 dark:text-rose-400">
                            Dernière erreur de fermeture : {workerStatuses[s.id].lastCloseError}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {s.status === 'scheduled' && (
                        <>
                          <button
                            type="button"
                            disabled={busy || Boolean(usage?.blockedForNewSessions)}
                            onClick={() => void handleStart(s)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                            Démarrer le cours
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleCancel(s)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Annuler
                          </button>
                        </>
                      )}

                      {isLive && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onJoinExistingLive(s)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5" />
                            Rejoindre la salle
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleEndAll(s)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PhoneOff className="w-3.5 h-3.5" />}
                            Terminer pour tous
                          </button>
                        </>
                      )}

                      {!isLive && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setDeleteTarget(s)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-stone-500 hover:text-rose-600 cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Supprimer
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer cette séance en direct ?"
        description={
          deleteTarget
            ? `La séance « ${deleteTarget.title} » sera définitivement supprimée de Firestore et du Worker (si configuré).`
            : ''
        }
        busy={Boolean(deleteTarget && busySessionId === deleteTarget.id)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          await handleDelete(target);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
