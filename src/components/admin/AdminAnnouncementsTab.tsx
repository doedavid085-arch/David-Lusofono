import React, { useState } from 'react';
import { Megaphone, Trash2, Pin } from 'lucide-react';
import {
  ANNOUNCEMENT_TYPE_LABELS,
  type Announcement,
  type AnnouncementType,
} from '../../types';
import { adminDeleteAnnouncement, adminSaveAnnouncement } from '../../lib/communityData';
import { formatShortDate } from '../../lib/videoUtils';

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
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<AnnouncementType>('info');
  const [pinned, setPinned] = useState(false);
  const [published, setPublished] = useState(true);
  const [actionLabel, setActionLabel] = useState('');
  const [actionTarget, setActionTarget] = useState('courses');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    try {
      await adminSaveAnnouncement(adminUid, {
        title,
        body,
        type,
        pinned,
        published,
        actionLabel,
        actionTarget: actionLabel ? actionTarget : '',
      });
      await onRefresh();
      setTitle('');
      setBody('');
      setActionLabel('');
      setPinned(false);
      notify('ok', 'Annonce publiée sur le tableau de bord des apprenants.');
    } catch {
      notify('err', 'Impossible de publier l’annonce.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3 h-fit"
      >
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
          <h3 className="font-display text-xl font-semibold">Publier une annonce</h3>
        </div>
        <input
          type="text"
          required
          placeholder="Titre de l’actualité"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as AnnouncementType)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          {Object.entries(ANNOUNCEMENT_TYPE_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <textarea
          rows={4}
          required
          placeholder="Message visible sur le tableau de bord des apprenants..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            placeholder="Bouton (optionnel)"
            value={actionLabel}
            onChange={(e) => setActionLabel(e.target.value)}
            className="px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <select
            value={actionTarget}
            onChange={(e) => setActionTarget(e.target.value)}
            className="px-2 py-2 text-xs bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            <option value="courses">Vers les cours</option>
            <option value="challenges">Vers le défi du jour</option>
            <option value="polls">Vers les sondages</option>
            <option value="support">Vers l’aide</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            Épingler en haut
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
          className="px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer"
        >
          Publier l’annonce
        </button>
      </form>

      <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl divide-y divide-slate-200 dark:divide-slate-800 h-fit">
        {announcements.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Aucune annonce publiée.</p>
        ) : (
          announcements.map((a) => (
            <div key={a.id} className="p-5 flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-xs text-[#1B4D89] dark:text-[#60A5FA] flex items-center gap-1.5">
                  {a.pinned && <Pin className="w-3 h-3" />}
                  {ANNOUNCEMENT_TYPE_LABELS[a.type]} · {formatShortDate(a.createdAt)}
                </p>
                <h4 className="text-sm font-semibold">{a.title}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                  {a.body}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await adminDeleteAnnouncement(a.id);
                  await onRefresh();
                  notify('ok', 'Annonce supprimée.');
                }}
                className="p-1.5 text-slate-500 hover:text-rose-600 cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
