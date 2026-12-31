import type { AttachmentItem, Course, Lesson } from '../types';
import { isPdfUrl, isValidHttpsUrl } from './videoUtils';

export type VoiceLanguage = 'FR' | 'PT' | 'FR+PT';

export const VOICE_LANGUAGE_LABELS: Record<VoiceLanguage, string> = {
  FR: 'Français',
  PT: 'Portugais',
  'FR+PT': 'Français & Portugais',
};

export const COURSE_PRIMARY_LANGUAGES = [
  'Français & Portugais',
  'Français',
  'Portugais (PT-PT)',
  'Portugais (PT-BR)',
] as const;

export interface CourseMetadata {
  plainDescription: string;
  objectives: string;
  illustrationUrl: string;
  primaryLanguage: string;
}

const COURSE_META_MARKER = '\n\n[[DL_META:';
const COURSE_META_SUFFIX = ']]';

/**
 * Encodes optional course metadata (objectives, illustration URL, primary language)
 * inside the existing Firestore `description` field (max 800 chars) so changes save
 * immediately under the strict published `firestore.rules` without requiring a rules deploy.
 */
export function serializeCourseDescription(meta: {
  description: string;
  objectives?: string;
  illustrationUrl?: string;
  primaryLanguage?: string;
}): string {
  const cleanDesc = meta.description.trim();
  const objectives = (meta.objectives || '').trim();
  const illustrationUrl = (meta.illustrationUrl || '').trim();
  const primaryLanguage = (meta.primaryLanguage || '').trim();

  if (!objectives && !illustrationUrl && (!primaryLanguage || primaryLanguage === 'Français & Portugais')) {
    return cleanDesc.slice(0, 800);
  }

  const payload: Record<string, string> = {};
  if (objectives) payload.o = objectives.slice(0, 260);
  if (illustrationUrl && isValidHttpsUrl(illustrationUrl)) payload.i = illustrationUrl.slice(0, 260);
  if (primaryLanguage && primaryLanguage !== 'Français & Portugais') payload.l = primaryLanguage.slice(0, 40);

  if (Object.keys(payload).length === 0) {
    return cleanDesc.slice(0, 800);
  }

  const marker = `${COURSE_META_MARKER}${JSON.stringify(payload)}${COURSE_META_SUFFIX}`;
  const availableForDesc = Math.max(40, 800 - marker.length);
  return `${cleanDesc.slice(0, availableForDesc)}${marker}`.slice(0, 800);
}

export function parseCourseMeta(course: Pick<Course, 'description'>): CourseMetadata {
  const raw = course.description || '';
  const idx = raw.indexOf(COURSE_META_MARKER);
  if (idx === -1 || !raw.endsWith(COURSE_META_SUFFIX)) {
    return {
      plainDescription: raw.trim(),
      objectives: '',
      illustrationUrl: '',
      primaryLanguage: 'Français & Portugais',
    };
  }

  const plainDescription = raw.slice(0, idx).trim();
  const jsonPart = raw.slice(idx + COURSE_META_MARKER.length, raw.length - COURSE_META_SUFFIX.length);
  try {
    const parsed = JSON.parse(jsonPart) as { o?: unknown; i?: unknown; l?: unknown };
    return {
      plainDescription,
      objectives: typeof parsed.o === 'string' ? parsed.o : '',
      illustrationUrl: typeof parsed.i === 'string' && isValidHttpsUrl(parsed.i) ? parsed.i : '',
      primaryLanguage: typeof parsed.l === 'string' && parsed.l.trim() ? parsed.l : 'Français & Portugais',
    };
  } catch {
    return {
      plainDescription: raw.trim(),
      objectives: '',
      illustrationUrl: '',
      primaryLanguage: 'Français & Portugais',
    };
  }
}

export const MAX_LESSON_ATTACHMENTS = 15;

export type TeachingMode = 'written' | 'voice' | 'mixed';

export const TEACHING_MODE_META: Record<
  TeachingMode,
  { label: string; shortLabel: string; description: string }
> = {
  written: {
    label: 'Mode A · Écrit uniquement',
    shortLabel: 'Écrit',
    description: 'Leçon rédigée complète (texte, tableaux, exemples). Aucun audio requis.',
  },
  voice: {
    label: 'Mode B · Vocal uniquement',
    shortLabel: 'Vocal',
    description: 'Cours centré sur l’explication vocale de l’enseignant (résumé court recommandé).',
  },
  mixed: {
    label: 'Mode C · Écrit + Vocal',
    shortLabel: 'Écrit + Vocal',
    description: 'Combine leçon écrite structurée et explication vocale facultative de l’enseignant.',
  },
};

export interface CategoryPedagogicalTemplate {
  name: string;
  helperTitle: string;
  helperHint: string;
  extraFieldLabel: string;
  extraFieldPlaceholder: string;
  starterPtTemplate: string;
  starterTableTemplate: string;
}

export const CATEGORY_PEDAGOGICAL_TEMPLATES: CategoryPedagogicalTemplate[] = [
  {
    name: 'Verbes et conjugaison',
    helperTitle: 'Aide · Verbes et conjugaison',
    helperHint: 'Renseignez l’infinitif, le groupe, le temps étudié, les verbes irréguliers et le tableau de conjugaison.',
    extraFieldLabel: 'Temps, groupe & terminaisons clés',
    extraFieldPlaceholder: 'Ex. Présent de l’indicatif · 1er groupe (-AR) · Verbes irréguliers fréquents…',
    starterPtTemplate: '### Verbo em destaque\n- **Infinitivo:** falar (parler)\n- **Frase modelo:** Eu falo português todos os dias.',
    starterTableTemplate: '| Pronome | Conjugação | Tradução |\n|---|---|---|\n| Eu | falo | je parle |\n| Tu / Você | falas / fala | tu parles |\n| Ele / Ela | fala | il / elle parle |\n| Nós | falamos | nous parlons |\n| Eles / Elas | falam | ils / elles parlent |',
  },
  {
    name: 'Grammaire portugaise',
    helperTitle: 'Aide · Grammaire portugaise',
    helperHint: 'Mettez en avant la règle principale, les exceptions, les accords et la comparaison avec le français.',
    extraFieldLabel: 'Règle clé & exceptions à retenir',
    extraFieldPlaceholder: 'Ex. Différence d’emploi, exceptions, pièges pour francophones…',
    starterPtTemplate: '### Exemplos da regra\n- **Correto:** Estou em Lisboa.\n- **Correto:** Sou professor de português.',
    starterTableTemplate: '| Uso | Exemplo PT | Tradução FR |\n|---|---|---|\n| Estado temporário | Estou cansado | Je suis fatigué |\n| Característica | Sou paciente | Je suis patient |',
  },
  {
    name: 'Vocabulaire',
    helperTitle: 'Aide · Vocabulaire thématique',
    helperHint: 'Organisez les mots par thème avec genre (o/a), pluriel et contexte d’usage PT-PT / PT-BR.',
    extraFieldLabel: 'Thème lexical & registre de langue',
    extraFieldPlaceholder: 'Ex. La maison · registre courant · faux amis à éviter…',
    starterPtTemplate: '### Palavras essenciais\n- **o café** (le café)\n- **a padaria** (la boulangerie)\n- **o autocarro (PT) / o ônibus (BR)** (le bus)',
    starterTableTemplate: '| Termo PT | Género / Plural | Tradução FR |\n|---|---|---|\n| o livro | os livros | le livre |\n| a casa | as casas | la maison |',
  },
  {
    name: 'Expressions portugaises',
    helperTitle: 'Aide · Expressions & idiomes',
    helperHint: 'Indiquez le sens littéral, le sens réel, le registre (familier/formel) et la variante PT-PT / PT-BR.',
    extraFieldLabel: 'Sens littéral, registre & équivalent FR',
    extraFieldPlaceholder: 'Ex. Familier · utilisé surtout à Lisbonne · équivalent FR…',
    starterPtTemplate: '### Expressão em contexto\n- **Expressão:** «Dar uma mãozinha»\n- **Frase:** Podes dar-me uma mãozinha com estas caixas?',
    starterTableTemplate: '| Expressão PT | Sentido literal | Equivalente FR |\n|---|---|---|\n| Estar nas nuvens | Être dans les nuages | Être distrait |',
  },
  {
    name: 'Compréhension orale',
    helperTitle: 'Aide · Compréhension orale',
    helperHint: 'Ajoutez la consigne d’écoute, la transcription (ou mots-clés) et les questions de repérage.',
    extraFieldLabel: 'Consigne d’écoute & repères sonores',
    extraFieldPlaceholder: 'Ex. Écoutez 2 fois : identifiez le lieu, l’horaire et l’intention…',
    starterPtTemplate: '### Transcrição / Diálogo\n- **Ana:** Bom dia! A que horas parte o comboio?\n- **João:** Parte às nove e meia.',
    starterTableTemplate: '| Expressão ouvida | Significado FR |\n|---|---|\n| A que horas? | À quelle heure ? |',
  },
  {
    name: 'Prononciation',
    helperTitle: 'Aide · Prononciation & phonétique',
    helperHint: 'Précisez les sons travaillés, l’accent tonique, les voyelles nasales et les écarts PT-PT / PT-BR.',
    extraFieldLabel: 'Sons ciblés & position de l’accent tonique',
    extraFieldPlaceholder: 'Ex. Diphtongue nasale -ão · réduction des voyelles atones en PT-PT…',
    starterPtTemplate: '### Pares para treinar\n- **ão:** pão, mão, coração\n- **lh / nh:** filho, trabalho, manhã, vinho',
    starterTableTemplate: '| Grafia | Som aproximado | Exemplo PT |\n|---|---|---|\n| lh | « li » mouillé | trabalho |\n| nh | « gn » français | manhã |',
  },
  {
    name: 'Lecture et compréhension écrite',
    helperTitle: 'Aide · Lecture & compréhension écrite',
    helperHint: 'Structurez le texte portugais, le lexique difficile et les questions de compréhension globale et fine.',
    extraFieldLabel: 'Objectif de lecture & questions de compréhension',
    extraFieldPlaceholder: 'Ex. Repérer les idées principales · questions Vrai/Faux…',
    starterPtTemplate: '## Texto de leitura\nLisboa é uma cidade cheia de luz, com colinas, elétricos amarelos e miradouros tranquilos sobre o rio Tejo.',
    starterTableTemplate: '| Pergunta | Pista no texto |\n|---|---|\n| Como é Lisboa? | cheia de luz |',
  },
  {
    name: 'Production écrite',
    helperTitle: 'Aide · Production écrite',
    helperHint: 'Proposez un sujet clair, le nombre de mots attendu, les connecteurs logiques et un modèle corrigé.',
    extraFieldLabel: 'Consigne de rédaction & critères de réussite',
    extraFieldPlaceholder: 'Ex. 80–120 mots · utiliser 3 connecteurs · formules de politesse…',
    starterPtTemplate: '### Conectores úteis\n- **Primeiro / Em primeiro lugar** (d’abord)\n- **Além disso** (de plus)\n- **Por isso** (c’est pourquoi)',
    starterTableTemplate: '| Parte do texto | Frase modelo PT |\n|---|---|\n| Abertura | Caro(a) amigo(a), |\n| Fecho | Com os melhores cumprimentos, |',
  },
  {
    name: 'Culture lusophone',
    helperTitle: 'Aide · Culture lusophone',
    helperHint: 'Situez le pays ou la région (Portugal, Brésil, Angola, Cap-Vert, Mozambique…), le contexte historique et le lexique culturel.',
    extraFieldLabel: 'Pays / région lusophone & contexte culturel',
    extraFieldPlaceholder: 'Ex. Portugal · fado & traditions · repères géographiques…',
    starterPtTemplate: '### Facto cultural\nO **fado** faz parte do património imaterial da humanidade e exprime sentimentos como a **saudade**.',
    starterTableTemplate: '| País | Capital | Curiosidade |\n|---|---|---|\n| Portugal | Lisboa | Elétricos históricos |\n| Brasil | Brasília | Samba e bossa nova |',
  },
  {
    name: 'Portugais professionnel et spécialisé',
    helperTitle: 'Aide · Portugais professionnel',
    helperHint: 'Précisez le secteur (réunions, e-mails, accueil client, droit, santé…), les formules formelles et un modèle réutilisable.',
    extraFieldLabel: 'Contexte métier & niveau de formalité',
    extraFieldPlaceholder: 'Ex. Rédiger un e-mail professionnel formel (O Senhor / A Senhora)…',
    starterPtTemplate: '### Modelo de e-mail\nExmo(a). Senhor(a),\nVenho por este meio confirmar a nossa reunião de terça-feira às 10h00.',
    starterTableTemplate: '| Situação | Fórmula profissional PT |\n|---|---|\n| Marcar reunião | Podemos agendar uma reunião? |\n| Agradecer | Agradeço desde já a atenção. |',
  },
];

export function getCategoryPedagogicalTemplate(
  categoryName?: string | null,
): CategoryPedagogicalTemplate | null {
  const normalized = (categoryName || '').trim().toLowerCase();
  if (!normalized) return null;
  return (
    CATEGORY_PEDAGOGICAL_TEMPLATES.find(
      (t) => t.name.toLowerCase() === normalized,
    ) ||
    CATEGORY_PEDAGOGICAL_TEMPLATES.find(
      (t) =>
        normalized.includes(t.name.toLowerCase().split(' ')[0]) ||
        t.name.toLowerCase().includes(normalized),
    ) ||
    null
  );
}

export interface StructuredLessonContent {
  isStructured: boolean;
  teachingMode: TeachingMode;
  objectives: string;
  categoryNotes: string;
  ptText: string;
  frExplanation: string;
  conjugationTable: string;
  pedagogicalNotes: string;
  ptDifferences: string;
}

const LESSON_STRUCT_START = '<!--DL_LESSON_V2-->';
const SECTION_TAGS = {
  teachingMode: ['<!--SEC:MODE-->', '<!--/SEC:MODE-->'],
  objectives: ['<!--SEC:OBJ-->', '<!--/SEC:OBJ-->'],
  categoryNotes: ['<!--SEC:CAT-->', '<!--/SEC:CAT-->'],
  ptText: ['<!--SEC:PT-->', '<!--/SEC:PT-->'],
  frExplanation: ['<!--SEC:FR-->', '<!--/SEC:FR-->'],
  conjugationTable: ['<!--SEC:CONJ-->', '<!--/SEC:CONJ-->'],
  pedagogicalNotes: ['<!--SEC:NOTE-->', '<!--/SEC:NOTE-->'],
  ptDifferences: ['<!--SEC:DIFF-->', '<!--/SEC:DIFF-->'],
} as const;

function extractSection(raw: string, open: string, close: string): string {
  const s = raw.indexOf(open);
  if (s === -1) return '';
  const contentStart = s + open.length;
  const e = raw.indexOf(close, contentStart);
  if (e === -1) return '';
  return raw.slice(contentStart, e).trim();
}

function normalizeTeachingMode(raw: string): TeachingMode {
  if (raw === 'written' || raw === 'voice' || raw === 'mixed') return raw;
  return 'mixed';
}

/**
 * Encodes structured bilingual lesson blocks inside the existing Firestore `explanation`
 * field (max 12000 chars) while staying 100% backward-compatible with plain-text lessons
 * and strict published `firestore.rules`.
 */
export function serializeLessonStructuredContent(
  content: Omit<StructuredLessonContent, 'isStructured' | 'teachingMode' | 'objectives' | 'categoryNotes'> & {
    teachingMode?: TeachingMode;
    objectives?: string;
    categoryNotes?: string;
  },
): string {
  const teachingMode = content.teachingMode || 'mixed';
  const objectives = (content.objectives || '').trim();
  const categoryNotes = (content.categoryNotes || '').trim();
  const ptText = content.ptText.trim();
  const frExplanation = content.frExplanation.trim();
  const conjugationTable = content.conjugationTable.trim();
  const pedagogicalNotes = content.pedagogicalNotes.trim();
  const ptDifferences = content.ptDifferences.trim();

  // Keep pure plain French lessons simple if no extra structured sections or explicit mode are set
  if (
    teachingMode === 'mixed' &&
    !objectives &&
    !categoryNotes &&
    !ptText &&
    !conjugationTable &&
    !pedagogicalNotes &&
    !ptDifferences
  ) {
    return frExplanation.slice(0, 12000);
  }

  const parts: string[] = [LESSON_STRUCT_START];
  if (teachingMode !== 'mixed') {
    parts.push(`${SECTION_TAGS.teachingMode[0]}\n${teachingMode}\n${SECTION_TAGS.teachingMode[1]}`);
  }
  if (objectives) parts.push(`${SECTION_TAGS.objectives[0]}\n${objectives}\n${SECTION_TAGS.objectives[1]}`);
  if (categoryNotes) parts.push(`${SECTION_TAGS.categoryNotes[0]}\n${categoryNotes}\n${SECTION_TAGS.categoryNotes[1]}`);
  if (ptText) parts.push(`${SECTION_TAGS.ptText[0]}\n${ptText}\n${SECTION_TAGS.ptText[1]}`);
  if (frExplanation) parts.push(`${SECTION_TAGS.frExplanation[0]}\n${frExplanation}\n${SECTION_TAGS.frExplanation[1]}`);
  if (conjugationTable) parts.push(`${SECTION_TAGS.conjugationTable[0]}\n${conjugationTable}\n${SECTION_TAGS.conjugationTable[1]}`);
  if (pedagogicalNotes) parts.push(`${SECTION_TAGS.pedagogicalNotes[0]}\n${pedagogicalNotes}\n${SECTION_TAGS.pedagogicalNotes[1]}`);
  if (ptDifferences) parts.push(`${SECTION_TAGS.ptDifferences[0]}\n${ptDifferences}\n${SECTION_TAGS.ptDifferences[1]}`);

  return parts.join('\n\n').slice(0, 12000);
}

export function parseLessonStructuredContent(rawExplanation: string): StructuredLessonContent {
  const raw = rawExplanation || '';
  if (!raw.startsWith(LESSON_STRUCT_START)) {
    return {
      isStructured: false,
      teachingMode: 'mixed',
      objectives: '',
      categoryNotes: '',
      ptText: '',
      frExplanation: raw.trim(),
      conjugationTable: '',
      pedagogicalNotes: '',
      ptDifferences: '',
    };
  }

  return {
    isStructured: true,
    teachingMode: normalizeTeachingMode(
      extractSection(raw, SECTION_TAGS.teachingMode[0], SECTION_TAGS.teachingMode[1]),
    ),
    objectives: extractSection(raw, SECTION_TAGS.objectives[0], SECTION_TAGS.objectives[1]),
    categoryNotes: extractSection(raw, SECTION_TAGS.categoryNotes[0], SECTION_TAGS.categoryNotes[1]),
    ptText: extractSection(raw, SECTION_TAGS.ptText[0], SECTION_TAGS.ptText[1]),
    frExplanation: extractSection(raw, SECTION_TAGS.frExplanation[0], SECTION_TAGS.frExplanation[1]),
    conjugationTable: extractSection(raw, SECTION_TAGS.conjugationTable[0], SECTION_TAGS.conjugationTable[1]),
    pedagogicalNotes: extractSection(raw, SECTION_TAGS.pedagogicalNotes[0], SECTION_TAGS.pedagogicalNotes[1]),
    ptDifferences: extractSection(raw, SECTION_TAGS.ptDifferences[0], SECTION_TAGS.ptDifferences[1]),
  };
}

/**
 * Extracts a Google Drive file ID from common sharing/view/preview/download URLs.
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host !== 'drive.google.com' && host !== 'docs.google.com') return null;

  const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (fileMatch) return fileMatch[1];

  const docsMatch = parsed.pathname.match(/\/document\/d\/([a-zA-Z0-9_-]{10,})/);
  if (docsMatch) return docsMatch[1];

  const queryId = parsed.searchParams.get('id');
  if (queryId && /^[a-zA-Z0-9_-]{10,}$/.test(queryId)) return queryId;

  return null;
}

export interface PdfEmbedInfo {
  kind: 'gdrive' | 'direct' | 'invalid';
  previewUrl: string | null;
  downloadUrl: string | null;
  label: string;
}

export function getPdfEmbedInfo(rawUrl: string): PdfEmbedInfo {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || !isValidHttpsUrl(trimmed)) {
    return { kind: 'invalid', previewUrl: null, downloadUrl: null, label: 'Lien invalide' };
  }

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return {
      kind: 'gdrive',
      previewUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${driveId}`,
      label: 'Google Drive (PDF)',
    };
  }

  return {
    kind: 'direct',
    previewUrl: trimmed,
    downloadUrl: trimmed,
    label: isPdfUrl(trimmed) ? 'PDF direct HTTPS' : 'Document HTTPS',
  };
}

export interface AudioEmbedInfo {
  kind: 'gdrive' | 'direct' | 'invalid';
  playUrl: string | null;
  downloadUrl: string | null;
  label: string;
}

export function getAudioEmbedInfo(rawUrl: string): AudioEmbedInfo {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || !isValidHttpsUrl(trimmed)) {
    return { kind: 'invalid', playUrl: null, downloadUrl: null, label: 'Lien invalide' };
  }

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return {
      kind: 'gdrive',
      playUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${driveId}`,
      label: 'Google Drive (Audio)',
    };
  }

  return {
    kind: 'direct',
    playUrl: trimmed,
    downloadUrl: trimmed,
    label: 'Audio direct HTTPS',
  };
}

export interface SplitLessonAttachments {
  teacherVoices: AttachmentItem[];
  documents: AttachmentItem[];
}

export function isTeacherVoiceAttachment(att: AttachmentItem): boolean {
  return att.role === 'teacher_voice' || att.kind === 'audio';
}

export function splitLessonAttachments(attachments?: AttachmentItem[]): SplitLessonAttachments {
  const list = Array.isArray(attachments) ? attachments : [];
  const teacherVoices: AttachmentItem[] = [];
  const documents: AttachmentItem[] = [];
  for (const att of list) {
    if (!att || !att.url) continue;
    if (isTeacherVoiceAttachment(att)) {
      teacherVoices.push(att);
    } else {
      documents.push(att);
    }
  }
  return { teacherVoices, documents };
}

export function getLessonModalities(lesson: Pick<Lesson, 'explanation' | 'videoUrl' | 'attachments'>): {
  hasText: boolean;
  hasVoice: boolean;
  hasPdf: boolean;
  hasVideo: boolean;
} {
  const parsed = parseLessonStructuredContent(lesson.explanation);
  const { teacherVoices, documents } = splitLessonAttachments(lesson.attachments);
  return {
    hasText: Boolean(parsed.ptText || parsed.frExplanation || parsed.conjugationTable || parsed.pedagogicalNotes || parsed.ptDifferences),
    hasVoice: teacherVoices.length > 0,
    hasPdf: documents.some((d) => d.kind === 'pdf' || isPdfUrl(d.url)),
    hasVideo: Boolean(lesson.videoUrl && lesson.videoUrl.trim()),
  };
}
