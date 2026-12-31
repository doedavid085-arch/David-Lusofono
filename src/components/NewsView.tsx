import React, { useMemo, useState } from 'react';
import { ArrowRight, Newspaper, Pin } from 'lucide-react';
import {
  ANNOUNCEMENT_TYPE_LABELS,
  type Announcement,
  type AnnouncementType,
} from '../types';
import { formatShortDate, isValidHttpsUrl, toMillis } from '../lib/videoUtils';

interface NewsViewProps {
  announcements: Announcement[];
  onNavigate: (target: 'courses' | 'challenges' | 'polls' | 'support' | 'live') => void;
}

export const NewsView: React.FC<NewsViewProps> = ({ announcements, onNavigate }) => {
  const [filterType, setFilterType] = useState<AnnouncementType | 'ALL'>('ALL');

  const publishedNews = useMemo(() => {
    return announcements
      .filter((a) => a.published)
      .filter((a) => filterType === 'ALL' || a.type === filterType)
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          toMillis(b.createdAt) - toMillis(a.createdAt),
      );
  }, [announcements, filterType]);

  return (
    <div className="space-y-6 dl-fade-up">
      <div>
        <p className="text-xs font-medium text-iris-600 dark:text-iris-400 mb-1">
          Vie de la plateforme · Annonces &amp; nouveautés pédagogiques
        </p>
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
          Actualités
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 max-w-2xl">
          Suivez les nouveaux cours, les ateliers en direct, les défis quotidiens et les informations publiées par David.
        </p>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 border-b border-stone-200 dark:border-emerald-950/70">
        {(['ALL', 'info', 'new_course', 'event', 'challenge'] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setFilterType(type)}
            className={`px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filterType === type
                ? 'bg-forest-600 text-white'
                : 'text-stone-600 dark:text-stone-300 hover:bg-forest-50 dark:hover:bg-elevated-dark border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark'
            }`}
          >
            {type === 'ALL' ? 'Toutes les actualités' : ANNOUNCEMENT_TYPE_LABELS[type]}
          </button>
        ))}
      </div>

      {publishedNews.length === 0 ? (
        <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-10 text-center space-y-2">
          <Newspaper className="w-6 h-6 text-stone-400 mx-auto" />
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
            Aucune actualité publiée dans cette catégorie.
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Les prochaines annonces de DAVID LUSÓFONO apparaîtront ici dès leur publication.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {publishedNews.map((item) => {
            const target = item.actionTarget as
              | 'courses'
              | 'challenges'
              | 'polls'
              | 'support'
              | 'live'
              | undefined;
            const canNavigate =
              target && ['courses', 'challenges', 'polls', 'support', 'live'].includes(target);
            const hasImage = Boolean(item.imageUrl && isValidHttpsUrl(item.imageUrl));

            return (
              <article
                key={item.id}
                className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl overflow-hidden flex flex-col"
              >
                {hasImage && (
                  <div className="aspect-[16/9] bg-stone-100 dark:bg-stone-900 overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
                    {item.pinned && (
                      <span className="inline-flex items-center gap-1 font-medium text-terracotta-600 dark:text-terracotta-400">
                        <Pin className="w-3 h-3" />
                        À la une
                      </span>
                    )}
                    <span className="font-medium text-iris-600 dark:text-iris-400">
                      {ANNOUNCEMENT_TYPE_LABELS[item.type]}
                    </span>
                    {item.createdAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(item.createdAt)}</span>
                      </>
                    ) : null}
                  </div>

                  <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50 leading-snug">
                    {item.title}
                  </h2>

                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed whitespace-pre-line flex-1">
                    {item.body}
                  </p>

                  {item.actionLabel && canNavigate && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => onNavigate(target)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {item.actionLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
