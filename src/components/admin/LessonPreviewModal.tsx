import React, { useState } from 'react';
import {
  X,
  Monitor,
  Smartphone,
  Sun,
  Moon,
  Clock,
  CheckSquare,
  FileText,
  BookOpen,
} from 'lucide-react';
import type { AttachmentItem, Course, Exercise, Lesson } from '../../types';
import {
  parseCourseMeta,
  parseLessonStructuredContent,
  splitLessonAttachments,
  TEACHING_MODE_META,
} from '../../lib/courseStudio';
import { getLogicalExerciseType, LOGICAL_EXERCISE_TYPE_LABELS } from '../../lib/exerciseFormats';
import { isPdfUrl } from '../../lib/videoUtils';
import { LessonStructuredContentView, RichTextBlock } from '../RichContentRenderer';
import { TeacherVoicePlayer } from '../TeacherVoicePlayer';
import { PdfPreview, VideoPlayer } from '../VideoPlayer';

interface LessonPreviewModalProps {
  open: boolean;
  onClose: () => void;
  course?: Course | null;
  courseCategoryName?: string;
  lesson?: Lesson | null;
  linkedExercises?: Exercise[];
  courseLessonsCount?: number;
}

/**
 * Pure read-only "Preview as learner" modal with Desktop/Mobile and Light/Dark toggles.
 * Never mutates Firestore and never publishes content automatically.
 */
export const LessonPreviewModal: React.FC<LessonPreviewModalProps> = ({
  open,
  onClose,
  course,
  courseCategoryName,
  lesson,
  linkedExercises = [],
  courseLessonsCount = 0,
}) => {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('light');
  const [openPdfUrl, setOpenPdfUrl] = useState<string | null>(null);

  if (!open || (!course && !lesson)) return null;

  const isDark = previewTheme === 'dark';

  const renderAttachments = (attachments?: AttachmentItem[]) => {
    const { teacherVoices, documents } = splitLessonAttachments(attachments);
    return (
      <>
        {teacherVoices.length > 0 && (
          <div className="space-y-2.5">
            {teacherVoices.map((v, i) => (
              <TeacherVoicePlayer key={`${v.url}-${i}`} voice={v} />
            ))}
          </div>
        )}
        {documents.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4">
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
              Supports et documents PDF joints
            </p>
            <div className="flex flex-wrap gap-2">
              {documents.map((doc, idx) => {
                const isPdf = doc.kind === 'pdf' || isPdfUrl(doc.url);
                return isPdf ? (
                  <button
                    key={`${doc.url}-${idx}`}
                    type="button"
                    onClick={() => setOpenPdfUrl((p) => (p === doc.url ? null : doc.url))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-iris-200 dark:border-iris-400/30 bg-iris-50 dark:bg-iris-600/15 text-iris-700 dark:text-iris-300 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {openPdfUrl === doc.url ? `Masquer ${doc.title}` : `Voir PDF : ${doc.title}`}
                  </button>
                ) : (
                  <a
                    key={`${doc.url}-${idx}`}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-emerald-900 text-forest-700 dark:text-emerald-400 hover:underline"
                  >
                    {doc.title}
                  </a>
                );
              })}
            </div>
            {openPdfUrl && (
              <PdfPreview
                url={openPdfUrl}
                title={documents.find((d) => d.url === openPdfUrl)?.title || 'Support PDF'}
              />
            )}
          </div>
        )}
      </>
    );
  };

  const renderLessonContent = (target: Lesson) => {
    const parsed = parseLessonStructuredContent(target.explanation);
    const modeMeta = TEACHING_MODE_META[parsed.teachingMode];
    const { teacherVoices } = splitLessonAttachments(target.attachments);

    return (
      <div className="space-y-5">
        <header className="space-y-2 pb-4 border-b border-stone-200 dark:border-emerald-950/70">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-stone-500 dark:text-stone-400">
            <span className="font-semibold text-forest-700 dark:text-emerald-400">
              {target.level}
            </span>
            {target.chapter && <span>· {target.chapter}</span>}
            <span>· {target.variant}</span>
            <span className="inline-flex items-center gap-1">
              · <Clock className="w-3 h-3" /> {target.durationMinutes} min
            </span>
            <span className="px-2 py-0.5 rounded-md bg-iris-50 dark:bg-iris-600/20 text-iris-700 dark:text-iris-300 font-sans">
              {modeMeta.shortLabel}
            </span>
            {!target.published && (
              <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-sans">
                Brouillon (aperçu non publié)
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50">
            {target.title || 'Leçon sans titre'}
          </h2>
          {target.summary && (
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {target.summary}
            </p>
          )}
        </header>

        {target.illustrationUrl && (
          <img
            src={target.illustrationUrl}
            alt={target.title}
            referrerPolicy="no-referrer"
            className="w-full max-h-64 object-cover rounded-2xl border border-stone-200 dark:border-emerald-950/70"
          />
        )}

        {target.videoUrl && (
          <VideoPlayer url={target.videoUrl} title={target.title} thumbnailUrl={target.illustrationUrl} />
        )}

        {renderAttachments(target.attachments)}

        {parsed.teachingMode === 'voice' && teacherVoices.length === 0 && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
            Mode vocal sélectionné : aucun lien audio HTTPS / Google Drive n’est encore rattaché à cette leçon.
          </div>
        )}

        <LessonStructuredContentView explanation={target.explanation} />

        {target.grammarRules && (
          <div className="rounded-2xl border border-iris-200 dark:border-iris-400/20 bg-iris-50/50 dark:bg-surface-dark p-4 sm:p-5 space-y-2">
            <p className="text-xs font-semibold text-iris-700 dark:text-iris-300">
              Règles grammaticales
            </p>
            <RichTextBlock content={target.grammarRules} />
          </div>
        )}

        {target.vocabulary.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
              Vocabulaire ({target.vocabulary.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {target.vocabulary.map((v, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-xs"
                >
                  <p className="font-semibold text-stone-900 dark:text-stone-50">{v.term}</p>
                  <p className="text-forest-700 dark:text-emerald-400">{v.translation}</p>
                  {v.example && <p className="text-stone-500 italic mt-1">{v.example}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {target.examples.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
              Exemples ({target.examples.length})
            </p>
            <div className="space-y-2">
              {target.examples.map((ex, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-xs"
                >
                  <p className="font-semibold text-stone-900 dark:text-stone-50">{ex.pt}</p>
                  <p className="text-stone-600 dark:text-stone-300">{ex.fr}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {linkedExercises.length > 0 && (
          <div className="rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 space-y-2.5">
            <p className="text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-terracotta-500" />
              Exercices associés ({linkedExercises.length} question{linkedExercises.length > 1 ? 's' : ''})
            </p>
            <ul className="space-y-1.5 text-xs text-stone-600 dark:text-stone-300">
              {linkedExercises.map((ex, i) => (
                <li key={ex.id} className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-forest-700 dark:text-emerald-400">
                    {i + 1}.
                  </span>
                  <span className="flex-1">
                    {ex.prompt}{' '}
                    <span className="text-stone-400">
                      ({LOGICAL_EXERCISE_TYPE_LABELS[getLogicalExerciseType(ex)]})
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const renderCourseContent = (target: Course) => {
    const meta = parseCourseMeta(target);
    return (
      <div className="space-y-5">
        <header className="space-y-2.5 pb-4 border-b border-stone-200 dark:border-emerald-950/70">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-stone-500 dark:text-stone-400">
            <span className="font-semibold text-forest-700 dark:text-emerald-400">
              {target.level}
            </span>
            <span>· {target.variant}</span>
            {courseCategoryName && <span>· {courseCategoryName}</span>}
            {!target.published && (
              <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-sans">
                Brouillon
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50">
            {target.title || 'Cours sans titre'}
          </h2>
          {meta.plainDescription && (
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {meta.plainDescription}
            </p>
          )}
        </header>

        {meta.illustrationUrl && (
          <img
            src={meta.illustrationUrl}
            alt={target.title}
            referrerPolicy="no-referrer"
            className="w-full max-h-60 object-cover rounded-2xl border border-stone-200 dark:border-emerald-950/70"
          />
        )}

        {meta.objectives && (
          <div className="rounded-2xl border border-forest-200 dark:border-emerald-900/70 bg-forest-50/60 dark:bg-elevated-dark p-4 space-y-1.5">
            <p className="text-xs font-semibold text-forest-700 dark:text-emerald-300">
              Objectifs pédagogiques
            </p>
            <p className="text-sm text-stone-700 dark:text-stone-200">{meta.objectives}</p>
          </div>
        )}

        <div className="rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 flex items-center gap-3 text-xs text-stone-600 dark:text-stone-300">
          <BookOpen className="w-4 h-4 text-forest-600 dark:text-emerald-400 shrink-0" />
          <span>
            Langue principale : <strong>{meta.primaryLanguage}</strong> · {courseLessonsCount} leçon{courseLessonsCount > 1 ? 's' : ''} associée{courseLessonsCount > 1 ? 's' : ''}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Prévisualiser comme un apprenant"
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark overflow-hidden shadow-2xl">
        {/* Toolbar */}
        <div className="px-4 sm:px-5 py-3 border-b border-stone-200 dark:border-emerald-950/70 flex flex-wrap items-center justify-between gap-3 bg-canvas-light dark:bg-canvas-dark shrink-0">
          <div>
            <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">
              Prévisualisation apprenant (lecture seule)
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Aucune modification ni publication automatique n’est effectuée.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-stone-200 dark:border-emerald-900/70 p-0.5 bg-surface-light dark:bg-surface-dark">
              <button
                type="button"
                onClick={() => setDevice('desktop')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  device === 'desktop'
                    ? 'bg-forest-600 text-white'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Ordinateur
              </button>
              <button
                type="button"
                onClick={() => setDevice('mobile')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  device === 'mobile'
                    ? 'bg-forest-600 text-white'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Téléphone
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-stone-200 dark:border-emerald-900/70 p-0.5 bg-surface-light dark:bg-surface-dark">
              <button
                type="button"
                onClick={() => setPreviewTheme('light')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  !isDark ? 'bg-terracotta-500 text-white' : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Clair
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme('dark')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  isDark ? 'bg-terracotta-500 text-white' : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Sombre
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la prévisualisation"
              className="p-2 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview canvas */}
        <div className="flex-1 overflow-y-auto bg-stone-200/70 dark:bg-stone-950 p-4 sm:p-6 flex justify-center">
          <div
            className={`${isDark ? 'dark' : ''} transition-all duration-200 ${
              device === 'mobile' ? 'w-[375px] max-w-full' : 'w-full max-w-3xl'
            }`}
          >
            <div
              className={`rounded-2xl border p-5 sm:p-7 shadow-lg ${
                isDark
                  ? 'bg-[#0c1a15] border-emerald-950/70 text-stone-100'
                  : 'bg-[#f8f6f0] border-stone-200 text-stone-900'
              }`}
            >
              {lesson ? renderLessonContent(lesson) : course ? renderCourseContent(course) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
