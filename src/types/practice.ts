import type { CEFRLevel } from '../types';

export type PracticeWorkshopId =
  | 'conjugation'
  | 'grammar'
  | 'vocabulary'
  | 'listening'
  | 'reading'
  | 'writing'
  | 'speaking'
  | 'translation'
  | 'games';

export type PracticeSkillKey =
  | 'conjugation'
  | 'grammar'
  | 'vocabulary'
  | 'listening'
  | 'reading'
  | 'writing'
  | 'speaking'
  | 'translation';

export type PracticeVariant = 'PT-PT' | 'PT-BR';

export type PracticeQuestionKind =
  | 'mcq'
  | 'error_fix'
  | 'fill_blank'
  | 'association'
  | 'dictation'
  | 'scramble'
  | 'order_words'
  | 'category'
  | 'definition'
  | 'expression_context'
  | 'translation_fr_pt'
  | 'translation_pt_fr';

export interface PracticeQuestion {
  id: string;
  workshop: PracticeWorkshopId;
  skill: PracticeSkillKey;
  kind: PracticeQuestionKind;
  level: CEFRLevel;
  theme?: string;
  register?: 'courant' | 'formel' | 'familier' | 'academique' | 'professionnel';
  promptFr: string;
  promptPt?: string;
  promptPtBr?: string;
  audioTextPt?: string;
  audioTextPtBr?: string;
  passageFr?: string;
  passagePt?: string;
  passagePtBr?: string;
  options?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  explanationFr: string;
  mistakeTipFr?: string;
  ptVsBrNote?: string;
  revisionHintFr?: string;
  wordChips?: string[];
}

export interface PracticeVocabItem {
  pt: string;
  ptBr?: string;
  fr: string;
  examplePt?: string;
  examplePtBr?: string;
  exampleFr?: string;
  note?: string;
}

export interface ReadingTextEntry {
  id: string;
  title: string;
  level: CEFRLevel;
  genre: string;
  register: string;
  textPt: string;
  textPtBr?: string;
  summaryPromptFr: string;
  grammarFocusFr: string;
  vocabulary: PracticeVocabItem[];
  questions: PracticeQuestion[];
}

export interface ListeningDialogueEntry {
  id: string;
  title: string;
  level: CEFRLevel;
  contextFr: string;
  lines: { speaker: string; pt: string; ptBr?: string; fr: string }[];
  dictationSentencePt: string;
  dictationSentencePtBr?: string;
  questions: PracticeQuestion[];
}

export interface WritingPromptEntry {
  id: string;
  title: string;
  level: CEFRLevel;
  format:
    | 'phrase'
    | 'paragraphe'
    | 'email'
    | 'lettre_formelle'
    | 'dialogue'
    | 'resume'
    | 'essai'
    | 'reformulation'
    | 'professionnel';
  objectiveFr: string;
  instructionsFr: string;
  minWords: number;
  maxWords: number;
  checklistFr: string[];
  keyVocabulary: PracticeVocabItem[];
  modelPt: string;
  modelPtBr: string;
  modelFr: string;
  notesFr: string;
}

export interface SpeakingPromptEntry {
  id: string;
  title: string;
  level: CEFRLevel;
  mode: 'repetition' | 'lecture_voix_haute' | 'presentation' | 'prononciation';
  instructionsFr: string;
  targetTextPt: string;
  targetTextPtBr?: string;
  translationFr: string;
  phoneticTipsFr: string[];
  durationSecHint: number;
}

export interface RealSituationDialogueLine {
  speaker: string;
  role: 'other' | 'learner';
  pt: string;
  ptBr?: string;
  fr: string;
}

export interface RealSituationEntry {
  id: string;
  number: number;
  title: string;
  shortLabel: string;
  level: CEFRLevel;
  iconKey: string;
  // All 10 mandatory pedagogical elements:
  contextFr: string;
  objectiveFr: string;
  vocabulary: PracticeVocabItem[];
  keyExpressions: PracticeVocabItem[];
  instructionsFr: string;
  dialogue: RealSituationDialogueLine[];
  learnerTaskPromptFr: string;
  sampleLearnerPromptPt: string;
  expectedKeywords: string[];
  expectedVerbs: string[];
  politenessMarkers: string[];
  correctionFr: string;
  naturalAlternativePt: string;
  naturalAlternativePtBr: string;
  reinvestmentActivityFr: string;
}

export interface ConversationTurnRule {
  id: string;
  interlocutorPt: string;
  interlocutorPtBr?: string;
  interlocutorFr: string;
  goalFr: string;
  hintsPt: string[];
  expectedKeywords: string[];
  expectedVerbs?: string[];
  politenessRecommended?: boolean;
  sampleIdealPt: string;
  sampleIdealPtBr: string;
  ptVsBrTipFr?: string;
}

export interface ConversationScenarioEntry {
  id: string;
  title: string;
  settingFr: string;
  variant: PracticeVariant;
  level: CEFRLevel;
  roleInterlocutorFr: string;
  roleLearnerFr: string;
  turns: ConversationTurnRule[];
}

export interface PracticeAttemptRecord {
  id: string;
  timestamp: string;
  workshop: PracticeWorkshopId;
  skill: PracticeSkillKey;
  level: CEFRLevel;
  title: string;
  score: number;
  total: number;
  percent: number;
  missedPrompts: string[];
  recommendationFr?: string;
}

export interface PracticeProgressStore {
  attempts: PracticeAttemptRecord[];
  completedSituations: string[];
  completedWritingIds: string[];
  completedSpeakingIds: string[];
  updatedAt: string;
}

export type CustomPracticeKind = 'quiz_question' | 'reading_text' | 'writing_prompt' | 'situation_note';

export interface CustomPracticeActivity {
  id: string;
  firestoreId?: string;
  kind: CustomPracticeKind;
  workshop: PracticeWorkshopId;
  level: CEFRLevel;
  title: string;
  summary: string;
  status: 'draft' | 'published';
  promptFr: string;
  promptPt?: string;
  promptPtBr?: string;
  options?: string[];
  correctAnswer?: string;
  explanationFr: string;
  naturalAlternativePt?: string;
  naturalAlternativePtBr?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
}
