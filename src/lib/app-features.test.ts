import assert from 'node:assert/strict';
import {
  ADMIN_EMAIL,
  ADMIN_UID,
  DEFAULT_REMINDER_TIMEZONE,
  STANDARD_COURSE_CATEGORIES,
  type Exercise,
} from '../types';
import {
  getVideoMimeType,
  getVideoSourceInfo,
  isDirectVideoUrl,
  isPdfUrl,
} from './videoUtils';
import {
  evaluateExerciseSeries,
  getUnansweredQuestionNumbers,
} from './exerciseEval';
import {
  evaluateInactivityReminder,
  getDateKeyInTimezone,
} from './inactivityReminders';
import {
  CATEGORY_PEDAGOGICAL_TEMPLATES,
  getCategoryPedagogicalTemplate,
  MAX_LESSON_ATTACHMENTS,
  parseLessonStructuredContent,
  serializeLessonStructuredContent,
} from './courseStudio';
import {
  deterministicShuffle,
  encodeMatchingAnswer,
  encodeMatchingExercisePayload,
  encodeOrderingExercisePayload,
  getLogicalExerciseHint,
  getLogicalExerciseType,
  isMatchingAnswerCorrect,
  isOrderingAnswerCorrect,
  parseMatchingPairs,
  parseOrderingSegments,
} from './exerciseFormats';

function runTest(name: string, fn: () => void) {
  fn();
  console.log(`PASS: ${name}`);
}

// 1. Primary admin constants preserved
runTest('Primary admin identifiers are intact', () => {
  assert.equal(ADMIN_EMAIL, 'doedavid456@gmail.com');
  assert.equal(ADMIN_UID, 'UZmPyYKcmpVaklheiXDN5KQzjG13');
  assert.equal(DEFAULT_REMINDER_TIMEZONE, 'Africa/Abidjan');
});

// 2. Exact 10 standard course categories
runTest('STANDARD_COURSE_CATEGORIES has the exact 10 categories', () => {
  assert.equal(STANDARD_COURSE_CATEGORIES.length, 10);
  assert.deepEqual(
    STANDARD_COURSE_CATEGORIES.map((c) => c.name),
    [
      'Verbes et conjugaison',
      'Grammaire portugaise',
      'Vocabulaire',
      'Expressions portugaises',
      'Compréhension orale',
      'Prononciation',
      'Lecture et compréhension écrite',
      'Production écrite',
      'Culture lusophone',
      'Portugais professionnel et spécialisé',
    ],
  );
});

// 3. videoUtils: MIME types, PDF, YouTube, Vimeo unlisted, malformed URI safety
runTest('videoUtils identifies MIME types and handles malformed URLs safely', () => {
  assert.equal(getVideoMimeType('https://cdn.example.com/cours.mp4?token=abc'), 'video/mp4');
  assert.equal(getVideoMimeType('https://cdn.example.com/iphone.M4V'), 'video/mp4');
  assert.equal(getVideoMimeType('https://cdn.example.com/clip.mov?alt=media'), 'video/quicktime');
  assert.equal(getVideoMimeType('https://cdn.example.com/clip.webm'), 'video/webm');
  assert.equal(getVideoMimeType('https://cdn.example.com/clip.ogv'), 'video/ogg');
  assert.equal(getVideoMimeType('https://cdn.example.com/clip.3gp'), 'video/3gpp');
  assert.equal(getVideoMimeType('https://cdn.example.com/page.html'), undefined);

  assert.equal(isDirectVideoUrl('https://cdn.example.com/video.mov'), true);
  assert.equal(isDirectVideoUrl('https://cdn.example.com/video.m4v?v=1'), true);
  assert.equal(isDirectVideoUrl('https://cdn.example.com/bad%E0%A4%A.mp4'), true);
  assert.equal(isDirectVideoUrl('https://cdn.example.com/bad%E0%A4%A.txt'), false);
  assert.equal(isDirectVideoUrl('http://cdn.example.com/video.mp4'), false);

  assert.equal(isPdfUrl('https://cdn.example.com/fiche.pdf'), true);
  assert.equal(isPdfUrl('https://cdn.example.com/fiche.PDF?download=1'), true);
  assert.equal(isPdfUrl('https://cdn.example.com/video.mp4'), false);

  const yt = getVideoSourceInfo('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s');
  assert.equal(yt.kind, 'youtube');
  assert.equal(yt.autoThumbnailUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  assert.ok(yt.embedUrl?.includes('start=30'));

  const vimeo = getVideoSourceInfo('https://vimeo.com/123456789/abcdef1234');
  assert.equal(vimeo.kind, 'vimeo');
  assert.equal(vimeo.isUnlistedVimeo, true);
  assert.equal(vimeo.embedUrl, 'https://player.vimeo.com/video/123456789?h=abcdef1234');
});

// 4. exerciseEval: mandatory completion + scoring + review points + suggestions
const sampleExercises: Exercise[] = Array.from({ length: 10 }, (_, idx) => ({
  id: `ex-${idx + 1}`,
  lessonId: 'l-1',
  courseId: 'c-1',
  level: 'A1',
  variant: 'BOTH',
  type: idx < 5 ? 'qcm' : 'conjugation',
  prompt: `Question ${idx + 1}`,
  sentenceWithGap: '',
  options: idx < 5 ? [`ans-${idx + 1}`, 'wrong'] : [],
  correctAnswer: `ans-${idx + 1}`,
  acceptedAnswers: [],
  explanation: idx === 7 ? 'Attention à la terminaison -amos.' : '',
  points: 1,
  order: idx + 1,
  published: true,
  createdBy: ADMIN_UID,
}));

runTest('exerciseEval flags unanswered questions before submission', () => {
  const partial: Record<string, string> = { 'ex-1': 'ans-1', 'ex-2': '  ' };
  const missing = getUnansweredQuestionNumbers(sampleExercises, partial);
  assert.equal(missing.length, 9);
  assert.equal(missing[0], 2);
  assert.equal(missing[8], 10);
});

runTest('exerciseEval computes 10/10, 7/10, and 0/10 accurately', () => {
  const allCorrect = Object.fromEntries(sampleExercises.map((e) => [e.id, e.correctAnswer]));
  const res10 = evaluateExerciseSeries(sampleExercises, allCorrect);
  assert.equal(res10.scoreOutOf10, 10);
  assert.equal(res10.scorePercent, 100);
  assert.equal(res10.correctCount, 10);
  assert.equal(res10.incorrectCount, 0);
  assert.equal(res10.passed, true);
  assert.equal(res10.reviewPoints.length, 0);
  assert.ok(res10.revisionSuggestions.length >= 1);

  const sevenCorrect = Object.fromEntries(
    sampleExercises.map((e, i) => [e.id, i < 7 ? e.correctAnswer : 'wrong']),
  );
  const res7 = evaluateExerciseSeries(sampleExercises, sevenCorrect);
  assert.equal(res7.scoreOutOf10, 7);
  assert.equal(res7.scorePercent, 70);
  assert.equal(res7.correctCount, 7);
  assert.equal(res7.incorrectCount, 3);
  assert.equal(res7.passed, true);
  assert.equal(res7.weakTypes[0]?.type, 'conjugation');
  assert.equal(res7.weakTypes[0]?.misses, 3);
  assert.ok(res7.reviewPoints.some((p) => p.includes('Attention à la terminaison -amos.')));

  const zeroCorrect = Object.fromEntries(sampleExercises.map((e) => [e.id, 'wrong']));
  const res0 = evaluateExerciseSeries(sampleExercises, zeroCorrect);
  assert.equal(res0.scoreOutOf10, 0);
  assert.equal(res0.scorePercent, 0);
  assert.equal(res0.passed, false);
  assert.ok(res0.revisionSuggestions.some((s) => s.includes('PT-PT ou PT-BR')));
});

// 5. inactivityReminders: Africa/Abidjan full calendar day rule + safety guards
runTest('inactivityReminders enforces 1 full calendar day in Africa/Abidjan and guards', () => {
  const day1Evening = Date.parse('2026-05-01T23:30:00Z');
  const day2Morning = Date.parse('2026-05-02T08:00:00Z');
  const day3Morning = Date.parse('2026-05-03T08:00:00Z');

  assert.equal(getDateKeyInTimezone(day1Evening, 'Africa/Abidjan'), '2026-05-01');
  assert.equal(getDateKeyInTimezone(day2Morning, 'Africa/Abidjan'), '2026-05-02');

  // Same day -> NOT eligible
  const sameDay = evaluateInactivityReminder(
    {
      uid: 'u1',
      email: 'learner@example.com',
      displayName: 'Test',
      emailRemindersEnabled: true,
      timezone: 'Africa/Abidjan',
      lastActivityAtMs: day1Evening,
    },
    day1Evening + 1000,
  );
  assert.equal(sameDay.eligible, false);
  assert.equal(sameDay.reason, 'active_today_or_yesterday_partial');

  // Yesterday partial (less than 1 full missed calendar day) -> NOT eligible
  const yesterday = evaluateInactivityReminder(
    {
      uid: 'u1',
      email: 'learner@example.com',
      displayName: 'Test',
      emailRemindersEnabled: true,
      timezone: 'Africa/Abidjan',
      lastActivityAtMs: day1Evening,
    },
    day2Morning,
  );
  assert.equal(yesterday.eligible, false);
  assert.equal(yesterday.reason, 'active_today_or_yesterday_partial');

  // Full calendar day 2026-05-02 missed -> ELIGIBLE on 2026-05-03
  const eligible = evaluateInactivityReminder(
    {
      uid: 'u1',
      email: 'learner@example.com',
      displayName: 'Test',
      emailRemindersEnabled: true,
      timezone: 'Africa/Abidjan',
      lastActivityAtMs: day1Evening,
    },
    day3Morning,
  );
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.reason, 'eligible');
  assert.equal(eligible.inactiveFullCalendarDays, 1);

  // Anti-duplicate: already reminded today -> NOT eligible
  const duplicate = evaluateInactivityReminder(
    {
      uid: 'u1',
      email: 'learner@example.com',
      displayName: 'Test',
      emailRemindersEnabled: true,
      timezone: 'Africa/Abidjan',
      lastActivityAtMs: day1Evening,
      lastReminderSentDateKey: '2026-05-03',
    },
    day3Morning,
  );
  assert.equal(duplicate.eligible, false);
  assert.equal(duplicate.reason, 'already_reminded_today');

  // Opt-out -> NOT eligible
  const optedOut = evaluateInactivityReminder(
    {
      uid: 'u1',
      email: 'learner@example.com',
      displayName: 'Test',
      emailRemindersEnabled: false,
      timezone: 'Africa/Abidjan',
      lastActivityAtMs: day1Evening,
    },
    day3Morning,
  );
  assert.equal(optedOut.eligible, false);
  assert.equal(optedOut.reason, 'opted_out');

  // Disabled or deleted -> NOT eligible
  const disabled = evaluateInactivityReminder(
    {
      uid: 'u1',
      email: 'learner@example.com',
      displayName: 'Test',
      emailRemindersEnabled: true,
      accountDisabled: true,
      timezone: 'Africa/Abidjan',
      lastActivityAtMs: day1Evening,
    },
    day3Morning,
  );
  assert.equal(disabled.eligible, false);
  assert.equal(disabled.reason, 'disabled_or_deleted');

  // Missing email -> NOT eligible
  const noEmail = evaluateInactivityReminder(
    {
      uid: 'u1',
      email: '',
      displayName: 'Test',
      emailRemindersEnabled: true,
      timezone: 'Africa/Abidjan',
      lastActivityAtMs: day1Evening,
    },
    day3Morning,
  );
  assert.equal(noEmail.eligible, false);
  assert.equal(noEmail.reason, 'no_email');
});

// 6. courseStudio: teaching modes, objectives, category templates & Firestore attachment cap
runTest('courseStudio preserves 3 teaching modes, objectives, and Firestore attachment limit', () => {
  assert.equal(MAX_LESSON_ATTACHMENTS, 15);
  assert.equal(CATEGORY_PEDAGOGICAL_TEMPLATES.length, 10);
  assert.ok(getCategoryPedagogicalTemplate('Grammaire portugaise'));
  assert.ok(getCategoryPedagogicalTemplate('Verbes et conjugaison'));
  assert.ok(getCategoryPedagogicalTemplate('Prononciation'));

  // Plain-text legacy lesson stays backward-compatible
  const legacy = parseLessonStructuredContent('Une explication simple en français.');
  assert.equal(legacy.isStructured, false);
  assert.equal(legacy.teachingMode, 'mixed');
  assert.equal(legacy.frExplanation, 'Une explication simple en français.');

  // Structured voice-mode lesson round-trips cleanly
  const serialized = serializeLessonStructuredContent({
    teachingMode: 'voice',
    objectives: 'Maîtriser la prononciation des voyelles nasales',
    categoryNotes: 'Accent tonique sur l’avant-dernière syllabe',
    ptText: 'pão, mão, coração',
    frExplanation: 'Écoutez attentivement.',
    conjugationTable: '',
    pedagogicalNotes: '',
    ptDifferences: '',
  });
  const parsed = parseLessonStructuredContent(serialized);
  assert.equal(parsed.isStructured, true);
  assert.equal(parsed.teachingMode, 'voice');
  assert.equal(parsed.objectives, 'Maîtriser la prononciation des voyelles nasales');
  assert.equal(parsed.categoryNotes, 'Accent tonique sur l’avant-dernière syllabe');
  assert.equal(parsed.ptText, 'pão, mão, coração');
});

// 7. exerciseFormats: matching & ordering stay compatible with firestore.rules
runTest('exerciseFormats encodes matching and ordering within firestore.rules constraints', () => {
  const matchPayload = encodeMatchingExercisePayload(
    [
      { left: 'Bom dia', right: 'Bonjour' },
      { left: 'Obrigado', right: 'Merci' },
      { left: 'Adeus', right: 'Au revoir' },
    ],
    'Salutations essentielles',
  );
  // Firestore rule allows only base 6 types: matching uses 'qcm'
  assert.equal(matchPayload.type, 'qcm');
  assert.ok(matchPayload.options.length <= 6);
  assert.ok(matchPayload.correctAnswer.length <= 400);
  const matchEx: Exercise = {
    ...sampleExercises[0],
    ...matchPayload,
  };
  assert.equal(getLogicalExerciseType(matchEx), 'matching');
  assert.equal(getLogicalExerciseHint(matchEx), 'Salutations essentielles');
  assert.equal(parseMatchingPairs(matchEx).length, 3);

  const rightAns = encodeMatchingAnswer(
    { 'Bom dia': 'Bonjour', Obrigado: 'Merci', Adeus: 'Au revoir' },
    ['Bom dia', 'Obrigado', 'Adeus'],
  );
  assert.equal(isMatchingAnswerCorrect(matchEx, rightAns), true);
  assert.equal(isMatchingAnswerCorrect(matchEx, 'Bom dia=>Merci||Obrigado=>Bonjour'), false);

  const partialAns = encodeMatchingAnswer({ 'Bom dia': 'Bonjour' }, ['Bom dia']);
  assert.deepEqual(getUnansweredQuestionNumbers([matchEx], { [matchEx.id]: partialAns }), [1]);

  const orderPayload = encodeOrderingExercisePayload(['Eu', 'gosto', 'de', 'Lisboa.'], 'Présent simple');
  assert.equal(orderPayload.type, 'fill_blank');
  assert.ok(orderPayload.options.length <= 6);
  const orderEx: Exercise = {
    ...sampleExercises[1],
    ...orderPayload,
  };
  assert.equal(getLogicalExerciseType(orderEx), 'ordering');
  assert.equal(getLogicalExerciseHint(orderEx), 'Présent simple');
  assert.deepEqual(parseOrderingSegments(orderEx), ['Eu', 'gosto', 'de', 'Lisboa.']);
  assert.equal(isOrderingAnswerCorrect(orderEx, 'Eu gosto de Lisboa.'), true);
  assert.equal(isOrderingAnswerCorrect(orderEx, 'Lisboa. de gosto Eu'), false);

  const scrambled = deterministicShuffle(['Eu', 'gosto', 'de', 'Lisboa.'], 'order-seed-1');
  assert.equal(scrambled.length, 4);
  assert.notDeepEqual(scrambled, ['Eu', 'gosto', 'de', 'Lisboa.']);
});

console.log('All app feature tests passed.');
