import React from 'react';
import {
  Video,
  Calendar,
  Clock,
  Users,
  Radio,
  ArrowRight,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  LIVE_SESSION_STATUS_LABELS,
  type LiveSession,
} from '../types';
import {
  formatLiveDateTime,
  isLiveApiConfigured,
  isSessionActiveNow,
} from '../lib/liveClassesData';
import { LivePushCard } from './LivePushCard';

interface LiveClassesLearnerViewProps {
  sessions: LiveSession[];
  isAuthenticated: boolean;
  joiningSessionId: string | null;
  joinError: string;
  onJoinSession: (session: LiveSession) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const LiveClassesLearnerView: React.FC<LiveClassesLearnerViewProps> = ({
  sessions,
  isAuthenticated,
  joiningSessionId,
  joinError,
  onJoinSession,
  onOpenAuth,
}) => {
  const activeSessions = sessions.filter((s) => isSessionActiveNow(s));
  const upcomingSessions = sessions.filter((s) => s.status === 'scheduled');
  const pastSessions = sessions.filter((s) => s.status === 'ended').slice(0, 6);
  const apiReady = isLiveApiConfigured();

  return (
    <div className="space-y-7 dl-fade-up">
      <header className="space-y-1.5">
        <p className="text-xs font-medium text-forest-600 dark:text-emerald-400">
          Classes virtuelles en portugais · PT-PT &amp; PT-BR
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
          Cours en direct
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 max-w-2xl leading-relaxed">
          Rejoignez les séances animées par David, même si le cours a déjà commencé. Vous pouvez quitter la salle et y revenir tant qu’elle reste active.
        </p>
      </header>

      {!isAuthenticated ? (
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Connectez-vous pour rejoindre les cours en direct
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              L’accès aux salles vidéo et aux rappels push est réservé aux apprenants inscrits.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl whitespace-nowrap cursor-pointer shrink-0"
          >
            Se connecter
          </button>
        </div>
      ) : (
        <>
          <LivePushCard />

          {!apiReady && (
            <div className="border border-terracotta-400/40 bg-terracotta-50 dark:bg-terracotta-600/15 rounded-2xl p-4 flex items-start gap-2.5 text-xs sm:text-sm text-stone-800 dark:text-stone-100">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-terracotta-600 dark:text-terracotta-400" />
              <span>
                Les cours en direct sont préparés dans l’interface, en attente du déploiement final du serveur Cloudflare Worker et des règles Firestore.
              </span>
            </div>
          )}

          {joinError && (
            <div className="border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 rounded-2xl p-4 flex items-start gap-2.5 text-sm text-rose-900 dark:text-rose-100">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{joinError}</span>
            </div>
          )}

          {/* Active Live Sessions */}
          {activeSessions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                  En cours maintenant
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-4">
                {activeSessions.map((session) => (
                  <div
                    key={session.id}
                    className="dl-card border border-emerald-400/60 dark:border-emerald-700 bg-forest-50 dark:bg-elevated-dark rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        {LIVE_SESSION_STATUS_LABELS[session.status]} · {session.level} ·{' '}
                        {session.variant === 'BOTH' ? 'PT-PT / PT-BR' : session.variant}
                      </p>
                      <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                        {session.title}
                      </h3>
                      <p className="text-sm text-stone-700 dark:text-stone-300">
                        {session.theme}
                        {session.description ? ` — ${session.description}` : ''}
                      </p>
                      <p className="text-xs text-stone-600 dark:text-stone-400 flex flex-wrap gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {session.durationMinutes} min max
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {session.maxParticipants} participants max
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={joiningSessionId === session.id}
                      onClick={() => onJoinSession(session)}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {joiningSessionId === session.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Video className="w-4 h-4" />
                      )}
                      Rejoindre le cours
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Upcoming Scheduled Sessions */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                Prochains cours programmés
              </h2>
            </div>

            {upcomingSessions.length === 0 ? (
              <div className="border border-dashed border-stone-300 dark:border-emerald-900/60 bg-surface-light dark:bg-surface-dark rounded-2xl p-8 text-center space-y-1.5">
                <Calendar className="w-6 h-6 text-stone-400 mx-auto" />
                <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                  Aucun cours en direct n’est programmé pour le moment.
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                  Activez les notifications push ci-dessus pour être prévenu dès qu’une séance est planifiée ou démarre.
                </p>
              </div>
            ) : (
              <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70">
                {upcomingSessions.map((session) => (
                  <div
                    key={session.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-medium text-forest-600 dark:text-emerald-400">
                        {formatLiveDateTime(session.scheduledAt)} · {session.level} ·{' '}
                        {session.variant === 'BOTH' ? 'PT-PT / PT-BR' : session.variant}
                      </p>
                      <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                        {session.title}
                      </h3>
                      <p className="text-xs text-stone-600 dark:text-stone-400">
                        {session.theme}
                        {session.description ? ` — ${session.description}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400 shrink-0">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {session.durationMinutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {session.maxParticipants} max
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Past Sessions */}
          {pastSessions.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
                Séances précédentes
              </h2>
              <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70">
                {pastSessions.map((s) => (
                  <div key={s.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-800 dark:text-stone-200 truncate">
                        {s.title}
                      </p>
                      <p className="text-xs text-stone-500">
                        {formatLiveDateTime(s.scheduledAt)} · {s.theme}
                      </p>
                    </div>
                    <span className="text-xs text-stone-500 shrink-0">Terminé</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
