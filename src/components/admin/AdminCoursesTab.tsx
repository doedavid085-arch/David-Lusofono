import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Edit3,
  Film,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  Search,
  Headphones,
  FileText,
  X,
  CheckCircle2,
  Loader2,
  MonitorPlay,
  CheckSquare,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  CEFR_LEVELS,
  DEFAULT_SERIES_SIZE,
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
  adminDeleteCourse,
  adminDeleteLesson,
  adminSaveCourse,
  adminSaveLesson,
  adminSaveModule,
  adminSwapCourseOrder,
  adminSwapLessonOrder,
} from '../../lib/dataService';
import { adminDeleteMediaAsset, adminSaveMediaAsset } from '../../lib/communityData';
import { getVideoSourceInfo, isValidHttpsUrl } from '../../lib/videoUtils';
import {
  COURSE_PRIMARY_LANGUAGES,
  getCategoryPedagogicalTemplate,
  getLessonModalities,
  MAX_LESSON_ATTACHMENTS,
  parseCourseMeta,
  parseLessonStructuredContent,
  serializeCourseDescription,
  serializeLessonStructuredContent,
  splitLessonAttachments,
  TEACHING_MODE_META,
  type TeachingMode,
} from '../../lib/courseStudio';
import { VideoInputField } from './VideoInputField';
import { RichLessonEditor } from './RichLessonEditor';
import { VoiceExplanationField } from './VoiceExplanationField';
import { PdfAttachmentsField } from './PdfAttachmentsField';
import { LessonPreviewModal } from './LessonPreviewModal';
import { ConfirmDialog } from '../ConfirmDialog';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface AdminCoursesTabProps {
  adminUid: string;
  categories: Category[];
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  exercises?: Exercise[];
  mediaAssets: MediaAsset[];
  hasDatabaseContent: boolean;
  viewMode: 'courses' | 'lessons';
  preselectedCategoryId?: string | null;
  editCourseRequest?: Course | null;
  initialLessonCourseFilter?: string | null;
  navigationNonce?: number;
  onRefresh: () => Promise<void>;
  onOpenLessonsForCourse?: (courseId: string) => void;
  onOpenExercisesForLesson?: (lessonId: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  notify: (type: 'ok' | 'err', text: string) => void;
}

const SaveStatusPill: React.FC<{
  dirty: boolean;
  status: SaveStatus;
  published: boolean;
  draftLabel?: string;
  publishedLabel?: string;
}> = ({
  dirty,
  status,
  published,
  draftLabel = 'Brouillon',
  publishedLabel = 'Publié',
}) => {
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300">
        <Loader2 className="w-3 h-3 animate-spin" />
        Enregistrement en cours…
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">
        <AlertCircle className="w-3 h-3" />
        Erreur de sauvegarde
      </span>
    );
  }
  if (dirty) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
        <AlertCircle className="w-3 h-3" />
        Modifications non enregistrées
      </span>
    );
  }
  if (status === 'saved') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="w-3 h-3" />
        Enregistrement réussi
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md ${
        published
          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
          : 'bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300'
      }`}
    >
      {published ? publishedLabel : draftLabel}
    </span>
  );
};

export const AdminCoursesTab: React.FC<AdminCoursesTabProps> = ({
  adminUid,
  categories,
  courses,
  modules,
  lessons,
  exercises = [],
  mediaAssets,
  hasDatabaseContent,
  viewMode,
  preselectedCategoryId,
  editCourseRequest,
  initialLessonCourseFilter,
  navigationNonce,
  onRefresh,
  onOpenLessonsForCourse,
  onOpenExercisesForLesson,
  onDirtyChange,
  notify,
}) => {
  const [busy, setBusy] = useState(false);
  const [courseCatFilter, setCourseCatFilter] = useState<string>('ALL');
  const [courseSearch, setCourseSearch] = useState('');
  const [courseLevelFilter, setCourseLevelFilter] = useState<CEFRLevel | 'ALL'>('ALL');
  const [lessonCourseFilter, setLessonCourseFilter] = useState<string>('ALL');
  const [lessonSearch, setLessonSearch] = useState('');

  // Dirty + save status tracking
  const [courseDirty, setCourseDirty] = useState(false);
  const [courseSaveStatus, setCourseSaveStatus] = useState<SaveStatus>('idle');
  const [lessonDirty, setLessonDirty] = useState(false);
  const [lessonSaveStatus, setLessonSaveStatus] = useState<SaveStatus>('idle');

  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<
    | { kind: 'course'; item: Course }
    | { kind: 'lesson'; item: Lesson }
    | null
  >(null);

  // Preview modal state
  const [previewPayload, setPreviewPayload] = useState<{
    course?: Course | null;
    courseCategoryName?: string;
    lesson?: Lesson | null;
    linkedExercises?: Exercise[];
  } | null>(null);

  const courseFormRef = useRef<HTMLFormElement | null>(null);
  const lessonFormRef = useRef<HTMLFormElement | null>(null);

  // Course state
  const [courseId, setCourseId] = useState<string | undefined>();
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseObjectives, setCourseObjectives] = useState('');
  const [coursePrimaryLang, setCoursePrimaryLang] = useState<string>('Français & Portugais');
  const [courseIllustrationUrl, setCourseIllustrationUrl] = useState('');
  const [courseCatId, setCourseCatId] = useState('');
  const [courseLevel, setCourseLevel] = useState<CEFRLevel>('A1');
  const [courseVariant, setCourseVariant] = useState<ContentVariant>('BOTH');
  const [courseOrder, setCourseOrder] = useState(1);
  const [coursePublished, setCoursePublished] = useState(false);
  const [courseVideoUrl, setCourseVideoUrl] = useState('');
  const [courseVideoThumbUrl, setCourseVideoThumbUrl] = useState('');
  const [courseVideoMediaId, setCourseVideoMediaId] = useState<string | undefined>();

  // Module state
  const [modCourseId, setModCourseId] = useState('');
  const [modTitle, setModTitle] = useState('');
  const [modDesc, setModDesc] = useState('');

  // Lesson state
  const [lessonId, setLessonId] = useState<string | undefined>();
  const [lessonOrder, setLessonOrder] = useState<number | undefined>();
  const [lessonCourseId, setLessonCourseId] = useState('');
  const [lessonModuleId, setLessonModuleId] = useState('');
  const [lessonChapter, setLessonChapter] = useState('');
  const [lessonCatId, setLessonCatId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonObjectives, setLessonObjectives] = useState('');
  const [lessonCategoryNotes, setLessonCategoryNotes] = useState('');
  const [lessonTeachingMode, setLessonTeachingMode] = useState<TeachingMode>('mixed');
  const [lessonLevel, setLessonLevel] = useState<CEFRLevel>('A1');
  const [lessonVariant, setLessonVariant] = useState<ContentVariant>('BOTH');
  const [lessonDuration, setLessonDuration] = useState(12);
  const [lessonTimeLimit, setLessonTimeLimit] = useState(0);
  const [lessonVideoUrl, setLessonVideoUrl] = useState('');
  const [lessonIllustrationUrl, setLessonIllustrationUrl] = useState('');
  const [lessonVoices, setLessonVoices] = useState<AttachmentItem[]>([]);
  const [lessonDocs, setLessonDocs] = useState<AttachmentItem[]>([]);
  const [lessonPtText, setLessonPtText] = useState('');
  const [lessonFrExplanation, setLessonFrExplanation] = useState('');
  const [lessonGrammar, setLessonGrammar] = useState('');
  const [lessonConjugationTable, setLessonConjugationTable] = useState('');
  const [lessonPedagogicalNotes, setLessonPedagogicalNotes] = useState('');
  const [lessonPtDifferences, setLessonPtDifferences] = useState('');
  const [lessonVocabText, setLessonVocabText] = useState('');
  const [lessonExamplesText, setLessonExamplesText] = useState('');
  const [lessonPublished, setLessonPublished] = useState(false);

  const anyDirty = courseDirty || lessonDirty;

  useEffect(() => {
    onDirtyChange?.(anyDirty);
  }, [anyDirty, onDirtyChange]);

  useEffect(() => {
    if (!anyDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [anyDirty]);

  const findCourseIntroMedia = (cId: string) =>
    mediaAssets.find(
      (m) =>
        m.linkedCourseId === cId &&
        !m.linkedModuleId &&
        !m.linkedLessonId &&
        !m.linkedExerciseId &&
        (m.folder === 'presentation-cours' || m.kind === 'video'),
    );

  const resetCourseForm = () => {
    setCourseId(undefined);
    setCourseTitle('');
    setCourseDesc('');
    setCourseObjectives('');
    setCoursePrimaryLang('Français & Portugais');
    setCourseIllustrationUrl('');
    setCourseVideoUrl('');
    setCourseVideoThumbUrl('');
    setCourseVideoMediaId(undefined);
    setCourseOrder(courses.length + 1);
    setCoursePublished(false);
    setCourseDirty(false);
    setCourseSaveStatus('idle');
  };

  const resetLessonForm = () => {
    setLessonId(undefined);
    setLessonOrder(undefined);
    setLessonTitle('');
    setLessonSummary('');
    setLessonObjectives('');
    setLessonCategoryNotes('');
    setLessonTeachingMode('mixed');
    setLessonChapter('');
    setLessonCatId('');
    setLessonVideoUrl('');
    setLessonIllustrationUrl('');
    setLessonVoices([]);
    setLessonDocs([]);
    setLessonPtText('');
    setLessonFrExplanation('');
    setLessonGrammar('');
    setLessonConjugationTable('');
    setLessonPedagogicalNotes('');
    setLessonPtDifferences('');
    setLessonVocabText('');
    setLessonExamplesText('');
    setLessonPublished(false);
    setLessonDirty(false);
    setLessonSaveStatus('idle');
  };

  const loadCourseIntoForm = (c: Course) => {
    const meta = parseCourseMeta(c);
    const introMedia = findCourseIntroMedia(c.id);
    setCourseId(c.id);
    setCourseTitle(c.title);
    setCourseDesc(meta.plainDescription);
    setCourseObjectives(meta.objectives);
    setCoursePrimaryLang(meta.primaryLanguage);
    setCourseIllustrationUrl(meta.illustrationUrl);
    setCourseCatId(c.categoryId || '');
    setCourseLevel(c.level);
    setCourseVariant(c.variant);
    setCourseOrder(c.order);
    setCoursePublished(c.published);
    setCourseVideoUrl(introMedia?.url || '');
    setCourseVideoThumbUrl(introMedia?.thumbnailUrl || '');
    setCourseVideoMediaId(introMedia?.id);
    setCourseDirty(false);
    setCourseSaveStatus('idle');
    window.setTimeout(() => {
      courseFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const loadLessonIntoForm = (l: Lesson) => {
    const parsed = parseLessonStructuredContent(l.explanation);
    const split = splitLessonAttachments(l.attachments);
    setLessonId(l.id);
    setLessonOrder(l.order);
    setLessonCourseId(l.courseId);
    setLessonModuleId(l.moduleId);
    setLessonChapter(l.chapter || '');
    setLessonCatId(l.categoryId || '');
    setLessonTitle(l.title);
    setLessonSummary(l.summary);
    setLessonObjectives(parsed.objectives);
    setLessonCategoryNotes(parsed.categoryNotes);
    setLessonTeachingMode(parsed.teachingMode);
    setLessonLevel(l.level);
    setLessonVariant(l.variant);
    setLessonDuration(l.durationMinutes);
    setLessonTimeLimit(l.seriesTimeLimitSeconds || 0);
    setLessonVideoUrl(l.videoUrl);
    setLessonIllustrationUrl(l.illustrationUrl || '');
    setLessonVoices(split.teacherVoices);
    setLessonDocs(split.documents);
    setLessonPtText(parsed.ptText);
    setLessonFrExplanation(parsed.frExplanation);
    setLessonGrammar(l.grammarRules);
    setLessonConjugationTable(parsed.conjugationTable);
    setLessonPedagogicalNotes(parsed.pedagogicalNotes);
    setLessonPtDifferences(parsed.ptDifferences);
    setLessonVocabText(
      l.vocabulary.map((v) => `${v.term} | ${v.translation} | ${v.example || ''}`).join('\n'),
    );
    setLessonExamplesText(
      l.examples.map((ex) => `${ex.pt} | ${ex.fr} | ${ex.context || ''}`).join('\n'),
    );
    setLessonPublished(l.published);
    setLessonDirty(false);
    setLessonSaveStatus('idle');
    window.setTimeout(() => {
      lessonFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  // Apply external navigation requests (from Categories workspace or Dashboard)
  useEffect(() => {
    if (!navigationNonce) return;
    if (editCourseRequest) {
      loadCourseIntoForm(editCourseRequest);
      if (editCourseRequest.categoryId) setCourseCatFilter(editCourseRequest.categoryId);
    } else if (preselectedCategoryId) {
      resetCourseForm();
      setCourseCatId(preselectedCategoryId);
      setCourseCatFilter(preselectedCategoryId);
      window.setTimeout(() => {
        courseFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
    if (initialLessonCourseFilter) {
      setLessonCourseFilter(initialLessonCourseFilter);
      setLessonCourseId(initialLessonCourseFilter);
      const targetCourse = courses.find((c) => c.id === initialLessonCourseFilter);
      if (targetCourse) {
        setLessonLevel(targetCourse.level);
        setLessonVariant(targetCourse.variant);
        setLessonCatId(targetCourse.categoryId || '');
      }
      window.setTimeout(() => {
        lessonFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigationNonce]);

  useEffect(() => {
    if (!modCourseId && courses.length > 0) setModCourseId(courses[0].id);
    if (!lessonCourseId && courses.length > 0) setLessonCourseId(courses[0].id);
  }, [courses, modCourseId, lessonCourseId]);

  const guardDirty = (isFormDirty: boolean, action: () => void) => {
    if (isFormDirty) {
      setPendingAction(() => action);
    } else {
      action();
    }
  };

  const sortedCourses = useMemo(
    () => [...courses].sort((a, b) => a.order - b.order),
    [courses],
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return sortedCourses
      .filter((c) => {
        if (courseCatFilter === 'ALL') return true;
        if (courseCatFilter === 'NONE') return !c.categoryId;
        return c.categoryId === courseCatFilter;
      })
      .filter((c) => courseLevelFilter === 'ALL' || c.level === courseLevelFilter)
      .filter((c) => {
        if (!q) return true;
        const meta = parseCourseMeta(c);
        return (
          c.title.toLowerCase().includes(q) ||
          meta.plainDescription.toLowerCase().includes(q)
        );
      });
  }, [sortedCourses, courseCatFilter, courseLevelFilter, courseSearch]);

  const filteredLessons = useMemo(() => {
    const q = lessonSearch.trim().toLowerCase();
    return [...lessons]
      .filter((l) => lessonCourseFilter === 'ALL' || l.courseId === lessonCourseFilter)
      .filter((l) => {
        if (!q) return true;
        return (
          l.title.toLowerCase().includes(q) ||
          (l.chapter || '').toLowerCase().includes(q) ||
          l.summary.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.courseId !== b.courseId) return a.courseId.localeCompare(b.courseId);
        return a.order - b.order;
      });
  }, [lessons, lessonCourseFilter, lessonSearch]);

  // Active category template adapted to the selected course or lesson category
  const activeLessonCategoryName = useMemo(() => {
    const directCat = categories.find((c) => c.id === lessonCatId);
    if (directCat) return directCat.name;
    const course = courses.find((c) => c.id === lessonCourseId);
    const courseCat = course?.categoryId ? categories.find((c) => c.id === course.categoryId) : null;
    return courseCat?.name || '';
  }, [categories, courses, lessonCatId, lessonCourseId]);

  const categoryTemplate = useMemo(
    () => getCategoryPedagogicalTemplate(activeLessonCategoryName),
    [activeLessonCategoryName],
  );

  const buildCurrentLessonDraft = (): Lesson => {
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

    const serializedExplanation = serializeLessonStructuredContent({
      teachingMode: lessonTeachingMode,
      objectives: lessonObjectives,
      categoryNotes: lessonCategoryNotes,
      ptText: lessonPtText,
      frExplanation: lessonFrExplanation,
      conjugationTable: lessonConjugationTable,
      pedagogicalNotes: lessonPedagogicalNotes,
      ptDifferences: lessonPtDifferences,
    });

    return {
      id: lessonId || 'preview-draft',
      courseId: lessonCourseId,
      moduleId: lessonModuleId || 'module-1',
      chapter: lessonChapter,
      categoryId: lessonCatId,
      level: lessonLevel,
      variant: lessonVariant,
      title: lessonTitle || 'Nouvelle leçon',
      summary: lessonSummary,
      order: lessonOrder || 1,
      durationMinutes: Number(lessonDuration) || 12,
      seriesTimeLimitSeconds: Number(lessonTimeLimit) || 0,
      published: lessonPublished,
      videoUrl: lessonVideoUrl,
      illustrationUrl: lessonIllustrationUrl,
      attachments: [...lessonVoices, ...lessonDocs].slice(0, MAX_LESSON_ATTACHMENTS),
      explanation: serializedExplanation || lessonSummary.trim(),
      grammarRules: lessonGrammar,
      vocabulary,
      examples,
      createdBy: adminUid,
    };
  };

  const buildCurrentCourseDraft = (): Course => ({
    id: courseId || 'preview-course',
    title: courseTitle || 'Nouveau cours',
    description: serializeCourseDescription({
      description: courseDesc,
      objectives: courseObjectives,
      illustrationUrl: courseIllustrationUrl,
      primaryLanguage: coursePrimaryLang,
    }),
    categoryId: courseCatId,
    level: courseLevel,
    variant: courseVariant,
    order: Number(courseOrder) || 1,
    published: coursePublished,
    createdBy: adminUid,
  });

  const saveCourse = async (forcedPublished?: boolean) => {
    if (!courseTitle.trim()) {
      notify('err', 'Saisissez un titre pour le cours.');
      return;
    }
    if (
      !isValidHttpsUrl(courseVideoUrl) ||
      !isValidHttpsUrl(courseVideoThumbUrl) ||
      !isValidHttpsUrl(courseIllustrationUrl)
    ) {
      notify('err', 'Les liens vidéo, miniature et illustration doivent commencer par https://.');
      return;
    }

    const nextPublished = forcedPublished !== undefined ? forcedPublished : coursePublished;
    const serializedDescription = serializeCourseDescription({
      description: courseDesc,
      objectives: courseObjectives,
      illustrationUrl: courseIllustrationUrl,
      primaryLanguage: coursePrimaryLang,
    });

    setBusy(true);
    setCourseSaveStatus('saving');
    try {
      const savedCourseId = await adminSaveCourse(adminUid, {
        id: courseId,
        title: courseTitle,
        description: serializedDescription,
        categoryId: courseCatId,
        level: courseLevel,
        variant: courseVariant,
        order: Number(courseOrder) || (courseId ? 1 : courses.length + 1),
        published: nextPublished,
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
          published: nextPublished,
        });
      } else if (courseVideoMediaId) {
        const existingIntro = mediaAssets.find((m) => m.id === courseVideoMediaId);
        if (existingIntro && existingIntro.folder === 'presentation-cours') {
          await adminDeleteMediaAsset(existingIntro);
        }
      }

      await onRefresh();
      setCourseId(savedCourseId);
      setCoursePublished(nextPublished);
      setCourseDirty(false);
      setCourseSaveStatus('saved');
      notify(
        'ok',
        nextPublished
          ? 'Cours enregistré et publié.'
          : 'Cours enregistré comme brouillon.',
      );
    } catch {
      setCourseSaveStatus('error');
      notify('err', 'Erreur lors de l’enregistrement du cours.');
    } finally {
      setBusy(false);
    }
  };

  const submitModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modCourseId || !modTitle.trim()) return;
    if (!hasDatabaseContent) {
      notify('err', 'Créez d’abord un premier cours ou publiez le catalogue initial.');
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

  const saveLesson = async (forcedPublished?: boolean) => {
    if (!lessonCourseId || !lessonTitle.trim()) {
      notify('err', 'Sélectionnez un cours et saisissez un titre pour la leçon.');
      return;
    }
    if (!isValidHttpsUrl(lessonVideoUrl) || !isValidHttpsUrl(lessonIllustrationUrl)) {
      notify('err', 'Les liens vidéo et illustration doivent commencer par https://.');
      return;
    }
    if (!hasDatabaseContent) {
      notify('err', 'Créez d’abord un cours dans Firestore ou publiez le catalogue initial.');
      return;
    }

    const nextPublished = forcedPublished !== undefined ? forcedPublished : lessonPublished;
    const draft = buildCurrentLessonDraft();

    if (
      !draft.explanation.trim() &&
      !draft.summary.trim() &&
      !draft.grammarRules.trim() &&
      lessonVoices.length === 0
    ) {
      notify('err', 'Ajoutez au moins un résumé, une explication écrite ou un lien vocal.');
      return;
    }

    const totalAttachments = lessonVoices.length + lessonDocs.length;
    if (totalAttachments > MAX_LESSON_ATTACHMENTS) {
      notify(
        'err',
        `Limite Firestore : maximum ${MAX_LESSON_ATTACHMENTS} pièces jointes (audio + PDF) par leçon.`,
      );
      return;
    }

    const fallbackMod =
      lessonModuleId || modules.find((m) => m.courseId === lessonCourseId)?.id || 'module-1';
    const existingLesson = lessonId ? lessons.find((l) => l.id === lessonId) : undefined;
    const computedOrder = existingLesson
      ? (lessonOrder ?? existingLesson.order)
      : lessons.filter((l) => l.courseId === lessonCourseId).length + 1;

    setBusy(true);
    setLessonSaveStatus('saving');
    try {
      const savedId = await adminSaveLesson(adminUid, {
        id: lessonId,
        courseId: lessonCourseId,
        moduleId: fallbackMod,
        chapter: lessonChapter,
        categoryId: lessonCatId,
        level: lessonLevel,
        variant: lessonVariant,
        title: lessonTitle,
        summary: lessonSummary,
        order: computedOrder,
        durationMinutes: Number(lessonDuration) || 12,
        seriesTimeLimitSeconds: Number(lessonTimeLimit) || 0,
        published: nextPublished,
        videoUrl: lessonVideoUrl,
        illustrationUrl: lessonIllustrationUrl,
        attachments: [...lessonVoices, ...lessonDocs].slice(0, MAX_LESSON_ATTACHMENTS),
        explanation: draft.explanation || lessonSummary.trim() || 'Explication vocale',
        grammarRules: lessonGrammar,
        vocabulary: draft.vocabulary,
        examples: draft.examples,
      });
      await onRefresh();
      setLessonId(savedId);
      setLessonOrder(computedOrder);
      setLessonPublished(nextPublished);
      setLessonDirty(false);
      setLessonSaveStatus('saved');
      notify(
        'ok',
        nextPublished
          ? 'Leçon enregistrée et publiée.'
          : 'Leçon enregistrée comme brouillon.',
      );
    } catch {
      setLessonSaveStatus('error');
      notify('err', 'Impossible d’enregistrer la leçon.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    try {
      if (confirmTarget.kind === 'course') {
        await adminDeleteCourse(confirmTarget.item.id);
        if (courseId === confirmTarget.item.id) resetCourseForm();
        notify('ok', 'Cours supprimé.');
      } else {
        await adminDeleteLesson(confirmTarget.item.id);
        if (lessonId === confirmTarget.item.id) resetLessonForm();
        notify('ok', 'Leçon supprimée.');
      }
      await onRefresh();
      setConfirmTarget(null);
    } catch {
      notify('err', 'La suppression a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const lessonExercisesCount = lessonId
    ? exercises.filter((e) => e.lessonId === lessonId).length
    : 0;
  const totalLessonAttachments = lessonVoices.length + lessonDocs.length;

  return (
    <div className="space-y-6">
      {/* COURSES VIEW */}
      {viewMode === 'courses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            ref={courseFormRef}
            onSubmit={(e) => {
              e.preventDefault();
              void saveCourse();
            }}
            className="lg:col-span-5 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-3 h-fit"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-semibold">
                {courseId ? 'Modifier le cours' : 'Nouveau cours'}
              </h3>
              <SaveStatusPill
                dirty={courseDirty}
                status={courseSaveStatus}
                published={coursePublished}
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-stone-500">Titre du cours *</label>
              <input
                type="text"
                required
                placeholder="Ex. Maîtriser SER et ESTAR au quotidien"
                value={courseTitle}
                onChange={(e) => {
                  setCourseTitle(e.target.value);
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-stone-500">Catégorie</label>
              <select
                value={courseCatId}
                onChange={(e) => {
                  setCourseCatId(e.target.value);
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="">Sans catégorie spécifique</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-stone-500">Description</label>
              <textarea
                rows={3}
                placeholder="Présentez le contenu du cours et à qui il s’adresse"
                value={courseDesc}
                onChange={(e) => {
                  setCourseDesc(e.target.value);
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-stone-500">
                Objectifs pédagogiques (optionnel)
              </label>
              <input
                type="text"
                placeholder="Ex. Savoir se présenter, conjuguer au présent et poser des questions"
                value={courseObjectives}
                onChange={(e) => {
                  setCourseObjectives(e.target.value);
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={coursePrimaryLang}
                onChange={(e) => {
                  setCoursePrimaryLang(e.target.value);
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                {COURSE_PRIMARY_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
              <input
                type="url"
                placeholder="Image illustration HTTPS (opt.)"
                value={courseIllustrationUrl}
                onChange={(e) => {
                  setCourseIllustrationUrl(e.target.value);
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                className="px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={courseLevel}
                onChange={(e) => {
                  setCourseLevel(e.target.value as CEFRLevel);
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                {CEFR_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <select
                value={courseVariant}
                onChange={(e) => {
                  setCourseVariant(e.target.value as ContentVariant);
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="BOTH">PT-PT &amp; PT-BR</option>
                <option value="PT-PT">PT-PT</option>
                <option value="PT-BR">PT-BR</option>
              </select>
              <input
                type="number"
                min={0}
                value={courseOrder}
                onChange={(e) => {
                  setCourseOrder(Number(e.target.value));
                  setCourseDirty(true);
                  setCourseSaveStatus('idle');
                }}
                placeholder="Ordre"
                title="Ordre d’affichage"
                className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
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
              onChangeVideoUrl={(v) => {
                setCourseVideoUrl(v);
                setCourseDirty(true);
                setCourseSaveStatus('idle');
              }}
              onChangeThumbnailUrl={(v) => {
                setCourseVideoThumbUrl(v);
                setCourseDirty(true);
                setCourseSaveStatus('idle');
              }}
              onMediaCreated={onRefresh}
              notify={notify}
            />

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveCourse(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-medium border border-stone-300 dark:border-emerald-900 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer disabled:opacity-60"
              >
                Enregistrer brouillon
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveCourse(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                {courseId ? 'Publier les modifs' : 'Publier'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setPreviewPayload({
                    course: buildCurrentCourseDraft(),
                    courseCategoryName: categories.find((c) => c.id === courseCatId)?.name,
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-2.5 min-h-[42px] text-xs font-medium text-iris-700 dark:text-iris-300 border border-iris-200 dark:border-iris-400/30 bg-iris-50/70 dark:bg-iris-600/10 rounded-xl cursor-pointer"
              >
                <MonitorPlay className="w-3.5 h-3.5" />
                Prévisualiser
              </button>
              {(courseId || courseDirty) && (
                <button
                  type="button"
                  onClick={() => guardDirty(courseDirty, resetCourseForm)}
                  className="text-xs text-stone-500 hover:underline cursor-pointer px-1"
                >
                  Annuler
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3 h-fit">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  placeholder="Rechercher un cours…"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-xl"
                />
              </div>
              <select
                value={courseCatFilter}
                onChange={(e) => setCourseCatFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-xl"
              >
                <option value="ALL">Toutes catégories ({courses.length})</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({courses.filter((c) => c.categoryId === cat.id).length})
                  </option>
                ))}
                <option value="NONE">
                  Sans catégorie ({courses.filter((c) => !c.categoryId).length})
                </option>
              </select>
              <select
                value={courseLevelFilter}
                onChange={(e) => setCourseLevelFilter(e.target.value as CEFRLevel | 'ALL')}
                className="px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-xl"
              >
                <option value="ALL">Tous niveaux</option>
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70">
              {filteredCourses.length === 0 ? (
                <p className="p-6 text-sm text-stone-500">Aucun cours ne correspond à ce filtre.</p>
              ) : (
                filteredCourses.map((c, idx) => {
                  const cat = categories.find((x) => x.id === c.categoryId);
                  const introMedia = findCourseIntroMedia(c.id);
                  const courseLessonsCount = lessons.filter((l) => l.courseId === c.id).length;
                  const courseExCount = exercises.filter((e) => e.courseId === c.id).length;
                  const prevCourse = idx > 0 ? filteredCourses[idx - 1] : null;
                  const nextCourse = idx < filteredCourses.length - 1 ? filteredCourses[idx + 1] : null;
                  return (
                    <div
                      key={c.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold truncate flex items-center gap-1.5">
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
                            {cat ? ` · ${cat.name}` : ' · Sans catégorie'} ·{' '}
                            {courseLessonsCount} leç. · {c.published ? 'Publié' : 'Brouillon'}
                          </span>
                          {courseExCount === 0 && (
                            <span className="inline-flex items-center gap-1 text-terracotta-600 dark:text-terracotta-400 font-medium">
                              <AlertCircle className="w-3 h-3" />
                              Sans exercices
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 shrink-0">
                        {onOpenLessonsForCourse && (
                          <button
                            type="button"
                            onClick={() =>
                              guardDirty(courseDirty, () => onOpenLessonsForCourse(c.id))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-forest-200 dark:border-emerald-900 bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            Leçon
                          </button>
                        )}
                        <button
                          type="button"
                          title="Prévisualiser comme un apprenant"
                          onClick={() =>
                            setPreviewPayload({
                              course: c,
                              courseCategoryName: cat?.name,
                            })
                          }
                          className="p-1.5 text-stone-500 hover:text-iris-600 dark:hover:text-iris-400 cursor-pointer"
                        >
                          <MonitorPlay className="w-4 h-4" />
                        </button>
                        {hasDatabaseContent && (
                          <>
                            <button
                              type="button"
                              disabled={!prevCourse || busy}
                              title="Monter"
                              onClick={async () => {
                                if (!prevCourse) return;
                                await adminSwapCourseOrder(c, prevCourse);
                                await onRefresh();
                              }}
                              className="p-1.5 text-stone-400 hover:text-forest-600 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!nextCourse || busy}
                              title="Descendre"
                              onClick={async () => {
                                if (!nextCourse) return;
                                await adminSwapCourseOrder(c, nextCourse);
                                await onRefresh();
                              }}
                              className="p-1.5 text-stone-400 hover:text-forest-600 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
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
                              className="p-1.5 text-stone-500 hover:text-forest-600 cursor-pointer"
                            >
                              {c.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              title="Modifier"
                              onClick={() => guardDirty(courseDirty, () => loadCourseIntoForm(c))}
                              className="p-1.5 text-stone-500 hover:text-forest-600 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Supprimer"
                              onClick={() => setConfirmTarget({ kind: 'course', item: c })}
                              className="p-1.5 text-stone-500 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* LESSONS VIEW */}
      {viewMode === 'lessons' && (
        <div className="space-y-6">
          <form
            onSubmit={submitModule}
            className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-4 space-y-1">
              <label className="text-xs font-medium text-stone-500">Cours</label>
              <select
                value={modCourseId}
                onChange={(e) => setModCourseId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.level} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3 space-y-1">
              <label className="text-xs font-medium text-stone-500">Nouveau module</label>
              <input
                type="text"
                required
                placeholder="Ex. Module 2 · La ville"
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
            </div>
            <div className="sm:col-span-3 space-y-1">
              <label className="text-xs font-medium text-stone-500">Description</label>
              <input
                type="text"
                placeholder="Optionnel"
                value={modDesc}
                onChange={(e) => setModDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-2 px-4 py-2 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg whitespace-nowrap cursor-pointer"
            >
              + Module
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              ref={lessonFormRef}
              onSubmit={(e) => {
                e.preventDefault();
                void saveLesson();
              }}
              className="lg:col-span-7 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-semibold">
                  {lessonId ? 'Modifier la leçon' : 'Nouvelle leçon'}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <SaveStatusPill
                    dirty={lessonDirty}
                    status={lessonSaveStatus}
                    published={lessonPublished}
                    draftLabel="Brouillon"
                    publishedLabel="Publiée"
                  />
                  {(lessonId || lessonDirty) && (
                    <button
                      type="button"
                      onClick={() => guardDirty(lessonDirty, resetLessonForm)}
                      className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Annuler
                    </button>
                  )}
                </div>
              </div>

              {/* 3 Independent Teaching Modes */}
              <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark p-3.5 space-y-2">
                <p className="text-[11px] font-semibold text-stone-700 dark:text-stone-200">
                  Mode pédagogique de la leçon (l’audio est toujours facultatif)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['written', 'voice', 'mixed'] as TeachingMode[]).map((mode) => {
                    const meta = TEACHING_MODE_META[mode];
                    const active = lessonTeachingMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setLessonTeachingMode(mode);
                          setLessonDirty(true);
                          setLessonSaveStatus('idle');
                        }}
                        className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'border-forest-600 bg-forest-50 dark:bg-elevated-dark dark:border-emerald-400'
                            : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark hover:border-forest-400/60'
                        }`}
                      >
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-50">
                          {meta.label}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-snug">
                          {meta.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Course / module / chapter / category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={lessonCourseId}
                  onChange={(e) => {
                    setLessonCourseId(e.target.value);
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.level} · {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={lessonModuleId}
                  onChange={(e) => {
                    setLessonModuleId(e.target.value);
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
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
                  onChange={(e) => {
                    setLessonChapter(e.target.value);
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  className="px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
                />
                <select
                  value={lessonCatId}
                  onChange={(e) => {
                    setLessonCatId(e.target.value);
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
                >
                  <option value="">Catégorie héritée du cours</option>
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
                placeholder="Titre de la leçon *"
                value={lessonTitle}
                onChange={(e) => {
                  setLessonTitle(e.target.value);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
              <input
                type="text"
                placeholder="Introduction / résumé court"
                value={lessonSummary}
                onChange={(e) => {
                  setLessonSummary(e.target.value);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
              <input
                type="text"
                placeholder="Objectifs de cette leçon (optionnel)"
                value={lessonObjectives}
                onChange={(e) => {
                  setLessonObjectives(e.target.value);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />

              {/* Category-adapted pedagogical helper */}
              {categoryTemplate && (
                <div className="rounded-xl border border-forest-200 dark:border-emerald-900/70 bg-forest-50/60 dark:bg-elevated-dark p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-forest-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      {categoryTemplate.helperTitle}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setLessonPtText((prev) =>
                            prev ? `${prev}\n\n${categoryTemplate.starterPtTemplate}` : categoryTemplate.starterPtTemplate,
                          );
                          setLessonDirty(true);
                          notify('ok', 'Modèle portugais inséré dans l’éditeur.');
                        }}
                        className="px-2 py-1 text-[11px] font-medium rounded-md border border-forest-300 dark:border-emerald-800 bg-surface-light dark:bg-surface-dark text-forest-700 dark:text-emerald-300 cursor-pointer"
                      >
                        + Insérer modèle PT
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLessonConjugationTable((prev) =>
                            prev ? `${prev}\n\n${categoryTemplate.starterTableTemplate}` : categoryTemplate.starterTableTemplate,
                          );
                          setLessonDirty(true);
                          notify('ok', 'Tableau modèle inséré dans l’éditeur.');
                        }}
                        className="px-2 py-1 text-[11px] font-medium rounded-md border border-iris-300 dark:border-iris-400/40 bg-surface-light dark:bg-surface-dark text-iris-700 dark:text-iris-300 cursor-pointer"
                      >
                        + Insérer tableau
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-300">
                    {categoryTemplate.helperHint}
                  </p>
                  <input
                    type="text"
                    placeholder={categoryTemplate.extraFieldPlaceholder}
                    value={lessonCategoryNotes}
                    onChange={(e) => {
                      setLessonCategoryNotes(e.target.value);
                      setLessonDirty(true);
                      setLessonSaveStatus('idle');
                    }}
                    aria-label={categoryTemplate.extraFieldLabel}
                    className="w-full px-3 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={lessonLevel}
                  onChange={(e) => {
                    setLessonLevel(e.target.value as CEFRLevel);
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  className="px-2 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
                >
                  {CEFR_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <select
                  value={lessonVariant}
                  onChange={(e) => {
                    setLessonVariant(e.target.value as ContentVariant);
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  className="px-2 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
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
                  onChange={(e) => {
                    setLessonDuration(Number(e.target.value));
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  title="Durée (minutes)"
                  placeholder="Min"
                  className="px-2 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  max={7200}
                  value={lessonTimeLimit}
                  onChange={(e) => {
                    setLessonTimeLimit(Number(e.target.value));
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  title="Chrono série exercices (secondes, 0 = illimité)"
                  placeholder="Chrono (s)"
                  className="px-2 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
                />
              </div>

              {/* In Mode B (vocal uniquement), spotlight voice recorder FIRST */}
              {lessonTeachingMode === 'voice' && (
                <VoiceExplanationField
                  voices={lessonVoices}
                  mediaAssets={mediaAssets}
                  spotlight
                  onChange={(next) => {
                    setLessonVoices(next);
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  notify={notify}
                />
              )}

              <RichLessonEditor
                ptText={lessonPtText}
                frExplanation={lessonFrExplanation}
                grammarRules={lessonGrammar}
                conjugationTable={lessonConjugationTable}
                pedagogicalNotes={lessonPedagogicalNotes}
                ptDifferences={lessonPtDifferences}
                onChange={(field, value) => {
                  if (field === 'ptText') setLessonPtText(value);
                  else if (field === 'frExplanation') setLessonFrExplanation(value);
                  else if (field === 'grammarRules') setLessonGrammar(value);
                  else if (field === 'conjugationTable') setLessonConjugationTable(value);
                  else if (field === 'pedagogicalNotes') setLessonPedagogicalNotes(value);
                  else if (field === 'ptDifferences') setLessonPtDifferences(value);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
              />

              {lessonTeachingMode !== 'voice' && (
                <VoiceExplanationField
                  voices={lessonVoices}
                  mediaAssets={mediaAssets}
                  onChange={(next) => {
                    setLessonVoices(next);
                    setLessonDirty(true);
                    setLessonSaveStatus('idle');
                  }}
                  notify={notify}
                />
              )}

              <VideoInputField
                adminUid={adminUid}
                label="Vidéo de la leçon (optionnel)"
                folder="lecons"
                level={lessonLevel}
                variant={lessonVariant}
                linkedCourseId={lessonCourseId}
                linkedModuleId={lessonModuleId}
                linkedLessonId={lessonId}
                videoUrl={lessonVideoUrl}
                mediaAssets={mediaAssets}
                onChangeVideoUrl={(v) => {
                  setLessonVideoUrl(v);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
                onMediaCreated={onRefresh}
                notify={notify}
              />

              <input
                type="url"
                placeholder="URL illustration HTTPS (optionnel)"
                value={lessonIllustrationUrl}
                onChange={(e) => {
                  setLessonIllustrationUrl(e.target.value);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />

              <PdfAttachmentsField
                documents={lessonDocs}
                mediaAssets={mediaAssets}
                onChange={(next) => {
                  setLessonDocs(next);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
                notify={notify}
              />

              {totalLessonAttachments > MAX_LESSON_ATTACHMENTS - 3 && (
                <p
                  className={`text-[11px] flex items-center gap-1.5 ${
                    totalLessonAttachments > MAX_LESSON_ATTACHMENTS
                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Pièces jointes (audio + PDF) : {totalLessonAttachments}/{MAX_LESSON_ATTACHMENTS} maximum autorisé par Firestore.
                </p>
              )}

              <textarea
                rows={2}
                placeholder="Vocabulaire (1 ligne : terme | traduction | exemple)"
                value={lessonVocabText}
                onChange={(e) => {
                  setLessonVocabText(e.target.value);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-xs font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
              <textarea
                rows={2}
                placeholder="Exemples (1 ligne : phrase PT | traduction FR | contexte)"
                value={lessonExamplesText}
                onChange={(e) => {
                  setLessonExamplesText(e.target.value);
                  setLessonDirty(true);
                  setLessonSaveStatus('idle');
                }}
                className="w-full px-3 py-2 text-xs font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />

              {/* Direct link to exercises linked to this lesson */}
              {lessonId && onOpenExercisesForLesson && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70">
                  <span className="text-xs text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4 text-terracotta-500" />
                    Exercices associés :{' '}
                    <strong className="font-mono">
                      {lessonExercisesCount}/{DEFAULT_SERIES_SIZE}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      guardDirty(lessonDirty, () => onOpenExercisesForLesson(lessonId))
                    }
                    className="text-xs font-semibold text-forest-700 dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    Gérer les exercices →
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveLesson(false)}
                  className="px-3.5 py-2.5 min-h-[42px] text-xs font-medium border border-stone-300 dark:border-emerald-900 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer disabled:opacity-60"
                >
                  Enregistrer brouillon
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveLesson(true)}
                  className="px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {lessonId ? 'Publier les modifs' : 'Publier la leçon'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewPayload({
                      lesson: buildCurrentLessonDraft(),
                      linkedExercises: lessonId
                        ? exercises.filter((e) => e.lessonId === lessonId).sort((a, b) => a.order - b.order)
                        : [],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-2.5 min-h-[42px] text-xs font-medium text-iris-700 dark:text-iris-300 border border-iris-200 dark:border-iris-400/30 bg-iris-50/70 dark:bg-iris-600/10 rounded-xl cursor-pointer"
                >
                  <MonitorPlay className="w-3.5 h-3.5" />
                  Prévisualiser
                </button>
                {lessonId && (
                  <button
                    type="button"
                    onClick={() => guardDirty(lessonDirty, resetLessonForm)}
                    className="text-xs text-stone-500 hover:underline cursor-pointer px-1"
                  >
                    Nouvelle leçon
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-5 space-y-3 h-fit">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={lessonCourseFilter}
                  onChange={(e) => setLessonCourseFilter(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-xl"
                >
                  <option value="ALL">Tous les cours ({lessons.length})</option>
                  {sortedCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.level} · {c.title} ({lessons.filter((l) => l.courseId === c.id).length})
                    </option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={lessonSearch}
                    onChange={(e) => setLessonSearch(e.target.value)}
                    placeholder="Rechercher une leçon…"
                    className="w-full pl-8 pr-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-xl"
                  />
                </div>
              </div>

              <div className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70">
                {filteredLessons.length === 0 ? (
                  <p className="p-6 text-sm text-stone-500">Aucune leçon ne correspond à ce filtre.</p>
                ) : (
                  filteredLessons.map((l, idx) => {
                    const mods = getLessonModalities(l);
                    const exCount = exercises.filter((e) => e.lessonId === l.id).length;
                    const prevSameCourse =
                      idx > 0 && filteredLessons[idx - 1].courseId === l.courseId
                        ? filteredLessons[idx - 1]
                        : null;
                    const nextSameCourse =
                      idx < filteredLessons.length - 1 && filteredLessons[idx + 1].courseId === l.courseId
                        ? filteredLessons[idx + 1]
                        : null;
                    return (
                      <div key={l.id} className="p-4 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-forest-600 dark:text-emerald-400 shrink-0" />
                            <span className="truncate">{l.title}</span>
                          </p>
                          <p className="text-xs text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                            <span>
                              {l.level} · {l.variant} · {l.durationMinutes} min ·{' '}
                              {l.published ? 'Publiée' : 'Brouillon'} · {exCount}/{DEFAULT_SERIES_SIZE} ex.
                            </span>
                            {mods.hasVoice && (
                              <Headphones
                                className="w-3 h-3 text-iris-600 dark:text-iris-400"
                                aria-label="Explication vocale"
                              />
                            )}
                            {mods.hasPdf && (
                              <FileText
                                className="w-3 h-3 text-forest-600 dark:text-emerald-400"
                                aria-label="Support PDF"
                              />
                            )}
                            {mods.hasVideo && (
                              <Film
                                className="w-3 h-3 text-terracotta-500"
                                aria-label="Vidéo"
                              />
                            )}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            title="Prévisualiser comme un apprenant"
                            onClick={() =>
                              setPreviewPayload({
                                lesson: l,
                                linkedExercises: exercises
                                  .filter((e) => e.lessonId === l.id)
                                  .sort((a, b) => a.order - b.order),
                              })
                            }
                            className="p-1.5 text-stone-500 hover:text-iris-600 dark:hover:text-iris-400 cursor-pointer"
                          >
                            <MonitorPlay className="w-4 h-4" />
                          </button>
                          {hasDatabaseContent && (
                            <>
                              <button
                                type="button"
                                disabled={!prevSameCourse || busy}
                                title="Monter"
                                onClick={async () => {
                                  if (!prevSameCourse) return;
                                  await adminSwapLessonOrder(l, prevSameCourse);
                                  await onRefresh();
                                }}
                                className="p-1 text-stone-400 hover:text-forest-600 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={!nextSameCourse || busy}
                                title="Descendre"
                                onClick={async () => {
                                  if (!nextSameCourse) return;
                                  await adminSwapLessonOrder(l, nextSameCourse);
                                  await onRefresh();
                                }}
                                className="p-1 text-stone-400 hover:text-forest-600 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title={l.published ? 'Mettre en brouillon' : 'Publier'}
                                onClick={async () => {
                                  await adminSaveLesson(adminUid, {
                                    ...l,
                                    id: l.id,
                                    published: !l.published,
                                  });
                                  await onRefresh();
                                  notify('ok', !l.published ? 'Leçon publiée.' : 'Leçon passée en brouillon.');
                                }}
                                className="p-1.5 text-stone-500 hover:text-forest-600 cursor-pointer"
                              >
                                {l.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                              <button
                                type="button"
                                title="Modifier"
                                onClick={() => guardDirty(lessonDirty, () => loadLessonIntoForm(l))}
                                className="p-1.5 text-stone-500 hover:text-forest-600 cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title="Supprimer"
                                onClick={() => setConfirmTarget({ kind: 'lesson', item: l })}
                                className="p-1.5 text-stone-500 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.kind === 'course'
            ? 'Supprimer ce cours ?'
            : 'Supprimer cette leçon ?'
        }
        description={
          confirmTarget?.kind === 'course'
            ? `Le cours « ${confirmTarget.item.title} » sera définitivement supprimé de Firestore.`
            : confirmTarget?.kind === 'lesson'
              ? `La leçon « ${confirmTarget.item.title} » sera définitivement supprimée de Firestore.`
              : ''
        }
        busy={busy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmTarget(null)}
      />

      {/* Unsaved changes confirmation */}
      <ConfirmDialog
        open={Boolean(pendingAction)}
        title="Modifications non enregistrées"
        description="Vous avez des modifications en cours. Voulez-vous quitter ce formulaire sans les enregistrer ?"
        confirmLabel="Quitter sans enregistrer"
        cancelLabel="Rester sur le formulaire"
        onConfirm={() => {
          const fn = pendingAction;
          setPendingAction(null);
          setCourseDirty(false);
          setLessonDirty(false);
          fn?.();
        }}
        onCancel={() => setPendingAction(null)}
      />

      {/* Learner Preview Modal */}
      <LessonPreviewModal
        open={Boolean(previewPayload)}
        onClose={() => setPreviewPayload(null)}
        course={previewPayload?.course}
        courseCategoryName={previewPayload?.courseCategoryName}
        lesson={previewPayload?.lesson}
        linkedExercises={previewPayload?.linkedExercises}
        courseLessonsCount={
          previewPayload?.course
            ? lessons.filter((l) => l.courseId === previewPayload.course?.id).length
            : 0
        }
      />
    </div>
  );
};
