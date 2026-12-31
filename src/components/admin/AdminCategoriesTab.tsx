import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Search,
  Edit3,
  Eye,
  EyeOff,
  Trash2,
  FolderPlus,
  MonitorPlay,
  Loader2,
  BookOpen,
} from 'lucide-react';
import {
  CEFR_LEVELS,
  STANDARD_COURSE_CATEGORIES,
  type Category,
  type CEFRLevel,
  type Course,
  type Lesson,
} from '../../types';
import {
  adminDeleteCategory,
  adminDeleteCourse,
  adminEnsureStandardCategories,
  adminSaveCategory,
  adminSaveCourse,
} from '../../lib/dataService';
import { parseCourseMeta } from '../../lib/courseStudio';
import { CategoryVisual } from '../CategoryVisual';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminCategoriesTabProps {
  adminUid: string;
  categories: Category[];
  courses: Course[];
  lessons: Lesson[];
  hasDatabaseContent: boolean;
  initialCategoryKey?: string | null;
  onRefresh: () => Promise<void>;
  onCreateCourseInCategory: (categoryId: string) => void;
  onEditCourse: (course: Course) => void;
  onPreviewCourse: (course: Course) => void;
  onOpenLessonsForCourse: (courseId: string) => void;
  notify: (type: 'ok' | 'err', text: string) => void;
}

interface UnifiedCategory {
  key: string;
  dbId?: string;
  name: string;
  description: string;
  order: number;
  isStandard: boolean;
  inDatabase: boolean;
  courseCount: number;
  publishedCount: number;
  draftCount: number;
  lessonCount: number;
}

export const AdminCategoriesTab: React.FC<AdminCategoriesTabProps> = ({
  adminUid,
  categories,
  courses,
  lessons,
  hasDatabaseContent,
  initialCategoryKey,
  onRefresh,
  onCreateCourseInCategory,
  onEditCourse,
  onPreviewCourse,
  onOpenLessonsForCourse,
  notify,
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(initialCategoryKey || null);
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<CEFRLevel | 'ALL'>('ALL');
  const [busy, setBusy] = useState(false);

  // Create custom category form state
  const [showNewCat, setShowNewCat] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const [confirmTarget, setConfirmTarget] = useState<
    | { kind: 'category'; item: Category }
    | { kind: 'course'; item: Course }
    | null
  >(null);

  const unifiedCategories: UnifiedCategory[] = useMemo(() => {
    const matchedIds = new Set<string>();
    const list: UnifiedCategory[] = STANDARD_COURSE_CATEGORIES.map((seed) => {
      const dbCat = categories.find(
        (c) => c.name.trim().toLowerCase() === seed.name.trim().toLowerCase(),
      );
      if (dbCat) matchedIds.add(dbCat.id);
      const catCourses = dbCat ? courses.filter((c) => c.categoryId === dbCat.id) : [];
      const publishedCount = catCourses.filter((c) => c.published).length;
      const catLessons = dbCat
        ? lessons.filter((l) => l.categoryId === dbCat.id || catCourses.some((c) => c.id === l.courseId))
        : [];
      return {
        key: dbCat?.id || seed.name,
        dbId: dbCat?.id,
        name: seed.name,
        description: dbCat?.description || seed.description,
        order: seed.order,
        isStandard: true,
        inDatabase: Boolean(dbCat),
        courseCount: catCourses.length,
        publishedCount,
        draftCount: catCourses.length - publishedCount,
        lessonCount: catLessons.length,
      };
    });

    // Include any extra custom categories created by the teacher
    const extras = categories
      .filter((c) => !matchedIds.has(c.id))
      .map((dbCat) => {
        const catCourses = courses.filter((c) => c.categoryId === dbCat.id);
        const publishedCount = catCourses.filter((c) => c.published).length;
        const catLessons = lessons.filter(
          (l) => l.categoryId === dbCat.id || catCourses.some((c) => c.id === l.courseId),
        );
        return {
          key: dbCat.id,
          dbId: dbCat.id,
          name: dbCat.name,
          description: dbCat.description || 'Catégorie personnalisée.',
          order: 100 + dbCat.order,
          isStandard: false,
          inDatabase: true,
          courseCount: catCourses.length,
          publishedCount,
          draftCount: catCourses.length - publishedCount,
          lessonCount: catLessons.length,
        };
      });

    return [...list, ...extras];
  }, [categories, courses, lessons]);

  const activeCategory = useMemo(() => {
    if (!selectedKey) return null;
    const norm = selectedKey.trim().toLowerCase();
    return (
      unifiedCategories.find(
        (c) =>
          c.key === selectedKey ||
          c.dbId === selectedKey ||
          c.name.trim().toLowerCase() === norm,
      ) || null
    );
  }, [selectedKey, unifiedCategories]);

  const categoryCourses = useMemo(() => {
    if (!activeCategory || !activeCategory.dbId) return [];
    const q = search.trim().toLowerCase();
    return courses
      .filter((c) => c.categoryId === activeCategory.dbId)
      .filter((c) => levelFilter === 'ALL' || c.level === levelFilter)
      .filter((c) => {
        if (!q) return true;
        const meta = parseCourseMeta(c);
        return (
          c.title.toLowerCase().includes(q) ||
          meta.plainDescription.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.order - b.order);
  }, [activeCategory, courses, levelFilter, search]);

  const ensureCategoryAndAddCourse = async (cat: UnifiedCategory) => {
    if (cat.dbId) {
      onCreateCourseInCategory(cat.dbId);
      return;
    }
    setBusy(true);
    try {
      const createdId = await adminSaveCategory({
        name: cat.name,
        description: cat.description,
        order: cat.order,
      });
      await onRefresh();
      notify('ok', `Catégorie « ${cat.name} » activée dans Firestore.`);
      onCreateCourseInCategory(createdId);
    } catch {
      notify('err', 'Impossible d’activer cette catégorie dans Firestore.');
    } finally {
      setBusy(false);
    }
  };

  const handleInitAllStandard = async () => {
    setBusy(true);
    try {
      const added = await adminEnsureStandardCategories(categories, STANDARD_COURSE_CATEGORIES);
      await onRefresh();
      notify(
        'ok',
        added > 0
          ? `${added} catégorie(s) standard enregistrée(s) dans Firestore.`
          : 'Les 10 catégories recommandées sont déjà enregistrées.',
      );
    } catch {
      notify('err', 'Impossible d’initialiser les 10 catégories.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCustomCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setBusy(true);
    try {
      const id = await adminSaveCategory({
        name: catName.trim(),
        description: catDesc.trim(),
        order: categories.length + 1,
      });
      await onRefresh();
      setCatName('');
      setCatDesc('');
      setShowNewCat(false);
      setSelectedKey(id);
      notify('ok', 'Catégorie créée.');
    } catch {
      notify('err', 'Impossible de créer cette catégorie.');
    } finally {
      setBusy(false);
    }
  };

  const missingStandardCount = unifiedCategories.filter((c) => c.isStandard && !c.inDatabase).length;

  // Dedicated management view for ONE selected category
  if (activeCategory) {
    const dbEntity = activeCategory.dbId
      ? categories.find((c) => c.id === activeCategory.dbId)
      : undefined;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedKey(null);
              setSearch('');
              setLevelFilter('ALL');
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 dark:text-stone-400 hover:text-forest-600 dark:hover:text-emerald-400 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Toutes les catégories
          </button>

          {!activeCategory.isStandard && dbEntity && (
            <button
              type="button"
              onClick={() => setConfirmTarget({ kind: 'category', item: dbEntity })}
              className="inline-flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Supprimer la catégorie
            </button>
          )}
        </div>

        {/* Category hero card */}
        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-4 lg:col-span-3">
              <CategoryVisual name={activeCategory.name} className="h-full min-h-[140px] w-full" />
            </div>
            <div className="md:col-span-8 lg:col-span-9 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-iris-600 dark:text-iris-400">
                  Gestion dédiée · {activeCategory.inDatabase ? 'Active dans Firestore' : 'Catégorie type (prête à être activée)'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50">
                  {activeCategory.name}
                </h2>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {activeCategory.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-stone-200 dark:border-emerald-950/70">
                <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                  <span className="text-stone-700 dark:text-stone-200">
                    <strong>{activeCategory.courseCount}</strong> cours
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    <strong>{activeCategory.publishedCount}</strong> publié{activeCategory.publishedCount > 1 ? 's' : ''}
                  </span>
                  <span className="text-amber-700 dark:text-amber-300">
                    <strong>{activeCategory.draftCount}</strong> brouillon{activeCategory.draftCount > 1 ? 's' : ''}
                  </span>
                  <span className="text-stone-500 dark:text-stone-400">
                    <strong>{activeCategory.lessonCount}</strong> leçon{activeCategory.lessonCount > 1 ? 's' : ''}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void ensureCategoryAndAddCourse(activeCategory)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Ajouter un cours
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Search + CEFR level filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Rechercher un cours dans ${activeCategory.name}…`}
              className="w-full pl-9 pr-3 py-2 text-sm bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-xl"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', ...CEFR_LEVELS] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors cursor-pointer ${
                  levelFilter === lvl
                    ? 'border-forest-600 bg-forest-600 text-white'
                    : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-600 dark:text-stone-300 hover:border-forest-400'
                }`}
              >
                {lvl === 'ALL' ? 'Tous' : lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Courses inside this category */}
        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark divide-y divide-stone-200 dark:divide-emerald-950/70">
          {categoryCourses.length === 0 ? (
            <div className="p-8 sm:p-10 text-center space-y-3">
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {activeCategory.courseCount === 0
                  ? `Aucun cours dans « ${activeCategory.name} » pour le moment.`
                  : 'Aucun cours ne correspond à votre recherche ou au niveau sélectionné.'}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void ensureCategoryAndAddCourse(activeCategory)}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Créer le premier cours ici
              </button>
            </div>
          ) : (
            categoryCourses.map((course) => {
              const meta = parseCourseMeta(course);
              const lessonCount = lessons.filter((l) => l.courseId === course.id).length;
              return (
                <div
                  key={course.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-forest-700 dark:text-emerald-400">
                        {course.level}
                      </span>
                      <span className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                        {course.title}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                          course.published
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {course.published ? 'Publié' : 'Brouillon'}
                      </span>
                    </div>
                    {meta.plainDescription && (
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1">
                        {meta.plainDescription}
                      </p>
                    )}
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 font-mono">
                      {course.variant} · {lessonCount} leçon{lessonCount > 1 ? 's' : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenLessonsForCourse(course.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-emerald-900/60 text-stone-700 dark:text-stone-200 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Leçons
                    </button>
                    <button
                      type="button"
                      title="Prévisualiser comme un apprenant"
                      onClick={() => onPreviewCourse(course)}
                      className="p-2 text-stone-500 hover:text-iris-600 dark:hover:text-iris-400 cursor-pointer"
                    >
                      <MonitorPlay className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title={course.published ? 'Dépublier' : 'Publier'}
                      disabled={!hasDatabaseContent || busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await adminSaveCourse(adminUid, {
                            ...course,
                            id: course.id,
                            published: !course.published,
                          });
                          await onRefresh();
                          notify('ok', !course.published ? 'Cours publié.' : 'Cours passé en brouillon.');
                        } catch {
                          notify('err', 'Impossible de changer le statut du cours.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="p-2 text-stone-500 hover:text-forest-600 disabled:opacity-40 cursor-pointer"
                    >
                      {course.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      title="Modifier"
                      onClick={() => onEditCourse(course)}
                      className="p-2 text-stone-500 hover:text-forest-600 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Supprimer"
                      disabled={!hasDatabaseContent}
                      onClick={() => setConfirmTarget({ kind: 'course', item: course })}
                      className="p-2 text-stone-500 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <ConfirmDialog
          open={Boolean(confirmTarget)}
          title={
            confirmTarget?.kind === 'category'
              ? 'Supprimer cette catégorie ?'
              : 'Supprimer ce cours ?'
          }
          description={
            confirmTarget?.kind === 'category'
              ? `La catégorie « ${confirmTarget.item.name} » sera supprimée de Firestore. Les cours existants ne sont pas supprimés.`
              : confirmTarget?.kind === 'course'
                ? `Le cours « ${confirmTarget.item.title} » sera définitivement supprimé de Firestore.`
                : ''
          }
          busy={busy}
          onConfirm={async () => {
            if (!confirmTarget) return;
            setBusy(true);
            try {
              if (confirmTarget.kind === 'category') {
                await adminDeleteCategory(confirmTarget.item.id);
                setSelectedKey(null);
                notify('ok', 'Catégorie supprimée.');
              } else {
                await adminDeleteCourse(confirmTarget.item.id);
                notify('ok', 'Cours supprimé.');
              }
              await onRefresh();
              setConfirmTarget(null);
            } catch {
              notify('err', 'La suppression a échoué.');
            } finally {
              setBusy(false);
            }
          }}
          onCancel={() => setConfirmTarget(null)}
        />
      </div>
    );
  }

  // Overview grid of all 10 standard categories + custom categories
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
            Les 10 catégories pédagogiques
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-0.5">
            Ouvrez une catégorie pour voir ses cours réels, filtrer par niveau A1–C2 et ajouter un nouveau cours directement dedans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {missingStandardCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleInitAllStandard()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-forest-700 dark:text-emerald-300 border border-forest-300 dark:border-emerald-800 bg-forest-50 dark:bg-elevated-dark rounded-xl cursor-pointer disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderPlus className="w-3.5 h-3.5" />}
              Activer les {missingStandardCount} manquantes
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNewCat((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Catégorie personnalisée
          </button>
        </div>
      </div>

      {showNewCat && (
        <form
          onSubmit={handleCreateCustomCategory}
          className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-4 space-y-1">
            <label className="text-xs font-medium text-stone-500">Nom de la catégorie</label>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Ex. Portugais du voyage"
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
          </div>
          <div className="md:col-span-5 space-y-1">
            <label className="text-xs font-medium text-stone-500">Description</label>
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Brève description pédagogique"
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
          </div>
          <div className="md:col-span-3 flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 px-4 py-2 text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-lg cursor-pointer"
            >
              Créer
            </button>
            <button
              type="button"
              onClick={() => setShowNewCat(false)}
              className="px-3 py-2 text-xs text-stone-500 hover:underline cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {unifiedCategories.map((cat) => (
          <div
            key={cat.key}
            className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark overflow-hidden flex flex-col hover:border-forest-500/60 dark:hover:border-emerald-700 transition-all"
          >
            <button
              type="button"
              onClick={() => setSelectedKey(cat.key)}
              className="text-left flex-1 flex flex-col cursor-pointer"
            >
              <CategoryVisual name={cat.name} className="aspect-[16/10] w-full shrink-0" />
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50 leading-snug">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2">
                    {cat.description}
                  </p>
                </div>

                <div className="mt-auto pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums border-t border-stone-200/80 dark:border-emerald-950/60">
                  <span className="text-stone-800 dark:text-stone-200 font-semibold">
                    {cat.courseCount} cours
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {cat.publishedCount} pub.
                  </span>
                  {cat.draftCount > 0 && (
                    <span className="text-amber-700 dark:text-amber-300">
                      {cat.draftCount} br.
                    </span>
                  )}
                </div>
              </div>
            </button>

            <div className="px-4 pb-4 flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void ensureCategoryAndAddCourse(cat)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter un cours
              </button>
              <button
                type="button"
                onClick={() => setSelectedKey(cat.key)}
                className="px-2.5 py-2 text-xs font-medium text-forest-700 dark:text-emerald-300 border border-stone-200 dark:border-emerald-900/60 rounded-lg hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
              >
                Gérer
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
