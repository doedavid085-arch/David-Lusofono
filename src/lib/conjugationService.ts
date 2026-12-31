import { BUILTIN_VERB_CATALOG } from '../data/conjugationCatalog';
import type { Lesson } from '../types';
import type { VerbEntry } from '../types/conjugation';
import {
  isVerbLessonDoc,
  parseVerbFromLessonDoc,
  serializeVerbToLessonInput,
} from './conjugationEngine';
import { adminDeleteLesson, adminSaveLesson } from './dataService';

export { isVerbLessonDoc, buildVerbLessonSnippet } from './conjugationEngine';

/**
 * Merges the verified built-in catalog with any admin-saved verb entries from Firestore `/lessons`.
 * - Firestore entries override built-ins with the same slug `id` (keeping `firestoreId` for updates).
 * - Non-admin learners only ever receive `reviewStatus === 'published'` entries.
 */
export function mergeVerbCatalog(
  lessons: Lesson[],
  includeUnpublished = false,
): VerbEntry[] {
  const map = new Map<string, VerbEntry>();
  for (const verb of BUILTIN_VERB_CATALOG) {
    map.set(verb.id, verb);
  }

  for (const lesson of lessons) {
    if (!isVerbLessonDoc(lesson)) continue;
    const parsed = parseVerbFromLessonDoc(lesson);
    if (!parsed) continue;
    map.set(parsed.id, parsed);
  }

  const merged = Array.from(map.values()).sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100) || a.infinitive.localeCompare(b.infinitive, 'pt'),
  );

  if (includeUnpublished) return merged;
  return merged.filter((v) => v.reviewStatus === 'published');
}

export async function adminSaveVerb(
  adminUid: string,
  verb: VerbEntry,
): Promise<string> {
  const payload = serializeVerbToLessonInput(verb);
  return adminSaveLesson(adminUid, payload);
}

export async function adminDeleteVerb(firestoreId: string): Promise<void> {
  if (!firestoreId) {
    throw new Error('Impossible de supprimer une fiche intégrée : seules les fiches enregistrées peuvent être supprimées.');
  }
  await adminDeleteLesson(firestoreId);
}
