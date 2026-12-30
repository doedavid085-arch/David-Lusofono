import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Video, BookOpen } from 'lucide-react';
import {
  CEFR_LABELS,
  CEFR_LEVELS,
  type Category,
  type CEFRLevel,
  type Course,
  type CourseModule,
  type Exercise,
  type Lesson,
  type LessonProgress,
  type MediaAsset,
  type VariantChoice,
} from '../types';
import { VideoPlayer } from './VideoPlayer';

interface CoursesViewProps {
  categories?: Category[];
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  exercises: Exercise[];
  mediaAssets?: MediaAsset[];
  progress: LessonProgress[];
  preferredVariant: VariantChoice;
  initialLevel?: CEFRLevel | 'ALL';
  hasDatabaseContent: boolean;
  onSelectLesson: (lesson: Lesson) => void;
  onChangeVariant: (variant: VariantChoice) => void;
}

export const CoursesView: React.FC<CoursesViewProps> = ({
  categories = [],
  courses,
  modules,
  lessons,
  exercises,
  mediaAssets = [],
  progress,
  preferredVariant,
  initialLevel = 'ALL',
  hasDatabaseContent,
  onSelectLesson,
  onChangeVariant,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel | 'ALL'>(initialLevel);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [variantFilter, setVariantFilter] = useState<'MATCH' | 'PT-PT' | 'PT-BR' | 'ALL'>('MATCH');
  const [openIntroCourseIds, setOpenIntroCourseIds] = useState<Record<string, boolean>>({});

  React.useEffect(() => {
    setSelectedLevel(initialLevel);
  }, [initialLevel]);

  const progressMap = useMemo(() => {
    const map = new Map<string, LessonProgress>();
    for (const p of progress) map.set(p.lessonId, p);
    return map;
  }, [progress]);

  const filteredCourses = useMemo(() => {
    return courses
      .filter((c) => c.published)
      .filter((c) => selectedLevel === 'ALL' || c.level === selectedLevel)
      .filter((c) => selectedCategory === 'ALL' || c.categoryId === selectedCategory)
      .sort((a, b) => a.order - b.order);
  }, [courses, selectedLevel, selectedCategory]);

  const matchesVariant = (itemVariant: string) => {
    if (variantFilter === 'ALL') return true;
    const target = variantFilter === 'MATCH' ? preferredVariant : variantFilter;
    return itemVariant === 'BOTH' || itemVariant === target;
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-1">
            Organisation : Niveau · Catégorie · Module · Chapitre · Leçon · Exercices
          </p>
          <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
            Parcours d’apprentissage
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {hasDatabaseContent
              ? 'Catalogue synchronisé depuis Firebase et modifiable depuis l’administration.'
              : 'Programme de référence intégré — l’administrateur peut publier le catalogue et créer de nouveaux cours à tout moment.'}
          </p>
        </div>

        {/* Active Variant Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 rounded-lg self-start">
          {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                onChangeVariant(v);
                setVariantFilter('MATCH');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                preferredVariant === v
                  ? 'bg-white dark:bg-[#1B4D89] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {v === 'PT-PT' ? 'PT-PT · Européen' : 'PT-BR · Brésilien'}
            </button>
          ))}
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-col gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', ...CEFR_LEVELS] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedLevel === lvl
                    ? 'bg-[#1B4D89] text-white dark:bg-[#2563A6]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {lvl === 'ALL' ? 'Tous les niveaux' : lvl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setVariantFilter((f) => (f === 'ALL' ? 'MATCH' : 'ALL'))}
            className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            {variantFilter === 'ALL'
              ? `Filtrer sur ma variante (${preferredVariant})`
              : 'Afficher aussi l’autre variante'}
          </button>
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Toutes catégories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Course Accordion/List */}
      <div className="space-y-8">
        {filteredCourses.length === 0 ? (
          <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-10 text-center">
            <BookOpen className="w-6 h-6 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Aucun cours publié pour ce filtre.
            </p>
          </div>
        ) : (
          filteredCourses.map((course) => {
            const courseModules = modules
              .filter((m) => m.courseId === course.id && m.published)
              .sort((a, b) => a.order - b.order);
            const courseLessons = lessons
              .filter((l) => l.courseId === course.id && l.published && matchesVariant(l.variant))
              .sort((a, b) => a.order - b.order);
            const introVideo = mediaAssets.find(
              (m) =>
                m.published &&
                m.linkedCourseId === course.id &&
                !m.linkedModuleId &&
                !m.linkedLessonId &&
                !m.linkedExerciseId &&
                (m.folder === 'presentation-cours' || m.kind === 'video'),
            );
            const introOpen = Boolean(openIntroCourseIds[course.id]);

            return (
              <section
                key={course.id}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl overflow-hidden"
              >
                <div className="p-6 border-b border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <p className="text-xs font-mono text-[#1B4D89] dark:text-[#60A5FA]">
                        {course.level} · {CEFR_LABELS[course.level].name} ·{' '}
                        {course.variant === 'BOTH' ? 'PT-PT / PT-BR' : course.variant}
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                        {course.title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {course.description}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {courseLessons.length} {courseLessons.length > 1 ? 'leçons' : 'leçon'}
                      </p>
                      {introVideo && (
                        <button
                          type="button"
                          onClick={() =>
                            setOpenIntroCourseIds((prev) => ({
                              ...prev,
                              [course.id]: !prev[course.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1B4D89]/40 text-[#1B4D89] dark:text-[#60A5FA] bg-[#F0F5FB]/60 dark:bg-[#1B4D89]/20 hover:bg-[#F0F5FB] dark:hover:bg-[#1B4D89]/30 whitespace-nowrap cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" />
                          {introOpen ? 'Masquer la présentation' : 'Vidéo de présentation'}
                        </button>
                      )}
                    </div>
                  </div>
                  {introVideo && introOpen && (
                    <VideoPlayer
                      url={introVideo.url}
                      thumbnailUrl={introVideo.thumbnailUrl}
                      title={introVideo.title || `Présentation · ${course.title}`}
                    />
                  )}
                </div>

                {courseLessons.length === 0 ? (
                  <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                    Les leçons de ce niveau ({course.level}) sont prêtes à être ajoutées depuis l’espace administrateur.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {courseModules.length > 0 ? (
                      courseModules.map((mod) => {
                        const modLessons = courseLessons.filter((l) => l.moduleId === mod.id);
                        if (modLessons.length === 0) return null;
                        return (
                          <div key={mod.id} className="p-6 space-y-4">
                            <div>
                              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {mod.title}
                              </h3>
                              {mod.description && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  {mod.description}
                                </p>
                              )}
                            </div>

                            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800/80">
                              {modLessons.map((lesson) => {
                                const prog = progressMap.get(lesson.id);
                                const exCount = exercises.filter(
                                  (e) => e.lessonId === lesson.id && e.published,
                                ).length;
                                return (
                                  <button
                                    key={lesson.id}
                                    type="button"
                                    onClick={() => onSelectLesson(lesson)}
                                    className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F0F5FB]/50 dark:hover:bg-[#1A2433]/60 px-2 -mx-2 rounded-lg transition-colors cursor-pointer group"
                                  >
                                    <div className="flex items-start gap-3 min-w-0">
                                      <CheckCircle2
                                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                                          prog?.status === 'completed'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-slate-300 dark:text-slate-600'
                                        }`}
                                      />
                                      <div className="min-w-0">
                                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-[#1B4D89] dark:group-hover:text-[#60A5FA] truncate">
                                          {lesson.title}
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                          {lesson.chapter && (
                                            <>
                                              <span className="font-medium text-slate-600 dark:text-slate-300">
                                                {lesson.chapter}
                                              </span>
                                              <span aria-hidden="true">·</span>
                                            </>
                                          )}
                                          <span>{lesson.variant === 'BOTH' ? 'PT-PT / PT-BR' : lesson.variant}</span>
                                          <span aria-hidden="true">·</span>
                                          <span className="inline-flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            {lesson.durationMinutes} min
                                          </span>
                                          <span aria-hidden="true">·</span>
                                          <span>
                                            {exCount} {exCount > 1 ? 'exercices' : 'exercice'}
                                          </span>
                                          {lesson.videoUrl && (
                                            <>
                                              <span aria-hidden="true">·</span>
                                              <span className="inline-flex items-center gap-1">
                                                <Video className="w-3 h-3" />
                                                Vidéo
                                              </span>
                                            </>
                                          )}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0">
                                      {prog?.status === 'completed' && prog.bestScore > 0 && (
                                        <span className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                                          {prog.bestScore}%
                                        </span>
                                      )}
                                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1B4D89] dark:group-hover:text-[#60A5FA] group-hover:translate-x-0.5 transition-all" />
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-6 divide-y divide-slate-100 dark:divide-slate-800/80">
                        {courseLessons.map((lesson) => {
                          const prog = progressMap.get(lesson.id);
                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              onClick={() => onSelectLesson(lesson)}
                              className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F0F5FB]/50 dark:hover:bg-[#1A2433]/60 px-2 -mx-2 rounded-lg transition-colors cursor-pointer group"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <CheckCircle2
                                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                                    prog?.status === 'completed'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-slate-300 dark:text-slate-600'
                                  }`}
                                />
                                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {lesson.title}
                                </p>
                              </div>
                              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1B4D89]" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
};
