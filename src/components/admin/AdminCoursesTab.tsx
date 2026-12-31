import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Eye, EyeOff, Edit3, FolderPlus, Paperclip, Film, AlertCircle } from 'lucide-react';
import {
  CEFR_LEVELS,
  STANDARD_COURSE_CATEGORIES,
  type AttachmentItem,
  type Category,
  type CEFRLevel,
  type ContentVariant,
  type Course,
  type CourseModule,
  type Exercise,
  type Lesson,
  type MediaAsset,
} from '../../types';
import {
  adminDeleteCategory,
  adminDeleteCourse,
  adminDeleteLesson,
  adminEnsureStandardCategories,
  adminSaveCategory,
  adminSaveCourse,
  adminSaveLesson,
  adminSaveModule,
} from '../../lib/dataService';
import { adminDeleteMediaAsset, adminSaveMediaAsset } from '../../lib/communityData';
import { getVideoSourceInfo, isValidHttpsUrl } from '../../lib/videoUtils';
import { VideoInputField } from './VideoInputField';

interface AdminCoursesTabProps {
  adminUid: string;
  categories: Category[];
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  exercises?: Exercise[];
  mediaAssets: MediaAsset[];
  hasDatabaseContent: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

export const AdminCoursesTab: React.FC<AdminCoursesTabProps> = ({
  adminUid,
  categories,
  courses,
  modules,
  lessons,
  exercises = [],
  mediaAssets,
  hasDatabaseContent,
  onRefresh,
  notify,
}) => {
  const [sub, setSub] = useState<'courses' | 'lessons' | 'categories'>('courses');
  const [busy, setBusy] = useState(false);

  // Category state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Course state
  const [courseId, setCourseId] = useState<string | undefined>();
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseCatId, setCourseCatId] = useState('');
  const [courseLevel, setCourseLevel] = useState<CEFRLevel>('A1');
  const [courseVariant, setCourseVariant] = useState<ContentVariant>('BOTH');
  const [courseOrder, setCourseOrder] = useState(1);
  const [coursePublished, setCoursePublished] = useState(true);
  const [courseVideoUrl, setCourseVideoUrl] = useState('');
  const [courseVideoThumbUrl, setCourseVideoThumbUrl] = useState('');
  const [courseVideoMediaId, setCourseVideoMediaId] = useState<string | undefined>();

  const findCourseIntroMedia = (cId: string) =>
    mediaAssets.find(
      (m) =>
        m.linkedCourseId === cId &&
        !m.linkedModuleId &&
        !m.linkedLessonId &&
        !m.linkedExerciseId &&
        (m.folder === 'presentation-cours' || m.kind === 'video'),
    );

  // Module state
  const [modCourseId, setModCourseId] = useState('');
  const [modTitle, setModTitle] = useState('');
  const [modDesc, setModDesc] = useState('');

  // Lesson state
  const [lessonId, setLessonId] = useState<string | undefined>();
  const [lessonCourseId, setLessonCourseId] = useState('');
  const [lessonModuleId, setLessonModuleId] = useState('');
  const [lessonChapter, setLessonChapter] = useState('');
  const [lessonCatId, setLessonCatId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonLevel, setLessonLevel] = useState<CEFRLevel>('A1');
  const [lessonVariant, setLessonVariant] = useState<ContentVariant>('BOTH');
  const [lessonDuration, setLessonDuration] = useState(12);
  const [lessonTimeLimit, setLessonTimeLimit] = useState(0);
  const [lessonVideoUrl, setLessonVideoUrl] = useState('');
  const [lessonIllustrationUrl, setLessonIllustrationUrl] = useState('');
  const [lessonAttachments, setLessonAttachments] = useState<AttachmentItem[]>([]);
  const [attachMediaId, setAttachMediaId] = useState('');
  const [lessonExplanation, setLessonExplanation] = useState('');
  const [lessonGrammar, setLessonGrammar] = useState('');
  const [lessonVocabText, setLessonVocabText] = useState('');
  const [lessonExamplesText, setLessonExamplesText] = useState('');
  const [lessonPublished, setLessonPublished] = useState(true);

  useEffect(() => {
    if (!modCourseId && courses.length > 0) setModCourseId(courses[0].id);
    if (!lessonCourseId && courses.length > 0) setLessonCourseId(courses[0].id);
  }, [courses, modCourseId, lessonCourseId]);

  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setBusy(true);
    try {
      await adminSaveCategory({
        name: catName,
        description: catDesc,
        order: categories.length + 1,
      });
      await onRefresh();
      setCatName('');
      setCatDesc('');
      notify('ok', 'Catégorie créée.');
    } catch {
      notify('err', 'Impossible de créer la catégorie.');
    } finally {
      setBusy(false);
    }
  };

  const submitCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    if (!isValidHttpsUrl(courseVideoUrl) || !isValidHttpsUrl(courseVideoThumbUrl)) {
      notify('err', 'Les liens vidéo et miniature doivent commencer par https://.');
      return;
    }
    setBusy(true);
    try {
      const savedCourseId = await adminSaveCourse(adminUid, {
        id: courseId,
        title: courseTitle,
        description: courseDesc,
        categoryId: courseCatId,
        level: courseLevel,
        variant: courseVariant,
        order: Number(courseOrder) || 1,
        published: coursePublished,
      });

      const trimmedVideo = courseVideoUrl.trim();
      if (trimmedVideo) {
        const info = getVideoSourceInfo(trimmedVideo);
        const existingIntro = courseVideoMediaId
          ? mediaAssets.find((m) => m.id === courseVideoMediaId)
          : undefined;
        await adminSaveMediaAsset(adminUid, {
          id: existingIntro?.id,
          title: `Présentation · ${courseTitle.trim()}`.slice(0, 140),
          description: courseDesc.trim().slice(0, 500),
          thumbnailUrl: courseVideoThumbUrl.trim() || info.autoThumbnailUrl || '',
          kind: 'video',
          folder: 'presentation-cours',
          mimeType: existingIntro?.mimeType,
          sizeBytes: existingIntro?.sizeBytes,
          storagePath: existingIntro?.storagePath,
          url: trimmedVideo,
          level: courseLevel,
          variant: courseVariant,
          linkedCourseId: savedCourseId,
          linkedModuleId: '',
          linkedLessonId: '',
          linkedExerciseId: '',
          published: coursePublished,
        });
      } else if (courseVideoMediaId) {
        const existingIntro = mediaAssets.find((m) => m.id === courseVideoMediaId);
        if (existingIntro && existingIntro.folder === 'presentation-cours') {
          await adminDeleteMediaAsset(existingIntro);
        }
      }

      await onRefresh();
      setCourseId(undefined);
      setCourseTitle('');
      setCourseDesc('');
      setCourseVideoUrl('');
      setCourseVideoThumbUrl('');
      setCourseVideoMediaId(undefined);
      notify('ok', courseId ? 'Cours mis à jour.' : 'Cours créé dans Firestore.');
    } catch {
      notify('err', 'Erreur lors de l’enregistrement du cours.');
    } finally {
      setBusy(false);
    }
  };

  const submitModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modCourseId || !modTitle.trim()) return;
    if (!hasDatabaseContent) {
      notify('err', 'Publiez d’abord le catalogue initial dans la base de données.');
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
      notify('err', 'Impossible d’ajouter le module.');
    } finally {
      setBusy(false);
    }
  };

  const addAttachmentFromMedia = () => {
    const asset = mediaAssets.find((m) => m.id === attachMediaId);
    if (!asset) return;
    setLessonAttachments((prev) => [
      ...prev,
      { title: asset.title, url: asset.url, kind: asset.kind },
    ]);
    setAttachMediaId('');
  };

  const submitLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonCourseId || !lessonTitle.trim()) return;
    if (!isValidHttpsUrl(lessonVideoUrl) || !isValidHttpsUrl(lessonIllustrationUrl)) {
      notify('err', 'Les liens vidéo et illustration doivent commencer par https://.');
      return;
    }
    if (!hasDatabaseContent) {
      notify('err', 'Publiez d’abord le catalogue initial dans la base de données.');
      return;
    }

    const vocabulary = lessonVocabText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 30)
      .map((line) => {
        const [term = '', translation = '', example = ''] = line.split('|').map((s) => s.trim());
        return { term, translation, example };
      })
      .filter((v) => v.term && v.translation);

    const examples = lessonExamplesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 20)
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
        chapter: lessonChapter,
        categoryId: lessonCatId,
        level: lessonLevel,
        variant: lessonVariant,
        title: lessonTitle,
        summary: lessonSummary,
        order: lessons.filter((l) => l.courseId === lessonCourseId).length + 1,
        durationMinutes: Number(lessonDuration) || 12,
        seriesTimeLimitSeconds: Number(lessonTimeLimit) || 0,
        published: lessonPublished,
        videoUrl: lessonVideoUrl,
        illustrationUrl: lessonIllustrationUrl,
        attachments: lessonAttachments,
        explanation: lessonExplanation,
        grammarRules: lessonGrammar,
        vocabulary,
        examples,
      });
      await onRefresh();
      setLessonId(undefined);
      setLessonTitle('');
      setLessonSummary('');
      setLessonChapter('');
      setLessonVideoUrl('');
      setLessonIllustrationUrl('');
      setLessonAttachments([]);
      setLessonExplanation('');
      setLessonGrammar('');
      setLessonVocabText('');
      setLessonExamplesText('');
      notify('ok', lessonId ? 'Leçon mise à jour.' : 'Leçon enregistrée.');
    } catch {
      notify('err', 'Impossible d’enregistrer la leçon.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'courses', label: `Cours (${courses.length})` },
          { id: 'lessons', label: `Modules, chapitres & leçons (${lessons.length})` },
          { id: 'categories', label: `Catégories (${categories.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSub(item.id as typeof sub)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
              sub === item.id
                ? 'border-[#1B4D89] bg-[#F0F5FB] dark:bg-[#1B4D89]/25 text-[#1B4D89] dark:text-[#60A5FA]'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Categories */}
      {sub === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={submitCategory}
            className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-xl font-semibold">Nouvelle catégorie</h3>
            <input
              type="text"
              required
              placeholder="Ex. Grammaire, Vocabulaire, Culture"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Description courte"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
                Ajouter la catégorie
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const added = await adminEnsureStandardCategories(
                      categories,
                      STANDARD_COURSE_CATEGORIES,
                    );
                    await onRefresh();
                    notify(
                      'ok',
                      added > 0
                        ? `${added} catégorie(s) standard ajoutée(s) sur les 10 recommandées.`
                        : 'Les 10 catégories recommandées sont déjà présentes.',
                    );
                  } catch {
                    notify('err', 'Impossible de créer les catégories standard.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-forest-600 dark:text-emerald-400 border border-forest-200 dark:border-emerald-800 bg-forest-50 dark:bg-elevated-dark rounded-lg cursor-pointer"
              >
                Ajouter les 10 catégories types
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl divide-y divide-slate-200 dark:divide-slate-800 h-fit">
            {categories.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">Aucune catégorie enregistrée.</p>
            ) : (
              categories.map((cat) => (
                <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{cat.name}</p>
                    {cat.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{cat.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminDeleteCategory(cat.id);
                      await onRefresh();
                      notify('ok', 'Catégorie supprimée.');
                    }}
                    className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Courses */}
      {sub === 'courses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={submitCourse}
            className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3 h-fit"
          >
            <h3 className="font-display text-xl font-semibold">
              {courseId ? 'Modifier le cours' : 'Nouveau cours'}
            </h3>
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
            <select
              value={courseCatId}
              onChange={(e) => setCourseCatId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="">Sans catégorie spécifique</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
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
            <VideoInputField
              adminUid={adminUid}
              label="Vidéo de présentation du cours (optionnel)"
              folder="presentation-cours"
              level={courseLevel}
              variant={courseVariant}
              linkedCourseId={courseId}
              videoUrl={courseVideoUrl}
              thumbnailUrl={courseVideoThumbUrl}
              mediaAssets={mediaAssets}
              onChangeVideoUrl={setCourseVideoUrl}
              onChangeThumbnailUrl={setCourseVideoThumbUrl}
              onMediaCreated={onRefresh}
              notify={notify}
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={coursePublished}
                onChange={(e) => setCoursePublished(e.target.checked)}
              />
              Publier immédiatement pour les apprenants
            </label>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {courseId ? 'Mettre à jour' : 'Créer'}
              </button>
              {courseId && (
                <button
                  type="button"
                  onClick={() => {
                    setCourseId(undefined);
                    setCourseTitle('');
                    setCourseDesc('');
                    setCourseVideoUrl('');
                    setCourseVideoThumbUrl('');
                    setCourseVideoMediaId(undefined);
                  }}
                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                >
                  Annuler
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl divide-y divide-slate-200 dark:divide-slate-800 h-fit">
            {courses.map((c) => {
              const cat = categories.find((x) => x.id === c.categoryId);
              const introMedia = findCourseIntroMedia(c.id);
              const courseExCount = exercises.filter((e) => e.courseId === c.id).length;
              return (
                <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate flex items-center gap-1.5">
                      <span className="truncate">{c.title}</span>
                      {introMedia && (
                        <Film
                          className="w-3.5 h-3.5 text-forest-600 dark:text-emerald-400 shrink-0"
                          aria-label="Vidéo de présentation associée"
                        />
                      )}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-2">
                      <span>
                        {c.level} · {c.variant}
                        {cat ? ` · ${cat.name}` : ''} · {c.published ? 'Publié' : 'Brouillon'}
                      </span>
                      {courseExCount === 0 && (
                        <span className="inline-flex items-center gap-1 text-terracotta-600 dark:text-terracotta-400 font-medium">
                          <AlertCircle className="w-3 h-3" />
                          Sans exercices
                        </span>
                      )}
                    </p>
                  </div>
                  {hasDatabaseContent && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={c.published ? 'Dépublier' : 'Publier'}
                        onClick={async () => {
                          await adminSaveCourse(adminUid, {
                            ...c,
                            id: c.id,
                            published: !c.published,
                          });
                          await onRefresh();
                          notify('ok', !c.published ? 'Cours publié.' : 'Cours dépublié.');
                        }}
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
                          setCourseCatId(c.categoryId || '');
                          setCourseLevel(c.level);
                          setCourseVariant(c.variant);
                          setCourseOrder(c.order);
                          setCoursePublished(c.published);
                          setCourseVideoUrl(introMedia?.url || '');
                          setCourseVideoThumbUrl(introMedia?.thumbnailUrl || '');
                          setCourseVideoMediaId(introMedia?.id);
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
              );
            })}
          </div>
        </div>
      )}

      {/* Modules, Chapters & Lessons */}
      {sub === 'lessons' && (
        <div className="space-y-6">
          <form
            onSubmit={submitModule}
            className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-4 space-y-1">
              <label className="text-xs font-medium text-slate-500">Cours</label>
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
            <div className="sm:col-span-3 space-y-1">
              <label className="text-xs font-medium text-slate-500">Titre du module</label>
              <input
                type="text"
                required
                placeholder="Ex. Module 2 · La ville"
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="sm:col-span-3 space-y-1">
              <label className="text-xs font-medium text-slate-500">Description</label>
              <input
                type="text"
                placeholder="Optionnel"
                value={modDesc}
                onChange={(e) => setModDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-2 px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg whitespace-nowrap cursor-pointer"
            >
              + Module
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={submitLesson}
              className="lg:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3"
            >
              <h3 className="font-display text-xl font-semibold">
                {lessonId ? 'Modifier la leçon' : 'Nouvelle leçon'}
              </h3>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Chapitre (ex. Chapitre 1)"
                  value={lessonChapter}
                  onChange={(e) => setLessonChapter(e.target.value)}
                  className="px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <select
                  value={lessonCatId}
                  onChange={(e) => setLessonCatId(e.target.value)}
                  className="px-2.5 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="">Catégorie (optionnel)</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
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
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={lessonLevel}
                  onChange={(e) => setLessonLevel(e.target.value as CEFRLevel)}
                  className="px-2 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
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
                  className="px-2 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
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
                  title="Durée (minutes)"
                  placeholder="Min"
                  className="px-2 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  max={7200}
                  value={lessonTimeLimit}
                  onChange={(e) => setLessonTimeLimit(Number(e.target.value))}
                  title="Chrono série exercices (secondes, 0 = illimité)"
                  placeholder="Chrono (s)"
                  className="px-2 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <VideoInputField
                adminUid={adminUid}
                label="Vidéo de la leçon (import direct, lien externe ou médiathèque)"
                folder="lecons"
                level={lessonLevel}
                variant={lessonVariant}
                linkedCourseId={lessonCourseId}
                linkedModuleId={lessonModuleId}
                linkedLessonId={lessonId}
                videoUrl={lessonVideoUrl}
                mediaAssets={mediaAssets}
                onChangeVideoUrl={setLessonVideoUrl}
                onMediaCreated={onRefresh}
                notify={notify}
              />
              <input
                type="url"
                placeholder="URL illustration HTTPS (optionnel)"
                value={lessonIllustrationUrl}
                onChange={(e) => setLessonIllustrationUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
              />

              {/* Attachments picker from Media Library */}
              {mediaAssets.length > 0 && (
                <div className="space-y-2 p-3 rounded-lg bg-slate-50 dark:bg-[#0F151E] border border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5" />
                    Fichiers joints depuis la médiathèque
                  </p>
                  <div className="flex gap-2">
                    <select
                      value={attachMediaId}
                      onChange={(e) => setAttachMediaId(e.target.value)}
                      className="flex-1 px-2 py-1.5 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-md"
                    >
                      <option value="">Choisir un fichier...</option>
                      {mediaAssets.map((m) => (
                        <option key={m.id} value={m.id}>
                          [{m.kind}] {m.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addAttachmentFromMedia}
                      className="px-3 py-1.5 text-xs font-medium bg-[#1B4D89] text-white rounded-md cursor-pointer"
                    >
                      Joindre
                    </button>
                  </div>
                  {lessonAttachments.length > 0 && (
                    <div className="space-y-1">
                      {lessonAttachments.map((att, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <span className="truncate">{att.title}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setLessonAttachments((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-rose-600 hover:underline cursor-pointer"
                          >
                            Retirer
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <textarea
                rows={4}
                required
                placeholder="Explications pédagogiques détaillées"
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
                placeholder="Vocabulaire (1 ligne : terme | traduction | exemple)"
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
                Publier cette leçon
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
                    <p className="text-sm font-medium truncate">{l.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {l.level} · {l.variant}
                      {l.chapter ? ` · ${l.chapter}` : ''} · {l.durationMinutes} min ·{' '}
                      {l.published ? 'Publiée' : 'Brouillon'}
                    </p>
                  </div>
                  {hasDatabaseContent && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setLessonId(l.id);
                          setLessonCourseId(l.courseId);
                          setLessonModuleId(l.moduleId);
                          setLessonChapter(l.chapter || '');
                          setLessonCatId(l.categoryId || '');
                          setLessonTitle(l.title);
                          setLessonSummary(l.summary);
                          setLessonLevel(l.level);
                          setLessonVariant(l.variant);
                          setLessonDuration(l.durationMinutes);
                          setLessonTimeLimit(l.seriesTimeLimitSeconds || 0);
                          setLessonVideoUrl(l.videoUrl);
                          setLessonIllustrationUrl(l.illustrationUrl || '');
                          setLessonAttachments(l.attachments || []);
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
    </div>
  );
};
