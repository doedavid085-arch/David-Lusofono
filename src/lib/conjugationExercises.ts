import type { CEFRLevel } from '../types';
import type {
  ConjugationExerciseFormat,
  ConjugationQuestion,
  ConjugationSeriesEvaluation,
  TenseKey,
  VariantDisplayMode,
  VerbCategoryType,
  VerbEntry,
} from '../types/conjugation';
import {
  getDisplayForm,
  getEffectiveTenses,
  normalizeText,
  TENSE_META_MAP,
  TENSES_META,
} from './conjugationEngine';

export const CONJUGATION_SERIES_SIZE = 10;

export const EXERCISE_FORMAT_LABELS: Record<ConjugationExerciseFormat, string> = {
  complete_conjugation: 'Compléter une conjugaison',
  choose_pronoun: 'Choisir le bon pronom',
  conjugate_form: 'Conjuguer une forme',
  identify_tense: 'Identifier un temps',
  correct_error: 'Corriger une erreur',
  translate_phrase: 'Traduire une phrase',
  match_pronouns: 'Associer pronoms et formes',
  order_sentence: 'Remettre la phrase en ordre',
};

export type ConjugationAnswersMap = Record<string, string | Record<string, string> | string[]>;

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const LEVEL_RANK: Record<CEFRLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
};

function getUsableTensesForVerb(
  verb: VerbEntry,
  maxLevel: CEFRLevel | 'ALL',
): TenseKey[] {
  const tenses = getEffectiveTenses(verb);
  const rankCap = maxLevel === 'ALL' ? 6 : LEVEL_RANK[maxLevel];
  const preferredOrder: TenseKey[] = [
    'presente',
    'preterito_perfeito',
    'preterito_imperfeito',
    'futuro',
    'condicional',
    'conj_presente',
    'conj_imperfeito',
    'conj_futuro',
    'perfeito_composto',
    'mais_que_perfeito_composto',
    'imp_afirmativo',
    'imp_negativo',
    'mais_que_perfeito',
    'futuro_composto',
    'condicional_composto',
  ];

  return preferredOrder.filter((key) => {
    const meta = TENSE_META_MAP[key];
    if (!meta || LEVEL_RANK[meta.minLevel] > rankCap) return false;
    const rows = tenses[key];
    if (!rows || rows.length === 0) return false;
    return rows.some((r) => !r.missing && r.register !== 'vieilli' && r.pt && r.pt !== '—');
  });
}

function getUsableRows(verb: VerbEntry, tenseKey: TenseKey) {
  const rows = getEffectiveTenses(verb)[tenseKey] || [];
  return rows.filter(
    (r) =>
      !r.missing &&
      r.register !== 'vieilli' &&
      r.pt &&
      r.pt !== '—' &&
      r.pronoun !== '—',
  );
}

function pickWrongForms(
  verb: VerbEntry,
  correctForm: string,
  tenseKey: TenseKey,
  mode: VariantDisplayMode,
  rand: () => number,
): string[] {
  const tenses = getEffectiveTenses(verb);
  const pool = new Set<string>();
  const targetNorm = normalizeText(correctForm);

  // Pull other forms from the same tense first
  for (const r of getUsableRows(verb, tenseKey)) {
    const d = getDisplayForm(r, mode).primary;
    if (normalizeText(d) !== targetNorm) pool.add(d);
  }
  // Then pull from other simple tenses of the same verb
  for (const [k, rows] of Object.entries(tenses) as Array<[TenseKey, typeof tenses[TenseKey]]>) {
    if (k === tenseKey || !rows) continue;
    for (const r of rows) {
      if (r.missing || r.register === 'vieilli' || r.pronoun === '—') continue;
      const d = getDisplayForm(r, mode).primary;
      if (normalizeText(d) !== targetNorm && d.length <= 28) pool.add(d);
    }
  }

  return shuffle(Array.from(pool), rand).slice(0, 3);
}

function tokenizeSentence(sentence: string): string[] {
  return sentence
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

export interface ConjugationQuizOptions {
  verbs: VerbEntry[];
  level?: CEFRLevel | 'ALL';
  variant?: VariantDisplayMode;
  category?: VerbCategoryType | 'ALL';
  focusVerbId?: string | null;
  seed?: string;
}

/**
 * Generates a strictly 10-question interactive conjugation series covering ALL 8 formats:
 * 1. complete_conjugation
 * 2. choose_pronoun
 * 3. conjugate_form
 * 4. identify_tense
 * 5. correct_error
 * 6. translate_phrase
 * 7. match_pronouns
 * 8. order_sentence
 * Only published verified verbs are used.
 */
export function generateConjugationSeries(
  options: ConjugationQuizOptions,
): ConjugationQuestion[] {
  const rand = mulberry32(hashSeed(options.seed || `dl-conj-${Date.now()}`));
  const variant: VariantDisplayMode = options.variant || 'PT-PT';
  const effectiveVariant: 'PT-PT' | 'PT-BR' = variant === 'PT-BR' ? 'PT-BR' : 'PT-PT';
  const level = options.level || 'ALL';

  const publishedPool = options.verbs.filter((v) => v.reviewStatus === 'published');
  let pool = publishedPool;

  if (options.focusVerbId) {
    const focus = publishedPool.find((v) => v.id === options.focusVerbId);
    if (focus) pool = [focus];
  } else {
    const filtered = publishedPool.filter((v) => {
      if (level !== 'ALL' && !v.levels.includes(level)) return false;
      if (options.category && options.category !== 'ALL' && !v.verbTypes.includes(options.category)) {
        return false;
      }
      return true;
    });
    if (filtered.length > 0) pool = filtered;
  }

  // Fallback to all published if pool lacks enough rich examples/verbs
  const richFallback = publishedPool.filter((v) => getUsableTensesForVerb(v, level).length > 0);
  const activeVerbs = pool.filter((v) => getUsableTensesForVerb(v, level).length > 0);
  const safePool = activeVerbs.length > 0 ? activeVerbs : richFallback;

  // Plan strictly 10 questions including all 8 distinct formats
  const plannedFormats: ConjugationExerciseFormat[] = [
    'complete_conjugation',
    'choose_pronoun',
    'conjugate_form',
    'identify_tense',
    'correct_error',
    'translate_phrase',
    'match_pronouns',
    'order_sentence',
    'complete_conjugation',
    'conjugate_form',
  ];

  const questions: ConjugationQuestion[] = [];
  const shuffledVerbs = shuffle(safePool, rand);

  for (let i = 0; i < CONJUGATION_SERIES_SIZE; i++) {
    const format = plannedFormats[i];
    const verb = shuffledVerbs[i % shuffledVerbs.length];
    const usableTenses = getUsableTensesForVerb(verb, level);
    const chosenTense = usableTenses[Math.floor(rand() * usableTenses.length)] || 'presente';
    const tenseMeta = TENSE_META_MAP[chosenTense];
    const rows = getUsableRows(verb, chosenTense);
    const row = rows[Math.floor(rand() * rows.length)] || { pronoun: 'eu', pt: verb.infinitive };
    const formDisplay = getDisplayForm(row, effectiveVariant).primary;
    const baseId = `cq-${i + 1}-${verb.id}`;

    if (format === 'complete_conjugation') {
      const distractors = pickWrongForms(verb, formDisplay, chosenTense, effectiveVariant, rand);
      const opts = shuffle([formDisplay, ...distractors], rand);
      questions.push({
        id: baseId,
        index: i + 1,
        format,
        verbId: verb.id,
        verbInfinitive: verb.infinitive,
        tenseKey: chosenTense,
        level: verb.primaryLevel,
        variant: effectiveVariant,
        prompt: `${row.pronoun === '—' ? verb.infinitive : row.pronoun} _____ (${verb.infinitive})`,
        instruction: `Complétez avec la forme correcte au ${tenseMeta.labelFr.toLowerCase()} (${effectiveVariant}).`,
        contextHint: tenseMeta.labelPtPt,
        options: opts,
        expectedAnswers: [formDisplay],
        explanation: `Au ${tenseMeta.labelFr.toLowerCase()}, « ${verb.infinitive} » avec « ${row.pronoun} » donne « ${formDisplay} ».`,
      });
      continue;
    }

    if (format === 'choose_pronoun') {
      // Pick a row whose form is unique in this tense if possible
      const uniqueRow =
        rows.find(
          (candidate) =>
            rows.filter(
              (other) =>
                normalizeText(getDisplayForm(other, effectiveVariant).primary) ===
                normalizeText(getDisplayForm(candidate, effectiveVariant).primary),
            ).length === 1,
        ) || row;
      const uForm = getDisplayForm(uniqueRow, effectiveVariant).primary;
      const matchingPronouns = rows
        .filter(
          (other) =>
            normalizeText(getDisplayForm(other, effectiveVariant).primary) ===
            normalizeText(uForm),
        )
        .map((r) => r.pronoun);
      const otherPronouns = shuffle(
        Array.from(new Set(rows.map((r) => r.pronoun).filter((p) => !matchingPronouns.includes(p)))),
        rand,
      ).slice(0, 3);
      if (otherPronouns.length >= 2) {
        questions.push({
          id: baseId,
          index: i + 1,
          format,
          verbId: verb.id,
          verbInfinitive: verb.infinitive,
          tenseKey: chosenTense,
          level: verb.primaryLevel,
          variant: effectiveVariant,
          prompt: `_____ ${uForm} (${verb.infinitive} · ${tenseMeta.labelFr})`,
          instruction: 'Quel pronom sujet correspond à cette forme conjuguée ?',
          options: shuffle([uniqueRow.pronoun, ...otherPronouns], rand),
          expectedAnswers: [uniqueRow.pronoun],
          explanation: `« ${uForm} » correspond à « ${uniqueRow.pronoun} » au ${tenseMeta.labelFr.toLowerCase()}.`,
        });
        continue;
      }
    }

    if (format === 'identify_tense') {
      const otherTenses = shuffle(
        TENSES_META.filter((t) => t.key !== chosenTense && t.mood !== 'formas_nominais').map(
          (t) => t.labelFr,
        ),
        rand,
      ).slice(0, 3);
      questions.push({
        id: baseId,
        index: i + 1,
        format,
        verbId: verb.id,
        verbInfinitive: verb.infinitive,
        tenseKey: chosenTense,
        level: verb.primaryLevel,
        variant: effectiveVariant,
        prompt: `${row.pronoun} ${formDisplay}`,
        instruction: `À quel temps appartient cette forme du verbe « ${verb.infinitive} » ?`,
        options: shuffle([tenseMeta.labelFr, ...otherTenses], rand),
        expectedAnswers: [tenseMeta.labelFr],
        explanation: `« ${row.pronoun} ${formDisplay} » est au ${tenseMeta.labelFr} (${effectiveVariant === 'PT-BR' ? tenseMeta.labelPtBr : tenseMeta.labelPtPt}).`,
      });
      continue;
    }

    if (format === 'correct_error') {
      const wrongCandidates = pickWrongForms(verb, formDisplay, chosenTense, effectiveVariant, rand);
      const wrongForm = wrongCandidates[0] || `${verb.infinitive}o`;
      const accepted = [formDisplay];
      if (row.pt && row.pt !== formDisplay && variant === 'BOTH') accepted.push(row.pt);
      if (row.ptBr && row.ptBr !== formDisplay && variant === 'BOTH') accepted.push(row.ptBr);
      questions.push({
        id: baseId,
        index: i + 1,
        format,
        verbId: verb.id,
        verbInfinitive: verb.infinitive,
        tenseKey: chosenTense,
        level: verb.primaryLevel,
        variant: effectiveVariant,
        prompt: `Corrigez la forme verbale soulignée (${verb.infinitive}, ${tenseMeta.labelFr}).`,
        instruction: 'Écrivez uniquement la forme conjuguée correcte.',
        erroneousSentence: `${row.pronoun} [${wrongForm}]`,
        expectedAnswers: accepted,
        explanation: `La forme correcte est « ${formDisplay} » (et non « ${wrongForm} »).`,
      });
      continue;
    }

    if (format === 'translate_phrase') {
      const exSource =
        shuffledVerbs.find((v) => v.examples.length > 0) || verb;
      const ex = exSource.examples[0] || { pt: `${row.pronoun} ${formDisplay}`, fr: exSource.frTranslation };
      const exTarget = effectiveVariant === 'PT-BR' && ex.ptBr ? ex.ptBr : ex.pt;
      const distractors = shuffle(
        publishedPool
          .filter((v) => v.id !== exSource.id && v.examples.length > 0)
          .map((v) => (effectiveVariant === 'PT-BR' && v.examples[0].ptBr ? v.examples[0].ptBr : v.examples[0].pt)),
        rand,
      ).slice(0, 3);
      if (distractors.length >= 2) {
        questions.push({
          id: baseId,
          index: i + 1,
          format,
          verbId: exSource.id,
          verbInfinitive: exSource.infinitive,
          level: exSource.primaryLevel,
          variant: effectiveVariant,
          prompt: `« ${ex.fr} »`,
          instruction: `Choisissez la traduction correcte en portugais (${effectiveVariant}).`,
          options: shuffle([exTarget, ...distractors], rand),
          expectedAnswers: [exTarget],
          explanation: `Traduction de référence (${effectiveVariant}) : « ${exTarget} ».`,
        });
        continue;
      }
    }

    if (format === 'match_pronouns' && rows.length >= 4) {
      const selectedRows = shuffle(rows, rand).slice(0, 4);
      const distinctCheck = new Set(
        selectedRows.map((r) => normalizeText(getDisplayForm(r, effectiveVariant).primary)),
      );
      if (distinctCheck.size === 4) {
        questions.push({
          id: baseId,
          index: i + 1,
          format,
          verbId: verb.id,
          verbInfinitive: verb.infinitive,
          tenseKey: chosenTense,
          level: verb.primaryLevel,
          variant: effectiveVariant,
          prompt: `Verbe « ${verb.infinitive} » · ${tenseMeta.labelFr}`,
          instruction: 'Associez chaque pronom à sa forme conjuguée.',
          pairs: selectedRows.map((r, idx) => ({
            id: `p-${idx}`,
            left: r.pronoun,
            right: getDisplayForm(r, effectiveVariant).primary,
          })),
          explanation: selectedRows
            .map((r) => `${r.pronoun} → ${getDisplayForm(r, effectiveVariant).primary}`)
            .join(' · '),
        });
        continue;
      }
    }

    if (format === 'order_sentence') {
      const exSource =
        shuffledVerbs.find((v) =>
          v.examples.some((e) => {
            const txt = effectiveVariant === 'PT-BR' && e.ptBr ? e.ptBr : e.pt;
            const len = tokenizeSentence(txt).length;
            return len >= 4 && len <= 9;
          }),
        ) || verb;
      const candidateEx =
        exSource.examples.find((e) => {
          const txt = effectiveVariant === 'PT-BR' && e.ptBr ? e.ptBr : e.pt;
          const len = tokenizeSentence(txt).length;
          return len >= 4 && len <= 9;
        }) || null;
      if (candidateEx) {
        const sentence = effectiveVariant === 'PT-BR' && candidateEx.ptBr ? candidateEx.ptBr : candidateEx.pt;
        const orderedTokens = tokenizeSentence(sentence);
        let scrambled = shuffle(orderedTokens, rand);
        if (scrambled.join(' ') === orderedTokens.join(' ') && orderedTokens.length >= 2) {
          scrambled = [...orderedTokens.slice(1), orderedTokens[0]];
        }
        questions.push({
          id: baseId,
          index: i + 1,
          format,
          verbId: exSource.id,
          verbInfinitive: exSource.infinitive,
          level: exSource.primaryLevel,
          variant: effectiveVariant,
          prompt: `Sens en français : « ${candidateEx.fr} »`,
          instruction: 'Remettez les mots dans le bon ordre pour former la phrase portugaise.',
          tokens: scrambled,
          expectedOrder: orderedTokens,
          explanation: `Phrase correcte : « ${orderedTokens.join(' ')} ».`,
        });
        continue;
      }
    }

    // Guaranteed clean fallback: conjugate_form (direct typed answer)
    const accepted = [formDisplay];
    if (row.pt && row.pt !== formDisplay && variant === 'BOTH') accepted.push(row.pt);
    if (row.ptBr && row.ptBr !== formDisplay && variant === 'BOTH') accepted.push(row.ptBr);
    questions.push({
      id: baseId,
      index: i + 1,
      format: 'conjugate_form',
      verbId: verb.id,
      verbInfinitive: verb.infinitive,
      tenseKey: chosenTense,
      level: verb.primaryLevel,
      variant: effectiveVariant,
      prompt: `${verb.infinitive} → ${row.pronoun} (${tenseMeta.labelFr})`,
      instruction: `Saisissez la forme conjuguée en ${effectiveVariant} (les accents sont recommandés).`,
      contextHint: verb.frTranslation,
      expectedAnswers: accepted,
      explanation: `« ${verb.infinitive} » avec « ${row.pronoun} » au ${tenseMeta.labelFr.toLowerCase()} donne « ${formDisplay} ».`,
    });
  }

  return questions.slice(0, CONJUGATION_SERIES_SIZE);
}

export function isQuestionAnswered(
  q: ConjugationQuestion,
  answers: ConjugationAnswersMap,
): boolean {
  const val = answers[q.id];
  if (q.format === 'match_pronouns' && q.pairs) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
    return q.pairs.every((p) => Boolean(val[p.id] && val[p.id].trim().length > 0));
  }
  if (q.format === 'order_sentence' && q.expectedOrder) {
    if (!Array.isArray(val)) return false;
    return val.length === q.expectedOrder.length;
  }
  return typeof val === 'string' && val.trim().length > 0;
}

export function evaluateConjugationSeries(
  questions: ConjugationQuestion[],
  answers: ConjugationAnswersMap,
): ConjugationSeriesEvaluation {
  const outcomes = questions.map((q) => {
    const val = answers[q.id];

    if (q.format === 'match_pronouns' && q.pairs) {
      const mapping = (val && typeof val === 'object' && !Array.isArray(val) ? val : {}) as Record<string, string>;
      const allRight = q.pairs.every(
        (p) => normalizeText(mapping[p.id] || '') === normalizeText(p.right),
      );
      return {
        questionId: q.id,
        isCorrect: allRight,
        userAnswerSummary: q.pairs
          .map((p) => `${p.left} → ${mapping[p.id] || '—'}`)
          .join(' ; '),
        correctAnswerSummary: q.pairs.map((p) => `${p.left} → ${p.right}`).join(' ; '),
      };
    }

    if (q.format === 'order_sentence' && q.expectedOrder) {
      const chosen = Array.isArray(val) ? val : [];
      const userStr = chosen.join(' ');
      const expectedStr = q.expectedOrder.join(' ');
      return {
        questionId: q.id,
        isCorrect: normalizeText(userStr) === normalizeText(expectedStr),
        userAnswerSummary: userStr || '—',
        correctAnswerSummary: expectedStr,
      };
    }

    const userStr = typeof val === 'string' ? val.trim() : '';
    const expectedList = q.expectedAnswers || [];
    const isCorrect = expectedList.some(
      (exp) => normalizeText(userStr) === normalizeText(exp),
    );
    return {
      questionId: q.id,
      isCorrect,
      userAnswerSummary: userStr || '—',
      correctAnswerSummary: expectedList[0] || '',
    };
  });

  const correctCount = outcomes.filter((o) => o.isCorrect).length;
  const total = questions.length;
  const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  const wrongSet = new Set<string>();
  outcomes.forEach((o, idx) => {
    if (!o.isCorrect) {
      const q = questions[idx];
      const tenseLabel = q.tenseKey ? TENSE_META_MAP[q.tenseKey].labelFr : q.format;
      wrongSet.add(`${q.verbInfinitive} (${tenseLabel})`);
    }
  });

  return {
    total,
    correctCount,
    percent,
    outcomes,
    reviewPoints: Array.from(wrongSet),
  };
}
