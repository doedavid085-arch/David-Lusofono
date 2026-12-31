import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, ShieldCheck, Server } from 'lucide-react';
import { ADMIN_EMAIL, ADMIN_UID, DEFAULT_REMINDER_TIMEZONE } from '../../types';
import { adminLoadAnalytics, type AdminAnalyticsBundle } from '../../lib/dataService';
import { evaluateInactivityReminder, formatReminderStatusLabel } from '../../lib/inactivityReminders';
import { formatShortDate, toMillis } from '../../lib/videoUtils';

export const AdminRemindersTab: React.FC = () => {
  const [data, setData] = useState<AdminAnalyticsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    adminLoadAnalytics()
      .then(setData)
      .catch(() => setErr('Impossible de charger les comptes apprenants pour le suivi des rappels.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      {/* Primary Admin Protection Card */}
      <section className="border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl p-5 space-y-2">
        <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
          <ShieldCheck className="w-5 h-5 shrink-0" />
          <h3 className="font-display text-lg font-semibold">
            Protection du compte administrateur principal
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-emerald-950 dark:text-emerald-100 leading-relaxed">
          Administrateur protégé : <strong>{ADMIN_EMAIL}</strong> · UID{' '}
          <code className="font-mono text-xs bg-white/70 dark:bg-black/30 px-1.5 py-0.5 rounded">
            {ADMIN_UID}
          </code>{' '}
          (vérification d’e-mail exigée par <code className="font-mono text-xs">isBootstrapAdmin()</code> dans <code className="font-mono text-xs">firestore.rules</code>).
        </p>
        <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80">
          Aucun déploiement automatique, aucune modification de facturation et aucune suppression de compte n’ont été effectués.
        </p>
      </section>

      {/* Diagnostic for liveSessions permission error */}
      <section className="border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 rounded-xl p-5 space-y-2">
        <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
          <Server className="w-5 h-5 shrink-0" />
          <h3 className="font-display text-lg font-semibold">
            Diagnostic « Missing or insufficient permissions » (liveSessions)
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-100 leading-relaxed">
          Les règles locales pour <code className="font-mono text-xs">liveSessions</code> et{' '}
          <code className="font-mono text-xs">participants</code> sont prêtes et conformes au schéma, mais elles n’ont <strong>pas encore été publiées</strong> sur la base{' '}
          <code className="font-mono text-xs">ai-studio-29d11557-340c-452a-bc2b-2c44414bff26</code>.
          Le filet de sécurité global refuse donc toute écriture tant que vous n’avez pas explicitement autorisé la publication des règles.
        </p>
      </section>

      {/* Inactivity Email Reminder Architecture */}
      <section className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
              <h3 className="font-display text-xl font-semibold">
                Rappels automatiques d’inactivité (architecture prête)
              </h3>
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-400 max-w-2xl leading-relaxed">
              Règle appliquée : envoi après <strong>1 journée civile complète</strong> sans activité pédagogique, fuseau horaire par défaut{' '}
              <code className="font-mono">{DEFAULT_REMINDER_TIMEZONE}</code>, respect du désabonnement, exclusion des comptes désactivés/supprimés et anti-doublon quotidien.
            </p>
          </div>
          <span className="text-xs font-medium text-iris-600 dark:text-iris-400 shrink-0">
            En attente d’un fournisseur e-mail externe
          </span>
        </div>

        <div className="p-4 rounded-lg bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 text-xs text-stone-700 dark:text-stone-300 space-y-1.5">
          <p className="font-semibold">Options gratuites sans carte bancaire (à configurer par vous) :</p>
          <p>• <strong>Brevo</strong> : jusqu’à 300 e-mails/jour gratuits à vie, sans carte bancaire.</p>
          <p>• <strong>Resend</strong> : jusqu’à 100 e-mails/jour (3 000/mois) gratuits, sans carte bancaire (domaine vérifié recommandé).</p>
          <p className="text-stone-500 dark:text-stone-400">
            Firebase Authentication ne permet pas d’envoyer ces rappels pédagogiques automatiquement. L’envoi réel n’est pas actif tant que le secret API et la tâche planifiée (Cron Cloudflare Worker) ne sont pas configurés.
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-stone-500 py-4">Analyse des activités enregistrées…</p>
        ) : err ? (
          <p className="text-xs text-rose-600 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" />
            {err}
          </p>
        ) : !data || data.learners.length === 0 ? (
          <p className="text-sm text-stone-500 py-4">
            Aucun apprenant enregistré dans Firestore pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto border border-stone-200 dark:border-emerald-950/70 rounded-xl">
            <table className="w-full min-w-[540px] text-left text-xs sm:text-sm">
              <thead className="bg-canvas-light dark:bg-canvas-dark border-b border-stone-200 dark:border-emerald-950/70 text-[11px] uppercase tracking-wide text-stone-500 dark:text-stone-400">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Apprenant</th>
                  <th className="py-2.5 px-4 font-semibold">Dernière activité réelle</th>
                  <th className="py-2.5 px-4 font-semibold">Statut théorique (Africa/Abidjan)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-emerald-950/70">
                {data.learners.map((u) => {
                  const progTs = Math.max(
                    0,
                    ...data.allProgress
                      .filter((p) => p.userId === u.uid)
                      .map((p) => toMillis(p.updatedAt)),
                  );
                  const resTs = Math.max(
                    0,
                    ...data.allResults
                      .filter((r) => r.userId === u.uid)
                      .map((r) => toMillis(r.createdAt)),
                  );
                  const lastTs = Math.max(progTs, resTs);
                  const check = evaluateInactivityReminder({
                    uid: u.uid,
                    email: u.email,
                    displayName: u.displayName,
                    emailRemindersEnabled: true,
                    timezone: DEFAULT_REMINDER_TIMEZONE,
                    lastActivityAtMs: lastTs,
                  });

                  return (
                    <tr key={u.uid}>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-stone-900 dark:text-stone-100">{u.displayName}</p>
                        <p className="text-xs text-stone-500">{u.email}</p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-stone-600 dark:text-stone-400">
                        {lastTs > 0 ? formatShortDate(lastTs) : 'Aucune activité'}
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            check.eligible
                              ? 'text-terracotta-600 dark:text-terracotta-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {check.eligible ? (
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          {formatReminderStatusLabel(check)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
