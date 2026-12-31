import type { Lesson } from '../types';
import type { CustomPracticeActivity } from '../types/practice';
import { adminDeleteLesson, adminSaveLesson } from './dataService';

export const PRACTICE_MARKER = '[[DL_PRACTICE]]';
export const PRACTICE_COURSE_ID = 'practice-studio';
export const PRACTICE_MODULE_ID = 'practice-library';

export const PRACTICE_EXPLANATION_MAX = 11900;

export type PracticeLessonInput = Omit<
  Lesson,
  'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'
> & { id?: string };

export function isPracticeLessonDoc(lesson: Pick<Lesson, 'chapter' | 'courseId'>): boolean {
  return (
    (typeof lesson.chapter === 'string' && lesson.chapter.startsWith(PRACTICE_MARKER)) ||
    lesson.courseId === PRACTICE_COURSE_ID
  );
}

export function slugifyPracticeId(raw: string): string {
  return (
    raw
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || `act-${Date.now()}`
  );
}

export function serializePracticeToLessonInput(
  activity: CustomPracticeActivity,
): PracticeLessonInput {
  const safeId = activity.id || slugifyPracticeId(activity.title);
  const payload = JSON.stringify({
    id: safeId,
    k: activity.kind,
    w: activity.workshop,
    l: activity.level,
    t: activity.title.trim().slice(0, 130),
    s: activity.summary.trim().slice(0, 450),
    st: activity.status,
    pf: activity.promptFr.trim(),
    pp: activity.promptPt?.trim() || undefined,
    pb: activity.promptPtBr?.trim() || undefined,
    op: activity.options?.map((o) => o.trim()).filter(Boolean),
    ca: activity.correctAnswer?.trim() || undefined,
    ex: activity.explanationFr.trim(),
    na: activity.naturalAlternativePt?.trim() || undefined,
    nb: activity.naturalAlternativePtBr?.trim() || undefined,
  });

  if (payload.length > PRACTICE_EXPLANATION_MAX) {
    throw new Error(
      `Contenu trop volumineux (${payload.length} car., limite ${PRACTICE_EXPLANATION_MAX}). Raccourcissez le texte ou l’explication.`,
    );
  }

  return {
    id: activity.firestoreId,
    courseId: PRACTICE_COURSE_ID,
    moduleId: PRACTICE_MODULE_ID,
    chapter: PRACTICE_MARKER,
    title: activity.title.trim().slice(0, 140),
    level: activity.level,
    variant: 'BOTH',
    summary: (activity.summary.trim() || activity.promptFr.trim()).slice(0, 500),
    explanation: payload,
    grammarRules: `activity:${safeId}|${activity.workshop}|${activity.kind}`,
    examples: [],
    vocabulary: [],
    videoUrl: '',
    durationMinutes: 5,
    order: 500,
    published: activity.status === 'published',
    attachments: [],
  };
}

export function parsePracticeFromLessonDoc(lesson: Lesson): CustomPracticeActivity | null {
  if (!isPracticeLessonDoc(lesson)) return null;
  try {
    const raw = JSON.parse(lesson.explanation) as {
      id?: string;
      k?: CustomPracticeActivity['kind'];
      w?: CustomPracticeActivity['workshop'];
      l?: CustomPracticeActivity['level'];
      t?: string;
      s?: string;
      st?: CustomPracticeActivity['status'];
      pf?: string;
      pp?: string;
      pb?: string;
      op?: string[];
      ca?: string;
      ex?: string;
      na?: string;
      nb?: string;
    };
    if (!raw.id || !raw.t || !raw.pf || !raw.k || !raw.w) return null;
    return {
      id: raw.id,
      firestoreId: lesson.id,
      kind: raw.k,
      workshop: raw.w,
      level: raw.l || lesson.level || 'A1',
      title: raw.t,
      summary: raw.s || lesson.summary || '',
      status: raw.st || (lesson.published ? 'published' : 'draft'),
      promptFr: raw.pf,
      promptPt: raw.pp,
      promptPtBr: raw.pb,
      options: Array.isArray(raw.op) ? raw.op : [],
      correctAnswer: raw.ca,
      explanationFr: raw.ex || '',
      naturalAlternativePt: raw.na,
      naturalAlternativePtBr: raw.nb,
      createdAt: typeof lesson.createdAt === 'string' ? lesson.createdAt : undefined,
      updatedAt: typeof lesson.updatedAt === 'string' ? lesson.updatedAt : undefined,
      createdBy: lesson.createdBy,
    };
  } catch {
    return null;
  }
}

export function getCustomPracticeActivities(
  lessons: Lesson[],
  includeDrafts = false,
): CustomPracticeActivity[] {
  const list: CustomPracticeActivity[] = [];
  for (const lesson of lessons) {
    const parsed = parsePracticeFromLessonDoc(lesson);
    if (!parsed) continue;
    if (!includeDrafts && parsed.status !== 'published') continue;
    list.push(parsed);
  }
  return list;
}

export async function adminSavePracticeActivity(
  adminUid: string,
  activity: CustomPracticeActivity,
): Promise<string> {
  const input = serializePracticeToLessonInput(activity);
  return adminSaveLesson(adminUid, input);
}

export async function adminDeletePracticeActivity(firestoreId: string): Promise<void> {
  await adminDeleteLesson(firestoreId);
}
