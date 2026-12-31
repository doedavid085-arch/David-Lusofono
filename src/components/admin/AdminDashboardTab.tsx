import React from 'react';
import {
  BookOpen,
  FileText,
  Headphones,
  Film,
  CheckSquare,
  Video,
  ArrowRight,
  Plus,
  FolderOpen,
  Info,
} from 'lucide-react';
import {
  STANDARD_COURSE_CATEGORIES,
  type Category,
  type Course,
  type Exercise,
  type Lesson,
  type LiveSession,
  type MediaAsset,
} from '../../types';
import { CategoryVisual } from '../CategoryVisual';

interface AdminDashboardTabProps {
  categories: Category[];
  courses: Course[];
  lessons: Lesson[];
  exercises: Exercise[];
  mediaAssets: MediaAsset[];
  liveSessions: LiveSession[];
  onNavigate: (tab: 'categories' | 'courses' | 'lessons' | 'exercises' | 'pdfs' | 'audio' | 'media' | 'live' | 'announcements' | 'learners') => void;
  onOpenCategory: (categoryIdOrName: string) => void;
}

export const AdminDashboardTab: React.FC<AdminDashboardTabProps> = ({
  categories,
  courses,
  lessons,
  exercises,
  mediaAssets,
  liveSessions,
  onNavigate,
  onOpenCategory,
}) => {
  const pdfCount = mediaAssets.filter((m) => m.kind === 'pdf' || m.kind === 'document').length;
  const audioCount = mediaAssets.filter((m) => m.kind === 'audio').length;
  const videoCount = mediaAssets.filter((m) => m.kind === 'video' || m.kind === 'external_link').length;
  const publishedCourses = courses.filter((c) => c.published).length;
  const draftCourses = courses.length - publishedCourses;
  const publishedLessons = lessons.filter((l) => l.published).length;
  const draftLessons = lessons.length - publishedLessons;

  const quickActions = [
    { label: 'Créer un cours', desc: 'Par niveau CECRL & catégorie', tab: 'courses' as const, icon: Plus, accent: 'bg-terracotta-500 text-white' },
    { label: 'Rédiger une leçon', desc: 'Écrit, vocal, PDF & vidéo', tab: 'lessons' as const, icon: BookOpen, accent: 'bg-forest-600 text-white' },
    { label: 'Ajouter un PDF', desc: 'Fiche ou support externe', tab: 'pdfs' as const, icon: FileText, accent: 'bg-iris-600 text-white' },
    { label: 'Explication vocale', desc: 'Enregistrer ou lier un audio', tab: 'audio' as const, icon: Headphones, accent: 'bg-forest-700 text-white' },
    { label: 'Série d’exercices', desc: '10 questions par leçon', tab: 'exercises' as const, icon: CheckSquare, accent: 'bg-terracotta-600 text-white' },
    { label: 'Cours en direct', desc: 'Programmer ou lancer un live', tab: 'live' as const, icon: Video, accent: 'bg-iris-600 text-white' },
  ];

  // Build unified list of the 10 standard categories (matched against DB categories)
  const categoryCards = STANDARD_COURSE_CATEGORIES.map((seed) => {
    const dbCat = categories.find(
      (c) => c.name.trim().toLowerCase() === seed.name.trim().toLowerCase(),
    );
    const catCourses = dbCat ? courses.filter((c) => c.categoryId === dbCat.id) : [];
    const catLessons = dbCat
      ? lessons.filter((l) => l.categoryId === dbCat.id || catCourses.some((c) => c.id === l.courseId))
      : [];
    return {
      key: dbCat?.id || seed.name,
      id: dbCat?.id,
      name: seed.name,
      description: dbCat?.description || seed.description,
      courseCount: catCourses.length,
      publishedCount: catCourses.filter((c) => c.published).length,
      lessonCount: catLessons.length,
      inDatabase: Boolean(dbCat),
    };
  });

  return (
    <div className="space-y-6">
      {/* Quick actions */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
          Actions rapides
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={() => onNavigate(action.tab)}
                className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 text-left flex items-center gap-3.5 hover:border-forest-500/60 dark:hover:border-emerald-700 transition-colors cursor-pointer group"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${action.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {action.label}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                    {action.desc}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-forest-600 dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5 shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Content breakdown */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Cours', value: courses.length, sub: `${publishedCourses} publiés · ${draftCourses} brouillon`, tab: 'courses' as const, icon: FolderOpen },
          { label: 'Leçons', value: lessons.length, sub: `${publishedLessons} publiées · ${draftLessons} brouillon`, tab: 'lessons' as const, icon: BookOpen },
          { label: 'Exercices', value: exercises.length, sub: 'Séries de 10 questions', tab: 'exercises' as const, icon: CheckSquare },
          { label: 'PDF / Docs', value: pdfCount, sub: 'Supports téléchargeables', tab: 'pdfs' as const, icon: FileText },
          { label: 'Audios', value: audioCount, sub: 'Explications vocales', tab: 'audio' as const, icon: Headphones },
          { label: 'Vidéos', value: videoCount, sub: `${liveSessions.length} directs`, tab: 'media' as const, icon: Film },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 text-left space-y-1.5 hover:border-forest-500/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
                <span className="text-[11px] font-medium">{item.label}</span>
                <Icon className="w-3.5 h-3.5" />
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {item.value}
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                {item.sub}
              </p>
            </button>
          );
        })}
      </section>

      {/* Honest storage note */}
      <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-950 dark:text-amber-100 leading-relaxed space-y-1">
          <p className="font-semibold">
            Mode 100 % gratuit actif (aucune carte bancaire · aucun forfait Blaze)
          </p>
          <p>
            Les textes, cours, leçons, exercices et métadonnées sont enregistrés directement dans Firestore. Pour les PDF et explications vocales accessibles à tous les apprenants sans frais, utilisez vos liens <strong>Google Drive</strong> (15 Go gratuits, partage « Tous les utilisateurs disposant du lien ») ou des liens HTTPS directs. L’enregistrement vocal direct et la vérification locale de PDF sont intégrés pour écouter et prévisualiser avant publication.
          </p>
        </div>
      </div>

      {/* All 10 standard categories overview */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
              Les 10 catégories pédagogiques
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Cliquez sur une catégorie pour gérer et ajouter directement ses cours.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            Ouvrir la gestion des catégories
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {categoryCards.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => onOpenCategory(cat.id || cat.name)}
              className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark overflow-hidden text-left hover:border-forest-500/60 dark:hover:border-emerald-700 transition-all cursor-pointer flex flex-col"
            >
              <CategoryVisual name={cat.name} className="aspect-[16/10] w-full shrink-0" />
              <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2">
                  {cat.name}
                </p>
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400">
                  <span>{cat.courseCount} cours</span>
                  <span>{cat.lessonCount} leç.</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
