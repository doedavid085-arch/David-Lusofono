import React, { useState } from 'react';
import {
  BookOpen,
  FolderOpen,
  CheckSquare,
  Calendar,
  BarChart2,
  Megaphone,
  Users,
  Database,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Video,
  Mail,
} from 'lucide-react';
import type {
  Announcement,
  Category,
  Course,
  CourseModule,
  DailyChallenge,
  Exercise,
  Lesson,
  LiveSession,
  MediaAsset,
  Poll,
  PollVote,
} from '../types';
import { adminSeedStarterCurriculum } from '../lib/dataService';
import { AdminCoursesTab } from './admin/AdminCoursesTab';
import { AdminMediaTab } from './admin/AdminMediaTab';
import { AdminExercisesTab } from './admin/AdminExercisesTab';
import { AdminChallengesTab } from './admin/AdminChallengesTab';
import { AdminPollsTab } from './admin/AdminPollsTab';
import { AdminAnnouncementsTab } from './admin/AdminAnnouncementsTab';
import { AdminLearnersTab } from './admin/AdminLearnersTab';
import { AdminLiveClassesTab } from './admin/AdminLiveClassesTab';
import { AdminRemindersTab } from './admin/AdminRemindersTab';

interface AdminViewProps {
  adminUid: string;
  adminName?: string;
  categories: Category[];
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  exercises: Exercise[];
  mediaAssets: MediaAsset[];
  challenges: DailyChallenge[];
  polls: Poll[];
  pollVotes: PollVote[];
  announcements: Announcement[];
  liveSessions?: LiveSession[];
  hasDatabaseContent: boolean;
  onRefresh: () => Promise<void>;
  onEnterLiveRoom?: (
    session: LiveSession,
    credentials: { roomUrl: string; token: string; expiresAtMs: number },
  ) => void;
  onJoinExistingLive?: (session: LiveSession) => void;
}

type AdminTab =
  | 'courses'
  | 'live'
  | 'media'
  | 'exercises'
  | 'challenges'
  | 'polls'
  | 'announcements'
  | 'learners'
  | 'reminders';

export const AdminView: React.FC<AdminViewProps> = ({
  adminUid,
  adminName = 'David',
  categories,
  courses,
  modules,
  lessons,
  exercises,
  mediaAssets,
  challenges,
  polls,
  pollVotes,
  announcements,
  liveSessions = [],
  hasDatabaseContent,
  onRefresh,
  onEnterLiveRoom,
  onJoinExistingLive,
}) => {
  const [tab, setTab] = useState<AdminTab>('courses');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleSeed = async () => {
    setBusy(true);
    try {
      await adminSeedStarterCurriculum(adminUid);
      await onRefresh();
      notify('ok', 'Catalogue initial enregistré dans Firestore.');
    } catch {
      notify('err', 'Impossible de publier le catalogue initial.');
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'courses', label: 'Cours', icon: BookOpen },
    { id: 'live', label: 'Cours en direct', icon: Video },
    { id: 'media', label: 'Médiathèque', icon: FolderOpen },
    { id: 'exercises', label: 'Exercices', icon: CheckSquare },
    { id: 'challenges', label: 'Défis quotidiens', icon: Calendar },
    { id: 'polls', label: 'Sondages', icon: BarChart2 },
    { id: 'announcements', label: 'Actualités', icon: Megaphone },
    { id: 'learners', label: 'Apprenants', icon: Users },
    { id: 'reminders', label: 'Rappels & Sécurité', icon: Mail },
  ];

  const publishedCoursesCount = courses.filter((c) => c.published).length;
  const publishedAnnouncementsCount = announcements.filter((a) => a.published).length;
  const studioStats = [
    { label: 'Cours publiés', value: publishedCoursesCount, total: courses.length },
    { label: 'Leçons', value: lessons.length },
    { label: 'Exercices', value: exercises.length },
    { label: 'Directs', value: liveSessions.length },
    { label: 'Actualités', value: publishedAnnouncementsCount, total: announcements.length },
  ];

  return (
    <div className="space-y-6 dl-fade-up">
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-iris-600 dark:text-iris-400 mb-1">
              Administration sécurisée · Firebase Auth, Firestore &amp; Worker
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50 tracking-tight">
              Studio de gestion
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
              Publiez cours, médias, exercices, défis, sondages et annonces sans toucher au code.
            </p>
          </div>

          {!hasDatabaseContent && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSeed}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              Publier le catalogue de démonstration
            </button>
          )}
        </div>

        {/* Real compact KPI summary strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-4 border-t border-stone-200 dark:border-emerald-950/70">
          {studioStats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-canvas-light dark:bg-canvas-dark border border-stone-200/80 dark:border-emerald-950/60 px-3.5 py-3"
            >
              <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400 truncate">
                {stat.label}
              </p>
              <p className="font-mono text-xl font-semibold tabular-nums text-stone-900 dark:text-stone-50 mt-0.5">
                {stat.value}
                {typeof stat.total === 'number' && stat.total !== stat.value && (
                  <span className="text-xs font-normal text-stone-400 ml-1">/{stat.total}</span>
                )}
              </p>
            </div>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Horizontal scrollable tab bar for mobile & desktop */}
      <div className="overflow-x-auto no-scrollbar -mx-2 px-2 pb-1">
        <div className="inline-flex items-center gap-1 p-1.5 bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-2xl dl-card">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item.id
                    ? 'bg-forest-600 text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-forest-50 dark:hover:bg-elevated-dark hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'courses' && (
        <AdminCoursesTab
          adminUid={adminUid}
          categories={categories}
          courses={courses}
          modules={modules}
          lessons={lessons}
          exercises={exercises}
          mediaAssets={mediaAssets}
          hasDatabaseContent={hasDatabaseContent}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}
      {tab === 'live' && (
        <AdminLiveClassesTab
          adminUid={adminUid}
          adminName={adminName}
          sessions={liveSessions}
          onEnterRoom={(session, creds) => onEnterLiveRoom?.(session, creds)}
          onJoinExistingLive={(session) => onJoinExistingLive?.(session)}
          notify={notify}
        />
      )}
      {tab === 'media' && (
        <AdminMediaTab
          adminUid={adminUid}
          mediaAssets={mediaAssets}
          courses={courses}
          modules={modules}
          lessons={lessons}
          exercises={exercises}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}
      {tab === 'exercises' && (
        <AdminExercisesTab
          adminUid={adminUid}
          lessons={lessons}
          exercises={exercises}
          mediaAssets={mediaAssets}
          hasDatabaseContent={hasDatabaseContent}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}
      {tab === 'challenges' && (
        <AdminChallengesTab
          adminUid={adminUid}
          challenges={challenges}
          mediaAssets={mediaAssets}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}
      {tab === 'polls' && (
        <AdminPollsTab
          adminUid={adminUid}
          polls={polls}
          votes={pollVotes}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}
      {tab === 'announcements' && (
        <AdminAnnouncementsTab
          adminUid={adminUid}
          announcements={announcements}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}
      {tab === 'learners' && <AdminLearnersTab />}
      {tab === 'reminders' && <AdminRemindersTab />}
    </div>
  );
};
