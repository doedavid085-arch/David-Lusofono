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
      className="border border-emerald-300 dark:border-emerald-700 bg-emerald-50/95 dark:bg-emerald-950/60 rounded-xl p-4 sm:p-5 shadow-xs"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              Cours en direct en cours
            </p>
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50 truncate">
              {session.title}
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{session.theme}</span>
              <span>· {session.teacherName || 'David'}</span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {session.maxParticipants} max
              </span>
              {remainingMin !== null && (
                <span className="inline-flex items-center gap-1 font-mono">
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Phone className="w-4 h-4" />
            Décrocher
          </button>
          <button
            type="button"
            onClick={() => onDecline(session.id)}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            Refuser
          </button>
        </div>
      </div>
    </div>
  );
};
