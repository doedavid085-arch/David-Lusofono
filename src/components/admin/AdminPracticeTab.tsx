import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CEFR_LEVELS, type CEFRLevel, type Lesson } from '../../types';
import type {
  CustomPracticeActivity,
  CustomPracticeKind,
  PracticeWorkshopId,
} from '../../types/practice';
import {
  adminDeletePracticeActivity,
  adminSavePracticeActivity,
  getCustomPracticeActivities,
  slugifyPracticeId,
} from '../../lib/practiceService';
import { PRACTICE_WORKSHOP_LABELS } from '../../data/practiceCatalog';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminPracticeTabProps {
  adminUid: string;
  lessons: Lesson[];
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

function createEmptyActivity(): CustomPracticeActivity {
  return {
    id: '',
    kind: 'quiz_question',
    workshop: 'grammar',
    level: 'A2',
    title: '',
    summary: '',
    status: 'draft',
    promptFr: '',
    promptPt: '',
    promptPtBr: '',
    options: ['', '', '', ''],
    correctAnswer: '',
    explanationFr: '',
  };
}

export const AdminPracticeTab: React.FC<AdminPracticeTabProps> = ({
  adminUid,
  lessons,
  onRefresh,
  notify,
}) => {
  const activities = useMemo(
    () => getCustomPracticeActivities(lessons, true),
    [lessons],
  );
  const [editing, setEditing] = useState<CustomPracticeActivity | null>(null);
  const [previewItem, setPreviewItem] = useState<CustomPracticeActivity | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomPracticeActivity | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async (statusOverride: 'draft' | 'published') => {
    if (!editing) return;
    if (!editing.title.trim() || !editing.promptFr.trim()) {
      notify('err', 'Veuillez saisir au moins un titre et une consigne/question.');
      return;
    }
    setBusy(true);
    try {
      const cleanedOptions = (editing.options || [])
        .map((o) => o.trim())
        .filter(Boolean);
      const payload: CustomPracticeActivity = {
        ...editing,
        id: editing.id || slugifyPracticeId(editing.title),
        options: cleanedOptions,
        status: statusOverride,
      };
      await adminSavePracticeActivity(adminUid, payload);
      await onRefresh();
      setEditing(null);
      notify(
        'ok',
        statusOverride === 'published'
          ? 'Activité publiée dans l’espace de pratique des apprenants.'
          : 'Brouillon d’activité enregistré.',
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (item: CustomPracticeActivity) => {
    setBusy(true);
    try {
      const nextStatus = item.status === 'published' ? 'draft' : 'published';
      await adminSavePracticeActivity(adminUid, { ...item, status: nextStatus });
      await onRefresh();
      notify('ok', nextStatus === 'published' ? 'Activité publiée.' : 'Activité retirée (brouillon).');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Mise à jour impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.firestoreId) {
      setDeleteTarget(null);
      return;
    }
    setBusy(true);
    try {
      await adminDeletePracticeActivity(deleteTarget.firestoreId);
      await onRefresh();
      setDeleteTarget(null);
      notify('ok', 'Activité supprimée.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
            {editing.firestoreId ? `Modifier « ${editing.title} »` : 'Créer une activité pratique'}
          </h2>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="p-2 rounded-xl border border-stone-200 dark:border-emerald-900/70 text-stone-600 dark:text-stone-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Type d’activité
            </label>
            <select
              value={editing.kind}
              onChange={(e) => setEditing({ ...editing, kind: e.target.value as CustomPracticeKind })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark"
            >
              <option value="quiz_question">Question d’exercice (injectée dans les séries de 10)</option>
              <option value="reading_text">Texte de lecture / ressource</option>
              <option value="writing_prompt">Sujet de rédaction</option>
              <option value="situation_note">Fiche de situation réelle</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Atelier cible
            </label>
            <select
              value={editing.workshop}
              onChange={(e) => setEditing({ ...editing, workshop: e.target.value as PracticeWorkshopId })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark"
            >
              {(Object.keys(PRACTICE_WORKSHOP_LABELS) as PracticeWorkshopId[]).map((w) => (
                <option key={w} value={w}>{PRACTICE_WORKSHOP_LABELS[w].title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Niveau CECRL
            </label>
            <select
              value={editing.level}
              onChange={(e) => setEditing({ ...editing, level: e.target.value as CEFRLevel })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark"
            >
              {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Titre *
            </label>
            <input
              type="text"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              placeholder="ex: Prépositions avec estudar et gostar"
              className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Consigne / question en français *
            </label>
            <textarea
              rows={2}
              value={editing.promptFr}
              onChange={(e) => setEditing({ ...editing, promptFr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Phrase / texte PT-PT (optionnel)
            </label>
            <input
              type="text"
              value={editing.promptPt || ''}
              onChange={(e) => setEditing({ ...editing, promptPt: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Variante PT-BR (si différente)
            </label>
            <input
              type="text"
              value={editing.promptPtBr || ''}
              onChange={(e) => setEditing({ ...editing, promptPtBr: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark"
            />
          </div>
        </div>

        {editing.kind === 'quiz_question' && (
          <div className="space-y-3 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/50 dark:bg-canvas-dark/40 p-4">
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
              Options QCM &amp; bonne réponse
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[0, 1, 2, 3].map((idx) => (
                <input
                  key={idx}
                  type="text"
                  placeholder={`Choix ${idx + 1}`}
                  value={(editing.options || [])[idx] || ''}
                  onChange={(e) => {
                    const next = [...(editing.options || ['', '', '', ''])];
                    next[idx] = e.target.value;
                    setEditing({ ...editing, options: next });
                  }}
                  className="px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark"
                />
              ))}
            </div>
            <input
              type="text"
              placeholder="Bonne réponse exacte (obligatoire pour les séries de 10)"
              value={editing.correctAnswer || ''}
              onChange={(e) => setEditing({ ...editing, correctAnswer: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border border-emerald-400 dark:border-emerald-700 bg-surface-light dark:bg-surface-dark"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
            Explication pédagogique en français
          </label>
          <textarea
            rows={3}
            value={editing.explanationFr}
            onChange={(e) => setEditing({ ...editing, explanationFr: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-stone-100 dark:border-emerald-950/60">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSave('draft')}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-stone-300 dark:border-emerald-900/70 cursor-pointer"
          >
            Enregistrer brouillon
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSave('published')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white cursor-pointer"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            Publier
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
            Studio pédagogique · Stockage sécurisé Firestore (sans modifier les règles)
          </p>
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
            Activités pratiques &amp; situations ({activities.length})
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Les questions publiées sont automatiquement intégrées aux séries de 10 de l’atelier correspondant.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(createEmptyActivity())}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nouvelle activité
        </button>
      </div>

      {activities.length === 0 ? (
        <div className="dl-card rounded-2xl border border-dashed border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark p-8 text-center text-sm text-stone-500 dark:text-stone-400">
          Aucune activité personnalisée ajoutée pour le moment. Les 9 ateliers intégrés et les 15 situations réelles restent immédiatement accessibles aux apprenants.
        </div>
      ) : (
        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-canvas-light/70 dark:bg-canvas-dark/50 border-b border-stone-200 dark:border-emerald-950/70 text-xs text-stone-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Titre</th>
                  <th className="py-3 px-4 font-medium">Atelier / Niveau</th>
                  <th className="py-3 px-4 font-medium">Statut</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-emerald-950/50">
                {activities.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-stone-900 dark:text-stone-50">{item.title}</p>
                      <p className="text-xs text-stone-500 truncate max-w-xs">{item.promptFr}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-600 dark:text-stone-300">
                      {PRACTICE_WORKSHOP_LABELS[item.workshop].shortLabel} · <span className="font-mono">{item.level}</span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleTogglePublish(item)}
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border cursor-pointer ${
                          item.status === 'published'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                            : 'bg-stone-100 dark:bg-emerald-950/20 border-stone-200 dark:border-emerald-900 text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {item.status === 'published' ? 'Publiée' : 'Brouillon'}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          title="Prévisualiser"
                          onClick={() => setPreviewItem(item)}
                          className="p-2 rounded-lg border border-stone-200 dark:border-emerald-900/70 text-stone-600 dark:text-stone-300 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Modifier"
                          onClick={() => setEditing({ ...item })}
                          className="p-2 rounded-lg border border-stone-200 dark:border-emerald-900/70 text-forest-700 dark:text-emerald-300 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Supprimer"
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {previewItem && (
        <div className="fixed inset-0 z-50 bg-forest-900/75 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-iris-600 dark:text-iris-400">
                Prévisualisation · {previewItem.level}
              </span>
              <button type="button" onClick={() => setPreviewItem(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <h3 className="font-display text-xl font-semibold">{previewItem.title}</h3>
            <p className="text-sm">{previewItem.promptFr}</p>
            {previewItem.promptPt && <p className="text-sm font-medium text-forest-700 dark:text-emerald-300">{previewItem.promptPt}</p>}
            {previewItem.correctAnswer && (
              <p className="text-xs text-emerald-700 dark:text-emerald-300">Réponse : {previewItem.correctAnswer}</p>
            )}
            <p className="text-xs text-stone-500">{previewItem.explanationFr}</p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer cette activité ?"
        description={`Voulez-vous supprimer définitivement « ${deleteTarget?.title || ''} » ?`}
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
        busy={busy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
