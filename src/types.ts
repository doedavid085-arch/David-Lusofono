export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type VariantChoice = 'PT-PT' | 'PT-BR';
export type ContentVariant = 'PT-PT' | 'PT-BR' | 'BOTH';
export type ExerciseType = 'qcm' | 'translation' | 'fill_blank' | 'error_correction';
export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  preferredVariant: VariantChoice;
  currentLevel: CEFRLevel;
  dailyGoalLessons: number;
  themePreference: ThemeMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  level: CEFRLevel;
  variant: ContentVariant;
  order: number;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'database' | 'starter';
}

export interface CourseModule {
  id: string;
  courseId: string;
  title: string;
  description: string;
  order: number;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'database' | 'starter';
}

export interface VocabularyItem {
  term: string;
  translation: string;
  note?: string;
  example?: string;
}

export interface ExampleItem {
  pt: string;
  fr: string;
  context?: string;
}

export interface Lesson {
  id: string;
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
  vocabulary: VocabularyItem[];
  examples: ExampleItem[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'database' | 'starter';
}

export interface Exercise {
  id: string;
  lessonId: string;
  courseId: string;
  level: CEFRLevel;
  variant: ContentVariant;
  type: ExerciseType;
  order: number;
  prompt: string;
  sentenceWithGap: string;
  options: string[];
  correctAnswer: string;
  acceptedAnswers: string[];
  explanation: string;
  points: number;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'database' | 'starter';
}

export interface LessonProgress {
  id: string;
  userId: string;
  lessonId: string;
  courseId: string;
  level: CEFRLevel;
  variant: VariantChoice;
  lessonTitle: string;
  status: 'started' | 'completed';
  lastScore: number;
  bestScore: number;
  completedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExerciseResult {
  id: string;
  userId: string;
  lessonId: string;
  courseId: string;
  level: CEFRLevel;
  lessonTitle: string;
  scorePercent: number;
  pointsEarned: number;
  pointsTotal: number;
  correctCount: number;
  totalQuestions: number;
  dateKey: string;
  createdAt?: unknown;
}

export const CEFR_LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const CEFR_LABELS: Record<CEFRLevel, { name: string; subtitle: string }> = {
  A1: { name: 'Découverte', subtitle: 'Premiers mots, salutations et présent simple' },
  A2: { name: 'Survie', subtitle: 'Situations quotidiennes, passé composé et voyages' },
  B1: { name: 'Intermédiaire', subtitle: 'Conversation fluide, récits et nuances usuelles' },
  B2: { name: 'Avancé', subtitle: 'Argumentation, subjonctif et registres variés' },
  C1: { name: 'Autonome', subtitle: 'Précision stylistique, médias et monde professionnel' },
  C2: { name: 'Maîtrise', subtitle: 'Expression idiomatique, littérature et rhétorique' },
};

export const ADMIN_EMAIL = 'doedavid456@gmail.com';
export const WHATSAPP_NUMBER = '2250171343473';
export const WHATSAPP_DISPLAY = '+225 0171343473';
export const WHATSAPP_MESSAGE =
  "Bonjour David, je suis apprenant sur DAVID LUSÓFONO et j'aimerais obtenir de l'aide.";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

export const HERO_IMAGE = '/src/assets/images/hero_lusofono_lisbon_1798615218252.jpg';
export const PT_PT_IMAGE = '/src/assets/images/variant_pt_pt_1798615216564.jpg';
export const PT_BR_IMAGE = '/src/assets/images/variant_pt_br_1798615217874.jpg';
export const DAVID_PORTRAIT = '/src/assets/images/david_mentor_portrait_1798615218677.jpg';
