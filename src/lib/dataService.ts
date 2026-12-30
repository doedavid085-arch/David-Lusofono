import {
  type CEFRLevel,
  type ContentVariant,
  type Course,
  type CourseModule,
  type Exercise,
  type ExerciseResult,
  type Lesson,
  type LessonProgress,
  type ThemeMode,
  type UserProfile,
  type VariantChoice,
} from '../types';
import {
  STARTER_COURSES,
  STARTER_EXERCISES,
  STARTER_LESSONS,
  STARTER_MODULES,
} from '../data/starterCurriculum';
import { formatDateKey } from './videoUtils';

const KEYS = {
  profile: 'dl_current_profile',
  learners: 'dl_learners',
  courses: 'dl_courses',
  modules: 'dl_modules',
  lessons: 'dl_lessons',
  exercises: 'dl_exercises',
  progress: 'dl_progress',
  results: 'dl_results',
  adminMode: 'dl_admin_mode',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ---- Local Profile / Session Management (no passwords stored) ----

export function getCurrentLocalProfile(): UserProfile | null {
  return readJson<UserProfile | null>(KEYS.profile, null);
}

export function getLocalAdminMode(): boolean {
  try {
    return localStorage.getItem(KEYS.adminMode) === '1';
  } catch {
    return false;
  }
}

export function setLocalAdminMode(enabled: boolean): void {
  try {
    localStorage.setItem(KEYS.adminMode, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function signInLocalProfile(params: {
  displayName: string;
  email: string;
  preferredVariant: VariantChoice;
  themePreference: ThemeMode;
}): UserProfile {
  const cleanEmail = params.email.trim().toLowerCase();
  const learners = readJson<UserProfile[]>(KEYS.learners, []);
  const existing = learners.find((u) => u.email.toLowerCase() === cleanEmail);

  const now = Date.now();
  const profile: UserProfile = existing
    ? {
        ...existing,
        displayName: params.displayName.trim() || existing.displayName,
        preferredVariant: params.preferredVariant || existing.preferredVariant,
        themePreference: params.themePreference || existing.themePreference,
        updatedAt: now,
      }
    : {
        uid: makeId('usr'),
        displayName: (params.displayName.trim() || cleanEmail.split('@')[0] || 'Apprenant').slice(0, 100),
        email: cleanEmail.slice(0, 200),
        preferredVariant: params.preferredVariant,
        currentLevel: 'A1',
        dailyGoalLessons: 1,
        themePreference: params.themePreference,
        createdAt: now,
        updatedAt: now,
      };

  const nextLearners = existing
    ? learners.map((u) => (u.uid === profile.uid ? profile : u))
    : [...learners, profile];

  writeJson(KEYS.learners, nextLearners);
  writeJson(KEYS.profile, profile);
  return profile;
}

export function signOutLocalProfile(): void {
  try {
    localStorage.removeItem(KEYS.profile);
  } catch {
    // ignore
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      'displayName' | 'preferredVariant' | 'currentLevel' | 'dailyGoalLessons' | 'themePreference'
    >
  >,
): Promise<UserProfile | null> {
  const current = getCurrentLocalProfile();
  if (!current || current.uid !== uid) return current;

  const updated: UserProfile = {
    ...current,
    ...(updates.displayName !== undefined
      ? { displayName: updates.displayName.trim().slice(0, 100) || 'Apprenant' }
      : {}),
    ...(updates.preferredVariant !== undefined ? { preferredVariant: updates.preferredVariant } : {}),
    ...(updates.currentLevel !== undefined ? { currentLevel: updates.currentLevel } : {}),
    ...(updates.dailyGoalLessons !== undefined
      ? { dailyGoalLessons: Math.max(1, Math.min(20, Math.round(updates.dailyGoalLessons))) }
      : {}),
    ...(updates.themePreference !== undefined ? { themePreference: updates.themePreference } : {}),
    updatedAt: Date.now(),
  };

  writeJson(KEYS.profile, updated);
  const learners = readJson<UserProfile[]>(KEYS.learners, []);
  writeJson(
    KEYS.learners,
    learners.map((u) => (u.uid === uid ? updated : u)),
  );
  return updated;
}

// ---- Curriculum ----

export interface CurriculumBundle {
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  exercises: Exercise[];
  hasDatabaseContent: boolean;
}

function ensureCurriculumSeeded() {
  if (!localStorage.getItem(KEYS.courses)) {
    writeJson(
      KEYS.courses,
      STARTER_COURSES.map((c) => ({ ...c, source: 'database' as const, createdAt: Date.now(), updatedAt: Date.now() })),
    );
  }
  if (!localStorage.getItem(KEYS.modules)) {
    writeJson(
      KEYS.modules,
      STARTER_MODULES.map((m) => ({ ...m, source: 'database' as const, createdAt: Date.now(), updatedAt: Date.now() })),
    );
  }
  if (!localStorage.getItem(KEYS.lessons)) {
    writeJson(
      KEYS.lessons,
      STARTER_LESSONS.map((l) => ({ ...l, source: 'database' as const, createdAt: Date.now(), updatedAt: Date.now() })),
    );
  }
  if (!localStorage.getItem(KEYS.exercises)) {
    writeJson(
      KEYS.exercises,
      STARTER_EXERCISES.map((e) => ({ ...e, source: 'database' as const, createdAt: Date.now(), updatedAt: Date.now() })),
    );
  }
}

export async function loadCurriculum(isAdmin: boolean): Promise<CurriculumBundle> {
  ensureCurriculumSeeded();
  const allCourses = readJson<Course[]>(KEYS.courses, STARTER_COURSES);
  const allModules = readJson<CourseModule[]>(KEYS.modules, STARTER_MODULES);
  const allLessons = readJson<Lesson[]>(KEYS.lessons, STARTER_LESSONS);
  const allExercises = readJson<Exercise[]>(KEYS.exercises, STARTER_EXERCISES);

  return {
    courses: (isAdmin ? allCourses : allCourses.filter((c) => c.published)).sort(
      (a, b) => a.order - b.order,
    ),
    modules: (isAdmin ? allModules : allModules.filter((m) => m.published)).sort(
      (a, b) => a.order - b.order,
    ),
    lessons: (isAdmin ? allLessons : allLessons.filter((l) => l.published)).sort(
      (a, b) => a.order - b.order,
    ),
    exercises: (isAdmin ? allExercises : allExercises.filter((e) => e.published)).sort(
      (a, b) => a.order - b.order,
    ),
    hasDatabaseContent: true,
  };
}

// ---- Progress & Results (strictly real learner activity) ----

export async function loadLearnerProgress(uid: string): Promise<LessonProgress[]> {
  const all = readJson<LessonProgress[]>(KEYS.progress, []);
  return all
    .filter((p) => p.userId === uid)
    .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
}

export async function loadLearnerResults(uid: string): Promise<ExerciseResult[]> {
  const all = readJson<ExerciseResult[]>(KEYS.results, []);
  return all
    .filter((r) => r.userId === uid)
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
}

export async function recordLessonStarted(
  uid: string,
  lesson: Lesson,
  variant: VariantChoice,
): Promise<void> {
  const all = readJson<LessonProgress[]>(KEYS.progress, []);
  const id = `${uid}_${lesson.id}`;
  const now = Date.now();
  const idx = all.findIndex((p) => p.id === id);

  if (idx >= 0) {
    all[idx] = {
      ...all[idx],
      variant,
      level: lesson.level,
      lessonTitle: lesson.title,
      updatedAt: now,
    };
  } else {
    all.push({
      id,
      userId: uid,
      lessonId: lesson.id,
      courseId: lesson.courseId,
      level: lesson.level,
      variant,
      lessonTitle: lesson.title,
      status: 'started',
      lastScore: 0,
      bestScore: 0,
      createdAt: now,
      updatedAt: now,
    });
  }
  writeJson(KEYS.progress, all);
}

export async function recordEvaluationResult(params: {
  uid: string;
  lesson: Lesson;
  variant: VariantChoice;
  scorePercent: number;
  pointsEarned: number;
  pointsTotal: number;
  correctCount: number;
  totalQuestions: number;
}): Promise<void> {
  const { uid, lesson, variant, scorePercent, pointsEarned, pointsTotal, correctCount, totalQuestions } =
    params;
  const now = Date.now();
  const clampedScore = Math.max(0, Math.min(100, Math.round(scorePercent)));

  const results = readJson<ExerciseResult[]>(KEYS.results, []);
  results.push({
    id: makeId('res'),
    userId: uid,
    lessonId: lesson.id,
    courseId: lesson.courseId,
    level: lesson.level,
    lessonTitle: lesson.title,
    scorePercent: clampedScore,
    pointsEarned: Math.round(pointsEarned),
    pointsTotal: Math.max(1, Math.round(pointsTotal)),
    correctCount: Math.round(correctCount),
    totalQuestions: Math.max(1, Math.round(totalQuestions)),
    dateKey: formatDateKey(),
    createdAt: now,
  });
  writeJson(KEYS.results, results);

  const progress = readJson<LessonProgress[]>(KEYS.progress, []);
  const id = `${uid}_${lesson.id}`;
  const idx = progress.findIndex((p) => p.id === id);

  if (idx >= 0) {
    progress[idx] = {
      ...progress[idx],
      variant,
      level: lesson.level,
      lessonTitle: lesson.title,
      status: 'completed',
      lastScore: clampedScore,
      bestScore: Math.max(progress[idx].bestScore || 0, clampedScore),
      completedAt: now,
      updatedAt: now,
    };
  } else {
    progress.push({
      id,
      userId: uid,
      lessonId: lesson.id,
      courseId: lesson.courseId,
      level: lesson.level,
      variant,
      lessonTitle: lesson.title,
      status: 'completed',
      lastScore: clampedScore,
      bestScore: clampedScore,
      completedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }
  writeJson(KEYS.progress, progress);
}

export async function markLessonCompleted(
  uid: string,
  lesson: Lesson,
  variant: VariantChoice,
): Promise<void> {
  const progress = readJson<LessonProgress[]>(KEYS.progress, []);
  const id = `${uid}_${lesson.id}`;
  const now = Date.now();
  const idx = progress.findIndex((p) => p.id === id);

  if (idx >= 0) {
    progress[idx] = {
      ...progress[idx],
      variant,
      level: lesson.level,
      lessonTitle: lesson.title,
      status: 'completed',
      completedAt: now,
      updatedAt: now,
    };
  } else {
    progress.push({
      id,
      userId: uid,
      lessonId: lesson.id,
      courseId: lesson.courseId,
      level: lesson.level,
      variant,
      lessonTitle: lesson.title,
      status: 'completed',
      lastScore: 0,
      bestScore: 0,
      completedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }
  writeJson(KEYS.progress, progress);
}

// ---- Admin Local CRUD ----

export async function adminSeedStarterCurriculum(_adminUid: string): Promise<void> {
  ensureCurriculumSeeded();
}

export async function adminSaveCourse(
  adminUid: string,
  input: {
    id?: string;
    title: string;
    description: string;
    level: CEFRLevel;
    variant: ContentVariant;
    order: number;
    published: boolean;
  },
): Promise<string> {
  const list = readJson<Course[]>(KEYS.courses, []);
  const now = Date.now();
  if (input.id) {
    const updated = list.map((c) =>
      c.id === input.id
        ? {
            ...c,
            title: input.title.trim().slice(0, 140),
            description: input.description.trim().slice(0, 800),
            level: input.level,
            variant: input.variant,
            order: Math.max(0, Math.round(input.order)),
            published: input.published,
            updatedAt: now,
          }
        : c,
    );
    writeJson(KEYS.courses, updated);
    return input.id;
  }
  const id = makeId('course');
  list.push({
    id,
    title: input.title.trim().slice(0, 140),
    description: input.description.trim().slice(0, 800),
    level: input.level,
    variant: input.variant,
    order: Math.max(0, Math.round(input.order)),
    published: input.published,
    createdBy: adminUid,
    createdAt: now,
    updatedAt: now,
    source: 'database',
  });
  writeJson(KEYS.courses, list);
  return id;
}

export async function adminDeleteCourse(courseId: string): Promise<void> {
  const list = readJson<Course[]>(KEYS.courses, []);
  writeJson(
    KEYS.courses,
    list.filter((c) => c.id !== courseId),
  );
}

export async function adminSaveModule(input: {
  id?: string;
  courseId: string;
  title: string;
  description: string;
  order: number;
  published: boolean;
}): Promise<string> {
  const list = readJson<CourseModule[]>(KEYS.modules, []);
  const now = Date.now();
  if (input.id) {
    writeJson(
      KEYS.modules,
      list.map((m) =>
        m.id === input.id
          ? {
              ...m,
              title: input.title.trim().slice(0, 140),
              description: input.description.trim().slice(0, 500),
              order: Math.max(0, Math.round(input.order)),
              published: input.published,
              updatedAt: now,
            }
          : m,
      ),
    );
    return input.id;
  }
  const id = makeId('mod');
  list.push({
    id,
    courseId: input.courseId,
    title: input.title.trim().slice(0, 140),
    description: input.description.trim().slice(0, 500),
    order: Math.max(0, Math.round(input.order)),
    published: input.published,
    createdAt: now,
    updatedAt: now,
    source: 'database',
  });
  writeJson(KEYS.modules, list);
  return id;
}

export async function adminSaveLesson(
  adminUid: string,
  input: {
    id?: string;
    courseId: string;
    moduleId: string;
    level: CEFRLevel;
    variant: ContentVariant;
    title: string;
    summary: string;
    order: number;
    durationMinutes: number;
    published: boolean;
    videoUrl: string;
    explanation: string;
    grammarRules: string;
    vocabulary: Lesson['vocabulary'];
    examples: Lesson['examples'];
  },
): Promise<string> {
  const list = readJson<Lesson[]>(KEYS.lessons, []);
  const now = Date.now();
  if (input.id) {
    writeJson(
      KEYS.lessons,
      list.map((l) =>
        l.id === input.id
          ? {
              ...l,
              courseId: input.courseId,
              moduleId: input.moduleId,
              level: input.level,
              variant: input.variant,
              title: input.title.trim().slice(0, 140),
              summary: input.summary.trim().slice(0, 500),
              order: Math.max(0, Math.round(input.order)),
              durationMinutes: Math.max(1, Math.min(180, Math.round(input.durationMinutes))),
              published: input.published,
              videoUrl: input.videoUrl.trim().slice(0, 500),
              explanation: input.explanation.trim().slice(0, 8000),
              grammarRules: input.grammarRules.trim().slice(0, 5000),
              vocabulary: input.vocabulary.slice(0, 25),
              examples: input.examples.slice(0, 15),
              updatedAt: now,
            }
          : l,
      ),
    );
    return input.id;
  }
  const id = makeId('lesson');
  list.push({
    id,
    courseId: input.courseId,
    moduleId: input.moduleId,
    level: input.level,
    variant: input.variant,
    title: input.title.trim().slice(0, 140),
    summary: input.summary.trim().slice(0, 500),
    order: Math.max(0, Math.round(input.order)),
    durationMinutes: Math.max(1, Math.min(180, Math.round(input.durationMinutes))),
    published: input.published,
    videoUrl: input.videoUrl.trim().slice(0, 500),
    explanation: input.explanation.trim().slice(0, 8000),
    grammarRules: input.grammarRules.trim().slice(0, 5000),
    vocabulary: input.vocabulary.slice(0, 25),
    examples: input.examples.slice(0, 15),
    createdBy: adminUid,
    createdAt: now,
    updatedAt: now,
    source: 'database',
  });
  writeJson(KEYS.lessons, list);
  return id;
}

export async function adminDeleteLesson(lessonId: string): Promise<void> {
  const list = readJson<Lesson[]>(KEYS.lessons, []);
  writeJson(
    KEYS.lessons,
    list.filter((l) => l.id !== lessonId),
  );
}

export async function adminSaveExercise(
  adminUid: string,
  input: Omit<Exercise, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> & {
    id?: string;
  },
): Promise<string> {
  const list = readJson<Exercise[]>(KEYS.exercises, []);
  const now = Date.now();
  if (input.id) {
    writeJson(
      KEYS.exercises,
      list.map((x) =>
        x.id === input.id
          ? {
              ...x,
              lessonId: input.lessonId,
              courseId: input.courseId,
              level: input.level,
              variant: input.variant,
              type: input.type,
              order: Math.max(0, Math.round(input.order)),
              prompt: input.prompt.trim().slice(0, 600),
              sentenceWithGap: input.sentenceWithGap.trim().slice(0, 400),
              options: input.options.slice(0, 6),
              correctAnswer: input.correctAnswer.trim().slice(0, 400),
              acceptedAnswers: input.acceptedAnswers.slice(0, 8),
              explanation: input.explanation.trim().slice(0, 1000),
              points: Math.max(1, Math.min(100, Math.round(input.points))),
              published: input.published,
              updatedAt: now,
            }
          : x,
      ),
    );
    return input.id;
  }
  const id = makeId('ex');
  list.push({
    id,
    lessonId: input.lessonId,
    courseId: input.courseId,
    level: input.level,
    variant: input.variant,
    type: input.type,
    order: Math.max(0, Math.round(input.order)),
    prompt: input.prompt.trim().slice(0, 600),
    sentenceWithGap: input.sentenceWithGap.trim().slice(0, 400),
    options: input.options.slice(0, 6),
    correctAnswer: input.correctAnswer.trim().slice(0, 400),
    acceptedAnswers: input.acceptedAnswers.slice(0, 8),
    explanation: input.explanation.trim().slice(0, 1000),
    points: Math.max(1, Math.min(100, Math.round(input.points))),
    published: input.published,
    createdBy: adminUid,
    createdAt: now,
    updatedAt: now,
    source: 'database',
  });
  writeJson(KEYS.exercises, list);
  return id;
}

export async function adminDeleteExercise(exerciseId: string): Promise<void> {
  const list = readJson<Exercise[]>(KEYS.exercises, []);
  writeJson(
    KEYS.exercises,
    list.filter((x) => x.id !== exerciseId),
  );
}

export async function adminLoadLearners(): Promise<UserProfile[]> {
  return readJson<UserProfile[]>(KEYS.learners, []);
}
