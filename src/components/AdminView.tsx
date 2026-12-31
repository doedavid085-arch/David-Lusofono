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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-1">
            Administration sécurisée · Firebase Auth, Firestore &amp; Storage
          </p>
          <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            Studio de gestion
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Publiez cours, médias, exercices, défis, sondages et annonces sans toucher au code.
          </p>
        </div>

        {!hasDatabaseContent && (
          <button
            type="button"
            disabled={busy}
            onClick={handleSeed}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            Publier le catalogue de démonstration
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-3.5 rounded-lg border text-sm ${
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
      <div className="overflow-x-auto -mx-2 px-2 pb-1">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 rounded-lg">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item.id
                    ? 'bg-white dark:bg-[#1B4D89] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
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
