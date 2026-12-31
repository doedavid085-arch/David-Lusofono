import assert from 'node:assert/strict';
import {
  buildTenQuestionSeries,
  LISTENING_DIALOGUES,
  READING_TEXTS,
  SPEAKING_PROMPTS,
  WRITING_PROMPTS,
} from '../data/practiceCatalog';
import { CONVERSATION_SCENARIOS, REAL_SITUATIONS } from '../data/situationsCatalog';
import { evaluateLearnerPortugueseResponse } from './conversationEvaluator';
import {
  PRACTICE_MARKER,
  PRACTICE_EXPLANATION_MAX,
  isPracticeLessonDoc,
} from './practiceService';
import type { CustomPracticeActivity } from '../types/practice';

// 1. All 15 real-world situations must contain every required pedagogical element
{
  assert.equal(REAL_SITUATIONS.length, 15, 'must have exactly 15 real-world situations');
  const ids = new Set<string>();
  for (const sit of REAL_SITUATIONS) {
    assert.ok(!ids.has(sit.id), `duplicate situation id ${sit.id}`);
    ids.add(sit.id);
    assert.ok(sit.contextFr.length > 15, `${sit.id} missing context`);
    assert.ok(sit.objectiveFr.length > 15, `${sit.id} missing objective`);
    assert.ok(sit.vocabulary.length >= 3, `${sit.id} needs >=3 vocab items`);
    assert.ok(sit.keyExpressions.length >= 2, `${sit.id} needs >=2 key expressions`);
    assert.ok(sit.instructionsFr.length > 10, `${sit.id} missing instructions`);
    assert.ok(sit.dialogue.length >= 2, `${sit.id} needs dialogue lines`);
    assert.ok(sit.learnerTaskPromptFr.length > 10, `${sit.id} missing learner prompt`);
    assert.ok(sit.correctionFr.length > 10, `${sit.id} missing correction`);
    assert.ok(sit.naturalAlternativePt.length > 10, `${sit.id} missing PT-PT alternative`);
    assert.ok(sit.naturalAlternativePtBr.length > 10, `${sit.id} missing PT-BR alternative`);
    assert.ok(sit.reinvestmentActivityFr.length > 10, `${sit.id} missing reinvestment`);
  }
  console.log('PASS: all 15 real-world situations contain all required pedagogical elements');
}

// 2. Every scored practice workshop must generate STRICTLY 10 questions
{
  const workshops = ['grammar', 'vocabulary', 'listening', 'reading', 'translation', 'games'] as const;
  for (const w of workshops) {
    const seriesAll = buildTenQuestionSeries(w, 'ALL');
    assert.equal(seriesAll.length, 10, `${w} (ALL) must produce strictly 10 questions, got ${seriesAll.length}`);
    const seriesA1 = buildTenQuestionSeries(w, 'A1');
    assert.equal(seriesA1.length, 10, `${w} (A1) must produce strictly 10 questions`);
  }
  assert.ok(READING_TEXTS.some((t) => t.level === 'C1' || t.level === 'C2'), 'must include C1-C2 reading text');
  assert.ok(LISTENING_DIALOGUES.length >= 2, 'must include listening dialogues');
  assert.ok(WRITING_PROMPTS.length >= 4, 'must include writing prompts');
  assert.ok(SPEAKING_PROMPTS.length >= 4, 'must include speaking prompts');
  console.log('PASS: all 6 quiz workshops produce strictly 10 questions & A1-C2 resources exist');
}

// 3. Deterministic conversation evaluator
{
  const airport = CONVERSATION_SCENARIOS[0];
  assert.ok(CONVERSATION_SCENARIOS.length >= 4, 'must include multi-turn conversation scenarios');

  const goodRes = evaluateLearnerPortugueseResponse(
    'Bom dia! Eu vou para o Rio de Janeiro, por favor.',
    airport.turns[0],
    'PT-BR',
  );
  assert.ok(goodRes.score >= 70, `expected high score for good response, got ${goodRes.score}`);

  const weakRes = evaluateLearnerPortugueseResponse(
    'bonjour oui',
    airport.turns[0],
    'PT-BR',
  );
  assert.ok(weakRes.score < 45, `expected low score for French response, got ${weakRes.score}`);
  assert.ok(weakRes.improvementsFr.some((m) => m.toLowerCase().includes('français')));

  const accentRes = evaluateLearnerPortugueseResponse(
    'Bom dia, voce nao tem passagem?',
    airport.turns[0],
    'PT-BR',
  );
  assert.ok(accentRes.accentWarningsFr.length >= 2, 'should detect missing accents on voce & nao');
  console.log('PASS: deterministic conversation evaluator checks French leaks, politeness, verbs & accents');
}

// 4. Practice Firestore marker & payload bounds check (pure Node check)
{
  const sample: CustomPracticeActivity = {
    id: 'test-prep',
    kind: 'quiz_question',
    workshop: 'grammar',
    level: 'B1',
    title: 'Test préposition pensar',
    summary: 'Question de test',
    status: 'published',
    promptFr: 'Complétez : Penso ___ ti.',
    options: ['em', 'a', 'de', 'com'],
    correctAnswer: 'em',
    explanationFr: 'Pensar régit em.',
  };
  assert.equal(isPracticeLessonDoc({ chapter: PRACTICE_MARKER, courseId: 'practice-studio' }), true);
  assert.equal(isPracticeLessonDoc({ chapter: 'Chapitre 1', courseId: 'course-1' }), false);
  assert.ok(JSON.stringify(sample).length < PRACTICE_EXPLANATION_MAX);
  console.log('PASS: practice marker detection & payload size bounds');
}
