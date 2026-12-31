import React, { useState } from 'react';
import {
  LayoutDashboard,
  FolderKanban,
  BookOpen,
  FileEdit,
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
  FileText,
  Headphones,
  Film,
  Languages,
  Target,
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
import { AdminDashboardTab } from './admin/AdminDashboardTab';
import { AdminCategoriesTab } from './admin/AdminCategoriesTab';
import { AdminCoursesTab } from './admin/AdminCoursesTab';
import { AdminLibrarySection } from './admin/AdminLibrarySection';
import { AdminMediaTab } from './admin/AdminMediaTab';
import { AdminExercisesTab } from './admin/AdminExercisesTab';
import { AdminChallengesTab } from './admin/AdminChallengesTab';
import { AdminPollsTab } from './admin/AdminPollsTab';
import { AdminAnnouncementsTab } from './admin/AdminAnnouncementsTab';
import { AdminLearnersTab } from './admin/AdminLearnersTab';
import { AdminLiveClassesTab } from './admin/AdminLiveClassesTab';
import { AdminRemindersTab } from './admin/AdminRemindersTab';
import { AdminConjugationTab } from './admin/AdminConjugationTab';
import { AdminPracticeTab } from './admin/AdminPracticeTab';
import { LessonPreviewModal } from './admin/LessonPreviewModal';
import { ConfirmDialog } from './ConfirmDialog';
import { isVerbLessonDoc } from '../lib/conjugationEngine';
import { isPracticeLessonDoc } from '../lib/practiceService';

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
  | 'dashboard'
  | 'categories'
  | 'courses'
  | 'lessons'
  | 'conjugation'
  | 'practice'
  | 'exercises'
  | 'pdfs'
  | 'audio'
  | 'videos'
  | 'announcements'
  | 'learners'
  | 'live'
  | 'challenges'
  | 'polls'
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
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [categoryInitialKey, setCategoryInitialKey] = useState<string | null>(null);
  const [courseRequest, setCourseRequest] = useState<{
    categoryId?: string | null;
    editCourse?: Course | null;
    lessonCourseFilter?: string | null;
    nonce: number;
  } | null>(null);
  const [exerciseLessonRequest, setExerciseLessonRequest] = useState<{
    lessonId: string;
    nonce: number;
  } | null>(null);
  const [studioDirty, setStudioDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<AdminTab | null>(null);
  const [previewCourse, setPreviewCourse] = useState<Course | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const requestTabChange = (nextTab: AdminTab) => {
    if (nextTab === tab) return;
    if (studioDirty && (tab === 'courses' || tab === 'lessons')) {
      setPendingTab(nextTab);
    } else {
      setTab(nextTab);
    }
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
    { id: 'dashboard', label: 'Vue d’ensemble', icon: LayoutDashboard },
    { id: 'categories', label: 'Catégories', icon: FolderKanban },
    { id: 'courses', label: 'Cours', icon: BookOpen },
    { id: 'lessons', label: 'Leçons', icon: FileEdit },
    { id: 'conjugation', label: 'Conjugaison', icon: Languages },
    { id: 'practice', label: 'Activités pratiques', icon: Target },
    { id: 'exercises', label: 'Exercices', icon: CheckSquare },
    { id: 'pdfs', label: 'Bibliothèque PDF', icon: FileText },
    { id: 'audio', label: 'Bibliothèque audio', icon: Headphones },
    { id: 'videos', label: 'Bibliothèque vidéo', icon: Film },
    { id: 'announcements', label: 'Actualités', icon: Megaphone },
    { id: 'learners', label: 'Apprenants', icon: Users },
    { id: 'live', label: 'Cours en direct', icon: Video },
    { id: 'challenges', label: 'Défis quotidiens', icon: Calendar },
    { id: 'polls', label: 'Sondages', icon: BarChart2 },
    { id: 'reminders', label: 'Rappels et sécurité', icon: Mail },
  ];

  const regularLessons = lessons.filter((l) => !isVerbLessonDoc(l) && !isPracticeLessonDoc(l));
  const publishedCoursesCount = courses.filter((c) => c.published).length;
  const publishedLessonsCount = regularLessons.filter((l) => l.published).length;
  const studioStats = [
    { label: 'Catégories', value: categories.length, total: 10 },
    { label: 'Cours publiés', value: publishedCoursesCount, total: courses.length },
    { label: 'Leçons publiées', value: publishedLessonsCount, total: regularLessons.length },
    { label: 'Exercices', value: exercises.length },
    { label: 'Directs', value: liveSessions.length },
  ];

  return (
    <div className="space-y-6 dl-fade-up">
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-iris-600 dark:text-iris-400 mb-1">
              Studio pédagogique administrateur · Firebase Auth, Firestore &amp; Worker
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50 tracking-tight">
              Studio de gestion
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
              Organisez les 10 catégories, créez vos cours, leçons (écrites ou vocales), exercices et supports sans toucher au code.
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

      {/* Horizontal scrollable top-level navigation */}
      <div className="overflow-x-auto no-scrollbar -mx-2 px-2 pb-1">
        <div className="inline-flex items-center gap-1 p-1.5 bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-2xl dl-card">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => requestTabChange(item.id)}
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

      {tab === 'dashboard' && (
        <AdminDashboardTab
          categories={categories}
          courses={courses}
          lessons={regularLessons}
          exercises={exercises}
          mediaAssets={mediaAssets}
          liveSessions={liveSessions}
          onNavigate={(target) => {
            if (target === 'media') {
              requestTabChange('videos');
            } else {
              requestTabChange(target);
            }
          }}
          onOpenCategory={(categoryIdOrName) => {
            setCategoryInitialKey(categoryIdOrName);
            requestTabChange('categories');
          }}
        />
      )}

      {tab === 'categories' && (
        <AdminCategoriesTab
          adminUid={adminUid}
          categories={categories}
          courses={courses}
          lessons={regularLessons}
          hasDatabaseContent={hasDatabaseContent}
          initialCategoryKey={categoryInitialKey}
          onRefresh={onRefresh}
          onCreateCourseInCategory={(categoryId) => {
            setCourseRequest({ categoryId, editCourse: null, nonce: Date.now() });
            setTab('courses');
          }}
          onEditCourse={(course) => {
            setCourseRequest({ editCourse: course, categoryId: course.categoryId, nonce: Date.now() });
            setTab('courses');
          }}
          onPreviewCourse={(course) => setPreviewCourse(course)}
          onOpenLessonsForCourse={(courseId) => {
            setCourseRequest({ lessonCourseFilter: courseId, nonce: Date.now() });
            setTab('lessons');
          }}
          notify={notify}
        />
      )}

      {(tab === 'courses' || tab === 'lessons') && (
        <AdminCoursesTab
          adminUid={adminUid}
          categories={categories}
          courses={courses}
          modules={modules}
          lessons={regularLessons}
          exercises={exercises}
          mediaAssets={mediaAssets}
          hasDatabaseContent={hasDatabaseContent}
          viewMode={tab}
          preselectedCategoryId={courseRequest?.categoryId}
          editCourseRequest={courseRequest?.editCourse}
          initialLessonCourseFilter={courseRequest?.lessonCourseFilter}
          navigationNonce={courseRequest?.nonce}
          onRefresh={onRefresh}
          onOpenLessonsForCourse={(courseId) => {
            setCourseRequest({ lessonCourseFilter: courseId, nonce: Date.now() });
            setTab('lessons');
          }}
          onOpenExercisesForLesson={(lessonId) => {
            setExerciseLessonRequest({ lessonId, nonce: Date.now() });
            setStudioDirty(false);
            setTab('exercises');
          }}
          onDirtyChange={setStudioDirty}
          notify={notify}
        />
      )}

      {tab === 'pdfs' && (
        <AdminLibrarySection
          mode="pdf"
          adminUid={adminUid}
          mediaAssets={mediaAssets}
          courses={courses}
          lessons={lessons}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}

      {tab === 'audio' && (
        <AdminLibrarySection
          mode="audio"
          adminUid={adminUid}
          mediaAssets={mediaAssets}
          courses={courses}
          lessons={lessons}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}

      {tab === 'videos' && (
        <AdminMediaTab
          adminUid={adminUid}
          mediaAssets={mediaAssets}
          courses={courses}
          modules={modules}
          lessons={lessons}
          exercises={exercises}
          initialKindFilter="video"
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

      {tab === 'conjugation' && (
        <AdminConjugationTab
          adminUid={adminUid}
          lessons={lessons}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}

      {tab === 'practice' && (
        <AdminPracticeTab
          adminUid={adminUid}
          lessons={lessons}
          onRefresh={onRefresh}
          notify={notify}
        />
      )}

      {tab === 'exercises' && (
        <AdminExercisesTab
          adminUid={adminUid}
          lessons={regularLessons}
          exercises={exercises}
          mediaAssets={mediaAssets}
          hasDatabaseContent={hasDatabaseContent}
          initialLessonId={exerciseLessonRequest?.lessonId}
          navigationNonce={exerciseLessonRequest?.nonce}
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

      <LessonPreviewModal
        open={Boolean(previewCourse)}
        onClose={() => setPreviewCourse(null)}
        course={previewCourse}
        courseCategoryName={
          previewCourse?.categoryId
            ? categories.find((c) => c.id === previewCourse.categoryId)?.name
            : undefined
        }
        courseLessonsCount={
          previewCourse ? lessons.filter((l) => l.courseId === previewCourse.id).length : 0
        }
      />

      <ConfirmDialog
        open={Boolean(pendingTab)}
        title="Quitter sans enregistrer ?"
        description="Vous avez des modifications non enregistrées dans votre formulaire. Voulez-vous changer de section sans les enregistrer ?"
        confirmLabel="Quitter cette section"
        cancelLabel="Rester ici"
        onConfirm={() => {
          const target = pendingTab;
          setPendingTab(null);
          setStudioDirty(false);
          if (target) setTab(target);
        }}
        onCancel={() => setPendingTab(null)}
      />
    </div>
  );
};
