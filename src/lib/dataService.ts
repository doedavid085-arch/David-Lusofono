import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_EMAIL,
  type Category,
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
import { formatDateKey, toMillis } from './videoUtils';

export function checkIsAdminUser(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
  hasAdminDoc: boolean,
): boolean {
  if (hasAdminDoc) return true;
  const normalized = (email || '').trim().toLowerCase();
  return Boolean(normalized && normalized === ADMIN_EMAIL.trim().toLowerCase() && emailVerified === true);
}

export interface AdminDocDiagnostic {
  path: string;
  exists: boolean;
  source: 'server' | 'cache' | 'error';
  uidFieldMatches: boolean | null;
  errorCode: string | null;
  errorMessage: string | null;
  serverErrorCode: string | null;
  serverErrorMessage: string | null;
}

export interface AdminListDiagnostic {
  ok: boolean;
  sampleCount: number | null;
  errorCode: string | null;
  errorMessage: string | null;
}

function extractSafeFirebaseError(error: unknown): { code: string; message: string } {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : 'unknown';
  const rawMessage = error instanceof Error ? error.message : String(error);
  return {
    code,
    message: rawMessage.replace(/\s+/g, ' ').trim().slice(0, 220),
  };
}

export async function inspectAdminDoc(uid: string): Promise<AdminDocDiagnostic> {
  const path = `admins/${uid}`;
  const ref = doc(db, 'admins', uid);
  try {
    const serverSnap = await getDocFromServer(ref);
    const data = serverSnap.exists() ? (serverSnap.data() as DocumentData) : null;
    const uidFieldMatches =
      data && typeof data.uid === 'string' ? data.uid === uid : null;
    return {
      path,
      exists: serverSnap.exists(),
      source: 'server',
      uidFieldMatches,
      errorCode: null,
      errorMessage: null,
      serverErrorCode: null,
      serverErrorMessage: null,
    };
  } catch (serverErr) {
    const sErr = extractSafeFirebaseError(serverErr);
    try {
      const cacheSnap = await getDoc(ref);
      const data = cacheSnap.exists() ? (cacheSnap.data() as DocumentData) : null;
      const uidFieldMatches =
        data && typeof data.uid === 'string' ? data.uid === uid : null;
      return {
        path,
        exists: cacheSnap.exists(),
        source: 'cache',
        uidFieldMatches,
        errorCode: null,
        errorMessage: null,
        serverErrorCode: sErr.code,
        serverErrorMessage: sErr.message,
      };
    } catch (cacheErr) {
      const cErr = extractSafeFirebaseError(cacheErr);
      return {
        path,
        exists: false,
        source: 'error',
        uidFieldMatches: null,
        errorCode: cErr.code,
        errorMessage: cErr.message,
        serverErrorCode: sErr.code,
        serverErrorMessage: sErr.message,
      };
    }
  }
}

export async function testAdminsListRead(): Promise<AdminListDiagnostic> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(1)));
    return {
      ok: true,
      sampleCount: snap.size,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err) {
    const safe = extractSafeFirebaseError(err);
    return {
      ok: false,
      sampleCount: null,
      errorCode: safe.code,
      errorMessage: safe.message,
    };
  }
}

export async function checkAdminDocExists(uid: string): Promise<boolean> {
  const result = await inspectAdminDoc(uid);
  return result.exists;
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  preferredVariant: VariantChoice = 'PT-PT',
  themePreference: ThemeMode = 'light',
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as DocumentData;
      return {
        uid: String(data.uid ?? uid),
        displayName: String(data.displayName ?? (displayName || 'Apprenant')),
        email: String(data.email ?? email),
        preferredVariant: data.preferredVariant === 'PT-BR' ? 'PT-BR' : 'PT-PT',
        currentLevel: (['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(data.currentLevel)
          ? data.currentLevel
          : 'A1') as CEFRLevel,
        dailyGoalLessons: typeof data.dailyGoalLessons === 'number' ? data.dailyGoalLessons : 1,
        themePreference: data.themePreference === 'dark' ? 'dark' : 'light',
        streakCurrent: typeof data.streakCurrent === 'number' ? data.streakCurrent : 0,
        streakBest: typeof data.streakBest === 'number' ? data.streakBest : 0,
        lastChallengeDate: typeof data.lastChallengeDate === 'string' ? data.lastChallengeDate : '',
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    }

    const safeName = (displayName || email.split('@')[0] || 'Apprenant').trim().slice(0, 100);
    await setDoc(ref, {
      uid,
      displayName: safeName,
      email: email.trim().slice(0, 200),
      preferredVariant,
      currentLevel: 'A1' as CEFRLevel,
      dailyGoalLessons: 1,
      themePreference,
      streakCurrent: 0,
      streakBest: 0,
      lastChallengeDate: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      displayName: safeName,
      email: email.trim(),
      preferredVariant,
      currentLevel: 'A1',
      dailyGoalLessons: 1,
      themePreference,
      streakCurrent: 0,
      streakBest: 0,
      lastChallengeDate: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'preferredVariant'
      | 'currentLevel'
      | 'dailyGoalLessons'
      | 'themePreference'
      | 'streakCurrent'
      | 'streakBest'
      | 'lastChallengeDate'
    >
  >,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) {
      clean.displayName = updates.displayName.trim().slice(0, 100) || 'Apprenant';
    }
    if (updates.preferredVariant !== undefined) clean.preferredVariant = updates.preferredVariant;
    if (updates.currentLevel !== undefined) clean.currentLevel = updates.currentLevel;
    if (updates.dailyGoalLessons !== undefined) {
      clean.dailyGoalLessons = Math.max(1, Math.min(20, Math.round(updates.dailyGoalLessons)));
    }
    if (updates.themePreference !== undefined) clean.themePreference = updates.themePreference;
    if (updates.streakCurrent !== undefined) {
      clean.streakCurrent = Math.max(0, Math.round(updates.streakCurrent));
    }
    if (updates.streakBest !== undefined) {
      clean.streakBest = Math.max(0, Math.round(updates.streakBest));
    }
    if (updates.lastChallengeDate !== undefined) {
      clean.lastChallengeDate = updates.lastChallengeDate.slice(0, 10);
    }
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Categories ----

export async function loadCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(query(collection(db, 'categories'), limit(50)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
      .sort((a, b) => a.order - b.order);
  } catch {
    return [];
  }
}

export async function adminSaveCategory(input: {
  id?: string;
  name: string;
  description: string;
  order: number;
}): Promise<string> {
  try {
    const clean = {
      name: input.name.trim().slice(0, 80),
      description: input.description.trim().slice(0, 300),
      order: Math.max(0, Math.min(1000, Math.round(input.order))),
    };
    if (input.id) {
      await updateDoc(doc(db, 'categories', input.id), { ...clean, updatedAt: serverTimestamp() });
      return input.id;
    }
    const ref = doc(collection(db, 'categories'));
    await setDoc(ref, { ...clean, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories');
  }
}

export async function adminDeleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function adminEnsureStandardCategories(
  existing: Category[],
  standardSeeds: { name: string; description: string; order: number }[],
): Promise<number> {
  const existingNames = new Set(existing.map((c) => c.name.trim().toLowerCase()));
  const missing = standardSeeds.filter((s) => !existingNames.has(s.name.trim().toLowerCase()));
  if (missing.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const item of missing) {
      const ref = doc(collection(db, 'categories'));
      batch.set(ref, {
        name: item.name.trim().slice(0, 80),
        description: item.description.trim().slice(0, 300),
        order: item.order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return missing.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories');
  }
}

// ---- Curriculum ----

export interface CurriculumBundle {
  categories: Category[];
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  exercises: Exercise[];
  hasDatabaseContent: boolean;
}

export async function loadCurriculum(isAdmin: boolean): Promise<CurriculumBundle> {
  try {
    const coursesQ = isAdmin
      ? query(collection(db, 'courses'), limit(100))
      : query(collection(db, 'courses'), where('published', '==', true), limit(100));
    const lessonsQ = isAdmin
      ? query(collection(db, 'lessons'), limit(300))
      : query(collection(db, 'lessons'), where('published', '==', true), limit(300));
    const exercisesQ = isAdmin
      ? query(collection(db, 'exercises'), limit(500))
      : query(collection(db, 'exercises'), where('published', '==', true), limit(500));

    const [categories, coursesSnap, lessonsSnap, exercisesSnap] = await Promise.all([
      loadCategories(),
      getDocs(coursesQ),
      getDocs(lessonsQ),
      getDocs(exercisesQ),
    ]);

    const dbCourses: Course[] = coursesSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Course, 'id'>),
      source: 'database',
    }));

    const moduleResults = await Promise.all(
      dbCourses.map(async (c) => {
        const mQ = isAdmin
          ? query(collection(db, 'courses', c.id, 'modules'), limit(50))
          : query(collection(db, 'courses', c.id, 'modules'), where('published', '==', true), limit(50));
        const mSnap = await getDocs(mQ);
        return mSnap.docs.map((md) => ({
          id: md.id,
          ...(md.data() as Omit<CourseModule, 'id'>),
          source: 'database' as const,
        }));
      }),
    );

    const dbLessons: Lesson[] = lessonsSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Lesson, 'id'>),
      source: 'database',
    }));

    const dbExercises: Exercise[] = exercisesSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Exercise, 'id'>),
      source: 'database',
    }));

    const hasDatabaseContent = dbCourses.length > 0 || dbLessons.length > 0;
    if (!hasDatabaseContent) {
      return {
        categories,
        courses: STARTER_COURSES,
        modules: STARTER_MODULES,
        lessons: STARTER_LESSONS,
        exercises: STARTER_EXERCISES,
        hasDatabaseContent: false,
      };
    }

    return {
      categories,
      courses: dbCourses.sort((a, b) => a.order - b.order),
      modules: moduleResults.flat().sort((a, b) => a.order - b.order),
      lessons: dbLessons.sort((a, b) => a.order - b.order),
      exercises: dbExercises.sort((a, b) => a.order - b.order),
      hasDatabaseContent: true,
    };
  } catch (error) {
    console.warn('Lecture Firestore indisponible, affichage du programme intégré :', error);
    return {
      categories: [],
      courses: STARTER_COURSES,
      modules: STARTER_MODULES,
      lessons: STARTER_LESSONS,
      exercises: STARTER_EXERCISES,
      hasDatabaseContent: false,
    };
  }
}

export async function loadLearnerProgress(uid: string): Promise<LessonProgress[]> {
  try {
    const q = query(collection(db, 'progress'), where('userId', '==', uid), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<LessonProgress, 'id'>) }))
      .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'progress');
  }
}

export async function loadLearnerResults(uid: string): Promise<ExerciseResult[]> {
  try {
    const q = query(collection(db, 'results'), where('userId', '==', uid), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ExerciseResult, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'results');
  }
}

export async function recordLessonStarted(
  uid: string,
  lesson: Lesson,
  variant: VariantChoice,
): Promise<void> {
  const progressId = `${uid}_${lesson.id}`.slice(0, 128).replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    const ref = doc(db, 'progress', progressId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        variant,
        level: lesson.level,
        lessonTitle: lesson.title.slice(0, 140),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        lessonId: lesson.id,
        courseId: lesson.courseId,
        level: lesson.level,
        variant,
        lessonTitle: lesson.title.slice(0, 140),
        status: 'started',
        lastScore: 0,
        bestScore: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `progress/${progressId}`);
  }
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
  const clampedScore = Math.max(0, Math.min(100, Math.round(scorePercent)));
  const progressId = `${uid}_${lesson.id}`.slice(0, 128).replace(/[^a-zA-Z0-9_-]/g, '_');

  try {
    await setDoc(doc(collection(db, 'results')), {
      userId: uid,
      lessonId: lesson.id,
      courseId: lesson.courseId,
      level: lesson.level,
      lessonTitle: lesson.title.slice(0, 140),
      scorePercent: clampedScore,
      pointsEarned: Math.max(0, Math.min(1000, Math.round(pointsEarned))),
      pointsTotal: Math.max(1, Math.min(1000, Math.round(pointsTotal))),
      correctCount: Math.max(0, Math.min(100, Math.round(correctCount))),
      totalQuestions: Math.max(1, Math.min(100, Math.round(totalQuestions))),
      dateKey: formatDateKey(),
      createdAt: serverTimestamp(),
    });

    const progressRef = doc(db, 'progress', progressId);
    const existingSnap = await getDoc(progressRef);
    const prevBest =
      existingSnap.exists() && typeof existingSnap.data().bestScore === 'number'
        ? existingSnap.data().bestScore
        : 0;
    const nextBest = Math.max(prevBest, clampedScore);

    if (existingSnap.exists()) {
      await updateDoc(progressRef, {
        variant,
        level: lesson.level,
        lessonTitle: lesson.title.slice(0, 140),
        status: 'completed',
        lastScore: clampedScore,
        bestScore: nextBest,
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(progressRef, {
        userId: uid,
        lessonId: lesson.id,
        courseId: lesson.courseId,
        level: lesson.level,
        variant,
        lessonTitle: lesson.title.slice(0, 140),
        status: 'completed',
        lastScore: clampedScore,
        bestScore: nextBest,
        completedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'results');
  }
}

export async function markLessonCompleted(
  uid: string,
  lesson: Lesson,
  variant: VariantChoice,
): Promise<void> {
  const progressId = `${uid}_${lesson.id}`.slice(0, 128).replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    const ref = doc(db, 'progress', progressId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        variant,
        level: lesson.level,
        lessonTitle: lesson.title.slice(0, 140),
        status: 'completed',
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        lessonId: lesson.id,
        courseId: lesson.courseId,
        level: lesson.level,
        variant,
        lessonTitle: lesson.title.slice(0, 140),
        status: 'completed',
        lastScore: 0,
        bestScore: 0,
        completedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `progress/${progressId}`);
  }
}

// ---- Admin CRUD ----

export async function adminSeedStarterCurriculum(adminUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const c of STARTER_COURSES) {
      batch.set(doc(db, 'courses', c.id), {
        title: c.title,
        description: c.description,
        categoryId: '',
        level: c.level,
        variant: c.variant,
        order: c.order,
        published: c.published,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const m of STARTER_MODULES) {
      batch.set(doc(db, 'courses', m.courseId, 'modules', m.id), {
        courseId: m.courseId,
        title: m.title,
        description: m.description,
        order: m.order,
        published: m.published,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const l of STARTER_LESSONS) {
      batch.set(doc(db, 'lessons', l.id), {
        courseId: l.courseId,
        moduleId: l.moduleId,
        chapter: 'Chapitre 1',
        categoryId: '',
        level: l.level,
        variant: l.variant,
        title: l.title,
        summary: l.summary,
        order: l.order,
        durationMinutes: l.durationMinutes,
        seriesTimeLimitSeconds: 0,
        published: l.published,
        videoUrl: l.videoUrl,
        illustrationUrl: '',
        attachments: [],
        explanation: l.explanation,
        grammarRules: l.grammarRules,
        vocabulary: l.vocabulary,
        examples: l.examples,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const ex of STARTER_EXERCISES) {
      batch.set(doc(db, 'exercises', ex.id), {
        lessonId: ex.lessonId,
        courseId: ex.courseId,
        level: ex.level,
        variant: ex.variant,
        type: ex.type,
        order: ex.order,
        prompt: ex.prompt,
        sentenceWithGap: ex.sentenceWithGap,
        audioUrl: '',
        options: ex.options,
        correctAnswer: ex.correctAnswer,
        acceptedAnswers: ex.acceptedAnswers,
        explanation: ex.explanation,
        points: ex.points,
        timeLimitSeconds: 0,
        published: ex.published,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'courses');
  }
}

export async function adminSaveCourse(
  adminUid: string,
  input: {
    id?: string;
    title: string;
    description: string;
    categoryId?: string;
    level: CEFRLevel;
    variant: ContentVariant;
    order: number;
    published: boolean;
  },
): Promise<string> {
  try {
    const payload = {
      title: input.title.trim().slice(0, 140),
      description: input.description.trim().slice(0, 800),
      categoryId: (input.categoryId || '').slice(0, 128),
      level: input.level,
      variant: input.variant,
      order: Math.max(0, Math.min(10000, Math.round(input.order))),
      published: input.published,
    };
    if (input.id) {
      await updateDoc(doc(db, 'courses', input.id), { ...payload, updatedAt: serverTimestamp() });
      return input.id;
    }
    const ref = doc(collection(db, 'courses'));
    await setDoc(ref, {
      ...payload,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'courses');
  }
}

export async function adminDeleteCourse(courseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}`);
  }
}

export async function adminSaveModule(input: {
  id?: string;
  courseId: string;
  title: string;
  description: string;
  order: number;
  published: boolean;
}): Promise<string> {
  try {
    const payload = {
      title: input.title.trim().slice(0, 140),
      description: input.description.trim().slice(0, 500),
      order: Math.max(0, Math.min(10000, Math.round(input.order))),
      published: input.published,
    };
    if (input.id) {
      await updateDoc(doc(db, 'courses', input.courseId, 'modules', input.id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      return input.id;
    }
    const ref = doc(collection(db, 'courses', input.courseId, 'modules'));
    await setDoc(ref, {
      ...payload,
      courseId: input.courseId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `courses/${input.courseId}/modules`);
  }
}

export async function adminSaveLesson(
  adminUid: string,
  input: Omit<Lesson, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> & { id?: string },
): Promise<string> {
  try {
    const payload = {
      courseId: input.courseId,
      moduleId: input.moduleId,
      chapter: (input.chapter || '').trim().slice(0, 120),
      categoryId: (input.categoryId || '').slice(0, 128),
      level: input.level,
      variant: input.variant,
      title: input.title.trim().slice(0, 140),
      summary: input.summary.trim().slice(0, 500),
      order: Math.max(0, Math.min(10000, Math.round(input.order))),
      durationMinutes: Math.max(1, Math.min(180, Math.round(input.durationMinutes))),
      seriesTimeLimitSeconds: Math.max(0, Math.min(7200, Math.round(input.seriesTimeLimitSeconds || 0))),
      published: input.published,
      videoUrl: (input.videoUrl || '').trim().slice(0, 500),
      illustrationUrl: (input.illustrationUrl || '').trim().slice(0, 500),
      attachments: (input.attachments || []).slice(0, 15),
      explanation: input.explanation.trim().slice(0, 12000),
      grammarRules: input.grammarRules.trim().slice(0, 6000),
      vocabulary: input.vocabulary.slice(0, 30),
      examples: input.examples.slice(0, 20),
    };
    if (input.id) {
      await updateDoc(doc(db, 'lessons', input.id), { ...payload, updatedAt: serverTimestamp() });
      return input.id;
    }
    const ref = doc(collection(db, 'lessons'));
    await setDoc(ref, {
      ...payload,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'lessons');
  }
}

export async function adminDeleteLesson(lessonId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'lessons', lessonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `lessons/${lessonId}`);
  }
}

export async function adminSwapCourseOrder(
  courseA: Pick<Course, 'id' | 'order'>,
  courseB: Pick<Course, 'id' | 'order'>,
): Promise<void> {
  try {
    const orderA = courseA.order === courseB.order ? courseA.order + 1 : courseA.order;
    const orderB = courseB.order;
    await Promise.all([
      updateDoc(doc(db, 'courses', courseA.id), { order: orderB, updatedAt: serverTimestamp() }),
      updateDoc(doc(db, 'courses', courseB.id), { order: orderA, updatedAt: serverTimestamp() }),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'courses');
  }
}

export async function adminSwapLessonOrder(
  lessonA: Pick<Lesson, 'id' | 'order'>,
  lessonB: Pick<Lesson, 'id' | 'order'>,
): Promise<void> {
  try {
    const orderA = lessonA.order === lessonB.order ? lessonA.order + 1 : lessonA.order;
    const orderB = lessonB.order;
    await Promise.all([
      updateDoc(doc(db, 'lessons', lessonA.id), { order: orderB, updatedAt: serverTimestamp() }),
      updateDoc(doc(db, 'lessons', lessonB.id), { order: orderA, updatedAt: serverTimestamp() }),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'lessons');
  }
}

export async function adminSaveExercise(
  adminUid: string,
  input: Omit<Exercise, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> & { id?: string },
): Promise<string> {
  try {
    const payload = {
      lessonId: input.lessonId,
      courseId: input.courseId,
      level: input.level,
      variant: input.variant,
      type: input.type,
      order: Math.max(0, Math.min(1000, Math.round(input.order))),
      prompt: input.prompt.trim().slice(0, 600),
      sentenceWithGap: (input.sentenceWithGap || '').trim().slice(0, 400),
      audioUrl: (input.audioUrl || '').trim().slice(0, 1000),
      videoUrl: (input.videoUrl || '').trim().slice(0, 1000),
      videoThumbnailUrl: (input.videoThumbnailUrl || '').trim().slice(0, 1000),
      videoTitle: (input.videoTitle || '').trim().slice(0, 160),
      videoExplanation: (input.videoExplanation || '').trim().slice(0, 1200),
      showVideoAfterAttempt: input.showVideoAfterAttempt !== false,
      options: (input.options || []).slice(0, 6),
      correctAnswer: input.correctAnswer.trim().slice(0, 400),
      acceptedAnswers: (input.acceptedAnswers || []).slice(0, 8),
      explanation: (input.explanation || '').trim().slice(0, 1200),
      points: Math.max(1, Math.min(100, Math.round(input.points))),
      timeLimitSeconds: Math.max(0, Math.min(600, Math.round(input.timeLimitSeconds || 0))),
      published: input.published,
    };
    if (input.id) {
      await updateDoc(doc(db, 'exercises', input.id), { ...payload, updatedAt: serverTimestamp() });
      return input.id;
    }
    const ref = doc(collection(db, 'exercises'));
    await setDoc(ref, {
      ...payload,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'exercises');
  }
}

export async function adminDeleteExercise(exerciseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'exercises', exerciseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `exercises/${exerciseId}`);
  }
}

export interface AdminAnalyticsBundle {
  learners: UserProfile[];
  allProgress: LessonProgress[];
  allResults: ExerciseResult[];
}

export async function adminLoadAnalytics(): Promise<AdminAnalyticsBundle> {
  try {
    const [usersSnap, progSnap, resSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'progress'), limit(500))),
      getDocs(query(collection(db, 'results'), limit(500))),
    ]);

    return {
      learners: usersSnap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          displayName: String(data.displayName ?? 'Apprenant'),
          email: String(data.email ?? ''),
          preferredVariant: data.preferredVariant === 'PT-BR' ? 'PT-BR' : 'PT-PT',
          currentLevel: (['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(data.currentLevel)
            ? data.currentLevel
            : 'A1') as CEFRLevel,
          dailyGoalLessons: typeof data.dailyGoalLessons === 'number' ? data.dailyGoalLessons : 1,
          themePreference: data.themePreference === 'dark' ? 'dark' : 'light',
          streakCurrent: typeof data.streakCurrent === 'number' ? data.streakCurrent : 0,
          streakBest: typeof data.streakBest === 'number' ? data.streakBest : 0,
          lastChallengeDate: typeof data.lastChallengeDate === 'string' ? data.lastChallengeDate : '',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      }),
      allProgress: progSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LessonProgress, 'id'>),
      })),
      allResults: resSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ExerciseResult, 'id'>),
      })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}
