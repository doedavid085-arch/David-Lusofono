import type {
  PracticeAttemptRecord,
  PracticeProgressStore,
  PracticeSkillKey,
} from '../types/practice';

const EMPTY_STORE: PracticeProgressStore = {
  attempts: [],
  completedSituations: [],
  completedWritingIds: [],
  completedSpeakingIds: [],
  updatedAt: '',
};

function storageKey(uid?: string | null): string {
  return `dl_practice_progress_v1_${uid && uid.trim() ? uid.trim() : 'guest'}`;
}

export const PRACTICE_SKILL_LABELS: Record<PracticeSkillKey, string> = {
  conjugation: 'Conjugaison',
  grammar: 'Grammaire',
  vocabulary: 'Vocabulaire',
  listening: 'Compréhension orale',
  reading: 'Compréhension écrite',
  writing: 'Expression écrite',
  speaking: 'Expression orale',
  translation: 'Traduction',
};

export function loadPracticeProgress(uid?: string | null): PracticeProgressStore {
  if (typeof window === 'undefined') return { ...EMPTY_STORE };
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<PracticeProgressStore>;
    return {
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      completedSituations: Array.isArray(parsed.completedSituations) ? parsed.completedSituations : [],
      completedWritingIds: Array.isArray(parsed.completedWritingIds) ? parsed.completedWritingIds : [],
      completedSpeakingIds: Array.isArray(parsed.completedSpeakingIds) ? parsed.completedSpeakingIds : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function savePracticeProgress(uid: string | null | undefined, store: PracticeProgressStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      storageKey(uid),
      JSON.stringify({
        ...store,
        updatedAt: new Date().toISOString(),
      }),
    );
  } catch {
    // Stockage local indisponible (navigation privée stricte / quota plein)
  }
}

export function recordPracticeAttempt(
  uid: string | null | undefined,
  attempt: Omit<PracticeAttemptRecord, 'id' | 'timestamp' | 'percent'>,
): PracticeProgressStore {
  const current = loadPracticeProgress(uid);
  const percent = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const entry: PracticeAttemptRecord = {
    ...attempt,
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    percent,
  };
  const next: PracticeProgressStore = {
    ...current,
    attempts: [entry, ...current.attempts].slice(0, 100),
    updatedAt: entry.timestamp,
  };
  savePracticeProgress(uid, next);
  return next;
}

export function markSituationCompleted(
  uid: string | null | undefined,
  situationId: string,
): PracticeProgressStore {
  const current = loadPracticeProgress(uid);
  if (current.completedSituations.includes(situationId)) return current;
  const next: PracticeProgressStore = {
    ...current,
    completedSituations: [...current.completedSituations, situationId],
    updatedAt: new Date().toISOString(),
  };
  savePracticeProgress(uid, next);
  return next;
}

export function markWritingCompleted(
  uid: string | null | undefined,
  writingId: string,
): PracticeProgressStore {
  const current = loadPracticeProgress(uid);
  if (current.completedWritingIds.includes(writingId)) return current;
  const next: PracticeProgressStore = {
    ...current,
    completedWritingIds: [...current.completedWritingIds, writingId],
    updatedAt: new Date().toISOString(),
  };
  savePracticeProgress(uid, next);
  return next;
}

export function markSpeakingCompleted(
  uid: string | null | undefined,
  speakingId: string,
): PracticeProgressStore {
  const current = loadPracticeProgress(uid);
  if (current.completedSpeakingIds.includes(speakingId)) return current;
  const next: PracticeProgressStore = {
    ...current,
    completedSpeakingIds: [...current.completedSpeakingIds, speakingId],
    updatedAt: new Date().toISOString(),
  };
  savePracticeProgress(uid, next);
  return next;
}

export interface SkillMasterySummary {
  skill: PracticeSkillKey;
  label: string;
  attemptsCount: number;
  averagePercent: number | null;
  bestPercent: number | null;
  lastTimestamp: string | null;
}

export function computeSkillMastery(store: PracticeProgressStore): SkillMasterySummary[] {
  const skills: PracticeSkillKey[] = [
    'conjugation',
    'grammar',
    'vocabulary',
    'listening',
    'reading',
    'writing',
    'speaking',
    'translation',
  ];

  return skills.map((skill) => {
    const items = store.attempts.filter((a) => a.skill === skill);
    if (skill === 'writing' && items.length === 0 && store.completedWritingIds.length > 0) {
      return {
        skill,
        label: PRACTICE_SKILL_LABELS[skill],
        attemptsCount: store.completedWritingIds.length,
        averagePercent: null,
        bestPercent: null,
        lastTimestamp: store.updatedAt || null,
      };
    }
    if (skill === 'speaking' && items.length === 0 && store.completedSpeakingIds.length > 0) {
      return {
        skill,
        label: PRACTICE_SKILL_LABELS[skill],
        attemptsCount: store.completedSpeakingIds.length,
        averagePercent: null,
        bestPercent: null,
        lastTimestamp: store.updatedAt || null,
      };
    }
    if (items.length === 0) {
      return {
        skill,
        label: PRACTICE_SKILL_LABELS[skill],
        attemptsCount: 0,
        averagePercent: null,
        bestPercent: null,
        lastTimestamp: null,
      };
    }
    const sum = items.reduce((acc, it) => acc + it.percent, 0);
    const best = Math.max(...items.map((it) => it.percent));
    return {
      skill,
      label: PRACTICE_SKILL_LABELS[skill],
      attemptsCount: items.length,
      averagePercent: Math.round(sum / items.length),
      bestPercent: best,
      lastTimestamp: items[0].timestamp,
    };
  });
}

export function getPracticeRecommendations(store: PracticeProgressStore): string[] {
  const mastery = computeSkillMastery(store);
  const weak = mastery
    .filter((m) => m.averagePercent !== null && m.averagePercent < 70)
    .sort((a, b) => (a.averagePercent ?? 0) - (b.averagePercent ?? 0));
  const untested = mastery.filter((m) => m.attemptsCount === 0);

  const tips: string[] = [];
  for (const w of weak.slice(0, 2)) {
    tips.push(`Consolidez « ${w.label} » (moyenne actuelle : ${w.averagePercent}%) avec une série guidée de 10 questions.`);
  }
  if (tips.length < 3 && untested.length > 0) {
    tips.push(
      `Explorez l’atelier « ${untested[0].label} » pour équilibrer vos compétences actives et passives.`,
    );
  }
  if (store.completedSituations.length < 15) {
    tips.push(
      `Il vous reste ${15 - store.completedSituations.length} situation(s) réelle(s) à pratiquer dans l’onglet « Situations réelles ».`,
    );
  }
  if (tips.length === 0) {
    tips.push('Excellent équilibre ! Passez aux textes C1–C2 et aux échanges en registre professionnel ou académique.');
  }
  return tips.slice(0, 3);
}
