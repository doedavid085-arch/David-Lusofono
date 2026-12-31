import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import type { AdminDocDiagnostic, AdminListDiagnostic } from '../lib/dataService';
import { FIREBASE_DIAG_TARGET } from '../lib/firebase';
import { ADMIN_EMAIL } from '../types';

export const ADMIN_DIAG_BUILD_TAG = 'diag-2026-12-30-v3';

export interface AdminDiagnosticState {
  buildTag: string;
  checkedAt: string;
  origin: string;
  uid: string;
  userEmailRaw: string;
  userEmailNormalized: string;
  matchesAdminEmail: boolean;
  emailVerifiedBeforeReload: boolean;
  emailVerifiedAfterReload: boolean;
  didReload: boolean;
  tokenLoaded: boolean;
  claimEmail: string;
  claimMatchesAdminEmail: boolean;
  claimEmailVerified: boolean;
  providerIds: string[];
  signInProvider: string;
  bootstrapRulePassed: boolean;
  adminDoc: AdminDocDiagnostic | null;
  adminListCheck: AdminListDiagnostic | null;
  isAdminResult: boolean;
  profileLoaded: boolean;
  reloadError: string | null;
  tokenError: string | null;
  profileError: string | null;
}

interface AdminDiagnosticPanelProps {
  diag: AdminDiagnosticState;
  activeView: string;
  rechecking: boolean;
  onRecheck: () => void;
  onClose?: () => void;
}

function StatusIcon({ ok, warn }: { ok: boolean; warn?: boolean }) {
  if (ok) {
    return <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />;
  }
  if (warn) {
    return <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />;
  }
  return <XCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />;
}

export const AdminDiagnosticPanel: React.FC<AdminDiagnosticPanelProps> = ({
  diag,
  activeView,
  rechecking,
  onRecheck,
}) => {
  const [expanded, setExpanded] = useState(!diag.isAdminResult);
  const [copiedReport, setCopiedReport] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const buildReportText = () => {
    const lines = [
      `=== Diagnostic Administrateur DAVID LUSÓFONO ===`,
      `Build: ${diag.buildTag}`,
      `Origine: ${diag.origin}`,
      `Date du contrôle: ${diag.checkedAt}`,
      `Projet Firebase: ${FIREBASE_DIAG_TARGET.projectId}`,
      `Base Firestore: ${FIREBASE_DIAG_TARGET.firestoreDatabaseId}`,
      `--- Compte ---`,
      `UID: ${diag.uid}`,
      `user.email (normalisé): ${diag.userEmailNormalized || '(vide)'}`,
      `Correspond à ${ADMIN_EMAIL}: ${diag.matchesAdminEmail ? 'OUI' : 'NON'}`,
      `Fournisseurs (providerData): ${diag.providerIds.join(', ') || '(aucun)'}`,
      `claims.firebase.sign_in_provider: ${diag.signInProvider || '(inconnu)'}`,
      `--- Vérification e-mail & claims ---`,
      `reload() exécuté: ${diag.didReload ? 'OUI' : 'NON'}`,
      `user.emailVerified (avant reload): ${diag.emailVerifiedBeforeReload ? 'true' : 'false'}`,
      `user.emailVerified (après reload): ${diag.emailVerifiedAfterReload ? 'true' : 'false'}`,
      `Jeton ID chargé (sans secret): ${diag.tokenLoaded ? 'OUI' : 'NON'}`,
      `claims.email: ${diag.claimEmail || '(absent)'}`,
      `claims.email correspond: ${diag.claimMatchesAdminEmail ? 'OUI' : 'NON'}`,
      `claims.email_verified: ${diag.claimEmailVerified ? 'true' : 'false'}`,
      `Règle isBootstrapAdmin() locale: ${diag.bootstrapRulePassed ? 'OUI' : 'NON'}`,
      `--- Collection admins ---`,
      `Chemin testé: ${diag.adminDoc?.path || `admins/${diag.uid}`}`,
      `Document existe: ${diag.adminDoc ? (diag.adminDoc.exists ? 'OUI' : 'NON') : 'non testé'}`,
      `Source lecture: ${diag.adminDoc?.source || 'n/a'}`,
      `Champ data.uid == user.uid: ${
        diag.adminDoc?.uidFieldMatches === null || diag.adminDoc?.uidFieldMatches === undefined
          ? 'n/a'
          : diag.adminDoc.uidFieldMatches
            ? 'OUI'
            : 'NON'
      }`,
      `Erreur lecture serveur getDocFromServer: ${
        diag.adminDoc?.serverErrorCode
          ? `${diag.adminDoc.serverErrorCode} (${diag.adminDoc.serverErrorMessage || ''})`
          : 'aucune'
      }`,
      `Erreur lecture cache getDoc: ${
        diag.adminDoc?.errorCode
          ? `${diag.adminDoc.errorCode} (${diag.adminDoc.errorMessage || ''})`
          : 'aucune'
      }`,
      `Test list /admins (règle isAdmin()): ${
        diag.adminListCheck
          ? diag.adminListCheck.ok
            ? `OK (échantillon: ${diag.adminListCheck.sampleCount ?? 0})`
            : `ÉCHEC (${diag.adminListCheck.errorCode}: ${diag.adminListCheck.errorMessage || ''})`
          : 'non exécuté'
      }`,
      `--- État UI ---`,
      `isAdmin final: ${diag.isAdminResult ? 'TRUE' : 'FALSE'}`,
      `Profil chargé: ${diag.profileLoaded ? 'OUI' : 'NON'}`,
      `Vue active: ${activeView}`,
      `Erreur reload: ${diag.reloadError || 'aucune'}`,
      `Erreur token: ${diag.tokenError || 'aucune'}`,
      `Erreur profil: ${diag.profileError || 'aucune'}`,
    ];
    return lines.join('\n');
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReportText());
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(diag.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const anyError = Boolean(
    diag.reloadError ||
      diag.tokenError ||
      diag.profileError ||
      diag.adminDoc?.serverErrorCode ||
      diag.adminDoc?.errorCode ||
      (diag.adminListCheck && !diag.adminListCheck.ok && diag.isAdminResult),
  );

  return (
    <section className="rounded-xl border border-stone-200 dark:border-emerald-900/60 bg-surface-light dark:bg-canvas-dark overflow-hidden text-xs sm:text-sm">
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-canvas-light dark:bg-surface-dark border-b border-stone-200 dark:border-emerald-950/70">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 font-medium text-stone-900 dark:text-stone-100 cursor-pointer"
        >
          <Activity className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
          <span>Diagnostic administrateur (temporaire)</span>
          <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-stone-200/70 dark:bg-elevated-dark text-stone-700 dark:text-stone-300">
            {diag.buildTag}
          </span>
          <span
            className={`px-2 py-0.5 text-[11px] font-medium rounded ${
              diag.isAdminResult
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
            }`}
          >
            isAdmin : {diag.isAdminResult ? 'TRUE' : 'FALSE'}
          </span>
          {expanded ? <ChevronUp className="w-4 h-4 text-stone-500" /> : <ChevronDown className="w-4 h-4 text-stone-500" />}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={rechecking}
            onClick={onRecheck}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-300 dark:border-emerald-900/60 bg-surface-light dark:bg-canvas-dark text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rechecking ? 'animate-spin' : ''}`} />
            Revérifier
          </button>
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-300 dark:border-emerald-900/60 bg-surface-light dark:bg-canvas-dark text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
          >
            {copiedReport ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedReport ? 'Copié' : 'Copier'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 space-y-3 text-xs">
          <p className="text-stone-500 dark:text-stone-400">
            Mode lecture seule sécurisé : aucun jeton, mot de passe, clé API ou donnée secrète n’est affiché ni transmis.
            Cet outil n’accorde aucun droit supplémentaire.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* 1. Email recognition */}
            <div className="p-3 rounded-lg border border-stone-200 dark:border-emerald-950/70 space-y-1">
              <div className="flex items-center gap-2 font-medium text-stone-900 dark:text-stone-100">
                <StatusIcon ok={diag.matchesAdminEmail || diag.claimMatchesAdminEmail} />
                <span>1. Adresse e-mail reconnue</span>
              </div>
              <div className="text-stone-600 dark:text-stone-300 space-y-0.5 pl-6 break-all">
                <div>user.email : <span className="font-mono">{diag.userEmailNormalized || '(vide)'}</span></div>
                <div>Attendu : <span className="font-mono">{ADMIN_EMAIL}</span> ({diag.matchesAdminEmail ? 'OUI' : 'NON'})</div>
                <div>Méthode(s) : <span className="font-mono">{diag.providerIds.join(', ') || '(aucune)'}</span></div>
                <div>sign_in_provider : <span className="font-mono">{diag.signInProvider || '(inconnu)'}</span></div>
              </div>
            </div>

            {/* 2. UID & doc match */}
            <div className="p-3 rounded-lg border border-stone-200 dark:border-emerald-950/70 space-y-1">
              <div className="flex items-center gap-2 font-medium text-stone-900 dark:text-stone-100">
                <StatusIcon
                  ok={Boolean(diag.adminDoc?.exists && diag.adminDoc.uidFieldMatches !== false)}
                  warn={!diag.adminDoc?.exists && diag.bootstrapRulePassed}
                />
                <span>2. UID &amp; document /admins/&#123;uid&#125;</span>
              </div>
              <div className="text-stone-600 dark:text-stone-300 space-y-0.5 pl-6 break-all">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>UID : <span className="font-mono">{diag.uid}</span></span>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="px-1.5 py-0.5 text-[10px] rounded border border-stone-300 dark:border-emerald-900/60 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
                  >
                    {copiedUid ? 'Copié' : 'Copier'}
                  </button>
                </div>
                <div>Chemin : <span className="font-mono">{diag.adminDoc?.path || `admins/${diag.uid}`}</span></div>
                <div>
                  Existe : <strong>{diag.adminDoc ? (diag.adminDoc.exists ? 'OUI' : 'NON') : 'non testé'}</strong>{' '}
                  (source : <span className="font-mono">{diag.adminDoc?.source || 'n/a'}</span>)
                </div>
                <div>
                  Champ uid du doc = UID connecté :{' '}
                  <span className="font-mono">
                    {diag.adminDoc?.uidFieldMatches === null || diag.adminDoc?.uidFieldMatches === undefined
                      ? 'n/a (document absent ou sans champ uid)'
                      : diag.adminDoc.uidFieldMatches
                        ? 'OUI'
                        : 'NON'}
                  </span>
                </div>
              </div>
            </div>

            {/* 3. emailVerified & claims */}
            <div className="p-3 rounded-lg border border-stone-200 dark:border-emerald-950/70 space-y-1">
              <div className="flex items-center gap-2 font-medium text-stone-900 dark:text-stone-100">
                <StatusIcon ok={diag.bootstrapRulePassed} warn={!diag.bootstrapRulePassed && diag.matchesAdminEmail} />
                <span>3. emailVerified &amp; claims du jeton</span>
              </div>
              <div className="text-stone-600 dark:text-stone-300 space-y-0.5 pl-6 break-all">
                <div>user.emailVerified : <span className="font-mono">{String(diag.emailVerifiedBeforeReload)} → {String(diag.emailVerifiedAfterReload)}</span> (reload : {diag.didReload ? 'oui' : 'non'})</div>
                <div>claims chargés : <span className="font-mono">{diag.tokenLoaded ? 'oui' : 'non'}</span></div>
                <div>claims.email : <span className="font-mono">{diag.claimEmail || '(absent)'}</span> ({diag.claimMatchesAdminEmail ? 'OUI' : 'NON'})</div>
                <div>claims.email_verified : <span className="font-mono">{String(diag.claimEmailVerified)}</span></div>
                <div>Règle bootstrap locale : <strong>{diag.bootstrapRulePassed ? 'OUI' : 'NON'}</strong></div>
              </div>
            </div>

            {/* 4. Server read & Firestore target */}
            <div className="p-3 rounded-lg border border-stone-200 dark:border-emerald-950/70 space-y-1">
              <div className="flex items-center gap-2 font-medium text-stone-900 dark:text-stone-100">
                <StatusIcon
                  ok={Boolean(diag.adminDoc?.source === 'server' && diag.adminListCheck?.ok)}
                  warn={Boolean(diag.adminDoc?.source === 'server' && !diag.adminListCheck?.ok)}
                />
                <span>4. Lecture serveur Firestore &amp; cible</span>
              </div>
              <div className="text-stone-600 dark:text-stone-300 space-y-0.5 pl-6 break-all">
                <div>Projet : <span className="font-mono">{FIREBASE_DIAG_TARGET.projectId}</span></div>
                <div>Base : <span className="font-mono">{FIREBASE_DIAG_TARGET.firestoreDatabaseId}</span></div>
                <div>
                  Lecture list /admins (règle isAdmin) :{' '}
                  <span className="font-mono">
                    {diag.adminListCheck
                      ? diag.adminListCheck.ok
                        ? `OK (docs vus : ${diag.adminListCheck.sampleCount ?? 0})`
                        : `REFUSÉ (${diag.adminListCheck.errorCode})`
                      : 'non testé'}
                  </span>
                </div>
                <div>Profil chargé : <span className="font-mono">{diag.profileLoaded ? 'oui' : 'non'}</span> · Vue : <span className="font-mono">{activeView}</span></div>
              </div>
            </div>
          </div>

          {/* 5. Version & Errors */}
          <div className={`p-3 rounded-lg border space-y-1 ${anyError ? 'border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/25' : 'border-stone-200 dark:border-emerald-950/70 bg-canvas-light/70 dark:bg-surface-dark'}`}>
            <div className="flex items-center gap-2 font-medium text-stone-900 dark:text-stone-100">
              <StatusIcon ok={!anyError} />
              <span>5. Build publié &amp; erreurs détectées</span>
            </div>
            <div className="text-stone-600 dark:text-stone-300 space-y-0.5 pl-6 break-all">
              <div>Origine : <span className="font-mono">{diag.origin}</span> · Build : <span className="font-mono">{diag.buildTag}</span> · Contrôle : <span className="font-mono">{diag.checkedAt}</span></div>
              {diag.reloadError && <div className="text-rose-700 dark:text-rose-300">Erreur reload : {diag.reloadError}</div>}
              {diag.tokenError && <div className="text-rose-700 dark:text-rose-300">Erreur jeton : {diag.tokenError}</div>}
              {diag.adminDoc?.serverErrorCode && (
                <div className="text-rose-700 dark:text-rose-300">
                  Erreur getDocFromServer(admins/{diag.uid}) : {diag.adminDoc.serverErrorCode} — {diag.adminDoc.serverErrorMessage}
                </div>
              )}
              {diag.adminDoc?.errorCode && (
                <div className="text-rose-700 dark:text-rose-300">
                  Erreur getDoc(admins/{diag.uid}) : {diag.adminDoc.errorCode} — {diag.adminDoc.errorMessage}
                </div>
              )}
              {diag.adminListCheck && !diag.adminListCheck.ok && (
                <div className={diag.isAdminResult ? 'text-rose-700 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}>
                  list /admins : {diag.adminListCheck.errorCode} — {diag.adminListCheck.errorMessage}
                </div>
              )}
              {diag.profileError && <div className="text-rose-700 dark:text-rose-300">Erreur profil : {diag.profileError}</div>}
              {!anyError && <div>Aucune erreur bloquante détectée lors de cette vérification.</div>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
