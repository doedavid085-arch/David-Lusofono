import type {
  ConjugatedFormAnalysis,
  ConjugationFormEntry,
  MoodKey,
  MoodMetadata,
  PronounGuide,
  TenseKey,
  TenseMetadata,
  UsageRegister,
  VariantDisplayMode,
  VerbCategoryType,
  VerbEntry,
  VerbGroup,
  VerbReviewStatus,
  VerbSearchResult,
} from '../types/conjugation';
import type { CEFRLevel, Lesson } from '../types';

export const VERB_COURSE_ID = 'verb-encyclopedia';
export const VERB_MODULE_ID = 'verbs-library';
export const VERB_DOC_CHAPTER = '[[DL_VERB]]';

export const VERB_CATEGORY_LABELS: Record<VerbCategoryType, string> = {
  regulier: 'Régulier',
  irregulier: 'Irrégulier',
  auxiliaire: 'Auxiliaire',
  pronominal: 'Pronominal',
  reflechi: 'Réfléchi',
  impersonnel: 'Impersonnel',
  defectif: 'Défectif',
  unipersonnel: 'Unipersonnel',
  orthographique: 'Particularité orthographique',
  alternance_vocalique: 'Alternance vocalique',
};

export const VERB_REVIEW_STATUS_META: Record<
  VerbReviewStatus,
  { label: string; description: string; toneClass: string }
> = {
  draft: {
    label: 'Brouillon',
    description: 'Visible uniquement par l’administrateur. En attente de relecture linguistique.',
    toneClass:
      'bg-stone-100 dark:bg-elevated-dark text-stone-700 dark:text-stone-300 border-stone-200 dark:border-emerald-950/70',
  },
  validated: {
    label: 'Validé',
    description: 'Relu et vérifié humainement, prêt à être publié aux apprenants.',
    toneClass:
      'bg-iris-50 dark:bg-iris-950/40 text-iris-700 dark:text-iris-300 border-iris-200 dark:border-iris-800/70',
  },
  published: {
    label: 'Publié',
    description: 'Visible dans l’encyclopédie de conjugaison des apprenants.',
    toneClass:
      'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
  },
};

export const USAGE_REGISTER_LABELS: Record<UsageRegister, string> = {
  courant: 'Courant',
  soutenu: 'Soutenu',
  litteraire: 'Littéraire',
  vieilli: 'Vieilli / archaïque',
  regional: 'Régional',
  rare: 'Rare',
};

export const MOODS_META: MoodMetadata[] = [
  {
    key: 'indicativo',
    labelFr: 'Indicatif',
    labelPtPt: 'Indicativo',
    labelPtBr: 'Indicativo',
    descriptionFr:
      'Mode des faits réels, habituels, passés, futurs ou envisagés comme certains ou conditionnels.',
  },
  {
    key: 'conjuntivo',
    labelFr: 'Subjonctif (Conjuntivo)',
    labelPtPt: 'Conjuntivo',
    labelPtBr: 'Subjuntivo',
    descriptionFr:
      'Mode du doute, du souhait, de la possibilité, du jugement et des actions éventuelles (notamment le futur du subjonctif, très vivant en portugais !).',
  },
  {
    key: 'imperativo',
    labelFr: 'Impératif',
    labelPtPt: 'Imperativo',
    labelPtBr: 'Imperativo',
    descriptionFr:
      'Mode de l’ordre, du conseil, de l’invitation ou de la consigne (distinct entre affirmatif et négatif).',
  },
  {
    key: 'formas_nominais',
    labelFr: 'Formes nominales & personnelles',
    labelPtPt: 'Formas nominais',
    labelPtBr: 'Formas nominais',
    descriptionFr:
      'Infinitif impersonnel, infinitif personnel (spécificité majeure du portugais), gérondif et participe passé.',
  },
];

export const TENSES_META: TenseMetadata[] = [
  // Indicativo simples
  {
    key: 'presente',
    mood: 'indicativo',
    labelFr: 'Présent',
    labelPtPt: 'Presente do indicativo',
    labelPtBr: 'Presente do indicativo',
    isCompound: false,
    minLevel: 'A1',
    descriptionFr: 'Actions actuelles, habitudes, vérités générales et futur proche dans la langue parlée.',
    frEquivalence: 'Présent de l’indicatif (je parle)',
  },
  {
    key: 'preterito_perfeito',
    mood: 'indicativo',
    labelFr: 'Passé simple / composé (Perfeito simples)',
    labelPtPt: 'Pretérito perfeito simples',
    labelPtBr: 'Pretérito perfeito simples',
    isCompound: false,
    minLevel: 'A1',
    descriptionFr: 'Action passée, ponctuelle et achevée. C’est le temps du passé le plus courant en portugais !',
    frEquivalence: 'Passé composé ou passé simple (j’ai parlé / je parlai)',
  },
  {
    key: 'preterito_imperfeito',
    mood: 'indicativo',
    labelFr: 'Imparfait',
    labelPtPt: 'Pretérito imperfeito',
    labelPtBr: 'Pretérito imperfeito',
    isCompound: false,
    minLevel: 'A2',
    descriptionFr: 'Habitudes passées, descriptions, actions en cours interrompues et politesse.',
    frEquivalence: 'Imparfait (je parlais)',
  },
  {
    key: 'mais_que_perfeito',
    mood: 'indicativo',
    labelFr: 'Plus-que-parfait simple (littéraire)',
    labelPtPt: 'Pretérito mais-que-perfeito simples',
    labelPtBr: 'Pretérito mais-que-perfeito simples',
    isCompound: false,
    defaultRegister: 'litteraire',
    minLevel: 'C1',
    descriptionFr:
      'Forme simple rare et littéraire exprimant un fait antérieur à un autre fait passé. À l’oral et en écrit courant, on utilise le mais-que-perfeito composto (tinha + participe).',
    frEquivalence: 'Plus-que-parfait (j’avais parlé — style littéraire)',
  },
  {
    key: 'futuro',
    mood: 'indicativo',
    labelFr: 'Futur simple',
    labelPtPt: 'Futuro do presente simples',
    labelPtBr: 'Futuro do presente simples',
    isCompound: false,
    minLevel: 'B1',
    descriptionFr: 'Futur soutenu, écrit ou incertitude sur le présent. À l’oral courant, « ir + infinitif » domine largement.',
    frEquivalence: 'Futur simple (je parlerai)',
  },
  {
    key: 'condicional',
    mood: 'indicativo',
    labelFr: 'Conditionnel présent',
    labelPtPt: 'Condicional simples',
    labelPtBr: 'Futuro do pretérito simples',
    isCompound: false,
    minLevel: 'B1',
    descriptionFr: 'Hypothèse, souhait, politesse, futur dans le passé. À l’oral, l’imparfait remplace souvent le conditionnel (ex: eu queria).',
    frEquivalence: 'Conditionnel présent (je parlerais)',
  },
  // Indicativo compostos
  {
    key: 'perfeito_composto',
    mood: 'indicativo',
    labelFr: 'Pretérito perfeito composto',
    labelPtPt: 'Pretérito perfeito composto',
    labelPtBr: 'Pretérito perfeito composto',
    isCompound: true,
    minLevel: 'B1',
    descriptionFr:
      'Attention faux-ami ! Contrairement au passé composé français, « tenho + participe » exprime une action répétée ou continue depuis le passé jusqu’à maintenant.',
    frEquivalence: 'Depuis quelque temps, je n’arrête pas de / j’ai l’habitude de…',
  },
  {
    key: 'mais_que_perfeito_composto',
    mood: 'indicativo',
    labelFr: 'Plus-que-parfait composé',
    labelPtPt: 'Pretérito mais-que-perfeito composto',
    labelPtBr: 'Pretérito mais-que-perfeito composto',
    isCompound: true,
    minLevel: 'B1',
    descriptionFr: 'Forme usuelle du plus-que-parfait : « tinha + participe » (ou « havia + participe » à l’écrit soutenu).',
    frEquivalence: 'Plus-que-parfait (j’avais parlé)',
  },
  {
    key: 'futuro_composto',
    mood: 'indicativo',
    labelFr: 'Futur antérieur',
    labelPtPt: 'Futuro do presente composto',
    labelPtBr: 'Futuro do presente composto',
    isCompound: true,
    minLevel: 'B2',
    descriptionFr: 'Action qui sera achevée avant un moment futur : « terei + participe ».',
    frEquivalence: 'Futur antérieur (j’aurai parlé)',
  },
  {
    key: 'condicional_composto',
    mood: 'indicativo',
    labelFr: 'Conditionnel passé',
    labelPtPt: 'Condicional composto',
    labelPtBr: 'Futuro do pretérito composto',
    isCompound: true,
    minLevel: 'B2',
    descriptionFr: 'Regret ou hypothèse non réalisée dans le passé : « teria + participe ».',
    frEquivalence: 'Conditionnel passé (j’aurais parlé)',
  },
  // Conjuntivo simples
  {
    key: 'conj_presente',
    mood: 'conjuntivo',
    labelFr: 'Subjonctif présent',
    labelPtPt: 'Presente do conjuntivo',
    labelPtBr: 'Presente do subjuntivo',
    isCompound: false,
    minLevel: 'B1',
    descriptionFr: 'Après verbes de souhait, doute, jugement (espero que, talvez, é bom que, embora…). Formé le plus souvent à partir de la 1re pers. sing. du présent de l’indicatif.',
    frEquivalence: 'Subjonctif présent (que je parle)',
  },
  {
    key: 'conj_imperfeito',
    mood: 'conjuntivo',
    labelFr: 'Subjonctif imparfait',
    labelPtPt: 'Pretérito imperfeito do conjuntivo',
    labelPtBr: 'Pretérito imperfeito do subjuntivo',
    isCompound: false,
    minLevel: 'B2',
    descriptionFr: 'Hypothèse avec « se » (se eu falasse, iria…), politesse et concordance des temps au passé. Formé à partir de la 3e pers. plur. du perfeito (eles -ram → -sse).',
    frEquivalence: 'Imparfait après « si » ou subjonctif imparfait (si je parlais / que je parlasse)',
  },
  {
    key: 'conj_futuro',
    mood: 'conjuntivo',
    labelFr: 'Subjonctif futur',
    labelPtPt: 'Futuro do conjuntivo',
    labelPtBr: 'Futuro do subjuntivo',
    isCompound: false,
    minLevel: 'B2',
    descriptionFr:
      'Temps emblématique et très vivant du portugais (absent du français !). Obligatoire après « quando », « se », « assim que », « enquanto » pour un fait futur éventuel.',
    frEquivalence: 'Présent ou futur en français (quand je parlerai / si je parle)',
  },
  // Conjuntivo compostos
  {
    key: 'conj_perfeito_composto',
    mood: 'conjuntivo',
    labelFr: 'Subjonctif passé',
    labelPtPt: 'Pretérito perfeito composto do conjuntivo',
    labelPtBr: 'Pretérito perfeito composto do subjuntivo',
    isCompound: true,
    minLevel: 'B2',
    descriptionFr: 'Action antérieure dans une subordonnée au subjonctif : « tenha + participe ».',
    frEquivalence: 'Subjonctif passé (que j’aie parlé)',
  },
  {
    key: 'conj_mais_que_perfeito_composto',
    mood: 'conjuntivo',
    labelFr: 'Subjonctif plus-que-parfait',
    labelPtPt: 'Pretérito mais-que-perfeito composto do conjuntivo',
    labelPtBr: 'Pretérito mais-que-perfeito composto do subjuntivo',
    isCompound: true,
    minLevel: 'C1',
    descriptionFr: 'Hypothèse irréelle du passé avec « se » : « se tivesse + participe, teria + participe ».',
    frEquivalence: 'Si j’avais parlé…',
  },
  {
    key: 'conj_futuro_composto',
    mood: 'conjuntivo',
    labelFr: 'Subjonctif futur antérieur',
    labelPtPt: 'Futuro composto do conjuntivo',
    labelPtBr: 'Futuro composto do subjuntivo',
    isCompound: true,
    minLevel: 'C1',
    descriptionFr: 'Action future accomplie avant une autre : « quando tiver + participe… ».',
    frEquivalence: 'Quand j’aurai parlé…',
  },
  // Imperativo
  {
    key: 'imp_afirmativo',
    mood: 'imperativo',
    labelFr: 'Impératif affirmatif',
    labelPtPt: 'Imperativo afirmativo',
    labelPtBr: 'Imperativo afirmativo',
    isCompound: false,
    minLevel: 'A2',
    descriptionFr: 'Ordre, invitation ou conseil. « tu » vient du présent sans le -s final; « você / nós / vocês » viennent du subjonctif présent.',
    frEquivalence: 'Impératif affirmatif (parle ! parlons ! parlez !)',
  },
  {
    key: 'imp_negativo',
    mood: 'imperativo',
    labelFr: 'Impératif négatif',
    labelPtPt: 'Imperativo negativo',
    labelPtBr: 'Imperativo negativo',
    isCompound: false,
    minLevel: 'A2',
    descriptionFr: 'Défense ou interdiction. Toutes les formes coïncident avec le subjonctif présent précédé de « não ».',
    frEquivalence: 'Impératif négatif (ne parle pas ! ne parlons pas !)',
  },
  // Formas nominais
  {
    key: 'inf_impessoal',
    mood: 'formas_nominais',
    labelFr: 'Infinitif impersonnel',
    labelPtPt: 'Infinitivo impessoal',
    labelPtBr: 'Infinitivo impessoal',
    isCompound: false,
    minLevel: 'A1',
    descriptionFr: 'Forme de base du verbe (telle qu’elle apparaît dans le dictionnaire).',
    frEquivalence: 'Infinitif (parler)',
  },
  {
    key: 'inf_pessoal',
    mood: 'formas_nominais',
    labelFr: 'Infinitif personnel (fléchi)',
    labelPtPt: 'Infinitivo pessoal',
    labelPtBr: 'Infinitivo pessoal',
    isCompound: false,
    minLevel: 'B2',
    descriptionFr:
      'Particularité majeure du portugais : l’infinitif se conjugue lorsque le sujet est précisé ou différent de la principale (ex: « antes de nós sairmos »).',
    frEquivalence: 'Infinitif + sujet / subordonnée (avant que nous partions)',
  },
  {
    key: 'gerundio',
    mood: 'formas_nominais',
    labelFr: 'Gérondif',
    labelPtPt: 'Gerúndio',
    labelPtBr: 'Gerúndio',
    isCompound: false,
    minLevel: 'A2',
    descriptionFr:
      'Au Brésil, très utilisé pour le présent progressif (« estou falando »). Au Portugal, on privilégie « estar a + infinitif » (« estou a falar »), bien que le gérondif existe aussi (notamment dans le sud/îles et en emploi circonstanciel).',
    frEquivalence: 'Participe présent / gérondif (en parlant)',
  },
  {
    key: 'participio',
    mood: 'formas_nominais',
    labelFr: 'Participe passé',
    labelPtPt: 'Particípio passado',
    labelPtBr: 'Particípio passado',
    isCompound: false,
    minLevel: 'A2',
    descriptionFr:
      'Sert à former les temps composés (invariable avec « ter » / « haver ») et la voix passive ou l’adjectif (variable en genre/nombre avec « ser » / « estar »). Certains verbes ont un double participe.',
    frEquivalence: 'Participe passé (parlé)',
  },
];

export const TENSE_META_MAP: Record<TenseKey, TenseMetadata> = TENSES_META.reduce(
  (acc, t) => {
    acc[t.key] = t;
    return acc;
  },
  {} as Record<TenseKey, TenseMetadata>,
);

export const PRONOUN_GUIDES: PronounGuide[] = [
  {
    pronoun: 'eu',
    personLabel: '1re personne du singulier',
    ptPtUsage: 'Emploi standard identique partout dans la lusophonie.',
    ptBrUsage: 'Emploi standard identique partout dans la lusophonie.',
    register: 'courant',
    verbAgreement: '1re personne du singulier',
    examplePtPt: 'Eu falo português.',
    examplePtBr: 'Eu falo português.',
    exampleFr: 'Je parle portugais.',
  },
  {
    pronoun: 'tu',
    personLabel: '2e personne du singulier',
    ptPtUsage: 'Pronom familier par défaut au Portugal (amis, famille, jeunes), conjugué à la 2e pers. sing. (avec -s).',
    ptBrUsage:
      'Absent dans la majorité des régions (où « você » domine). Utilisé dans le Sud, le Nord et le Nord-Est, souvent conjugué à la 3e pers. sing. à l’oral familier (« tu vai »), ou à la 2e pers. à l’écrit soigné.',
    register: 'courant',
    verbAgreement: '2e pers. sing. (standard) ; parfois 3e pers. sing. à l’oral dans certaines régions du Brésil',
    examplePtPt: 'Tu falas muito bem.',
    examplePtBr: 'Você fala muito bem. (ou régionalement : Tu fala muito bem.)',
    exampleFr: 'Tu parles très bien.',
  },
  {
    pronoun: 'você',
    personLabel: '2e personne du singulier (accord 3e pers.)',
    ptPtUsage: 'Utilisé à distance/neutre ou polie (mais parfois évité au profit du prénom, de « o senhor / a senhora » ou du verbe seul à la 3e pers.).',
    ptBrUsage: 'Pronom universel du quotidien pour tutoyer comme pour vouvoyer (sauf « o senhor / a senhora » en contexte formel).',
    register: 'courant',
    verbAgreement: 'TOUJOURS 3e personne du singulier',
    examplePtPt: 'Você mora em Lisboa? (ou : Mora em Lisboa?)',
    examplePtBr: 'Você mora em São Paulo?',
    exampleFr: 'Vous habitez / Tu habites à Lisbonne / São Paulo ?',
  },
  {
    pronoun: 'ele / ela',
    personLabel: '3e personne du singulier',
    ptPtUsage: 'Identique en PT-PT et PT-BR.',
    ptBrUsage: 'Identique en PT-PT et PT-BR.',
    register: 'courant',
    verbAgreement: '3e personne du singulier',
    examplePtPt: 'Ela chega amanhã.',
    examplePtBr: 'Ela chega amanhã.',
    exampleFr: 'Elle arrive demain.',
  },
  {
    pronoun: 'nós',
    personLabel: '1re personne du pluriel',
    ptPtUsage: 'Forme standard à l’écrit comme à l’oral.',
    ptBrUsage: 'Forme standard à l’écrit et en contexte soigné ; à l’oral courant, « a gente » est très fréquent.',
    register: 'courant',
    verbAgreement: '1re personne du pluriel',
    examplePtPt: 'Nós estudamos todos os dias.',
    examplePtBr: 'Nós estudamos todos os dias.',
    exampleFr: 'Nous étudions tous les jours.',
  },
  {
    pronoun: 'a gente',
    personLabel: '1re personne du pluriel (équivalent oral de « nous / on »)',
    ptPtUsage: 'Très courant à l’oral familier au Portugal.',
    ptBrUsage: 'Forme majoritaire dans la conversation quotidienne au Brésil.',
    register: 'courant',
    verbAgreement: 'TOUJOURS 3e personne du singulier (comme « on » en français !)',
    examplePtPt: 'A gente vai ao café.',
    examplePtBr: 'A gente vai ao café.',
    exampleFr: 'On va au café / Nous allons au café.',
  },
  {
    pronoun: 'vós',
    personLabel: '2e personne du pluriel (historique)',
    ptPtUsage: 'Archaïque dans la langue standard ; encore présent dans la littérature, les textes religieux et certains dialectes du nord du Portugal.',
    ptBrUsage: 'Quasiment sorti de l’usage parlé ; limité aux textes religieux, juridiques ou littéraires.',
    register: 'vieilli',
    verbAgreement: '2e personne du pluriel (conservée dans les tableaux à titre de référence culturelle et de compréhension de lecture)',
    examplePtPt: 'Vós sabeis o caminho. (littéraire / régional)',
    examplePtBr: 'Vós sabeis o caminho. (littéraire / liturgique)',
    exampleFr: 'Vous savez le chemin.',
  },
  {
    pronoun: 'vocês',
    personLabel: '2e personne du pluriel (standard)',
    ptPtUsage: 'Forme normale pour s’adresser à plusieurs personnes.',
    ptBrUsage: 'Forme normale pour s’adresser à plusieurs personnes.',
    register: 'courant',
    verbAgreement: 'TOUJOURS 3e personne du pluriel',
    examplePtPt: 'Vocês compreendem?',
    examplePtBr: 'Vocês entendem?',
    exampleFr: 'Vous comprenez ?',
  },
  {
    pronoun: 'eles / elas',
    personLabel: '3e personne du pluriel',
    ptPtUsage: 'Identique en PT-PT et PT-BR.',
    ptBrUsage: 'Identique en PT-PT et PT-BR.',
    register: 'courant',
    verbAgreement: '3e personne du pluriel',
    examplePtPt: 'Eles trabalham juntos.',
    examplePtBr: 'Eles trabalham juntos.',
    exampleFr: 'Ils travaillent ensemble.',
  },
];

// Verified forms of auxiliary `ter` used to generate compound tenses reliably
const TER_COMPOUND_AUX: Record<
  | 'perfeito_composto'
  | 'mais_que_perfeito_composto'
  | 'futuro_composto'
  | 'condicional_composto'
  | 'conj_perfeito_composto'
  | 'conj_mais_que_perfeito_composto'
  | 'conj_futuro_composto',
  { pronoun: string; aux: string; register?: UsageRegister }[]
> = {
  perfeito_composto: [
    { pronoun: 'eu', aux: 'tenho' },
    { pronoun: 'tu', aux: 'tens' },
    { pronoun: 'ele / ela / você', aux: 'tem' },
    { pronoun: 'nós', aux: 'temos' },
    { pronoun: 'vós', aux: 'tendes', register: 'vieilli' },
    { pronoun: 'eles / elas / vocês', aux: 'têm' },
  ],
  mais_que_perfeito_composto: [
    { pronoun: 'eu', aux: 'tinha' },
    { pronoun: 'tu', aux: 'tinhas' },
    { pronoun: 'ele / ela / você', aux: 'tinha' },
    { pronoun: 'nós', aux: 'tínhamos' },
    { pronoun: 'vós', aux: 'tínheis', register: 'vieilli' },
    { pronoun: 'eles / elas / vocês', aux: 'tinham' },
  ],
  futuro_composto: [
    { pronoun: 'eu', aux: 'terei' },
    { pronoun: 'tu', aux: 'terás' },
    { pronoun: 'ele / ela / você', aux: 'terá' },
    { pronoun: 'nós', aux: 'teremos' },
    { pronoun: 'vós', aux: 'tereis', register: 'vieilli' },
    { pronoun: 'eles / elas / vocês', aux: 'terão' },
  ],
  condicional_composto: [
    { pronoun: 'eu', aux: 'teria' },
    { pronoun: 'tu', aux: 'terias' },
    { pronoun: 'ele / ela / você', aux: 'teria' },
    { pronoun: 'nós', aux: 'teríamos' },
    { pronoun: 'vós', aux: 'teríeis', register: 'vieilli' },
    { pronoun: 'eles / elas / vocês', aux: 'teriam' },
  ],
  conj_perfeito_composto: [
    { pronoun: 'eu', aux: 'tenha' },
    { pronoun: 'tu', aux: 'tenhas' },
    { pronoun: 'ele / ela / você', aux: 'tenha' },
    { pronoun: 'nós', aux: 'tenhamos' },
    { pronoun: 'vós', aux: 'tenhais', register: 'vieilli' },
    { pronoun: 'eles / elas / vocês', aux: 'tenham' },
  ],
  conj_mais_que_perfeito_composto: [
    { pronoun: 'eu', aux: 'tivesse' },
    { pronoun: 'tu', aux: 'tivesses' },
    { pronoun: 'ele / ela / você', aux: 'tivesse' },
    { pronoun: 'nós', aux: 'tivéssemos' },
    { pronoun: 'vós', aux: 'tivésseis', register: 'vieilli' },
    { pronoun: 'eles / elas / vocês', aux: 'tivessem' },
  ],
  conj_futuro_composto: [
    { pronoun: 'eu', aux: 'tiver' },
    { pronoun: 'tu', aux: 'tiveres' },
    { pronoun: 'ele / ela / você', aux: 'tiver' },
    { pronoun: 'nós', aux: 'tivermos' },
    { pronoun: 'vós', aux: 'tiverdes', register: 'vieilli' },
    { pronoun: 'eles / elas / vocês', aux: 'tiverem' },
  ],
};

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function slugifyVerbId(infinitive: string): string {
  const cleaned = normalizeText(infinitive)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'verbo';
}

function adaptStemBeforeE(stem: string, inf: string): string {
  if (inf.endsWith('car') && stem.endsWith('c')) return `${stem.slice(0, -1)}qu`;
  if (inf.endsWith('gar') && stem.endsWith('g')) return `${stem.slice(0, -1)}gu`;
  if (inf.endsWith('çar') && stem.endsWith('ç')) return `${stem.slice(0, -1)}c`;
  return stem;
}

function adaptStemBeforeAO(stem: string, inf: string): string {
  if (inf.endsWith('cer') && stem.endsWith('c')) return `${stem.slice(0, -1)}ç`;
  if ((inf.endsWith('ger') || inf.endsWith('gir')) && stem.endsWith('g')) {
    return `${stem.slice(0, -1)}j`;
  }
  if (inf.endsWith('guir') && stem.endsWith('gu')) {
    return `${stem.slice(0, -2)}g`;
  }
  return stem;
}

export function detectVerbGroup(infinitive: string): VerbGroup {
  const base = normalizeText(infinitive).replace(/-se$/, '');
  if (base.endsWith('ar')) return '-AR';
  if (base.endsWith('er')) return '-ER';
  if (base.endsWith('ir')) return '-IR';
  if (base.endsWith('or')) return '-OR';
  return 'irregulier';
}

/**
 * Deterministic, linguistically accurate Portuguese regular conjugation generator
 * for `-AR`, `-ER`, and `-IR` verbs, including attested orthographic adjustments:
 * - `-car` → `qu` before `e` (ficar → fiquei, fique)
 * - `-gar` → `gu` before `e` (chegar → cheguei, chegue)
 * - `-çar` → `c` before `e` (começar → comecei, comece)
 * - `-cer` → `ç` before `a`/`o` (conhecer → conheço, conheça)
 * - `-ger/-gir` → `j` before `a`/`o` (dirigir → dirijo, dirija)
 * - `-guir` → `g` before `a`/`o` (distinguir → distingo, distinga)
 * - Real PT-PT vs PT-BR difference on 1st pers. plur. pretérito perfeito of `-AR`:
 *   `-ámos` (PT-PT standard to distinguish from present) vs `-amos` (PT-BR).
 */
export function generateRegularConjugation(
  infinitive: string,
  group?: VerbGroup,
): Partial<Record<TenseKey, ConjugationFormEntry[]>> {
  const raw = infinitive.trim().toLowerCase();
  const isReflexive = raw.endsWith('-se');
  const baseInf = isReflexive ? raw.slice(0, -3) : raw;
  const resolvedGroup = group || detectVerbGroup(baseInf);

  if (resolvedGroup !== '-AR' && resolvedGroup !== '-ER' && resolvedGroup !== '-IR') {
    return {};
  }

  const stem = baseInf.slice(0, -2);
  const stemE = resolvedGroup === '-AR' ? adaptStemBeforeE(stem, baseInf) : stem;
  const stemAO = resolvedGroup === '-ER' || resolvedGroup === '-IR' ? adaptStemBeforeAO(stem, baseInf) : stem;

  const pronouns = [
    'eu',
    'tu',
    'ele / ela / você',
    'nós',
    'vós',
    'eles / elas / vocês',
  ];

  const makeRows = (
    forms: string[],
    ptBrOverrides?: (string | undefined)[],
    registers?: (UsageRegister | undefined)[],
  ): ConjugationFormEntry[] =>
    pronouns.map((pronoun, i) => {
      const entry: ConjugationFormEntry = {
        pronoun,
        pt: forms[i],
      };
      if (ptBrOverrides?.[i] && ptBrOverrides[i] !== forms[i]) {
        entry.ptBr = ptBrOverrides[i];
      }
      if (registers?.[i]) entry.register = registers[i];
      else if (i === 4) entry.register = 'vieilli';
      return entry;
    });

  let tables: Partial<Record<TenseKey, ConjugationFormEntry[]>> = {};

  if (resolvedGroup === '-AR') {
    const pp = `${stem}ado`;
    tables = {
      presente: makeRows([
        `${stem}o`,
        `${stem}as`,
        `${stem}a`,
        `${stem}amos`,
        `${stem}ais`,
        `${stem}am`,
      ]),
      preterito_perfeito: makeRows(
        [
          `${stemE}ei`,
          `${stem}aste`,
          `${stem}ou`,
          `${stem}ámos`,
          `${stem}astes`,
          `${stem}aram`,
        ],
        [undefined, undefined, undefined, `${stem}amos`, undefined, undefined],
      ),
      preterito_imperfeito: makeRows([
        `${stem}ava`,
        `${stem}avas`,
        `${stem}ava`,
        `${stem}ávamos`,
        `${stem}áveis`,
        `${stem}avam`,
      ]),
      mais_que_perfeito: makeRows(
        [
          `${stem}ara`,
          `${stem}aras`,
          `${stem}ara`,
          `${stem}áramos`,
          `${stem}áreis`,
          `${stem}aram`,
        ],
        undefined,
        ['litteraire', 'litteraire', 'litteraire', 'litteraire', 'vieilli', 'litteraire'],
      ),
      futuro: makeRows([
        `${baseInf}ei`,
        `${baseInf}ás`,
        `${baseInf}á`,
        `${baseInf}emos`,
        `${baseInf}eis`,
        `${baseInf}ão`,
      ]),
      condicional: makeRows([
        `${baseInf}ia`,
        `${baseInf}ias`,
        `${baseInf}ia`,
        `${baseInf}íamos`,
        `${baseInf}íeis`,
        `${baseInf}iam`,
      ]),
      conj_presente: makeRows([
        `${stemE}e`,
        `${stemE}es`,
        `${stemE}e`,
        `${stemE}emos`,
        `${stemE}eis`,
        `${stemE}em`,
      ]),
      conj_imperfeito: makeRows([
        `${stem}asse`,
        `${stem}asses`,
        `${stem}asse`,
        `${stem}ássemos`,
        `${stem}ásseis`,
        `${stem}assem`,
      ]),
      conj_futuro: makeRows([
        `${stem}ar`,
        `${stem}ares`,
        `${stem}ar`,
        `${stem}armos`,
        `${stem}ardes`,
        `${stem}arem`,
      ]),
      imp_afirmativo: [
        { pronoun: 'tu', pt: `${stem}a` },
        { pronoun: 'você', pt: `${stemE}e` },
        { pronoun: 'nós', pt: `${stemE}emos` },
        { pronoun: 'vós', pt: `${stem}ai`, register: 'vieilli' },
        { pronoun: 'vocês', pt: `${stemE}em` },
      ],
      imp_negativo: [
        { pronoun: 'tu', pt: `não ${stemE}es` },
        { pronoun: 'você', pt: `não ${stemE}e` },
        { pronoun: 'nós', pt: `não ${stemE}emos` },
        { pronoun: 'vós', pt: `não ${stemE}eis`, register: 'vieilli' },
        { pronoun: 'vocês', pt: `não ${stemE}em` },
      ],
      inf_impessoal: [{ pronoun: '—', pt: baseInf }],
      inf_pessoal: makeRows([
        `${stem}ar`,
        `${stem}ares`,
        `${stem}ar`,
        `${stem}armos`,
        `${stem}ardes`,
        `${stem}arem`,
      ]),
      gerundio: [{ pronoun: '—', pt: `${stem}ando` }],
      participio: [{ pronoun: '—', pt: pp }],
    };
  } else if (resolvedGroup === '-ER') {
    const pp = `${stem}ido`;
    tables = {
      presente: makeRows([
        `${stemAO}o`,
        `${stem}es`,
        `${stem}e`,
        `${stem}emos`,
        `${stem}eis`,
        `${stem}em`,
      ]),
      preterito_perfeito: makeRows([
        `${stem}i`,
        `${stem}este`,
        `${stem}eu`,
        `${stem}emos`,
        `${stem}estes`,
        `${stem}eram`,
      ]),
      preterito_imperfeito: makeRows([
        `${stem}ia`,
        `${stem}ias`,
        `${stem}ia`,
        `${stem}íamos`,
        `${stem}íeis`,
        `${stem}iam`,
      ]),
      mais_que_perfeito: makeRows(
        [
          `${stem}era`,
          `${stem}eras`,
          `${stem}era`,
          `${stem}êramos`,
          `${stem}êreis`,
          `${stem}eram`,
        ],
        undefined,
        ['litteraire', 'litteraire', 'litteraire', 'litteraire', 'vieilli', 'litteraire'],
      ),
      futuro: makeRows([
        `${baseInf}ei`,
        `${baseInf}ás`,
        `${baseInf}á`,
        `${baseInf}emos`,
        `${baseInf}eis`,
        `${baseInf}ão`,
      ]),
      condicional: makeRows([
        `${baseInf}ia`,
        `${baseInf}ias`,
        `${baseInf}ia`,
        `${baseInf}íamos`,
        `${baseInf}íeis`,
        `${baseInf}iam`,
      ]),
      conj_presente: makeRows([
        `${stemAO}a`,
        `${stemAO}as`,
        `${stemAO}a`,
        `${stemAO}amos`,
        `${stemAO}ais`,
        `${stemAO}am`,
      ]),
      conj_imperfeito: makeRows([
        `${stem}esse`,
        `${stem}esses`,
        `${stem}esse`,
        `${stem}êssemos`,
        `${stem}êsseis`,
        `${stem}essem`,
      ]),
      conj_futuro: makeRows([
        `${stem}er`,
        `${stem}eres`,
        `${stem}er`,
        `${stem}ermos`,
        `${stem}erdes`,
        `${stem}erem`,
      ]),
      imp_afirmativo: [
        { pronoun: 'tu', pt: `${stem}e` },
        { pronoun: 'você', pt: `${stemAO}a` },
        { pronoun: 'nós', pt: `${stemAO}amos` },
        { pronoun: 'vós', pt: `${stem}ei`, register: 'vieilli' },
        { pronoun: 'vocês', pt: `${stemAO}am` },
      ],
      imp_negativo: [
        { pronoun: 'tu', pt: `não ${stemAO}as` },
        { pronoun: 'você', pt: `não ${stemAO}a` },
        { pronoun: 'nós', pt: `não ${stemAO}amos` },
        { pronoun: 'vós', pt: `não ${stemAO}ais`, register: 'vieilli' },
        { pronoun: 'vocês', pt: `não ${stemAO}am` },
      ],
      inf_impessoal: [{ pronoun: '—', pt: baseInf }],
      inf_pessoal: makeRows([
        `${stem}er`,
        `${stem}eres`,
        `${stem}er`,
        `${stem}ermos`,
        `${stem}erdes`,
        `${stem}erem`,
      ]),
      gerundio: [{ pronoun: '—', pt: `${stem}endo` }],
      participio: [{ pronoun: '—', pt: pp }],
    };
  } else {
    const pp = `${stem}ido`;
    tables = {
      presente: makeRows([
        `${stemAO}o`,
        `${stem}es`,
        `${stem}e`,
        `${stem}imos`,
        `${stem}is`,
        `${stem}em`,
      ]),
      preterito_perfeito: makeRows([
        `${stem}i`,
        `${stem}iste`,
        `${stem}iu`,
        `${stem}imos`,
        `${stem}istes`,
        `${stem}iram`,
      ]),
      preterito_imperfeito: makeRows([
        `${stem}ia`,
        `${stem}ias`,
        `${stem}ia`,
        `${stem}íamos`,
        `${stem}íeis`,
        `${stem}iam`,
      ]),
      mais_que_perfeito: makeRows(
        [
          `${stem}ira`,
          `${stem}iras`,
          `${stem}ira`,
          `${stem}íramos`,
          `${stem}íreis`,
          `${stem}iram`,
        ],
        undefined,
        ['litteraire', 'litteraire', 'litteraire', 'litteraire', 'vieilli', 'litteraire'],
      ),
      futuro: makeRows([
        `${baseInf}ei`,
        `${baseInf}ás`,
        `${baseInf}á`,
        `${baseInf}emos`,
        `${baseInf}eis`,
        `${baseInf}ão`,
      ]),
      condicional: makeRows([
        `${baseInf}ia`,
        `${baseInf}ias`,
        `${baseInf}ia`,
        `${baseInf}íamos`,
        `${baseInf}íeis`,
        `${baseInf}iam`,
      ]),
      conj_presente: makeRows([
        `${stemAO}a`,
        `${stemAO}as`,
        `${stemAO}a`,
        `${stemAO}amos`,
        `${stemAO}ais`,
        `${stemAO}am`,
      ]),
      conj_imperfeito: makeRows([
        `${stem}isse`,
        `${stem}isses`,
        `${stem}isse`,
        `${stem}íssemos`,
        `${stem}ísseis`,
        `${stem}issem`,
      ]),
      conj_futuro: makeRows([
        `${stem}ir`,
        `${stem}ires`,
        `${stem}ir`,
        `${stem}irmos`,
        `${stem}irdes`,
        `${stem}irem`,
      ]),
      imp_afirmativo: [
        { pronoun: 'tu', pt: `${stem}e` },
        { pronoun: 'você', pt: `${stemAO}a` },
        { pronoun: 'nós', pt: `${stemAO}amos` },
        { pronoun: 'vós', pt: `${stem}i`, register: 'vieilli' },
        { pronoun: 'vocês', pt: `${stemAO}am` },
      ],
      imp_negativo: [
        { pronoun: 'tu', pt: `não ${stemAO}as` },
        { pronoun: 'você', pt: `não ${stemAO}a` },
        { pronoun: 'nós', pt: `não ${stemAO}amos` },
        { pronoun: 'vós', pt: `não ${stemAO}ais`, register: 'vieilli' },
        { pronoun: 'vocês', pt: `não ${stemAO}am` },
      ],
      inf_impessoal: [{ pronoun: '—', pt: baseInf }],
      inf_pessoal: makeRows([
        `${stem}ir`,
        `${stem}ires`,
        `${stem}ir`,
        `${stem}irmos`,
        `${stem}irdes`,
        `${stem}irem`,
      ]),
      gerundio: [{ pronoun: '—', pt: `${stem}indo` }],
      participio: [{ pronoun: '—', pt: pp }],
    };
  }

  return tables;
}

/**
 * Generates compound tenses from a verb's past participle using verified `ter` forms.
 */
export function buildCompoundTenses(
  participle: string,
  onlyThirdSingular = false,
): Partial<Record<TenseKey, ConjugationFormEntry[]>> {
  const cleanPart = participle.trim();
  if (!cleanPart || cleanPart === '—') return {};
  const result: Partial<Record<TenseKey, ConjugationFormEntry[]>> = {};

  (Object.keys(TER_COMPOUND_AUX) as Array<keyof typeof TER_COMPOUND_AUX>).forEach((tenseKey) => {
    const auxRows = TER_COMPOUND_AUX[tenseKey];
    result[tenseKey] = auxRows.map((row) => {
      if (onlyThirdSingular && row.pronoun !== 'ele / ela / você') {
        return { pronoun: row.pronoun, pt: '—', missing: true };
      }
      return {
        pronoun: row.pronoun,
        pt: `${row.aux} ${cleanPart}`,
        ...(row.register ? { register: row.register } : {}),
      };
    });
  });

  return result;
}

/**
 * Returns the complete effective conjugation map for a verb:
 * - starts from regular auto-generated forms if `autoRegular` is true
 * - overlays explicit verb `tenses`
 * - computes compound tenses from `participio` (or `doubleParticiple.regular`) when absent
 */
export function getEffectiveTenses(
  verb: VerbEntry,
): Partial<Record<TenseKey, ConjugationFormEntry[]>> {
  const base: Partial<Record<TenseKey, ConjugationFormEntry[]>> = verb.autoRegular
    ? generateRegularConjugation(verb.infinitive, verb.group)
    : {};

  const merged: Partial<Record<TenseKey, ConjugationFormEntry[]>> = {
    ...base,
    ...verb.tenses,
  };

  const participleEntry = merged.participio?.[0];
  const compoundParticiple =
    verb.doubleParticiple?.regular ||
    (participleEntry && !participleEntry.missing ? participleEntry.pt : '');

  if (compoundParticiple) {
    const isImpersonalOnly =
      verb.verbTypes.includes('impersonnel') &&
      !verb.verbTypes.includes('auxiliaire') &&
      verb.infinitive !== 'haver';
    const compounds = buildCompoundTenses(compoundParticiple, isImpersonalOnly);
    (Object.keys(compounds) as TenseKey[]).forEach((tKey) => {
      if (!merged[tKey]) {
        merged[tKey] = compounds[tKey];
      }
    });
  }

  return merged;
}

export function getDisplayForm(
  entry: ConjugationFormEntry,
  mode: VariantDisplayMode,
): { primary: string; secondary?: string; differs: boolean } {
  if (entry.missing) {
    return { primary: '—', differs: false };
  }
  const hasRealDiff = Boolean(entry.ptBr && entry.ptBr.trim() && entry.ptBr.trim() !== entry.pt.trim());
  if (!hasRealDiff) {
    return { primary: entry.pt, differs: false };
  }
  if (mode === 'PT-BR') {
    return { primary: entry.ptBr!, secondary: undefined, differs: true };
  }
  if (mode === 'PT-PT') {
    return { primary: entry.pt, secondary: undefined, differs: true };
  }
  return { primary: entry.pt, secondary: entry.ptBr, differs: true };
}

export function verbHasAnyPtBrDifference(verb: VerbEntry): boolean {
  const tenses = getEffectiveTenses(verb);
  for (const rows of Object.values(tenses)) {
    if (!rows) continue;
    for (const r of rows) {
      if (!r.missing && r.ptBr && r.ptBr.trim() && r.ptBr.trim() !== r.pt.trim()) {
        return true;
      }
    }
  }
  if (
    verb.doubleParticiple?.shortPt &&
    verb.doubleParticiple?.shortBr &&
    verb.doubleParticiple.shortPt !== verb.doubleParticiple.shortBr
  ) {
    return true;
  }
  return verb.examples.some((ex) => ex.ptBr && ex.ptBr !== ex.pt);
}

/**
 * Reverse-lookup analyzer: given a conjugated form (e.g. "fosse", "fui", "falámos", "têm", "aceite"),
 * finds ALL matching verbs, moods, tenses, and pronouns — exposing ambiguities honestly!
 */
export function analyzeConjugatedForm(
  verbs: VerbEntry[],
  rawQuery: string,
): ConjugatedFormAnalysis[] {
  const trimmed = rawQuery.trim().toLowerCase();
  const normalized = normalizeText(trimmed);
  if (normalized.length < 2) return [];

  const exactMatches: ConjugatedFormAnalysis[] = [];
  const partialMatches: ConjugatedFormAnalysis[] = [];
  const seen = new Set<string>();

  for (const verb of verbs) {
    const tenses = getEffectiveTenses(verb);
    for (const [tKey, rows] of Object.entries(tenses) as Array<[TenseKey, ConjugationFormEntry[]]>) {
      if (!rows) continue;
      const meta = TENSE_META_MAP[tKey];
      if (!meta) continue;

      for (const row of rows) {
        if (row.missing) continue;
        const candidates: { value: string; variantNote: 'identique' | 'PT-PT' | 'PT-BR' }[] = [];
        const hasDiff = Boolean(row.ptBr && row.ptBr.trim() !== row.pt.trim());
        candidates.push({
          value: row.pt,
          variantNote: hasDiff ? 'PT-PT' : 'identique',
        });
        if (hasDiff && row.ptBr) {
          candidates.push({ value: row.ptBr, variantNote: 'PT-BR' });
        }

        for (const cand of candidates) {
          const candLower = cand.value.trim().toLowerCase();
          const candNorm = normalizeText(candLower);
          // Compare both full form and without leading "não " for imperative negative
          const candCoreNorm = candNorm.replace(/^nao\s+/, '');
          const isExact =
            candNorm === normalized ||
            candCoreNorm === normalized ||
            candLower === trimmed;

          // Also check reflexive tokens (ex: "chamo-me" / "me chamo" -> "chamo")
          const tokens = candNorm.split(/[\s/-]+/).filter((t) => t.length >= 2);
          const isTokenExact = !isExact && tokens.includes(normalized);

          if (isExact || isTokenExact) {
            const key = `${verb.id}|${tKey}|${row.pronoun}|${cand.value}`;
            if (!seen.has(key)) {
              seen.add(key);
              exactMatches.push({
                verb,
                mood: meta.mood,
                tense: tKey,
                tenseLabelFr: meta.labelFr,
                pronoun: row.pronoun,
                form: cand.value,
                variantNote: cand.variantNote,
                isExact: true,
              });
            }
          } else if (
            normalized.length >= 4 &&
            candNorm.includes(normalized) &&
            partialMatches.length < 30
          ) {
            const key = `${verb.id}|${tKey}|${row.pronoun}|${cand.value}`;
            if (!seen.has(key)) {
              seen.add(key);
              partialMatches.push({
                verb,
                mood: meta.mood,
                tense: tKey,
                tenseLabelFr: meta.labelFr,
                pronoun: row.pronoun,
                form: cand.value,
                variantNote: cand.variantNote,
                isExact: false,
              });
            }
          }
        }
      }
    }
  }

  return exactMatches.length > 0 ? exactMatches : partialMatches;
}

export interface VerbSearchFilters {
  level?: CEFRLevel | 'ALL';
  group?: VerbGroup | 'ALL';
  category?: VerbCategoryType | 'ALL';
  variant?: VariantDisplayMode | 'ALL';
  preposition?: string | 'ALL';
  frequentOnly?: boolean;
  status?: VerbReviewStatus | 'ALL';
}

export function searchVerbs(
  verbs: VerbEntry[],
  query: string,
  filters: VerbSearchFilters = {},
): VerbSearchResult[] {
  const qNorm = normalizeText(query);
  const analyses = qNorm.length >= 2 ? analyzeConjugatedForm(verbs, query) : [];
  const analysesByVerb = new Map<string, ConjugatedFormAnalysis[]>();
  for (const a of analyses) {
    const arr = analysesByVerb.get(a.verb.id) || [];
    arr.push(a);
    analysesByVerb.set(a.verb.id, arr);
  }

  const results: VerbSearchResult[] = [];

  for (const verb of verbs) {
    if (filters.level && filters.level !== 'ALL' && !verb.levels.includes(filters.level)) continue;
    if (filters.group && filters.group !== 'ALL' && verb.group !== filters.group) continue;
    if (filters.category && filters.category !== 'ALL' && !verb.verbTypes.includes(filters.category)) continue;
    if (filters.frequentOnly && !verb.isFrequent) continue;
    if (filters.status && filters.status !== 'ALL' && verb.reviewStatus !== filters.status) continue;
    if (
      filters.variant &&
      filters.variant !== 'ALL' &&
      filters.variant !== 'BOTH' &&
      verb.variant !== 'BOTH' &&
      verb.variant !== filters.variant
    ) {
      continue;
    }
    if (filters.preposition && filters.preposition !== 'ALL') {
      const pNorm = normalizeText(filters.preposition);
      const hasPrep = verb.prepositions.some((p) => normalizeText(p) === pNorm);
      if (!hasPrep) continue;
    }

    const matchReasons: string[] = [];
    let score = 0;

    if (!qNorm) {
      score = (verb.isFrequent ? 50 : 10) - (verb.order || 0) * 0.01;
      results.push({ verb, matchReasons, formAnalyses: [], score });
      continue;
    }

    const infNorm = normalizeText(verb.infinitive);
    const frNorm = normalizeText(verb.frTranslation);
    const secNorms = (verb.secondaryMeanings || []).map((m) => normalizeText(m));
    const senseNorms = (verb.senses || []).map((s) =>
      normalizeText(`${s.meaning} ${s.construction || ''} ${s.context || ''}`),
    );

    if (infNorm === qNorm) {
      score += 120;
      matchReasons.push('Infinitif exact');
    } else if (infNorm.includes(qNorm)) {
      score += 80;
      matchReasons.push('Infinitif');
    }

    if (frNorm === qNorm || frNorm.split(/[,;()]+/).map((s) => s.trim()).includes(qNorm)) {
      score += 110;
      matchReasons.push('Traduction française exacte');
    } else if (frNorm.includes(qNorm)) {
      score += 75;
      matchReasons.push('Traduction française');
    }

    if (secNorms.some((m) => m === qNorm)) {
      score += 100;
      matchReasons.push('Sens secondaire exact');
    } else if (secNorms.some((m) => m.includes(qNorm))) {
      score += 60;
      matchReasons.push('Sens secondaire');
    }

    if (senseNorms.some((s) => s.includes(qNorm))) {
      score += 42;
      matchReasons.push('Sens selon le contexte');
    }

    if (verb.prepositions.some((p) => normalizeText(p) === qNorm || normalizeText(`${verb.infinitive} ${p}`).includes(qNorm))) {
      score += 45;
      matchReasons.push('Préposition associée');
    }

    if (verb.verbTypes.some((t) => normalizeText(VERB_CATEGORY_LABELS[t]).includes(qNorm))) {
      score += 35;
      matchReasons.push('Type de verbe');
    }

    if (verb.levels.some((lvl) => lvl.toLowerCase() === qNorm)) {
      score += 30;
      matchReasons.push(`Niveau ${qNorm.toUpperCase()}`);
    }

    if (verb.constructions.some((c) => normalizeText(c).includes(qNorm))) {
      score += 25;
      matchReasons.push('Construction');
    }

    if (verb.idioms.some((id) => normalizeText(id.pt).includes(qNorm) || normalizeText(id.fr).includes(qNorm))) {
      score += 20;
      matchReasons.push('Expression idiomatique');
    }

    // Match tense / mood names
    const matchingTense = TENSES_META.find(
      (t) =>
        normalizeText(t.labelFr).includes(qNorm) ||
        normalizeText(t.labelPtPt).includes(qNorm) ||
        normalizeText(t.labelPtBr).includes(qNorm),
    );
    if (matchingTense && getEffectiveTenses(verb)[matchingTense.key]) {
      score += 18;
      matchReasons.push(`Temps : ${matchingTense.labelFr}`);
    }

    const vAnalyses = analysesByVerb.get(verb.id) || [];
    if (vAnalyses.length > 0) {
      const hasExactForm = vAnalyses.some((a) => a.isExact);
      score += hasExactForm ? 105 : 40;
      matchReasons.push(hasExactForm ? 'Forme conjuguée exacte' : 'Forme conjuguée');
    }

    if (score > 0) {
      results.push({ verb, matchReasons, formAnalyses: vAnalyses.slice(0, 8), score });
    }
  }

  return results.sort((a, b) => b.score - a.score || a.verb.infinitive.localeCompare(b.verb.infinitive, 'pt'));
}

// =========================================================================
// Compact Firestore Serialization (100% compliant with existing `/lessons` rules)
// explanation <= 12000 chars, grammarRules <= 6000 chars, title <= 140 chars
// =========================================================================

interface CompactVerbPayload {
  v: 1;
  id: string;
  inf: string;
  fr: string;
  sm?: string[];
  sn?: VerbEntry['senses'];
  tp: VerbCategoryType[];
  gr: VerbGroup;
  lv: CEFRLevel[];
  aux?: string;
  fq?: boolean;
  st: VerbReviewStatus;
  vb?: string;
  va?: string;
  pr?: string[];
  co?: string[];
  us?: string[];
  gn?: string;
  fm?: string[];
  idms?: { pt: string; br?: string; fr: string; n?: string }[];
  pb?: string;
  dp?: VerbEntry['doubleParticiple'];
  et?: VerbEntry['extraTables'];
  ar?: boolean;
  rb?: string;
  /** Compact tense tuples: [pronoun, pt, ptBr?, register?, note?, missing?] */
  ts?: Partial<Record<TenseKey, Array<[string, string, string?, string?, string?, number?]>>>;
  /** Extra example PT-BR variants aligned by index with Lesson.examples */
  exBr?: Record<number, { br?: string; tl?: string }>;
}

export const VERB_EXPLANATION_MAX = 11900;
export const VERB_GRAMMAR_MAX = 5900;

export function serializeVerbToLessonInput(
  verb: VerbEntry,
): Omit<Lesson, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'source'> & { id?: string } {
  const packedTenses: CompactVerbPayload['ts'] = {};

  // For auto-regular verbs, only persist tenses that differ from auto-generated ones
  const autoBase = verb.autoRegular ? generateRegularConjugation(verb.infinitive, verb.group) : null;

  for (const [tKey, rows] of Object.entries(verb.tenses) as Array<[TenseKey, ConjugationFormEntry[]]>) {
    if (!rows || rows.length === 0) continue;
    if (autoBase && autoBase[tKey]) {
      const autoSerialized = JSON.stringify(autoBase[tKey]);
      const currSerialized = JSON.stringify(rows);
      if (autoSerialized === currSerialized) continue;
    }
    packedTenses[tKey] = rows.map((r) => {
      const tuple: [string, string, string?, string?, string?, number?] = [r.pronoun, r.pt];
      if (r.ptBr || r.register || r.note || r.missing) tuple.push(r.ptBr || '');
      if (r.register || r.note || r.missing) tuple.push(r.register || '');
      if (r.note || r.missing) tuple.push(r.note || '');
      if (r.missing) tuple.push(1);
      return tuple;
    });
  }

  const exBr: Record<number, { br?: string; tl?: string }> = {};
  verb.examples.slice(0, 20).forEach((ex, idx) => {
    if (ex.ptBr || ex.tenseLabel) {
      exBr[idx] = {
        ...(ex.ptBr ? { br: ex.ptBr } : {}),
        ...(ex.tenseLabel ? { tl: ex.tenseLabel } : {}),
      };
    }
  });

  const payload: CompactVerbPayload = {
    v: 1,
    id: verb.id || slugifyVerbId(verb.infinitive),
    inf: verb.infinitive.trim(),
    fr: verb.frTranslation.trim(),
    ...(verb.secondaryMeanings?.length ? { sm: verb.secondaryMeanings } : {}),
    ...(verb.senses?.length ? { sn: verb.senses } : {}),
    tp: verb.verbTypes,
    gr: verb.group,
    lv: verb.levels.length > 0 ? verb.levels : [verb.primaryLevel],
    ...(verb.auxiliary ? { aux: verb.auxiliary } : {}),
    ...(verb.isFrequent ? { fq: true } : {}),
    st: verb.reviewStatus,
    ...(verb.validatedBy ? { vb: verb.validatedBy } : {}),
    ...(verb.validatedAt ? { va: verb.validatedAt } : {}),
    ...(verb.prepositions.length ? { pr: verb.prepositions } : {}),
    ...(verb.constructions.length ? { co: verb.constructions } : {}),
    ...(verb.uses.length ? { us: verb.uses } : {}),
    ...(verb.grammarNotes ? { gn: verb.grammarNotes } : {}),
    ...(verb.francophoneMistakes.length ? { fm: verb.francophoneMistakes } : {}),
    ...(verb.idioms.length
      ? { idms: verb.idioms.map((i) => ({ pt: i.pt, ...(i.ptBr ? { br: i.ptBr } : {}), fr: i.fr, ...(i.note ? { n: i.note } : {}) })) }
      : {}),
    ...(verb.ptVsBrNotes ? { pb: verb.ptVsBrNotes } : {}),
    ...(verb.doubleParticiple ? { dp: verb.doubleParticiple } : {}),
    ...(verb.extraTables?.length ? { et: verb.extraTables } : {}),
    ...(verb.autoRegular ? { ar: true } : {}),
    ...(verb.reflexiveBase ? { rb: verb.reflexiveBase } : {}),
    ...(Object.keys(packedTenses).length ? { ts: packedTenses } : {}),
    ...(Object.keys(exBr).length ? { exBr } : {}),
  };

  let serialized = JSON.stringify(payload);
  if (serialized.length > VERB_EXPLANATION_MAX) {
    throw new Error(
      `La fiche du verbe « ${verb.infinitive} » dépasse la taille maximale autorisée (${serialized.length}/${VERB_EXPLANATION_MAX} caractères). Réduisez les notes ou tableaux complémentaires.`,
    );
  }

  const title = formatVerbWithMeaning(verb).slice(0, 140);
  const summary = `Verbe ${verb.group} (${verb.levels.join(', ')}) · ${verb.verbTypes.map((t) => VERB_CATEGORY_LABELS[t]).join(', ')}`.slice(0, 500);

  const grammarSummary = [
    `## ${verb.infinitive} (${verb.frTranslation})`,
    verb.grammarNotes ? `\n${verb.grammarNotes}` : '',
    verb.ptVsBrNotes ? `\n### PT-PT et PT-BR\n${verb.ptVsBrNotes}` : '',
    verb.constructions.length ? `\n### Constructions\n${verb.constructions.map((c) => `- ${c}`).join('\n')}` : '',
  ]
    .join('\n')
    .trim()
    .slice(0, VERB_GRAMMAR_MAX);

  return {
    ...(verb.firestoreId ? { id: verb.firestoreId } : {}),
    courseId: VERB_COURSE_ID,
    moduleId: VERB_MODULE_ID,
    chapter: VERB_DOC_CHAPTER,
    categoryId: '',
    level: verb.primaryLevel || verb.levels[0] || 'A1',
    variant: verb.variant || 'BOTH',
    title,
    summary,
    order: verb.order ?? 100,
    durationMinutes: 5,
    seriesTimeLimitSeconds: 0,
    published: verb.reviewStatus === 'published',
    videoUrl: '',
    illustrationUrl: '',
    attachments: [],
    explanation: serialized,
    grammarRules: grammarSummary,
    vocabulary: verb.idioms.slice(0, 30).map((i) => ({
      term: i.pt.slice(0, 100),
      translation: i.fr.slice(0, 180),
      note: (i.note || '').slice(0, 200),
    })),
    examples: verb.examples.slice(0, 20).map((e) => ({
      pt: e.pt.slice(0, 240),
      fr: e.fr.slice(0, 240),
      context: (e.context || '').slice(0, 120),
    })),
  };
}

export function isVerbLessonDoc(lesson: Pick<Lesson, 'chapter' | 'courseId'>): boolean {
  return lesson.chapter === VERB_DOC_CHAPTER || lesson.courseId === VERB_COURSE_ID;
}

export function parseVerbFromLessonDoc(lesson: Lesson): VerbEntry | null {
  if (!isVerbLessonDoc(lesson)) return null;
  try {
    const parsed = JSON.parse(lesson.explanation) as CompactVerbPayload;
    if (!parsed || parsed.v !== 1 || !parsed.inf || !parsed.fr) return null;

    const tenses: Partial<Record<TenseKey, ConjugationFormEntry[]>> = {};
    if (parsed.ts) {
      for (const [tKey, tuples] of Object.entries(parsed.ts) as Array<
        [TenseKey, Array<[string, string, string?, string?, string?, number?]>]
      >) {
        if (!Array.isArray(tuples)) continue;
        tenses[tKey] = tuples.map((tuple) => {
          const entry: ConjugationFormEntry = {
            pronoun: tuple[0] || '',
            pt: tuple[1] || '',
          };
          if (tuple[2]) entry.ptBr = tuple[2];
          if (tuple[3]) entry.register = tuple[3] as UsageRegister;
          if (tuple[4]) entry.note = tuple[4];
          if (tuple[5]) entry.missing = true;
          return entry;
        });
      }
    }

    const examples = (lesson.examples || []).map((ex, idx) => {
      const extra = parsed.exBr?.[idx];
      return {
        pt: ex.pt,
        fr: ex.fr,
        context: ex.context,
        ...(extra?.br ? { ptBr: extra.br } : {}),
        ...(extra?.tl ? { tenseLabel: extra.tl } : {}),
      };
    });

    const levels = Array.isArray(parsed.lv) && parsed.lv.length > 0 ? parsed.lv : [lesson.level];

    return {
      id: parsed.id || slugifyVerbId(parsed.inf),
      firestoreId: lesson.id,
      infinitive: parsed.inf,
      frTranslation: parsed.fr,
      ...(Array.isArray(parsed.sm) && parsed.sm.length ? { secondaryMeanings: parsed.sm } : {}),
      ...(Array.isArray(parsed.sn) && parsed.sn.length ? { senses: parsed.sn } : {}),
      verbTypes: Array.isArray(parsed.tp) ? parsed.tp : ['regulier'],
      group: parsed.gr || detectVerbGroup(parsed.inf),
      levels,
      primaryLevel: lesson.level || levels[0] || 'A1',
      auxiliary: parsed.aux,
      isFrequent: Boolean(parsed.fq),
      variant: lesson.variant || 'BOTH',
      reviewStatus: lesson.published ? 'published' : parsed.st === 'validated' ? 'validated' : 'draft',
      validatedBy: parsed.vb,
      validatedAt: parsed.va,
      prepositions: parsed.pr || [],
      constructions: parsed.co || [],
      uses: parsed.us || [],
      examples,
      grammarNotes: parsed.gn || '',
      francophoneMistakes: parsed.fm || [],
      idioms: (parsed.idms || []).map((i) => ({
        pt: i.pt,
        ...(i.br ? { ptBr: i.br } : {}),
        fr: i.fr,
        ...(i.n ? { note: i.n } : {}),
      })),
      ptVsBrNotes: parsed.pb || '',
      doubleParticiple: parsed.dp,
      extraTables: parsed.et,
      tenses,
      autoRegular: Boolean(parsed.ar),
      reflexiveBase: parsed.rb,
      order: lesson.order,
      source: 'firestore',
    };
  } catch {
    return null;
  }
}

export function buildVerbLessonSnippet(verb: VerbEntry, variant: VariantDisplayMode = 'BOTH'): string {
  const tenses = getEffectiveTenses(verb);
  const pres = tenses.presente || [];
  const perf = tenses.preterito_perfeito || [];
  const rows = pres.slice(0, 6).map((p, idx) => {
    const pDisp = getDisplayForm(p, variant);
    const prDisp = perf[idx] ? getDisplayForm(perf[idx], variant) : null;
    const presText = pDisp.secondary ? `${pDisp.primary} / ${pDisp.secondary}` : pDisp.primary;
    const perfText = prDisp
      ? prDisp.secondary
        ? `${prDisp.primary} / ${prDisp.secondary}`
        : prDisp.primary
      : '—';
    return `| ${p.pronoun} | ${presText} | ${perfText} |`;
  });

  return [
    `### Verbe : **${verb.infinitive}** — *${verb.frTranslation}* (${verb.levels.join(', ')})`,
    verb.prepositions.length ? `Prépositions : ${verb.prepositions.join(', ')}` : '',
    '',
    '| Pronom | Présent | Perfeito simples |',
    '| --- | --- | --- |',
    ...rows,
    verb.grammarNotes ? `\n> ${verb.grammarNotes}` : '',
    verb.ptVsBrNotes ? `\n*PT-PT / PT-BR :* ${verb.ptVsBrNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Formats a verb strictly as requested: Portuguese infinitive followed immediately
 * by its French meaning(s) in parentheses, e.g. `SER (être)`, `ESTAR (être, se trouver)`.
 */
export function formatVerbWithMeaning(
  verb: Pick<VerbEntry, 'infinitive' | 'frTranslation' | 'secondaryMeanings'>,
  uppercaseInfinitive = true,
): string {
  const inf = uppercaseInfinitive ? verb.infinitive.toUpperCase() : verb.infinitive;
  const primary = verb.frTranslation.trim();
  const secondary = (verb.secondaryMeanings || [])
    .map((m) => m.trim())
    .filter((m) => m && !normalizeText(primary).includes(normalizeText(m)));
  const combined = secondary.length > 0 ? `${primary}, ${secondary.slice(0, 2).join(', ')}` : primary;
  return `${inf} (${combined})`;
}

export function levenshteinDistance(a: string, b: string): number {
  const s = normalizeText(a);
  const t = normalizeText(b);
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  const prev = Array.from({ length: t.length + 1 }, (_, i) => i);
  const curr = new Array<number>(t.length + 1);
  for (let i = 1; i <= s.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j++) prev[j] = curr[j];
  }
  return prev[t.length];
}

/** Typo-tolerant suggestions across Portuguese infinitives AND French meanings */
export function getVerbSuggestions(
  verbs: VerbEntry[],
  rawQuery: string,
  limitCount = 5,
): VerbEntry[] {
  const q = normalizeText(rawQuery);
  if (q.length < 3) return [];
  const scored: { verb: VerbEntry; dist: number }[] = [];
  for (const verb of verbs) {
    const candidates = [
      verb.infinitive,
      verb.frTranslation.split(/[,;(]/)[0],
      ...(verb.secondaryMeanings || []),
    ].filter(Boolean);
    let best = Infinity;
    for (const c of candidates) {
      const d = levenshteinDistance(q, c);
      if (d < best) best = d;
    }
    const maxAllowed = q.length <= 4 ? 1 : q.length <= 7 ? 2 : 3;
    if (best <= maxAllowed) {
      scored.push({ verb, dist: best });
    }
  }
  return scored
    .sort((a, b) => a.dist - b.dist || a.verb.infinitive.localeCompare(b.verb.infinitive, 'pt'))
    .slice(0, limitCount)
    .map((s) => s.verb);
}

export interface BilingualDisambiguationNote {
  term: string;
  verbIds: string[];
  explanationFr: string;
}

const BILINGUAL_DISAMBIGUATION: BilingualDisambiguationNote[] = [
  {
    term: 'etre',
    verbIds: ['ser', 'estar'],
    explanationFr:
      '« Être » se traduit par deux verbes essentiels en portugais : SER (identité, origine, métier, heure, caractéristique durable) et ESTAR (état temporaire, émotion, position mobile, action en cours).',
  },
  {
    term: 'avoir',
    verbIds: ['ter', 'haver'],
    explanationFr:
      '« Avoir » correspond à TER (possession, âge, obligation et auxiliaire courant des temps composés) et à HAVER (tournure impersonnelle « há » = il y a, durée et auxiliaire soutenu).',
  },
  {
    term: 'rester',
    verbIds: ['ficar'],
    explanationFr:
      '« Rester » se traduit généralement par FICAR, qui signifie aussi devenir (ficar contente), se trouver (onde fica a estação?) ou convenir de (ficar de + infinitif).',
  },
  {
    term: 'savoir',
    verbIds: ['saber', 'conhecer'],
    explanationFr:
      'En portugais, SABER s’emploie pour un fait ou un savoir-faire (saber nadar), tandis que CONHECER s’emploie pour une personne, un lieu ou une œuvre.',
  },
  {
    term: 'connaitre',
    verbIds: ['conhecer', 'saber'],
    explanationFr:
      'CONHECER signifie connaître une personne, un endroit ou faire la connaissance de quelqu’un. Pour une information précise ou une compétence, utilisez SABER.',
  },
  {
    term: 'entendre',
    verbIds: ['ouvir'],
    explanationFr:
      'OUVIR couvre à la fois « entendre » et « écouter » selon le contexte (avec escutar pour l’écoute attentive). Attention à la variante réelle PT-PT « oiço » / PT-BR « ouço ».',
  },
  {
    term: 'comprendre',
    verbIds: ['compreender'],
    explanationFr:
      '« Comprendre » se traduit par COMPREENDER (également très courant : entender).',
  },
];

export function getBilingualDisambiguationNotes(rawQuery: string): BilingualDisambiguationNote[] {
  const q = normalizeText(rawQuery);
  if (q.length < 3) return [];
  return BILINGUAL_DISAMBIGUATION.filter((note) => note.term === q || note.term.startsWith(q));
}

