import { EXERCISE_TYPE_LABELS, type Exercise, type ExerciseType } from '../types';
import { normalizeAnswer } from './videoUtils';

export type LogicalExerciseType = ExerciseType | 'matching' | 'ordering';

export const LOGICAL_EXERCISE_TYPE_LABELS: Record<LogicalExerciseType, string> = {
  ...EXERCISE_TYPE_LABELS,
  matching: 'Association de paires',
  ordering: 'Remise en ordre',
};

export const MATCHING_MARKER = '[[DL_EX:MATCH]]';
export const ORDERING_MARKER = '[[DL_EX:ORDER]]';

export interface MatchingPair {
  left: string;
  right: string;
}

/**
 * Returns the logical exercise format, decoding `matching` and `ordering`
 * that are stored using Firestore-allowed base types (`qcm` / `fill_blank`)
 * so zero `firestore.rules` changes are required.
 */
export function getLogicalExerciseType(
  ex: Pick<Exercise, 'type' | 'sentenceWithGap'>,
): LogicalExerciseType {
  const marker = (ex.sentenceWithGap || '').trim();
  if (ex.type === 'qcm' && marker.startsWith(MATCHING_MARKER)) {
    return 'matching';
  }
  if (ex.type === 'fill_blank' && marker.startsWith(ORDERING_MARKER)) {
    return 'ordering';
  }
  return ex.type;
}

/**
 * Extracts optional subtitle/hint stored after the format marker.
 */
export function getLogicalExerciseHint(
  ex: Pick<Exercise, 'type' | 'sentenceWithGap'>,
): string {
  const raw = (ex.sentenceWithGap || '').trim();
  if (ex.type === 'qcm' && raw.startsWith(MATCHING_MARKER)) {
    return raw.slice(MATCHING_MARKER.length).trim();
  }
  if (ex.type === 'fill_blank' && raw.startsWith(ORDERING_MARKER)) {
    return raw.slice(ORDERING_MARKER.length).trim();
  }
  return raw;
}

export function encodeMatchingExercisePayload(
  pairs: MatchingPair[],
  hint = '',
): {
  type: 'qcm';
  sentenceWithGap: string;
  options: string[];
  correctAnswer: string;
} {
  const cleanPairs = pairs
    .map((p) => ({ left: p.left.trim(), right: p.right.trim() }))
    .filter((p) => p.left && p.right)
    .slice(0, 6);

  const options = cleanPairs.map((p) => `${p.left} => ${p.right}`);
  const correctAnswer = cleanPairs.map((p) => `${p.left}=>${p.right}`).join('||').slice(0, 400);
  const cleanHint = hint.trim().slice(0, 360);
  const sentenceWithGap = cleanHint ? `${MATCHING_MARKER} ${cleanHint}` : MATCHING_MARKER;

  return {
    type: 'qcm',
    sentenceWithGap,
    options,
    correctAnswer,
  };
}

export function parseMatchingPairs(
  ex: Pick<Exercise, 'options' | 'correctAnswer'>,
): MatchingPair[] {
  const pairs: MatchingPair[] = [];
  const rawList = Array.isArray(ex.options) && ex.options.length > 0 ? ex.options : [];
  for (const item of rawList) {
    const idx = item.indexOf('=>');
    if (idx === -1) continue;
    const left = item.slice(0, idx).trim();
    const right = item.slice(idx + 2).trim();
    if (left && right) pairs.push({ left, right });
  }
  if (pairs.length > 0) return pairs;

  const fallback = (ex.correctAnswer || '').split('||');
  for (const item of fallback) {
    const idx = item.indexOf('=>');
    if (idx === -1) continue;
    const left = item.slice(0, idx).trim();
    const right = item.slice(idx + 2).trim();
    if (left && right) pairs.push({ left, right });
  }
  return pairs;
}

export function encodeMatchingAnswer(mapping: Record<string, string>, orderedLefts: string[]): string {
  const parts: string[] = [];
  for (const left of orderedLefts) {
    const right = mapping[left];
    if (right) parts.push(`${left}=>${right}`);
  }
  return parts.join('||');
}

export function parseMatchingAnswer(raw: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!raw.trim()) return map;
  for (const part of raw.split('||')) {
    const idx = part.indexOf('=>');
    if (idx === -1) continue;
    const left = part.slice(0, idx).trim();
    const right = part.slice(idx + 2).trim();
    if (left && right) map[left] = right;
  }
  return map;
}

export function isMatchingAnswerCorrect(
  ex: Pick<Exercise, 'options' | 'correctAnswer'>,
  userRaw: string,
): boolean {
  const expected = parseMatchingPairs(ex);
  if (expected.length === 0) return false;
  const userMap = parseMatchingAnswer(userRaw);
  const normalizedUserMap = new Map<string, string>();
  for (const [k, v] of Object.entries(userMap)) {
    normalizedUserMap.set(normalizeAnswer(k), normalizeAnswer(v));
  }
  if (normalizedUserMap.size < expected.length) return false;
  return expected.every(
    (pair) => normalizedUserMap.get(normalizeAnswer(pair.left)) === normalizeAnswer(pair.right),
  );
}

export function encodeOrderingExercisePayload(
  segments: string[],
  hint = '',
): {
  type: 'fill_blank';
  sentenceWithGap: string;
  options: string[];
  correctAnswer: string;
} {
  const cleanSegments = segments.map((s) => s.trim()).filter(Boolean).slice(0, 6);
  const correctAnswer = cleanSegments.join(' ').slice(0, 400);
  const cleanHint = hint.trim().slice(0, 360);
  const sentenceWithGap = cleanHint ? `${ORDERING_MARKER} ${cleanHint}` : ORDERING_MARKER;

  return {
    type: 'fill_blank',
    sentenceWithGap,
    options: cleanSegments,
    correctAnswer,
  };
}

export function parseOrderingSegments(
  ex: Pick<Exercise, 'options' | 'correctAnswer'>,
): string[] {
  if (Array.isArray(ex.options) && ex.options.length > 0) {
    return ex.options.map((s) => s.trim()).filter(Boolean);
  }
  return (ex.correctAnswer || '')
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isOrderingAnswerCorrect(
  ex: Pick<Exercise, 'correctAnswer' | 'acceptedAnswers' | 'options'>,
  userRaw: string,
): boolean {
  const cleanUser = normalizeAnswer(userRaw);
  if (!cleanUser) return false;
  const pool = [ex.correctAnswer, ...(ex.acceptedAnswers || [])];
  return pool.some((candidate) => normalizeAnswer(candidate) === cleanUser);
}

export function formatMatchingCorrectDisplay(
  ex: Pick<Exercise, 'options' | 'correctAnswer'>,
): string {
  const pairs = parseMatchingPairs(ex);
  if (pairs.length === 0) return ex.correctAnswer;
  return pairs.map((p) => `${p.left} → ${p.right}`).join(' · ');
}

/**
 * Deterministic Fisher-Yates shuffle seeded from a string (e.g. exercise ID)
 * so learners get a consistent scrambled order that never equals the exact answer order
 * when there are at least 2 distinct items.
 */
export function deterministicShuffle(items: string[], seedKey: string): string[] {
  const arr = [...items];
  if (arr.length <= 1) return arr;

  let seed = 2166136261;
  for (let i = 0; i < seedKey.length; i += 1) {
    seed ^= seedKey.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const nextRand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) % 10000) / 10000;
  };

  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  // Avoid accidentally returning the exact original order
  if (arr.every((v, idx) => v === items[idx]) && arr.length >= 2) {
    const last = arr.pop()!;
    arr.unshift(last);
  }
  return arr;
}
