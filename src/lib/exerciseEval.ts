import { EXERCISE_TYPE_LABELS, type Exercise, type ExerciseType } from '../types';
import { normalizeAnswer } from './videoUtils';

export interface QuestionEvaluation {
  exercise: Exercise;
  index: number;
  userAnswer: string;
  isCorrect: boolean;
  pointsEarned: number;
  pointsTotal: number;
}

export interface SeriesEvaluationSummary {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  scoreOutOf10: number;
  scorePercent: number;
  pointsEarned: number;
  pointsTotal: number;
  passed: boolean;
  items: QuestionEvaluation[];
  weakTypes: { type: ExerciseType; label: string; misses: number }[];
  reviewPoints: string[];
  revisionSuggestions: string[];
}

export function isExerciseAnswerCorrect(ex: Exercise, userRaw: string): boolean {
  const normalized = normalizeAnswer(userRaw);
  if (!normalized) return false;
  const pool = [ex.correctAnswer, ...(ex.acceptedAnswers || [])];
  return pool.some((candidate) => normalizeAnswer(candidate) === normalized);
}

export function getUnansweredQuestionNumbers(
  exercises: Exercise[],
  answers: Record<string, string>,
): number[] {
  const missing: number[] = [];
  exercises.forEach((ex, idx) => {
    if (!(answers[ex.id] || '').trim()) {
      missing.push(idx + 1);
    }
  });
  return missing;
}

export function evaluateExerciseSeries(
  exercises: Exercise[],
  answers: Record<string, string>,
): SeriesEvaluationSummary {
  const items: QuestionEvaluation[] = [];
  const missesByType = new Map<ExerciseType, number>();

  let answeredCount = 0;
  let correctCount = 0;
  let pointsEarned = 0;
  let pointsTotal = 0;

  exercises.forEach((exercise, index) => {
    const raw = (answers[exercise.id] || '').trim();
    if (raw) answeredCount += 1;
    const isCorrect = isExerciseAnswerCorrect(exercise, raw);
    const earned = isCorrect ? exercise.points : 0;

    pointsTotal += exercise.points;
    pointsEarned += earned;
    if (isCorrect) {
      correctCount += 1;
    } else {
      missesByType.set(exercise.type, (missesByType.get(exercise.type) || 0) + 1);
    }

    items.push({
      exercise,
      index: index + 1,
      userAnswer: raw,
      isCorrect,
      pointsEarned: earned,
      pointsTotal: exercise.points,
    });
  });

  const totalQuestions = exercises.length;
  const incorrectCount = totalQuestions - correctCount;
  const scorePercent =
    totalQuestions > 0
      ? Math.round((correctCount / totalQuestions) * 100)
      : 0;
  const scoreOutOf10 =
    totalQuestions > 0
      ? Math.round(((correctCount / totalQuestions) * 10) * 10) / 10
      : 0;

  const weakTypes = Array.from(missesByType.entries())
    .map(([type, misses]) => ({
      type,
      label: EXERCISE_TYPE_LABELS[type],
      misses,
    }))
    .sort((a, b) => b.misses - a.misses);

  const reviewPoints = items
    .filter((i) => !i.isCorrect)
    .slice(0, 5)
    .map((i) =>
      i.exercise.explanation
        ? `Q${i.index} (${EXERCISE_TYPE_LABELS[i.exercise.type]}) : ${i.exercise.explanation}`
        : `Q${i.index} (${EXERCISE_TYPE_LABELS[i.exercise.type]}) : revoir « ${i.exercise.correctAnswer} ».`,
    );

  const revisionSuggestions: string[] = [];
  if (incorrectCount === 0 && totalQuestions > 0) {
    revisionSuggestions.push(
      'Excellente maîtrise de cette série. Vous pouvez passer à la leçon suivante ou réécouter les exemples audio pour consolider la prononciation.',
    );
  } else {
    if (weakTypes.length > 0) {
      revisionSuggestions.push(
        `Concentrez votre révision sur : ${weakTypes.map((w) => `${w.label} (${w.misses} erreur${w.misses > 1 ? 's' : ''})`).join(', ')}.`,
      );
    }
    revisionSuggestions.push(
      'Relisez les onglets « Explications » et « Grammaire » de la leçon avant de refaire la série complète.',
    );
    if (scorePercent < 60) {
      revisionSuggestions.push(
        'Écoutez chaque réponse attendue à voix haute (PT-PT ou PT-BR) pour ancrer la forme correcte.',
      );
    }
  }

  return {
    totalQuestions,
    answeredCount,
    correctCount,
    incorrectCount,
    scoreOutOf10,
    scorePercent,
    pointsEarned,
    pointsTotal,
    passed: totalQuestions > 0 && scorePercent >= 60,
    items,
    weakTypes,
    reviewPoints,
    revisionSuggestions,
  };
}
