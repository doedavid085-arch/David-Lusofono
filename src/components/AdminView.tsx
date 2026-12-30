import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Edit3,
  Users,
  BookOpen,
  FileText,
  CheckSquare,
  Database,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import {
  CEFR_LEVELS,
  type CEFRLevel,
  type ContentVariant,
  type Course,
  type CourseModule,
  type Exercise,
  type ExerciseType,
  type Lesson,
  type UserProfile,
} from '../types';
import {
  adminDeleteCourse,
  adminDeleteExercise,
  adminDeleteLesson,
  adminLoadLearners,
  adminSaveCourse,
  adminSaveExercise,
  adminSaveLesson,
  adminSaveModule,
  adminSeedStarterCurriculum,
} from '../lib/dataService';
import { isValidHttpsUrl } from '../lib/videoUtils';

interface AdminViewProps {
  adminUid: string;
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  exercises: Exercise[];
  hasDatabaseContent: boolean;
  onRefresh: () => Promise<void>;
}

export const AdminView: React.FC<AdminViewProps> = ({
  adminUid,
  courses,
  modules,
  lessons,
  exercises,
  hasDatabaseContent,
  onRefresh,
}) => {
  const [tab, setTab] = useState<'courses' | 'lessons' | 'exercises' | 'learners'>('courses');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [learners, setLearners] = useState<UserProfile[]>([]);
  const [loadingLearners, setLoadingLearners] = useState(false);

  // Course form
  const [courseId, setCourseId] = useState<string | undefined>();
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseLevel, setCourseLevel] = useState<CEFRLevel>('A1');
  const [courseVariant, setCourseVariant] = useState<ContentVariant>('BOTH');
  const [courseOrder, setCourseOrder] = useState(1);
  const [coursePublished, setCoursePublished] = useState(true);

  // Module quick form
  const [modCourseId, setModCourseId] = useState('');
  const [modTitle, setModTitle] = useState('');
  const [modDesc, setModDesc] = useState('');

  // Lesson form
  const [lessonId, setLessonId] = useState<string | undefined>();
  const [lessonCourseId, setLessonCourseId] = useState('');
  const [lessonModuleId, setLessonModuleId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonLevel, setLessonLevel] = useState<CEFRLevel>('A1');
  const [lessonVariant, setLessonVariant] = useState<ContentVariant>('BOTH');
  const [lessonDuration, setLessonDuration] = useState(12);
  const [lessonVideoUrl, setLessonVideoUrl] = useState('');
  const [lessonExplanation, setLessonExplanation] = useState('');
  const [lessonGrammar, setLessonGrammar] = useState('');
  const [lessonVocabText, setLessonVocabText] = useState('');
  const [lessonExamplesText, setLessonExamplesText] = useState('');
  const [lessonPublished, setLessonPublished] = useState(true);

  // Exercise form
  const [exId, setExId] = useState<string | undefined>();
  const [exLessonId, setExLessonId] = useState('');
  const [exType, setExType] = useState<ExerciseType>('qcm');
  const [exPrompt, setExPrompt] = useState('');
  const [exGap, setExGap] = useState('');
  const [exOptionsText, setExOptionsText] = useState('');
  const [exCorrect, setExCorrect] = useState('');
  const [exExplanation, setExExplanation] = useState('');
  const [exPoints, setExPoints] = useState(25);
  const [exPublished, setExPublished] = useState(true);

  useEffect(() => {
    if (!modCourseId && courses.length > 0) setModCourseId(courses[0].id);
    if (!lessonCourseId && courses.length > 0) setLessonCourseId(courses[0].id);
    if (!exLessonId && lessons.length > 0) setExLessonId(lessons[0].id);
  }, [courses, lessons, modCourseId, lessonCourseId, exLessonId]);

  useEffect(() => {
    if (tab === 'learners') {
      setLoadingLearners(true);
      adminLoadLearners()
        .then(setLearners)
        .catch(() => setFeedback({ type: 'err', text: 'Impossible de charger les apprenants.' }))
        .finally(() => setLoadingLearners(false));
    }
  }, [tab]);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleSeed = async () => {
    setBusy(true);
    try {
      await adminSeedStarterCurriculum(adminUid);
      await onRefresh();
      notify('ok', 'Catalogue de démonstration publié dans la base de données.');
    } catch {
      notify('err', 'Erreur lors de la publication du catalogue initial.');
    } finally {
      setBusy(false);
    }
  };

  const submitCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    setBusy(true);
    try {
      await adminSaveCourse(adminUid, {
        id: courseId,
        title: courseTitle,
        description: courseDesc,
        level: courseLevel,
        variant: courseVariant,
        order: Number(courseOrder) || 1,
        published: coursePublished,
      });
      await onRefresh();
      setCourseId(undefined);
      setCourseTitle('');
      setCourseDesc('');
      notify('ok', courseId ? 'Cours mis à jour.' : 'Nouveau cours créé.');
    } catch {
      notify('err', 'Impossible d’enregistrer le cours.');
    } finally {
      setBusy(false);
    }
  };

  const toggleCoursePublish = async (c: Course) => {
    setBusy(true);
    try {
      await adminSaveCourse(adminUid, {
        id: c.id,
        title: c.title,
        description: c.description,
        level: c.level,
        variant: c.variant,
        order: c.order,
        published: !c.published,
      });
      await onRefresh();
      notify('ok', !c.published ? 'Cours publié.' : 'Cours dépublié.');
    } catch {
      notify('err', 'Impossible de modifier le statut de publication.');
    } finally {
      setBusy(false);
    }
  };

  const submitModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modCourseId || !modTitle.trim()) return;
    if (!hasDatabaseContent) {
      notify('err', 'Initialisez d’abord le catalogue dans la base de données.');
      return;
    }
    setBusy(true);
    try {
      await adminSaveModule({
        courseId: modCourseId,
        title: modTitle,
        description: modDesc,
        order: modules.filter((m) => m.courseId === modCourseId).length + 1,
        published: true,
      });
      await onRefresh();
      setModTitle('');
      setModDesc('');
      notify('ok', 'Module ajouté.');
    } catch {
      notify('err', 'Impossible d’ajouter le module (vérifiez que le cours existe en base).');
    } finally {
      setBusy(false);
    }
  };

  const submitLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonCourseId || !lessonTitle.trim()) return;
    if (!isValidHttpsUrl(lessonVideoUrl)) {
      notify('err', 'Le lien vidéo doit commencer par https://.');
      return;
    }
    if (!hasDatabaseContent) {
      notify('err', 'Initialisez d’abord le catalogue dans la base de données.');
      return;
    }

    const vocabulary = lessonVocabText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 25)
      .map((line) => {
        const [term = '', translation = '', example = ''] = line.split('|').map((s) => s.trim());
        return { term, translation, example };
      })
      .filter((v) => v.term && v.translation);

    const examples = lessonExamplesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 15)
      .map((line) => {
        const [pt = '', fr = '', context = ''] = line.split('|').map((s) => s.trim());
        return { pt, fr, context };
      })
      .filter((ex) => ex.pt && ex.fr);

    const fallbackMod =
      lessonModuleId || modules.find((m) => m.courseId === lessonCourseId)?.id || 'module-1';

    setBusy(true);
    try {
      await adminSaveLesson(adminUid, {
        id: lessonId,
        courseId: lessonCourseId,
        moduleId: fallbackMod,
        level: lessonLevel,
        variant: lessonVariant,
        title: lessonTitle,
        summary: lessonSummary,
        order: lessons.filter((l) => l.courseId === lessonCourseId).length + 1,
        durationMinutes: Number(lessonDuration) || 12,
        published: lessonPublished,
        videoUrl: lessonVideoUrl,
        explanation: lessonExplanation,
        grammarRules: lessonGrammar,
        vocabulary,
        examples,
      });
      await onRefresh();
      setLessonId(undefined);
      setLessonTitle('');
      setLessonSummary('');
      setLessonVideoUrl('');
      setLessonExplanation('');
      setLessonGrammar('');
      setLessonVocabText('');
      setLessonExamplesText('');
      notify('ok', lessonId ? 'Leçon mise à jour.' : 'Nouvelle leçon créée.');
    } catch {
      notify('err', 'Impossible d’enregistrer la leçon.');
    } finally {
      setBusy(false);
    }
  };

  const submitExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetLesson = lessons.find((l) => l.id === exLessonId);
    if (!targetLesson || !exPrompt.trim() || !exCorrect.trim()) return;
    if (!hasDatabaseContent) {
      notify('err', 'Initialisez d’abord le catalogue dans la base de données.');
      return;
    }

    const options =
      exType === 'qcm'
        ? exOptionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 6)
        : [];

    setBusy(true);
    try {
      await adminSaveExercise(adminUid, {
        id: exId,
        lessonId: targetLesson.id,
        courseId: targetLesson.courseId,
        level: targetLesson.level,
        variant: targetLesson.variant,
        type: exType,
        order: exercises.filter((x) => x.lessonId === targetLesson.id).length + 1,
        prompt: exPrompt,
        sentenceWithGap: exGap,
        options,
        correctAnswer: exCorrect,
        acceptedAnswers: [exCorrect],
        explanation: exExplanation,
        points: Number(exPoints) || 25,
        published: exPublished,
      });
      await onRefresh();
      setExId(undefined);
      setExPrompt('');
      setExGap('');
      setExOptionsText('');
      setExCorrect('');
      setExExplanation('');
      notify('ok', exId ? 'Exercice mis à jour.' : 'Nouvel exercice ajouté.');
    } catch {
      notify('err', 'Impossible d’enregistrer l’exercice.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-1">
            Administration sécurisée
          </p>
          <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            Gestion des contenus
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Créez, modifiez, publiez vos cours et suivez vos apprenants inscrits.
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

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 rounded-lg self-start w-fit">
        {[
          { id: 'courses', label: `Cours (${courses.length})`, icon: BookOpen },
          { id: 'lessons', label: `Modules & Leçons (${lessons.length})`, icon: FileText },
          { id: 'exercises', label: `Exercices (${exercises.length})`, icon: CheckSquare },
          { id: 'learners', label: 'Apprenants', icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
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

      {/* TAB: COURSES */}
      {tab === 'courses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={submitCourse}
            className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
              {courseId ? 'Modifier le cours' : 'Nouveau cours'}
            </h2>
            <input
              type="text"
              required
              placeholder="Titre du cours"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <textarea
              rows={3}
              placeholder="Description du cours"
              value={courseDesc}
              onChange={(e) => setCourseDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={courseLevel}
                onChange={(e) => setCourseLevel(e.target.value as CEFRLevel)}
                className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {CEFR_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <select
                value={courseVariant}
                onChange={(e) => setCourseVariant(e.target.value as ContentVariant)}
                className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="BOTH">PT-PT &amp; PT-BR</option>
                <option value="PT-PT">PT-PT</option>
                <option value="PT-BR">PT-BR</option>
              </select>
              <input
                type="number"
                min={0}
                value={courseOrder}
                onChange={(e) => setCourseOrder(Number(e.target.value))}
                placeholder="Ordre"
                className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={coursePublished}
                onChange={(e) => setCoursePublished(e.target.checked)}
              />
              Publier immédiatement sur la plateforme
            </label>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {courseId ? 'Mettre à jour' : 'Créer le cours'}
              </button>
              {courseId && (
                <button
                  type="button"
                  onClick={() => {
                    setCourseId(undefined);
                    setCourseTitle('');
                    setCourseDesc('');
                  }}
                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                >
                  Annuler
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
            {courses.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {c.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {c.level} · {c.variant} · {c.published ? 'Publié' : 'Brouillon'}
                    {c.source === 'starter' ? ' · Intégré' : ''}
                  </p>
                </div>
                {hasDatabaseContent && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      title={c.published ? 'Dépublier' : 'Publier'}
                      onClick={() => toggleCoursePublish(c)}
                      className="p-2 text-slate-500 hover:text-[#1B4D89] cursor-pointer"
                    >
                      {c.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      title="Modifier"
                      onClick={() => {
                        setCourseId(c.id);
                        setCourseTitle(c.title);
                        setCourseDesc(c.description);
                        setCourseLevel(c.level);
                        setCourseVariant(c.variant);
                        setCourseOrder(c.order);
                        setCoursePublished(c.published);
                      }}
                      className="p-2 text-slate-500 hover:text-[#1B4D89] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Supprimer"
                      onClick={async () => {
                        await adminDeleteCourse(c.id);
                        await onRefresh();
                        notify('ok', 'Cours supprimé.');
                      }}
                      className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: MODULES & LESSONS */}
      {tab === 'lessons' && (
        <div className="space-y-6">
          <form
            onSubmit={submitModule}
            className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
          >
            <div className="flex-1 space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Cours</label>
              <select
                value={modCourseId}
                onChange={(e) => setModCourseId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.level} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Nouveau module
              </label>
              <input
                type="text"
                required
                placeholder="Ex. Module 2 · La vie quotidienne"
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ajouter le module
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={submitLesson}
              className="lg:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3"
            >
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                {lessonId ? 'Modifier la leçon' : 'Nouvelle leçon'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={lessonCourseId}
                  onChange={(e) => setLessonCourseId(e.target.value)}
                  className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.level} · {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={lessonModuleId}
                  onChange={(e) => setLessonModuleId(e.target.value)}
                  className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="">Module par défaut</option>
                  {modules
                    .filter((m) => m.courseId === lessonCourseId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Titre de la leçon"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <input
                type="text"
                placeholder="Résumé court"
                value={lessonSummary}
                onChange={(e) => setLessonSummary(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={lessonLevel}
                  onChange={(e) => setLessonLevel(e.target.value as CEFRLevel)}
                  className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {CEFR_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <select
                  value={lessonVariant}
                  onChange={(e) => setLessonVariant(e.target.value as ContentVariant)}
                  className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="BOTH">PT-PT &amp; PT-BR</option>
                  <option value="PT-PT">PT-PT</option>
                  <option value="PT-BR">PT-BR</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={lessonDuration}
                  onChange={(e) => setLessonDuration(Number(e.target.value))}
                  placeholder="Min"
                  className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <input
                type="url"
                placeholder="Lien vidéo HTTPS (YouTube ou Vimeo, optionnel)"
                value={lessonVideoUrl}
                onChange={(e) => setLessonVideoUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <textarea
                rows={4}
                required
                placeholder="Explications pédagogiques"
                value={lessonExplanation}
                onChange={(e) => setLessonExplanation(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <textarea
                rows={3}
                placeholder="Règles grammaticales"
                value={lessonGrammar}
                onChange={(e) => setLessonGrammar(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <textarea
                rows={2}
                placeholder="Vocabulaire (1 ligne par mot : terme | traduction | exemple)"
                value={lessonVocabText}
                onChange={(e) => setLessonVocabText(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <textarea
                rows={2}
                placeholder="Exemples (1 ligne : phrase PT | traduction FR | contexte)"
                value={lessonExamplesText}
                onChange={(e) => setLessonExamplesText(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={lessonPublished}
                  onChange={(e) => setLessonPublished(e.target.checked)}
                />
                Publier la leçon
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer"
              >
                {lessonId ? 'Mettre à jour la leçon' : 'Enregistrer la leçon'}
              </button>
            </form>

            <div className="lg:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl divide-y divide-slate-200 dark:divide-slate-800 h-fit">
              {lessons.map((l) => (
                <div key={l.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {l.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {l.level} · {l.variant} · {l.durationMinutes} min ·{' '}
                      {l.published ? 'Publiée' : 'Brouillon'}
                    </p>
                  </div>
                  {hasDatabaseContent && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setLessonId(l.id);
                          setLessonCourseId(l.courseId);
                          setLessonModuleId(l.moduleId);
                          setLessonTitle(l.title);
                          setLessonSummary(l.summary);
                          setLessonLevel(l.level);
                          setLessonVariant(l.variant);
                          setLessonDuration(l.durationMinutes);
                          setLessonVideoUrl(l.videoUrl);
                          setLessonExplanation(l.explanation);
                          setLessonGrammar(l.grammarRules);
                          setLessonVocabText(
                            l.vocabulary.map((v) => `${v.term} | ${v.translation} | ${v.example || ''}`).join('\n'),
                          );
                          setLessonExamplesText(
                            l.examples.map((ex) => `${ex.pt} | ${ex.fr} | ${ex.context || ''}`).join('\n'),
                          );
                          setLessonPublished(l.published);
                        }}
                        className="p-2 text-slate-500 hover:text-[#1B4D89] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminDeleteLesson(l.id);
                          await onRefresh();
                          notify('ok', 'Leçon supprimée.');
                        }}
                        className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: EXERCISES */}
      {tab === 'exercises' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={submitExercise}
            className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
              {exId ? 'Modifier l’exercice' : 'Nouvel exercice'}
            </h2>
            <select
              value={exLessonId}
              onChange={(e) => setExLessonId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.level} · {l.title}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={exType}
                onChange={(e) => setExType(e.target.value as ExerciseType)}
                className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="qcm">QCM</option>
                <option value="translation">Traduction</option>
                <option value="fill_blank">Phrase à compléter</option>
                <option value="error_correction">Correction d’erreur</option>
              </select>
              <input
                type="number"
                min={1}
                max={100}
                value={exPoints}
                onChange={(e) => setExPoints(Number(e.target.value))}
                placeholder="Points"
                className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <textarea
              rows={2}
              required
              placeholder="Consigne / question"
              value={exPrompt}
              onChange={(e) => setExPrompt(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            {exType !== 'qcm' && (
              <input
                type="text"
                placeholder="Phrase support (à compléter ou corriger)"
                value={exGap}
                onChange={(e) => setExGap(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            )}
            {exType === 'qcm' && (
              <input
                type="text"
                placeholder="Options séparées par des virgules"
                value={exOptionsText}
                onChange={(e) => setExOptionsText(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            )}
            <input
              type="text"
              required
              placeholder="Réponse correcte"
              value={exCorrect}
              onChange={(e) => setExCorrect(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Explication affichée après correction"
              value={exExplanation}
              onChange={(e) => setExExplanation(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={exPublished}
                onChange={(e) => setExPublished(e.target.checked)}
              />
              Publié
            </label>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer"
            >
              {exId ? 'Mettre à jour' : 'Ajouter l’exercice'}
            </button>
          </form>

          <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl divide-y divide-slate-200 dark:divide-slate-800 h-fit">
            {exercises.map((ex) => (
              <div key={ex.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {ex.prompt}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {ex.type} · {ex.level} · {ex.points} pts · Réponse : {ex.correctAnswer}
                  </p>
                </div>
                {hasDatabaseContent && (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminDeleteExercise(ex.id);
                      await onRefresh();
                      notify('ok', 'Exercice supprimé.');
                    }}
                    className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: LEARNERS */}
      {tab === 'learners' && (
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl overflow-hidden">
          {loadingLearners ? (
            <div className="p-8 text-center text-sm text-slate-500">Chargement des apprenants...</div>
          ) : learners.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Aucun apprenant enregistré pour le moment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F151E] text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4 font-medium">Nom</th>
                    <th className="py-3 px-4 font-medium">E-mail</th>
                    <th className="py-3 px-4 font-medium">Variante</th>
                    <th className="py-3 px-4 font-medium">Niveau</th>
                    <th className="py-3 px-4 font-medium text-right">Objectif / jour</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {learners.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-[#1A2433]/40">
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {u.displayName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{u.email}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 font-mono text-xs">
                        {u.preferredVariant}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 font-mono text-xs">
                        {u.currentLevel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {u.dailyGoalLessons}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
