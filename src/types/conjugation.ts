import type { CEFRLevel, ContentVariant } from '../types';

export type VerbCategoryType =
  | 'regulier'
  | 'irregulier'
  | 'auxiliaire'
  | 'pronominal'
  | 'reflechi'
  | 'impersonnel'
  | 'defectif'
  | 'unipersonnel'
  | 'orthographique'
  | 'alternance_vocalique';

export type VerbGroup = '-AR' | '-ER' | '-IR' | '-OR' | 'irregulier';

export type VerbReviewStatus = 'draft' | 'validated' | 'published';

export type UsageRegister =
  | 'courant'
  | 'soutenu'
  | 'litteraire'
  | 'vieilli'
  | 'regional'
  | 'rare';

export type MoodKey =
  | 'indicativo'
  | 'conjuntivo'
  | 'imperativo'
  | 'formas_nominais';

export type TenseKey =
  // Indicativo — simples
  | 'presente'
  | 'preterito_perfeito'
  | 'preterito_imperfeito'
  | 'mais_que_perfeito'
  | 'futuro'
  | 'condicional'
  // Indicativo — compostos
  | 'perfeito_composto'
  | 'mais_que_perfeito_composto'
  | 'futuro_composto'
  | 'condicional_composto'
  // Conjuntivo / Subjuntivo — simples
  | 'conj_presente'
  | 'conj_imperfeito'
  | 'conj_futuro'
  // Conjuntivo / Subjuntivo — compostos
  | 'conj_perfeito_composto'
  | 'conj_mais_que_perfeito_composto'
  | 'conj_futuro_composto'
  // Imperativo
  | 'imp_afirmativo'
  | 'imp_negativo'
  // Formas nominais e pessoais
  | 'inf_impessoal'
  | 'inf_pessoal'
  | 'gerundio'
  | 'participio';

export type VariantDisplayMode = 'PT-PT' | 'PT-BR' | 'BOTH';

export interface ConjugationFormEntry {
  /** Ex: 'eu', 'tu', 'ele / ela / você', 'nós', 'vós', 'eles / elas / vocês', or '—' for nominal */
  pronoun: string;
  /** Standard Portuguese form (PT-PT when both variants differ) */
  pt: string;
  /** PT-BR form ONLY when genuinely different from PT-PT */
  ptBr?: string;
  /** Optional usage register note (ex: 'vieilli', 'litteraire', 'rare') */
  register?: UsageRegister;
  /** Short pedagogical note on this specific form */
  note?: string;
  /** True for non-existent / unused forms (ex: defective or impersonal verbs) */
  missing?: boolean;
}

export interface VerbExample {
  pt: string;
  /** Filled ONLY when PT-BR phrasing genuinely differs from PT-PT */
  ptBr?: string;
  fr: string;
  context?: string;
  tenseLabel?: string;
}

export interface VerbIdiom {
  pt: string;
  ptBr?: string;
  fr: string;
  note?: string;
}

export interface VerbDoubleParticiple {
  regular: string;
  /** Short/irregular form in PT-PT (e.g. 'aceite') */
  shortPt?: string;
  /** Short/irregular form in PT-BR (e.g. 'aceito') */
  shortBr?: string;
  note: string;
}

export interface VerbExtraTable {
  id: string;
  title: string;
  subtitle?: string;
  rows: ConjugationFormEntry[];
}

export interface VerbSense {
  meaning: string;
  construction?: string;
  preposition?: string;
  context?: string;
  examplePt: string;
  examplePtBr?: string;
  exampleFr: string;
  ptVsBrNote?: string;
}

export interface VerbEntry {
  /** Stable slug id (e.g. 'ser', 'falar', 'chamar-se') */
  id: string;
  /** Firestore lesson doc id when persisted/overridden in Firestore */
  firestoreId?: string;
  infinitive: string;
  frTranslation: string;
  /** Secondary French translations for polysemous verbs (e.g. ficar: ['devenir', 'se trouver']) */
  secondaryMeanings?: string[];
  /** Detailed distinct senses with constructions and examples */
  senses?: VerbSense[];
  verbTypes: VerbCategoryType[];
  group: VerbGroup;
  /** Multiple CEFR levels allowed (do not lock multi-use verbs to a single level) */
  levels: CEFRLevel[];
  primaryLevel: CEFRLevel;
  auxiliary?: string;
  isFrequent?: boolean;
  /** Usually 'BOTH', or 'PT-PT' / 'PT-BR' if specific to one variant */
  variant: ContentVariant;
  reviewStatus: VerbReviewStatus;
  validatedBy?: string;
  validatedAt?: string;
  prepositions: string[];
  constructions: string[];
  uses: string[];
  examples: VerbExample[];
  grammarNotes: string;
  francophoneMistakes: string[];
  idioms: VerbIdiom[];
  /** Explicit notes comparing PT-PT and PT-BR (always honest — notes when identical!) */
  ptVsBrNotes: string;
  doubleParticiple?: VerbDoubleParticiple;
  /** Optional custom/extra pedagogical tables attached to this verb */
  extraTables?: VerbExtraTable[];
  /** Full conjugation tables by TenseKey */
  tenses: Partial<Record<TenseKey, ConjugationFormEntry[]>>;
  /** If true, regular forms are computed cleanly by the engine when a tense is absent */
  autoRegular?: boolean;
  /** Optional reflexive pronoun rule ('enclise_pt_proclise_br') */
  reflexiveBase?: string;
  /** Order in encyclopedia */
  order?: number;
  source: 'builtin' | 'firestore';
}

export interface TenseMetadata {
  key: TenseKey;
  mood: MoodKey;
  labelFr: string;
  labelPtPt: string;
  labelPtBr: string;
  isCompound: boolean;
  defaultRegister?: UsageRegister;
  minLevel: CEFRLevel;
  descriptionFr: string;
  frEquivalence: string;
}

export interface MoodMetadata {
  key: MoodKey;
  labelFr: string;
  labelPtPt: string;
  labelPtBr: string;
  descriptionFr: string;
}

export interface PronounGuide {
  pronoun: string;
  personLabel: string;
  ptPtUsage: string;
  ptBrUsage: string;
  register: UsageRegister;
  verbAgreement: string;
  examplePtPt: string;
  examplePtBr: string;
  exampleFr: string;
}

export interface ConjugationGuideLesson {
  id: string;
  title: string;
  levels: CEFRLevel[];
  category:
    | 'reguliers'
    | 'irreguliers'
    | 'orthographe'
    | 'alternance'
    | 'pronominaux'
    | 'auxiliaires'
    | 'periphrases'
    | 'composes'
    | 'participes'
    | 'constructions';
  summary: string;
  keyPoints: string[];
  rules: { heading: string; explanation: string; examples: { pt: string; ptBr?: string; fr: string }[] }[];
  ptVsBrNote?: string;
  commonMistake?: string;
  relatedVerbIds: string[];
}

export interface ConjugatedFormAnalysis {
  verb: VerbEntry;
  mood: MoodKey;
  tense: TenseKey;
  tenseLabelFr: string;
  pronoun: string;
  form: string;
  variantNote: 'identique' | 'PT-PT' | 'PT-BR';
  isExact: boolean;
}

export interface VerbSearchResult {
  verb: VerbEntry;
  matchReasons: string[];
  formAnalyses: ConjugatedFormAnalysis[];
  score: number;
}

export type ConjugationExerciseFormat =
  | 'complete_conjugation'
  | 'choose_pronoun'
  | 'conjugate_form'
  | 'identify_tense'
  | 'correct_error'
  | 'translate_phrase'
  | 'match_pronouns'
  | 'order_sentence';

export interface ConjugationMatchPair {
  id: string;
  left: string;
  right: string;
}

export interface ConjugationQuestion {
  id: string;
  index: number;
  format: ConjugationExerciseFormat;
  verbId: string;
  verbInfinitive: string;
  tenseKey?: TenseKey;
  level: CEFRLevel;
  variant: VariantDisplayMode;
  prompt: string;
  instruction: string;
  contextHint?: string;
  /** Multiple choice options (for complete_conjugation, choose_pronoun, identify_tense, translate_phrase) */
  options?: string[];
  /** Expected text answer(s) (accepted variants, case/whitespace normalized) */
  expectedAnswers?: string[];
  /** Sentence with visible error (for correct_error) */
  erroneousSentence?: string;
  /** Pairs (for match_pronouns) */
  pairs?: ConjugationMatchPair[];
  /** Scrambled tokens (for order_sentence) */
  tokens?: string[];
  /** Canonical ordered sentence (for order_sentence) */
  expectedOrder?: string[];
  explanation: string;
}

export interface ConjugationQuestionOutcome {
  questionId: string;
  isCorrect: boolean;
  userAnswerSummary: string;
  correctAnswerSummary: string;
}

export interface ConjugationSeriesEvaluation {
  total: number;
  correctCount: number;
  percent: number;
  outcomes: ConjugationQuestionOutcome[];
  reviewPoints: string[];
}
