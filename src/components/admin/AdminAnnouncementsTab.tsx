import React, { useState } from 'react';
import { Megaphone, Trash2, Pin, Edit3, X } from 'lucide-react';
import {
  ANNOUNCEMENT_TYPE_LABELS,
  type Announcement,
  type AnnouncementType,
} from '../../types';
import { adminDeleteAnnouncement, adminSaveAnnouncement } from '../../lib/communityData';
import { formatShortDate, isValidHttpsUrl } from '../../lib/videoUtils';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminAnnouncementsTabProps {
  adminUid: string;
  announcements: Announcement[];
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

export const AdminAnnouncementsTab: React.FC<AdminAnnouncementsTabProps> = ({
  adminUid,
  announcements,
  onRefresh,
  notify,
}) => {
  const [editingId, setEditingId] = useState<string | undefined>();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [type, setType] = useState<AnnouncementType>('info');
  const [pinned, setPinned] = useState(false);
  const [published, setPublished] = useState(true);
  const [actionLabel, setActionLabel] = useState('');
  const [actionTarget, setActionTarget] = useState('courses');
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);

  const resetForm = () => {
    setEditingId(undefined);
    setTitle('');
    setBody('');
    setImageUrl('');
    setType('info');
    setPinned(false);
    setPublished(true);
    setActionLabel('');
    setActionTarget('courses');
  };

  const startEdit = (a: Announcement) => {
    setEditingId(a.id);
    setTitle(a.title);
    setBody(a.body);
    setImageUrl(a.imageUrl || '');
    setType(a.type);
    setPinned(a.pinned);
    setPublished(a.published);
    setActionLabel(a.actionLabel || '');
    setActionTarget(a.actionTarget || 'courses');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    if (imageUrl.trim() && !isValidHttpsUrl(imageUrl)) {
      notify('err', 'L’URL de l’image doit commencer par https://.');
      return;
    }
    setBusy(true);
    try {
      const res = await adminSaveAnnouncement(adminUid, {
        id: editingId,
        title,
        body,
        imageUrl,
        type,
        pinned,
        published,
        actionLabel,
        actionTarget: actionLabel ? actionTarget : '',
      });
      await onRefresh();
      const wasEdit = Boolean(editingId);
      resetForm();
      if (res.imageStoredLocallyOnly) {
        notify(
          'ok',
          `${wasEdit ? 'Actualité mise à jour' : 'Actualité publiée'}. L’image est affichée localement en attendant la publication des nouvelles règles Firestore.`,
        );
      } else {
        notify('ok', wasEdit ? 'Actualité mise à jour.' : 'Actualité publiée dans Actualités et le tableau de bord.');
      }
    } catch {
      notify('err', 'Impossible d’enregistrer l’actualité.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-3 h-fit"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            <h3 className="font-display text-xl font-semibold">
              {editingId ? 'Modifier l’actualité' : 'Nouvelle actualité'}
            </h3>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Annuler
            </button>
          )}
        </div>

        <input
          type="text"
          required
          placeholder="Titre de l’actualité"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        />

        <select
          value={type}
          onChange={(e) => setType(e.target.value as AnnouncementType)}
          className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        >
          {Object.entries(ANNOUNCEMENT_TYPE_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        <input
          type="url"
          placeholder="URL d’image HTTPS (optionnel)"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        />

        <textarea
          rows={4}
          required
          placeholder="Description complète visible dans la rubrique Actualités…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        />

        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            placeholder="Bouton (optionnel)"
            value={actionLabel}
            onChange={(e) => setActionLabel(e.target.value)}
            className="px-2.5 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <select
            value={actionTarget}
            onChange={(e) => setActionTarget(e.target.value)}
            className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          >
            <option value="courses">Vers les cours</option>
            <option value="live">Vers les cours en direct</option>
            <option value="challenges">Vers le défi du jour</option>
            <option value="polls">Vers les sondages</option>
            <option value="support">Vers l’aide</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-stone-600 dark:text-stone-300">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            Épingler à la une
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
            />
            Publier
          </label>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer disabled:opacity-60"
        >
          {editingId ? 'Mettre à jour' : 'Publier l’actualité'}
        </button>
      </form>

      <div className="lg:col-span-7 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70 h-fit">
        {announcements.length === 0 ? (
          <p className="p-8 text-center text-sm text-stone-500">Aucune actualité publiée.</p>
        ) : (
          announcements.map((a) => (
            <div key={a.id} className="p-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                {a.imageUrl && isValidHttpsUrl(a.imageUrl) && (
                  <img
                    src={a.imageUrl}
                    alt={a.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-12 rounded-md object-cover shrink-0 border border-stone-200 dark:border-emerald-900"
                  />
                )}
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-iris-600 dark:text-iris-400 flex flex-wrap items-center gap-1.5">
                    {a.pinned && <Pin className="w-3 h-3 text-terracotta-500" />}
                    <span>{ANNOUNCEMENT_TYPE_LABELS[a.type]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(a.createdAt)}</span>
                    {!a.published && <span className="text-stone-500">· Brouillon</span>}
                  </p>
                  <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100">{a.title}</h4>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed whitespace-pre-line line-clamp-3">
                    {a.body}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  title="Modifier"
                  onClick={() => startEdit(a)}
                  className="p-1.5 text-stone-500 hover:text-forest-600 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Supprimer"
                  onClick={() => setDeleteTarget(a)}
                  className="p-1.5 text-stone-500 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer cette actualité ?"
        description={
          deleteTarget
            ? `L’actualité « ${deleteTarget.title} » sera définitivement supprimée de Firestore.`
            : ''
        }
        busy={busy}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await adminDeleteAnnouncement(deleteTarget.id);
            await onRefresh();
            setDeleteTarget(null);
            notify('ok', 'Actualité supprimée.');
          } catch {
            notify('err', 'Impossible de supprimer cette actualité.');
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
