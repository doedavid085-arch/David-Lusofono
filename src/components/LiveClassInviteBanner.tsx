import React, { useEffect, useState } from 'react';
import { Phone, PhoneOff, Radio, Clock, Users } from 'lucide-react';
import type { LiveSession } from '../types';
import { toMillis } from '../lib/videoUtils';

interface LiveClassInviteBannerProps {
  session: LiveSession;
  onAccept: (session: LiveSession) => void;
  onDecline: (sessionId: string) => void;
}

export const LiveClassInviteBanner: React.FC<LiveClassInviteBannerProps> = ({
  session,
  onAccept,
  onDecline,
}) => {
  const [remainingMin, setRemainingMin] = useState<number | null>(null);

  useEffect(() => {
    const update = () => {
      const expiresMs = toMillis(session.expiresAt);
      if (!expiresMs) {
        setRemainingMin(null);
        return;
      }
      setRemainingMin(Math.max(0, Math.ceil((expiresMs - Date.now()) / 60000)));
    };
    update();
    const timer = window.setInterval(update, 15000);
    return () => window.clearInterval(timer);
  }, [session.expiresAt]);

  return (
    <div
      role="alert"
      className="dl-card border border-emerald-400/50 dark:border-emerald-700/70 bg-forest-50 dark:bg-emerald-950/60 rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-forest-600 text-white flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-forest-700 dark:text-emerald-300">
              Cours en direct en cours
            </p>
            <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50 truncate">
              {session.title}
            </h3>
            <p className="text-xs text-stone-700 dark:text-stone-300 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{session.theme}</span>
              <span>· {session.teacherName || 'David'}</span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {session.maxParticipants} max
              </span>
              {remainingMin !== null && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {remainingMin} min restantes
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onAccept(session)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <Phone className="w-4 h-4" />
            Décrocher
          </button>
          <button
            type="button"
            onClick={() => onDecline(session.id)}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-sm font-medium text-stone-700 dark:text-stone-200 bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-950/80 hover:bg-stone-100 dark:hover:bg-elevated-dark rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            Refuser
          </button>
        </div>
      </div>
    </div>
  );
};
