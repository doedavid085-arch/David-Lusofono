export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type CEFRLevelOrAll = CEFRLevel | 'ALL';
export type VariantChoice = 'PT-PT' | 'PT-BR';
export type ContentVariant = 'PT-PT' | 'PT-BR' | 'BOTH';
export type ExerciseType =
  | 'qcm'
  | 'translation'
  | 'dictation'
  | 'fill_blank'
  | 'conjugation'
  | 'error_correction';
export type ThemeMode = 'light' | 'dark';
export type MediaKind = 'video' | 'pdf' | 'document' | 'image' | 'audio' | 'external_link';
export type ChallengeCategory = 'vocabulaire' | 'grammaire' | 'traduction' | 'comprehension' | 'mixte';
export type AnnouncementType = 'info' | 'new_course' | 'event' | 'challenge';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  preferredVariant: VariantChoice;
  currentLevel: CEFRLevel;
  dailyGoalLessons: number;
  themePreference: ThemeMode;
  streakCurrent?: number;
  streakBest?: number;
  lastChallengeDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  categoryId?: string;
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

export interface AttachmentItem {
  title: string;
  url: string;
  kind?: MediaKind;
  sourceType?: 'uploaded' | 'external';
  fileName?: string;
  sizeBytes?: number;
  mimeType?: string;
  allowDownload?: boolean;
  role?: 'teacher_voice' | 'resource';
  voiceLanguage?: 'FR' | 'PT' | 'FR+PT';
  durationSeconds?: number;
  note?: string;
}

export interface VocabularyItem {
  term: string;
  translation: string;
  note?: string;
  example?: string;
  audioUrl?: string;
  audioUrlPtPt?: string;
  audioUrlPtBr?: string;
}

export interface ExampleItem {
  pt: string;
  fr: string;
  context?: string;
  audioUrl?: string;
  audioUrlPtPt?: string;
  audioUrlPtBr?: string;
}

export interface Lesson {
  id: string;
  courseId: string;
  moduleId: string;
  chapter?: string;
  categoryId?: string;
  level: CEFRLevel;
  variant: ContentVariant;
  title: string;
  summary: string;
  order: number;
  durationMinutes: number;
  seriesTimeLimitSeconds?: number;
  published: boolean;
  videoUrl: string;
  illustrationUrl?: string;
  attachments?: AttachmentItem[];
  explanation: string;
  grammarRules: string;
  vocabulary: VocabularyItem[];
  examples: ExampleItem[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'database' | 'starter';
}

export interface MediaAsset {
  id: string;
  title: string;
  description?: string;
  pedagogicalNote?: string;
  thumbnailUrl?: string;
  kind: MediaKind;
  folder?: string;
  mimeType?: string;
  sizeBytes?: number;
  storagePath?: string;
  url: string;
  level: CEFRLevelOrAll;
  variant: ContentVariant;
  linkedCourseId?: string;
  linkedModuleId?: string;
  linkedLessonId?: string;
  linkedExerciseId?: string;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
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
  audioUrl?: string;
  audioUrlPtPt?: string;
  audioUrlPtBr?: string;
  audioText?: string;
  videoUrl?: string;
  videoThumbnailUrl?: string;
  videoTitle?: string;
  videoExplanation?: string;
  showVideoAfterAttempt?: boolean;
  options: string[];
  correctAnswer: string;
  acceptedAnswers: string[];
  explanation: string;
  points: number;
  timeLimitSeconds?: number;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'database' | 'starter';
}

export interface ChallengeQuestion {
  id: string;
  type: 'qcm' | 'translation' | 'fill_blank' | 'comprehension' | 'conjugation' | 'error_correction';
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  videoUrl?: string;
  videoThumbnailUrl?: string;
  videoExplanation?: string;
  audioUrl?: string;
  audioUrlPtPt?: string;
  audioUrlPtBr?: string;
  audioText?: string;
}

export interface DailyChallenge {
  id: string;
  dateKey: string;
  title: string;
  description?: string;
  level: CEFRLevelOrAll;
  variant: ContentVariant;
  category: ChallengeCategory;
  videoUrl?: string;
  videoThumbnailUrl?: string;
  videoExplanation?: string;
  questions: ChallengeQuestion[];
  timeLimitSeconds?: number;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChallengeAttempt {
  id: string;
  userId: string;
  challengeId: string;
  dateKey: string;
  challengeTitle?: string;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  createdAt?: unknown;
}

export interface PollOption {
  id: string;
  label: string;
}

export interface Poll {
  id: string;
  question: string;
  description?: string;
  options: PollOption[];
  allowMultiple: boolean;
  oneResponsePerUser: boolean;
  startDate: string;
  endDate: string;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PollVote {
  id: string;
  pollId: string;
  userId: string;
  optionIds: string[];
  createdAt?: unknown;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  type: AnnouncementType;
  pinned: boolean;
  published: boolean;
  imageUrl?: string;
  actionLabel?: string;
  actionTarget?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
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

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  qcm: 'QCM',
  translation: 'Traduction',
  dictation: 'Dictée',
  fill_blank: 'Texte à trous',
  conjugation: 'Conjugaison',
  error_correction: 'Correction d’erreur',
};

export const MEDIA_KIND_LABELS: Record<MediaKind, string> = {
  video: 'Vidéo',
  pdf: 'PDF',
  document: 'Document Word',
  image: 'Image',
  audio: 'Audio',
  external_link: 'Lien externe',
};

export const CHALLENGE_CATEGORY_LABELS: Record<ChallengeCategory, string> = {
  vocabulaire: 'Vocabulaire',
  grammaire: 'Grammaire',
  traduction: 'Traduction',
  comprehension: 'Compréhension',
  mixte: 'Mixte',
};

export const ANNOUNCEMENT_TYPE_LABELS: Record<AnnouncementType, string> = {
  info: 'Information',
  new_course: 'Nouveau cours',
  event: 'Activité',
  challenge: 'Défi quotidien',
};

export const CEFR_LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const DEFAULT_SERIES_SIZE = 10;

export const CEFR_LABELS: Record<CEFRLevel, { name: string; subtitle: string }> = {
  A1: { name: 'Découverte', subtitle: 'Premiers mots, salutations et présent simple' },
  A2: { name: 'Survie', subtitle: 'Situations quotidiennes, passé composé et voyages' },
  B1: { name: 'Intermédiaire', subtitle: 'Conversation fluide, récits et nuances usuelles' },
  B2: { name: 'Avancé', subtitle: 'Argumentation, subjonctif et registres variés' },
  C1: { name: 'Autonome', subtitle: 'Précision stylistique, médias et monde professionnel' },
  C2: { name: 'Maîtrise', subtitle: 'Expression idiomatique, littérature et rhétorique' },
};

export const ADMIN_EMAIL = 'doedavid456@gmail.com';
export const ADMIN_UID = 'UZmPyYKcmpVaklheiXDN5KQzjG13';
export const DEFAULT_REMINDER_TIMEZONE = 'Africa/Abidjan';

export interface StandardCategorySeed {
  name: string;
  description: string;
  order: number;
}

export const STANDARD_COURSE_CATEGORIES: StandardCategorySeed[] = [
  {
    name: 'Verbes et conjugaison',
    description: 'Temps verbaux, verbes réguliers et irréguliers, accords et emplois en contexte.',
    order: 1,
  },
  {
    name: 'Grammaire portugaise',
    description: 'Structures de phrases, prépositions, pronoms, articles et règles essentielles.',
    order: 2,
  },
  {
    name: 'Vocabulaire',
    description: 'Lexique thématique du quotidien, du voyage, des études et de la vie sociale.',
    order: 3,
  },
  {
    name: 'Expressions portugaises',
    description: 'Tournures idiomatiques, nuances culturelles et différences PT-PT / PT-BR.',
    order: 4,
  },
  {
    name: 'Compréhension orale',
    description: 'Écoute active de dialogues, récits et documents audio authentiques.',
    order: 5,
  },
  {
    name: 'Prononciation',
    description: 'Sons, accents toniques, voyelles nasales et rythmes européen et brésilien.',
    order: 6,
  },
  {
    name: 'Lecture et compréhension écrite',
    description: 'Textes progressifs, articles, récits courts et stratégies de lecture.',
    order: 7,
  },
  {
    name: 'Production écrite',
    description: 'Rédaction guidée, messages, synthèses et argumentation écrite.',
    order: 8,
  },
  {
    name: 'Culture lusophone',
    description: 'Histoire, traditions, musique et sociétés du monde lusophone.',
    order: 9,
  },
  {
    name: 'Portugais professionnel et spécialisé',
    description: 'Communication au travail, réunions, correspondance et lexique spécialisé.',
    order: 10,
  },
];

export const WHATSAPP_NUMBER = '2250171343473';
export const WHATSAPP_DISPLAY = '+225 0171343473';
export const WHATSAPP_MESSAGE =
  "Bonjour David, je suis apprenant sur DAVID LUSÓFONO et j'aimerais obtenir de l'aide.";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

export type LiveSessionStatus = 'scheduled' | 'live' | 'ended' | 'cancelled';

export interface LiveSession {
  id: string;
  title: string;
  theme: string;
  description: string;
  level: CEFRLevelOrAll;
  variant: ContentVariant;
  scheduledAt: unknown;
  durationMinutes: number;
  maxParticipants: number;
  status: LiveSessionStatus;
  teacherName?: string;
  roomName?: string;
  roomUrl?: string;
  startedAt?: unknown;
  expiresAt?: unknown;
  endedAt?: unknown;
  reminder30mSent?: boolean;
  reminderStartSent?: boolean;
  liveNotified?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LiveParticipant {
  id: string;
  sessionId: string;
  uid: string;
  displayName: string;
  role: 'host' | 'learner';
  presence: 'joined' | 'left';
  mutedByHost: boolean;
  leftAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LiveUsageSummary {
  monthKey: string;
  usedMinutes: number;
  ongoingReservedMinutes: number;
  effectiveUsedMinutes: number;
  capMinutes: number;
  remainingMinutes: number;
  usagePercent: number;
  alertLevel: 'ok' | 'warn' | 'critical' | 'blocked';
  blockedForNewSessions: boolean;
  meetingsCount: number;
  ongoingMeetingsCount: number;
  maxParticipantsLimit: number;
  maxDurationMinutesLimit: number;
  cloudRecordingEnabled: boolean;
  pushConfigured: boolean;
  pushSubscribersCount: number;
  recentMeetings: {
    room: string;
    startedAtMs: number;
    participantMinutes: number;
    ongoing: boolean;
    maxParticipants: number;
  }[];
  checkedAtMs: number;
}

export const LIVE_MONTHLY_CAP_MINUTES = 9000;
export const LIVE_MAX_PARTICIPANTS = 15;
export const LIVE_MAX_DURATION_MINUTES = 60;

export const LIVE_SESSION_STATUS_LABELS: Record<LiveSessionStatus, string> = {
  scheduled: 'Programmé',
  live: 'En direct',
  ended: 'Terminé',
  cancelled: 'Annulé',
};

export const HERO_IMAGE = '/src/assets/images/hero_lusofono_lisbon_1798615218252.jpg';
export const RIO_HERO_IMAGE = '/src/assets/images/hero_rio_coast_editorial_1798641408326.jpg';
export const STUDY_DESK_IMAGE = '/src/assets/images/pedagogy_study_desk_1798641408562.jpg';
export const PT_PT_IMAGE = '/src/assets/images/variant_pt_pt_1798615216564.jpg';
export const PT_BR_IMAGE = '/src/assets/images/variant_pt_br_1798615217874.jpg';
export const DAVID_PORTRAIT = '/src/assets/images/david_mentor_portrait_1798615218677.jpg';
