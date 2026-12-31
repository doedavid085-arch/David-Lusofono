import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Video,
  BookOpen,
  AlertCircle,
  Eye,
  Search,
  X,
} from 'lucide-react';
import {
  CEFR_LABELS,
  CEFR_LEVELS,
  STANDARD_COURSE_CATEGORIES,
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
import { CategoryVisual, getCategoryMeta } from './CategoryVisual';
import { parseCourseMeta } from '../lib/courseStudio';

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
  onOpenConjugation?: () => void;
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
  onOpenConjugation,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel | 'ALL'>(initialLevel);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [variantFilter, setVariantFilter] = useState<'MATCH' | 'PT-PT' | 'PT-BR' | 'ALL'>('MATCH');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllCategories, setShowAllCategories] = useState(true);
  const [openIntroCourseIds, setOpenIntroCourseIds] = useState<Record<string, boolean>>({});

  React.useEffect(() => {
    setSelectedLevel(initialLevel);
  }, [initialLevel]);

  const progressMap = useMemo(() => {
    const map = new Map<string, LessonProgress>();
    for (const p of progress) map.set(p.lessonId, p);
    return map;
  }, [progress]);

  // Display database categories when present, otherwise showcase all 10 standard categories cleanly
  const displayCategories = useMemo(() => {
    if (categories.length > 0) {
      return categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        description: cat.description || getCategoryMeta(cat.name).shortDesc,
        isFromDb: true,
      }));
    }
    return STANDARD_COURSE_CATEGORIES.map((cat, idx) => ({
      id: `std-${idx}`,
      name: cat.name,
      description: cat.description || getCategoryMeta(cat.name).shortDesc,
      isFromDb: false,
    }));
  }, [categories]);

  const matchesVariant = (itemVariant: string) => {
    if (variantFilter === 'ALL') return true;
    const target = variantFilter === 'MATCH' ? preferredVariant : variantFilter;
    return itemVariant === 'BOTH' || itemVariant === target;
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredCourses = useMemo(() => {
    return courses
      .filter((c) => c.published)
      .filter((c) => selectedLevel === 'ALL' || c.level === selectedLevel)
      .filter((c) => {
        if (selectedCategory === 'ALL') return true;
        if (selectedCategory.startsWith('std-')) {
          const stdCat = displayCategories.find((x) => x.id === selectedCategory);
          if (!stdCat) return true;
          const catMeta = parseCourseMeta(c);
          const catText = `${c.title} ${catMeta.plainDescription}`.toLowerCase();
          const stopWords = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'pour', 'portugais', 'portugaise', 'avec']);
          const keywords = stdCat.name
            .toLowerCase()
            .replace(/[^a-zà-öø-ÿ0-9\s]/g, ' ')
            .split(/\s+/)
            .filter((w) => w.length >= 4 && !stopWords.has(w));
          return keywords.length > 0 && keywords.some((kw) => catText.includes(kw));
        }
        return c.categoryId === selectedCategory;
      })
      .filter((c) => {
        if (!normalizedSearch) return true;
        if (
          c.title.toLowerCase().includes(normalizedSearch) ||
          parseCourseMeta(c).plainDescription.toLowerCase().includes(normalizedSearch)
        ) {
          return true;
        }
        return lessons.some(
          (l) =>
            l.courseId === c.id &&
            l.published &&
            (l.title.toLowerCase().includes(normalizedSearch) ||
              l.summary.toLowerCase().includes(normalizedSearch) ||
              (l.chapter || '').toLowerCase().includes(normalizedSearch)),
        );
      })
      .sort((a, b) => a.order - b.order);
  }, [courses, lessons, selectedLevel, selectedCategory, displayCategories, normalizedSearch]);

  const selectedCategoryName = useMemo(() => {
    if (selectedCategory === 'ALL') return null;
    return displayCategories.find((c) => c.id === selectedCategory)?.name || null;
  }, [selectedCategory, displayCategories]);

  return (
    <div className="space-y-8 dl-fade-up">
      {/* Header & Variant Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-forest-600 dark:text-emerald-400">
            Bibliothèque structurée · A1 à C2 · {displayCategories.length} catégories
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
            Mes cours
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
            {hasDatabaseContent
              ? 'Catalogue synchronisé depuis Firebase, filtrable par niveau, thématique et variante de portugais.'
              : 'Programme de référence intégré — l’administrateur peut enrichir chaque catégorie depuis le Studio.'}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-stone-100 dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-xl self-start"
          role="group"
          aria-label="Variante de portugais"
        >
          {(['PT-PT', 'PT-BR'] as VariantChoice[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                onChangeVariant(v);
                setVariantFilter('MATCH');
              }}
              className={`px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                preferredVariant === v
                  ? 'bg-forest-600 text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              {v === 'PT-PT' ? 'PT-PT · Européen' : 'PT-BR · Brésilien'}
            </button>
          ))}
        </div>
      </div>

      {/* CEFR Level Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-stone-600 dark:text-stone-300">
            Niveaux du CECRL
          </h2>
          {selectedLevel !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedLevel('ALL')}
              className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Afficher tous les niveaux
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedLevel('ALL')}
            className={`p-3 rounded-xl border text-left transition-colors cursor-pointer min-h-[72px] flex flex-col justify-between ${
              selectedLevel === 'ALL'
                ? 'border-forest-600 bg-forest-600 text-white'
                : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-200 hover:bg-forest-50 dark:hover:bg-elevated-dark'
            }`}
          >
            <span className="font-mono text-sm font-semibold">Tous</span>
            <span className={`text-[11px] ${selectedLevel === 'ALL' ? 'text-emerald-100' : 'text-stone-500 dark:text-stone-400'}`}>
              {courses.filter((c) => c.published).length} cours
            </span>
          </button>
          {CEFR_LEVELS.map((lvl) => {
            const active = selectedLevel === lvl;
            const lvlLessons = lessons.filter((l) => l.published && l.level === lvl && matchesVariant(l.variant));
            const lvlPassed = lvlLessons.filter((l) => {
              const p = progressMap.get(l.id);
              return Boolean(p && p.bestScore >= 60);
            }).length;
            const pct = lvlLessons.length > 0 ? Math.round((lvlPassed / lvlLessons.length) * 100) : 0;

            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer min-h-[72px] flex flex-col justify-between ${
                  active
                    ? 'border-forest-600 bg-forest-600 text-white'
                    : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-200 hover:bg-forest-50 dark:hover:bg-elevated-dark'
                }`}
              >
                <div className="flex items-baseline justify-between gap-1">
                  <span className="font-mono text-sm font-semibold">{lvl}</span>
                  <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-emerald-100' : 'text-stone-500 dark:text-stone-400'}`}>
                    {lvlPassed}/{lvlLessons.length}
                  </span>
                </div>
                <div className="space-y-1">
                  <p className={`text-[11px] truncate ${active ? 'text-emerald-50' : 'text-stone-500 dark:text-stone-400'}`}>
                    {CEFR_LABELS[lvl].name}
                  </p>
                  <div className={`h-1 rounded-full overflow-hidden ${active ? 'bg-white/25' : 'bg-stone-200 dark:bg-forest-900'}`}>
                    <div
                      className={`h-full transition-all ${active ? 'bg-terracotta-400' : 'bg-forest-600 dark:bg-emerald-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {onOpenConjugation && (
        <section className="dl-card rounded-2xl border border-forest-200/80 dark:border-emerald-900/70 bg-forest-50/70 dark:bg-elevated-dark p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-medium text-iris-600 dark:text-iris-400">
              Nouveau · Niveaux A1 à C2 · PT-PT &amp; PT-BR
            </p>
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Encyclopédie complète de conjugaison
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300">
              Tableaux complets, recherche inverse par forme conjuguée, 10 guides pédagogiques et séries d’entraînement de 10 questions.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenConjugation}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ouvrir l’encyclopédie
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Visual Illustrated Category Grid (all 10 themes) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Explorer par thématique
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Sélectionnez une catégorie pour cibler vos cours.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className="text-xs font-medium text-terracotta-600 dark:text-terracotta-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                Réinitialiser
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAllCategories((v) => !v)}
              className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              {showAllCategories ? 'Réduire' : 'Voir les 10'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {(showAllCategories ? displayCategories : displayCategories.slice(0, 5)).map((cat) => {
            const active = selectedCategory === cat.id;
            const courseCount = cat.isFromDb
              ? courses.filter((c) => c.published && c.categoryId === cat.id).length
              : 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(active ? 'ALL' : cat.id)}
                className={`group text-left rounded-2xl border overflow-hidden transition-all cursor-pointer flex flex-col dl-card ${
                  active
                    ? 'border-iris-600 dark:border-iris-400 ring-2 ring-iris-600/20 dark:ring-iris-400/25 bg-iris-50/40 dark:bg-elevated-dark'
                    : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark hover:border-forest-500/60 dark:hover:border-emerald-700'
                }`}
              >
                <CategoryVisual name={cat.name} className="aspect-[4/3] w-full shrink-0" />
                <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2">
                      {cat.name}
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 line-clamp-2 mt-1">
                      {cat.description}
                    </p>
                  </div>
                  <p className={`text-[11px] font-medium pt-2 ${active ? 'text-iris-600 dark:text-iris-400' : 'text-forest-600 dark:text-emerald-400'}`}>
                    {active
                      ? 'Filtre actif'
                      : cat.isFromDb
                        ? `${courseCount} cours`
                        : 'Thématique'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Variant Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 pb-4 border-b border-stone-200 dark:border-emerald-950/70">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un cours, un chapitre ou un sujet…"
            aria-label="Rechercher dans les cours"
            className="w-full min-h-[44px] pl-10 pr-9 py-2 text-sm bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/70 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Effacer la recherche"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {selectedCategoryName && (
            <span className="text-iris-600 dark:text-iris-400 font-medium">
              Catégorie : {selectedCategoryName}
            </span>
          )}
          <button
            type="button"
            onClick={() => setVariantFilter((f) => (f === 'ALL' ? 'MATCH' : 'ALL'))}
            className="font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
          >
            {variantFilter === 'ALL'
              ? `Filtrer sur ${preferredVariant}`
              : 'Inclure l’autre variante'}
          </button>
        </div>
      </div>

      {/* Course List */}
      <div className="space-y-6">
        {filteredCourses.length === 0 ? (
          <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-10 text-center space-y-3">
            <BookOpen className="w-7 h-7 text-stone-400 mx-auto" />
            <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              Aucun cours publié ne correspond à ce filtre.
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
              Modifiez votre recherche, choisissez un autre niveau ou réinitialisez les filtres pour afficher l’ensemble du catalogue.
            </p>
            {(selectedCategory !== 'ALL' || selectedLevel !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSelectedLevel('ALL');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer"
              >
                Tout afficher
              </button>
            )}
          </div>
        ) : (
          filteredCourses.map((course) => {
            const cat = categories.find((x) => x.id === course.categoryId);
            const courseModules = modules
              .filter((m) => m.courseId === course.id && m.published)
              .sort((a, b) => a.order - b.order);
            const courseLessons = lessons
              .filter((l) => l.courseId === course.id && l.published && matchesVariant(l.variant))
              .filter((l) => {
                if (!normalizedSearch) return true;
                if (
                  course.title.toLowerCase().includes(normalizedSearch) ||
                  course.description.toLowerCase().includes(normalizedSearch)
                ) {
                  return true;
                }
                return (
                  l.title.toLowerCase().includes(normalizedSearch) ||
                  l.summary.toLowerCase().includes(normalizedSearch) ||
                  (l.chapter || '').toLowerCase().includes(normalizedSearch)
                );
              })
              .sort((a, b) => a.order - b.order);

            const coursePassedCount = courseLessons.filter((l) => {
              const p = progressMap.get(l.id);
              return Boolean(p && p.bestScore >= 60);
            }).length;
            const coursePct =
              courseLessons.length > 0
                ? Math.round((coursePassedCount / courseLessons.length) * 100)
                : 0;
            const courseExercisesCount = courseLessons.reduce(
              (acc, l) => acc + exercises.filter((e) => e.lessonId === l.id && e.published).length,
              0,
            );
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

            const renderLessonRow = (lesson: Lesson) => {
              const prog = progressMap.get(lesson.id);
              const exCount = exercises.filter(
                (e) => e.lessonId === lesson.id && e.published,
              ).length;
              const isPassed = Boolean(prog && prog.bestScore >= 60);
              const isCompletedNoScore = Boolean(prog && prog.status === 'completed' && !isPassed);
              const isConsultedOnly = Boolean(prog && !isPassed && !isCompletedNoScore);

              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onSelectLesson(lesson)}
                  className="w-full py-4 min-h-[60px] flex items-center justify-between gap-4 text-left hover:bg-forest-50/70 dark:hover:bg-elevated-dark/70 px-3 -mx-3 rounded-xl transition-colors cursor-pointer group"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {isPassed || isCompletedNoScore ? (
                      <CheckCircle2
                        className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-label={isPassed ? 'Exercices réussis' : 'Leçon terminée'}
                      />
                    ) : isConsultedOnly ? (
                      <Eye
                        className="w-5 h-5 mt-0.5 shrink-0 text-iris-600 dark:text-iris-400"
                        aria-label="Leçon consultée"
                      />
                    ) : (
                      <BookOpen
                        className="w-5 h-5 mt-0.5 shrink-0 text-stone-300 dark:text-stone-600"
                        aria-label="Non commencée"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 group-hover:text-forest-600 dark:group-hover:text-emerald-400 truncate">
                        {lesson.title}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {lesson.chapter && (
                          <>
                            <span className="font-medium text-stone-600 dark:text-stone-300">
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
                        {exCount > 0 ? (
                          <span>
                            {exCount} {exCount > 1 ? 'questions' : 'question'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-terracotta-600 dark:text-terracotta-400 font-medium">
                            <AlertCircle className="w-3 h-3" />
                            Exercices à ajouter
                          </span>
                        )}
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
                    {isPassed && prog ? (
                      <span className="hidden sm:inline font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                        Réussi · {prog.bestScore}%
                      </span>
                    ) : isCompletedNoScore ? (
                      <span className="hidden sm:inline text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Terminée
                      </span>
                    ) : isConsultedOnly ? (
                      <span className="hidden sm:inline text-xs font-medium text-iris-600 dark:text-iris-400">
                        Consultée
                      </span>
                    ) : null}
                    <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-forest-600 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </button>
              );
            };

            return (
              <section
                key={course.id}
                className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl overflow-hidden"
              >
                <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-emerald-950/70 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-5">
                    <CategoryVisual
                      name={cat?.name || course.title}
                      className="w-full sm:w-36 aspect-[16/10] sm:aspect-[4/3] rounded-xl border border-stone-200/80 dark:border-emerald-950/70 shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-xs font-mono text-forest-600 dark:text-emerald-400">
                        {course.level} · {CEFR_LABELS[course.level].name} ·{' '}
                        {course.variant === 'BOTH' ? 'PT-PT / PT-BR' : course.variant}
                        {cat ? ` · ${cat.name}` : ''}
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                        {course.title}
                      </h2>
                      <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                        {parseCourseMeta(course).plainDescription}
                      </p>

                      {courseLessons.length > 0 && (
                        <div className="pt-2 flex flex-wrap items-center gap-4">
                          <div className="flex items-center gap-2.5 min-w-[160px] flex-1 max-w-xs">
                            <div className="flex-1 h-1.5 rounded-full bg-stone-200 dark:bg-elevated-dark overflow-hidden">
                              <div
                                className="h-full bg-forest-600 dark:bg-emerald-400 transition-all"
                                style={{ width: `${coursePct}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs tabular-nums text-stone-600 dark:text-stone-300 shrink-0">
                              {coursePassedCount}/{courseLessons.length}
                            </span>
                          </div>
                          {courseExercisesCount === 0 && (
                            <span className="text-xs text-terracotta-600 dark:text-terracotta-400 inline-flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              Sans exercices évalués
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {introVideo && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenIntroCourseIds((prev) => ({
                            ...prev,
                            [course.id]: !prev[course.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-xl border border-forest-200 dark:border-emerald-800 text-forest-600 dark:text-emerald-400 bg-forest-50 dark:bg-elevated-dark hover:bg-forest-100 dark:hover:bg-forest-900 whitespace-nowrap self-start cursor-pointer shrink-0"
                      >
                        <Video className="w-3.5 h-3.5" />
                        {introOpen ? 'Masquer la vidéo' : 'Présentation'}
                      </button>
                    )}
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
                  <div className="p-6 text-sm text-stone-500 dark:text-stone-400">
                    Les leçons de ce niveau ({course.level}) peuvent être ajoutées depuis l’espace Administration.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-200 dark:divide-emerald-950/70">
                    {courseModules.length > 0 ? (
                      <>
                        {courseModules.map((mod) => {
                          const modLessons = courseLessons.filter((l) => l.moduleId === mod.id);
                          if (modLessons.length === 0) return null;
                          return (
                            <div key={mod.id} className="p-5 sm:p-6 space-y-3">
                              <div>
                                <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                                  {mod.title}
                                </h3>
                                {mod.description && (
                                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                                    {mod.description}
                                  </p>
                                )}
                              </div>

                              <div className="divide-y divide-stone-100 dark:divide-emerald-950/50 border-t border-stone-100 dark:border-emerald-950/50">
                                {modLessons.map(renderLessonRow)}
                              </div>
                            </div>
                          );
                        })}
                        {(() => {
                          const modIds = new Set(courseModules.map((m) => m.id));
                          const orphanLessons = courseLessons.filter((l) => !modIds.has(l.moduleId));
                          if (orphanLessons.length === 0) return null;
                          return (
                            <div className="p-5 sm:p-6 space-y-3">
                              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                                Autres leçons du cours
                              </h3>
                              <div className="divide-y divide-stone-100 dark:divide-emerald-950/50 border-t border-stone-100 dark:border-emerald-950/50">
                                {orphanLessons.map(renderLessonRow)}
                              </div>
                            </div>
                          );
                        })()}
                      </>
                    ) : (
                      <div className="p-5 sm:p-6 divide-y divide-stone-100 dark:divide-emerald-950/50">
                        {courseLessons.map(renderLessonRow)}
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
