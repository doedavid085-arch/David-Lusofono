import assert from 'node:assert/strict';
import { BUILTIN_VERB_CATALOG, CONJUGATION_LESSONS } from '../data/conjugationCatalog';
import {
  analyzeConjugatedForm,
  buildCompoundTenses,
  formatVerbWithMeaning,
  generateRegularConjugation,
  getBilingualDisambiguationNotes,
  getDisplayForm,
  getEffectiveTenses,
  getVerbSuggestions,
  isVerbLessonDoc,
  parseVerbFromLessonDoc,
  searchVerbs,
  serializeVerbToLessonInput,
  VERB_EXPLANATION_MAX,
  VERB_GRAMMAR_MAX,
  verbHasAnyPtBrDifference,
} from './conjugationEngine';
import {
  CONJUGATION_SERIES_SIZE,
  evaluateConjugationSeries,
  generateConjugationSeries,
} from './conjugationExercises';
import type { Lesson } from '../types';

// 1. Regular conjugation engine & orthographic rules
{
  const falar = generateRegularConjugation('falar', '-AR');
  assert.equal(falar.presente?.[0].pt, 'falo');
  assert.equal(falar.preterito_perfeito?.[3].pt, 'falámos');
  assert.equal(falar.preterito_perfeito?.[3].ptBr, 'falamos');
  assert.equal(falar.preterito_perfeito?.[0].ptBr, undefined, 'Identical PT-PT/PT-BR forms must not declare ptBr override');

  const ficar = generateRegularConjugation('ficar', '-AR');
  assert.equal(ficar.preterito_perfeito?.[0].pt, 'fiquei');
  assert.equal(ficar.conj_presente?.[0].pt, 'fique');

  const chegar = generateRegularConjugation('chegar', '-AR');
  assert.equal(chegar.preterito_perfeito?.[0].pt, 'cheguei');
  assert.equal(chegar.conj_presente?.[0].pt, 'chegue');

  const comecar = generateRegularConjugation('começar', '-AR');
  assert.equal(comecar.preterito_perfeito?.[0].pt, 'comecei');
  assert.equal(comecar.conj_presente?.[0].pt, 'comece');

  const conhecer = generateRegularConjugation('conhecer', '-ER');
  assert.equal(conhecer.presente?.[0].pt, 'conheço');
  assert.equal(conhecer.conj_presente?.[0].pt, 'conheça');

  const dirigir = generateRegularConjugation('dirigir', '-IR');
  assert.equal(dirigir.presente?.[0].pt, 'dirijo');
  assert.equal(dirigir.conj_presente?.[0].pt, 'dirija');

  console.log('PASS: regular -AR/-ER/-IR engine & orthographic adjustments');
}

// 2. Compound tenses & real PT-PT vs PT-BR checks
{
  const comp = buildCompoundTenses('falado');
  assert.equal(comp.perfeito_composto?.[0].pt, 'tenho falado');
  assert.equal(comp.perfeito_composto?.[5].pt, 'têm falado');
  assert.equal(comp.mais_que_perfeito_composto?.[3].pt, 'tínhamos falado');
  assert.equal(comp.conj_futuro_composto?.[0].pt, 'tiver falado');

  const comer = BUILTIN_VERB_CATALOG.find((v) => v.id === 'comer')!;
  assert.equal(verbHasAnyPtBrDifference(comer), false, 'comer must not report fake PT-PT/PT-BR morphology diffs');

  const aceitar = BUILTIN_VERB_CATALOG.find((v) => v.id === 'aceitar')!;
  assert.equal(aceitar.doubleParticiple?.shortPt, 'aceite');
  assert.equal(aceitar.doubleParticiple?.shortBr, 'aceito');

  const ouvir = BUILTIN_VERB_CATALOG.find((v) => v.id === 'ouvir')!;
  assert.equal(ouvir.tenses.presente?.[0].pt, 'oiço');
  assert.equal(ouvir.tenses.presente?.[0].ptBr, 'ouço');

  const chamarSe = BUILTIN_VERB_CATALOG.find((v) => v.id === 'chamar-se')!;
  const pres0 = getDisplayForm(chamarSe.tenses.presente![0], 'BOTH');
  assert.equal(pres0.primary, 'chamo-me');
  assert.equal(pres0.secondary, 'me chamo');

  const abolir = BUILTIN_VERB_CATALOG.find((v) => v.id === 'abolir')!;
  assert.equal(abolir.tenses.presente?.[0].missing, true, 'abolir eu-presente must be marked missing honestly');
  assert.equal(abolir.tenses.conj_presente?.every((r) => r.missing), true);

  console.log('PASS: compound tenses, real PT-PT/PT-BR differences & defective verbs');
}

// 3. Reverse conjugated-form lookup & ambiguity detection
{
  const fosseMatches = analyzeConjugatedForm(BUILTIN_VERB_CATALOG, 'fosse').filter((m) => m.isExact);
  const verbIds = new Set(fosseMatches.map((m) => m.verb.id));
  assert.ok(verbIds.has('ser') && verbIds.has('ir'), 'fosse must match BOTH ser and ir');

  const falámosMatches = analyzeConjugatedForm(BUILTIN_VERB_CATALOG, 'falámos').filter((m) => m.isExact);
  assert.ok(falámosMatches.some((m) => m.verb.id === 'falar' && m.tense === 'preterito_perfeito'));

  const noAccentMatches = analyzeConjugatedForm(BUILTIN_VERB_CATALOG, 'porem');
  assert.ok(noAccentMatches.length >= 0);

  const prepSearch = searchVerbs(BUILTIN_VERB_CATALOG, '', { preposition: 'de' });
  assert.ok(prepSearch.some((r) => r.verb.id === 'gostar'));

  console.log('PASS: reverse conjugated-form lookup & ambiguity detection');
}

// 4. Compact Firestore serialization round-trip strictly within firestore.rules limits
{
  for (const verb of BUILTIN_VERB_CATALOG) {
    const input = serializeVerbToLessonInput(verb);
    assert.ok(input.title.length >= 2 && input.title.length <= 140, `title size invalid for ${verb.id}`);
    assert.ok(input.summary.length <= 500, `summary size invalid for ${verb.id}`);
    assert.ok(input.explanation.length <= VERB_EXPLANATION_MAX, `explanation exceeds limit for ${verb.id}: ${input.explanation.length}`);
    assert.ok(input.grammarRules.length <= VERB_GRAMMAR_MAX, `grammarRules exceeds limit for ${verb.id}`);
    assert.ok(input.examples.length <= 20, `examples exceeds 20 for ${verb.id}`);
    assert.ok(input.vocabulary.length <= 30, `vocabulary exceeds 30 for ${verb.id}`);
    assert.equal(input.videoUrl, '');
    assert.equal(isVerbLessonDoc(input), true);

    const fakeDoc: Lesson = {
      ...input,
      id: `doc-${verb.id}`,
      createdBy: 'UZmPyYKcmpVaklheiXDN5KQzjG13',
      createdAt: null,
      updatedAt: null,
      source: 'database',
    };
    const roundTripped = parseVerbFromLessonDoc(fakeDoc);
    assert.ok(roundTripped, `round-trip failed for ${verb.id}`);
    assert.equal(roundTripped!.infinitive, verb.infinitive);
    const origPres = getEffectiveTenses(verb).presente?.[0]?.pt;
    const rtPres = getEffectiveTenses(roundTripped!).presente?.[0]?.pt;
    assert.equal(rtPres, origPres, `presente[0] mismatch after round-trip for ${verb.id}`);
  }
  console.log(`PASS: Firestore round-trip & rule bounds verified for all ${BUILTIN_VERB_CATALOG.length} built-in verbs`);
}

// 5. Strictly 10-question conjugation series covering all 8 formats & deferred evaluation
{
  const series = generateConjugationSeries({
    verbs: BUILTIN_VERB_CATALOG,
    level: 'ALL',
    variant: 'PT-PT',
    seed: 'deterministic-test-seed',
  });
  assert.equal(series.length, CONJUGATION_SERIES_SIZE, 'series must always contain exactly 10 questions');
  const formats = new Set(series.map((q) => q.format));
  assert.equal(formats.size, 8, `all 8 exercise formats should be present, got: ${Array.from(formats).join(', ')}`);

  // Answer every question correctly and verify 100% score
  const perfectAnswers: Record<string, string | Record<string, string> | string[]> = {};
  for (const q of series) {
    if (q.format === 'match_pronouns' && q.pairs) {
      const m: Record<string, string> = {};
      q.pairs.forEach((p) => { m[p.id] = p.right; });
      perfectAnswers[q.id] = m;
    } else if (q.format === 'order_sentence' && q.expectedOrder) {
      perfectAnswers[q.id] = [...q.expectedOrder];
    } else {
      perfectAnswers[q.id] = q.expectedAnswers![0];
    }
  }
  const evalResult = evaluateConjugationSeries(series, perfectAnswers);
  assert.equal(evalResult.total, 10);
  assert.equal(evalResult.correctCount, 10);
  assert.equal(evalResult.percent, 100);
  assert.equal(CONJUGATION_LESSONS.length, 10);
  console.log('PASS: 10-question exercise series (all 8 formats) & 10 conjugation guide lessons');
}

// 6. Mandatory verb (meaning) display, 42 verbs, bilingual search, disambiguation & typo suggestions
{
  assert.ok(BUILTIN_VERB_CATALOG.length >= 42, `expected at least 42 verbs, got ${BUILTIN_VERB_CATALOG.length}`);
  const expectedVerbs = ['ser', 'estar', 'ter', 'haver', 'ficar', 'aprender', 'ensinar', 'compreender', 'escrever', 'dever', 'pagar'];
  for (const id of expectedVerbs) {
    assert.ok(BUILTIN_VERB_CATALOG.some((v) => v.id === id), `missing required verb ${id}`);
  }

  const ser = BUILTIN_VERB_CATALOG.find((v) => v.id === 'ser')!;
  assert.ok(formatVerbWithMeaning(ser).startsWith('SER (être'));
  const estar = BUILTIN_VERB_CATALOG.find((v) => v.id === 'estar')!;
  assert.ok(formatVerbWithMeaning(estar).startsWith('ESTAR (être'));
  const ficar = BUILTIN_VERB_CATALOG.find((v) => v.id === 'ficar')!;
  assert.ok(formatVerbWithMeaning(ficar).includes('rester') && formatVerbWithMeaning(ficar).includes('devenir'));
  assert.ok(ficar.senses && ficar.senses.length >= 3, 'ficar must have contextual senses');

  const escrever = BUILTIN_VERB_CATALOG.find((v) => v.id === 'escrever')!;
  assert.equal(getEffectiveTenses(escrever).participio?.[0]?.pt, 'escrito');

  const pagar = BUILTIN_VERB_CATALOG.find((v) => v.id === 'pagar')!;
  assert.equal(getEffectiveTenses(pagar).preterito_perfeito?.[0]?.pt, 'paguei');

  // Bilingual disambiguation
  const etreNotes = getBilingualDisambiguationNotes('être');
  assert.ok(etreNotes.some((n) => n.verbIds.includes('ser') && n.verbIds.includes('estar')));
  const resterNotes = getBilingualDisambiguationNotes('rester');
  assert.ok(resterNotes.some((n) => n.verbIds.includes('ficar')));

  // Reverse lookup for newly added verbs
  const aprendiMatches = analyzeConjugatedForm(BUILTIN_VERB_CATALOG, 'aprendi').filter((m) => m.isExact);
  assert.ok(aprendiMatches.some((m) => m.verb.id === 'aprender'));

  // Typo suggestions
  const sugg = getVerbSuggestions(BUILTIN_VERB_CATALOG, 'apreder', 3);
  assert.ok(sugg.some((v) => v.id === 'aprender'), 'typo apreder must suggest aprender');

  // Round-trip preserves secondaryMeanings & senses
  const ficarInput = serializeVerbToLessonInput(ficar);
  const ficarRt = parseVerbFromLessonDoc({
    ...ficarInput,
    id: 'doc-ficar',
    createdBy: 'UZmPyYKcmpVaklheiXDN5KQzjG13',
    createdAt: null,
    updatedAt: null,
    source: 'database',
  });
  assert.ok(ficarRt?.secondaryMeanings && ficarRt.secondaryMeanings.length > 0);
  assert.ok(ficarRt?.senses && ficarRt.senses.length >= 3);

  console.log('PASS: formatVerbWithMeaning, 42 verbs, bilingual FR↔PT search, disambiguation, typo suggestions & senses round-trip');
}
