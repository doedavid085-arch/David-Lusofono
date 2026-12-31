import React, { useEffect, useState } from 'react';
import { adminLoadAnalytics, type AdminAnalyticsBundle } from '../../lib/dataService';
import { formatShortDate } from '../../lib/videoUtils';

export const AdminLearnersTab: React.FC = () => {
  const [data, setData] = useState<AdminAnalyticsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    adminLoadAnalytics()
      .then(setData)
      .catch(() => setErr('Impossible de charger les statistiques des apprenants.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-sm text-stone-500">Chargement des comptes...</div>;
  }
  if (err || !data) {
    return <div className="p-8 text-center text-sm text-rose-600">{err}</div>;
  }

  const totalCompleted = data.allProgress.filter((p) => p.status === 'completed').length;
  const avgScore =
    data.allResults.length > 0
      ? Math.round(
          data.allResults.reduce((acc, r) => acc + r.scorePercent, 0) / data.allResults.length,
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Global Real Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl overflow-hidden">
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <p className="text-xs text-stone-500">Apprenants inscrits</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
            {data.learners.length}
          </p>
        </div>
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <p className="text-xs text-stone-500">Leçons terminées</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{totalCompleted}</p>
        </div>
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <p className="text-xs text-stone-500">Évaluations passées</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
            {data.allResults.length}
          </p>
        </div>
        <div className="p-5 border-r border-b border-stone-200 dark:border-emerald-950/70">
          <p className="text-xs text-stone-500">Moyenne générale</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
            {data.allResults.length > 0 ? `${avgScore}%` : '—'}
          </p>
        </div>
      </div>

      {/* Individual Learners Table */}
      <div className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl overflow-hidden">
        {data.learners.length === 0 ? (
          <p className="p-8 text-center text-sm text-stone-500">
            Aucun apprenant enregistré dans Firestore pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-[11px] uppercase tracking-wide text-stone-500 dark:text-stone-400">
                <tr>
                  <th className="py-3 px-4 font-semibold">Apprenant</th>
                  <th className="py-3 px-4 font-semibold">Variante</th>
                  <th className="py-3 px-4 font-semibold">Niveau</th>
                  <th className="py-3 px-4 font-semibold text-right">Leçons finies</th>
                  <th className="py-3 px-4 font-semibold text-right">Moyenne</th>
                  <th className="py-3 px-4 font-semibold text-right">Série défi</th>
                  <th className="py-3 px-4 font-semibold text-right">Inscription</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-emerald-950/70">
                {data.learners.map((u) => {
                  const userProg = data.allProgress.filter(
                    (p) => p.userId === u.uid && p.status === 'completed',
                  ).length;
                  const userRes = data.allResults.filter((r) => r.userId === u.uid);
                  const userAvg =
                    userRes.length > 0
                      ? Math.round(userRes.reduce((s, r) => s + r.scorePercent, 0) / userRes.length)
                      : null;
                  return (
                    <tr key={u.uid} className="hover:bg-stone-100/70 dark:hover:bg-elevated-dark/50">
                      <td className="py-3 px-4">
                        <p className="font-medium text-stone-900 dark:text-stone-100">
                          {u.displayName}
                        </p>
                        <p className="text-xs text-stone-500">{u.email}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{u.preferredVariant}</td>
                      <td className="py-3 px-4 font-mono text-xs">{u.currentLevel}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{userProg}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {userAvg !== null ? `${userAvg}%` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {u.streakCurrent || 0} j
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-stone-500">
                        {formatShortDate(u.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
