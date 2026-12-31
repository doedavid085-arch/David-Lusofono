import React, { useEffect, useRef, useState } from 'react';
import DailyIframe, { type DailyCall } from '@daily-co/daily-js';
import {
  ArrowLeft,
  Clock,
  Users,
  PhoneOff,
  Loader2,
  AlertCircle,
  MicOff,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import type { LiveParticipant, LiveSession } from '../types';
import {
  adminMarkSessionEndedInFirestore,
  adminToggleParticipantMutedFlag,
  endLiveSessionOnWorker,
  recordParticipantPresence,
  subscribeSessionParticipants,
} from '../lib/liveClassesData';

interface LiveClassRoomViewProps {
  session: LiveSession;
  roomUrl: string;
  token: string;
  expiresAtMs: number;
  isAdmin: boolean;
  userUid: string;
  userName: string;
  onLeave: () => void;
  onSessionEnded: () => void;
}

export const LiveClassRoomView: React.FC<LiveClassRoomViewProps> = ({
  session,
  roomUrl,
  token,
  expiresAtMs,
  isAdmin,
  userUid,
  userName,
  onLeave,
  onSessionEnded,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const callRef = useRef<DailyCall | null>(null);
  const leavingRef = useRef(false);

  // Stabilize callbacks & profile metadata so parent re-renders never destroy the Daily iframe
  const onLeaveRef = useRef(onLeave);
  const onSessionEndedRef = useRef(onSessionEnded);
  const userNameRef = useRef(userName);
  const isAdminRef = useRef(isAdmin);

  useEffect(() => {
    onLeaveRef.current = onLeave;
  }, [onLeave]);
  useEffect(() => {
    onSessionEndedRef.current = onSessionEnded;
  }, [onSessionEnded]);
  useEffect(() => {
    userNameRef.current = userName;
  }, [userName]);
  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  const [joining, setJoining] = useState(true);
  const [error, setError] = useState('');
  const [endingAll, setEndingAll] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000)),
  );

  // Countdown to strict room expiration (max 60 min)
  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));
      setRemainingSeconds(left);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAtMs]);

  // Real-time participant presence list
  useEffect(() => {
    const unsub = subscribeSessionParticipants(session.id, setParticipants);
    return () => unsub();
  }, [session.id]);

  // Mount real Daily.co prebuilt iframe call
  useEffect(() => {
    const mountEl = containerRef.current;
    if (!mountEl) return;

    let cancelled = false;
    leavingRef.current = false;

    const frame = DailyIframe.createFrame(mountEl, {
      iframeStyle: {
        width: '100%',
        height: '100%',
        border: '0',
        borderRadius: '12px',
      },
      showLeaveButton: true,
      showFullscreenButton: true,
      showLocalVideo: true,
      showParticipantsBar: true,
      lang: 'fr',
    });
    callRef.current = frame;

    frame.on('joined-meeting', () => {
      if (cancelled) return;
      setJoining(false);
      setError('');
      void recordParticipantPresence({
        sessionId: session.id,
        uid: userUid,
        displayName: userNameRef.current,
        role: isAdminRef.current ? 'host' : 'learner',
        presence: 'joined',
      });
    });

    frame.on('left-meeting', () => {
      if (cancelled || leavingRef.current) return;
      leavingRef.current = true;
      void recordParticipantPresence({
        sessionId: session.id,
        uid: userUid,
        displayName: userNameRef.current,
        role: isAdminRef.current ? 'host' : 'learner',
        presence: 'left',
      });
      onLeaveRef.current();
    });

    frame.on('error', (evt) => {
      if (cancelled) return;
      setJoining(false);
      const msg =
        evt && typeof evt === 'object' && 'errorMsg' in evt
          ? String((evt as { errorMsg: unknown }).errorMsg)
          : 'Impossible d’accéder à la salle vidéo.';
      setError(
        msg.toLowerCase().includes('permission')
          ? 'Autorisez l’accès à votre caméra et votre microphone dans votre navigateur, puis rechargez.'
          : msg,
      );
    });

    void frame
      .join({
        url: roomUrl,
        token,
        userName: userNameRef.current || (isAdminRef.current ? 'David' : 'Apprenant'),
      })
      .catch((err) => {
        if (cancelled) return;
        setJoining(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Connexion impossible à la salle de cours en direct.',
        );
      });

    return () => {
      cancelled = true;
      void recordParticipantPresence({
        sessionId: session.id,
        uid: userUid,
        displayName: userNameRef.current,
        role: isAdminRef.current ? 'host' : 'learner',
        presence: 'left',
      });
      if (callRef.current) {
        const instance = callRef.current;
        callRef.current = null;
        void instance.destroy().catch(() => {});
      }
    };
  }, [session.id, roomUrl, token, userUid]);

  // If the session transitions to 'ended' remotely (admin clicked "Terminer pour tous"), exit cleanly
  useEffect(() => {
    if (session.status === 'ended' && !leavingRef.current) {
      leavingRef.current = true;
      if (callRef.current) {
        void callRef.current.leave().catch(() => {});
      }
      onSessionEndedRef.current();
    }
  }, [session.status]);

  const handleLocalLeave = async () => {
    leavingRef.current = true;
    await recordParticipantPresence({
      sessionId: session.id,
      uid: userUid,
      displayName: userName,
      role: isAdmin ? 'host' : 'learner',
      presence: 'left',
    });
    if (callRef.current) {
      await callRef.current.leave().catch(() => {});
      await callRef.current.destroy().catch(() => {});
      callRef.current = null;
    }
    onLeave();
  };

  const handleEndForAll = async () => {
    setEndingAll(true);
    setError('');
    try {
      await endLiveSessionOnWorker({
        sessionId: session.id,
        roomName: session.roomName,
      });
      try {
        await adminMarkSessionEndedInFirestore(session.id);
      } catch {
        setError(
          'Salle Daily.co fermée et participants expulsés, mais la mise à jour Firestore a échoué. Actualisez le tableau admin pour terminer le statut.',
        );
        return;
      }
      leavingRef.current = true;
      if (callRef.current) {
        await callRef.current.destroy().catch(() => {});
        callRef.current = null;
      }
      onSessionEndedRef.current();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'La fermeture de la salle Daily.co n’a pas pu être confirmée.',
      );
    } finally {
      setEndingAll(false);
      setConfirmEndOpen(false);
    }
  };

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const joinedParticipants = participants.filter((p) => p.presence === 'joined');

  return (
    <div className="space-y-4 dl-fade-up">
      {/* Room Header Bar */}
      <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-forest-600 text-white flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-forest-700 dark:text-emerald-400">
              En direct · {session.theme} · {session.level}
            </p>
            <h1 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50 truncate">
              {session.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-mono tabular-nums border ${
              remainingSeconds <= 300
                ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200'
                : 'border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-elevated-dark text-stone-700 dark:text-stone-300'
            }`}
            title="Temps restant avant fermeture automatique (sécurité budget)"
          >
            <Clock className="w-3.5 h-3.5" />
            {formatTimer(remainingSeconds)}
          </div>

          <button
            type="button"
            onClick={handleLocalLeave}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-medium text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-emerald-950/80 hover:bg-stone-100 dark:hover:bg-elevated-dark rounded-xl cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quitter la salle
          </button>

          {isAdmin && (
            <button
              type="button"
              disabled={endingAll}
              onClick={() => setConfirmEndOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-xl cursor-pointer disabled:opacity-60 transition-colors"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              Terminer pour tous
            </button>
          )}
        </div>
      </div>

      {confirmEndOpen && isAdmin && (
        <div className="border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-rose-900 dark:text-rose-100">
            Confirmer la fermeture immédiate de la salle Daily.co pour <strong>tous les participants</strong> ?
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={endingAll}
              onClick={handleEndForAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-xl cursor-pointer disabled:opacity-60"
            >
              {endingAll && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Oui, terminer maintenant
            </button>
            <button
              type="button"
              onClick={() => setConfirmEndOpen(false)}
              className="px-3.5 py-2 min-h-[44px] text-xs font-medium text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-emerald-950/80 rounded-xl cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 rounded-2xl p-4 flex items-start gap-2.5 text-sm text-rose-900 dark:text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Split: Daily.co Embedded Classroom + Participants Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-9 relative border border-stone-200 dark:border-emerald-950/70 bg-forest-950 rounded-2xl overflow-hidden min-h-[460px] sm:min-h-[600px]">
          {joining && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-forest-950/90 text-white gap-3 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
              <span>Connexion sécurisée à la salle de cours…</span>
            </div>
          )}
          <div ref={containerRef} className="w-full h-[460px] sm:h-[600px]" />
        </div>

        <aside className="dl-card xl:col-span-3 border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-4 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                Participants
              </h2>
            </div>
            <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
              {joinedParticipants.length} / {session.maxParticipants}
            </span>
          </div>

          {isAdmin && (
            <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              Vous êtes <strong>modérateur</strong> : pour <strong>couper réellement un micro</strong> ou retirer un participant, utilisez le panneau <strong>« Personnes »</strong> intégré à la vidéo.
            </p>
          )}

          {joinedParticipants.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400 py-4 text-center">
              En attente de participants connectés…
            </p>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
              {joinedParticipants.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate flex items-center gap-1.5">
                      {p.role === 'host' && (
                        <ShieldCheck className="w-3.5 h-3.5 text-forest-600 dark:text-emerald-400 shrink-0" />
                      )}
                      {p.displayName}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {p.role === 'host' ? 'Enseignant' : 'Apprenant'}
                      {p.mutedByHost ? ' · Repère visuel (à couper dans la vidéo)' : ''}
                    </p>
                  </div>
                  {isAdmin && p.role !== 'host' && (
                    <button
                      type="button"
                      onClick={() =>
                        void adminToggleParticipantMutedFlag(session.id, p.uid, !p.mutedByHost)
                      }
                      title="Indicateur visuel uniquement (ne coupe pas le micro Daily.co)"
                      aria-label="Basculer le repère visuel micro"
                      className={`p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border text-xs cursor-pointer ${
                        p.mutedByHost
                          ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                          : 'border-stone-200 dark:border-emerald-950/70 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                      }`}
                    >
                      <MicOff className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5 text-[11px] text-stone-500 dark:text-stone-400 pt-2 border-t border-stone-200 dark:border-emerald-950/70 leading-relaxed">
            <p>
              <strong>Repère micro :</strong> l’icône ci-dessus est un simple pense-bête visuel. La coupure réelle du micro se fait dans le panneau « Personnes » de la vidéo.
            </p>
            <p>
              <strong>Chat intégré Daily.co :</strong> messages temporaires en mémoire uniquement (non stockés). La suppression individuelle de message et les filtres automatiques ne sont pas inclus dans Daily Prebuilt.
            </p>
            <p>
              Enregistrement cloud désactivé. Vous pouvez quitter la salle et revenir tant que le cours reste actif.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
