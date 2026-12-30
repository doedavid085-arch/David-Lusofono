import {
  DAVID_PORTRAIT,
  HERO_IMAGE,
  PT_BR_IMAGE,
  PT_PT_IMAGE,
  RIO_HERO_IMAGE,
  STUDY_DESK_IMAGE,
  type CEFRLevel,
  type VariantChoice,
} from '../types';

export interface LandingHighlightItem {
  value: string;
  label: string;
}

export interface LandingLevelItem {
  level: CEFRLevel;
  title: string;
  outcome: string;
}

export interface LandingVariantCard {
  id: VariantChoice;
  label: string;
  region: string;
  title: string;
  description: string;
  details: string[];
  image: string;
  imageAlt: string;
  ctaLabel: string;
}

export interface VariantComparisonRow {
  topic: string;
  fr: string;
  ptPt: string;
  ptBr: string;
  note?: string;
}

export interface VariantComparisonCategory {
  id: 'vocab' | 'grammar' | 'expressions';
  label: string;
  rows: VariantComparisonRow[];
}

export interface LandingPedagogyPillar {
  index: string;
  title: string;
  description: string;
}

export const LANDING_CONTENT = {
  brand: 'DAVID LUSÓFONO',
  slogan: 'Apprendre le portugais, découvrir sa richesse et aller toujours plus loin.',
  hero: {
    kicker: 'Portugais européen & brésilien · A1 à C2 · Conçu pour francophones',
    headline: 'Apprendre le portugais, découvrir sa richesse et aller toujours plus loin.',
    description:
      'Une plateforme éducative structurée pour maîtriser le portugais à votre rythme, comprendre les nuances entre le Portugal et le Brésil, et mesurer vos progrès jour après jour.',
    primaryCta: 'Commencer',
    primaryCtaAuthenticated: 'Mon espace',
    secondaryCta: 'Découvrir la plateforme',
    metaItems: [
      '6 niveaux CECRL',
      'Variantes PT-PT et PT-BR',
      'Corrections automatiques',
    ],
    lisbonImage: HERO_IMAGE,
    lisbonAlt: "Toits d'Alfama à Lisbonne surplombant le Tage avec azulejos bleus au premier plan",
    lisbonCaption: 'Lisbonne · Portugal',
    lisbonSubcaption: 'Portugais européen',
    rioImage: RIO_HERO_IMAGE,
    rioAlt: 'Panorama de la baie de Guanabara à Rio de Janeiro vu depuis un balcon de Santa Teresa au coucher du soleil',
    rioCaption: 'Rio de Janeiro · Brésil',
    rioSubcaption: 'Portugais brésilien',
  },
  highlights: [
    { value: 'A1 à C2', label: 'Six niveaux progressifs du cadre européen' },
    { value: '2 variantes', label: 'Portugais européen et brésilien intégrés' },
    { value: '6 formats', label: 'Types d’exercices interactifs corrigés' },
    { value: '10 questions', label: 'Défi quotidien gratuit pour les inscrits' },
  ] satisfies LandingHighlightItem[],
  featuresSection: {
    kicker: 'Une plateforme pensée pour la pratique réelle',
    title: 'Tout ce dont vous avez besoin pour progresser avec méthode',
    description:
      'Chaque outil présenté ici est réellement disponible dans votre espace apprenant. Rien de superflu : uniquement des contenus structurés pour comprendre, pratiquer et mémoriser.',
    studyDeskImage: STUDY_DESK_IMAGE,
    studyDeskAlt: 'Bureau d’étude lumineux en chêne avec carnet de portugais ouvert, stylo plume, ordinateur portable et sous-verre en azulejo bleu',
    exerciseFormats: [
      'QCM ciblés',
      'Traduction FR ↔ PT',
      'Dictée guidée',
      'Textes à trous',
      'Conjugaison en contexte',
      'Correction d’erreurs',
    ],
    roadmapNote:
      'Des ressources complémentaires — telles qu’un dictionnaire français-portugais dédié, une encyclopédie autonome des verbes et des dossiers culturels — font partie des évolutions envisagées pour enrichir la plateforme.',
  },
  variantsSection: {
    kicker: 'Deux mondes, une même langue',
    title: 'Portugais européen et portugais brésilien',
    description:
      'Choisissez votre variante de référence dès l’inscription et comparez librement les usages de vocabulaire, de construction verbale et d’expression courante entre le Portugal et le Brésil.',
    cards: [
      {
        id: 'PT-PT',
        label: 'PT-PT',
        region: 'Portugal',
        title: 'Portugais européen',
        description:
          'Maîtrisez la langue parlée à Lisbonne, Porto et dans tout le Portugal, avec ses constructions propres et son vocabulaire du quotidien.',
        details: [
          'Construction progressive « estar a + infinitif »',
          'Pronoms enclitiques et registres soignés européens',
          'Lexique usuel et expressions idiomatiques du Portugal',
        ],
        image: PT_PT_IMAGE,
        imageAlt: "Table de café à Lisbonne avec bica, carnet d'étude et mur d'azulejos bleus",
        ctaLabel: 'Explorer le parcours PT-PT',
      },
      {
        id: 'PT-BR',
        label: 'PT-BR',
        region: 'Brésil',
        title: 'Portugais brésilien',
        description:
          'Appropriez-vous le rythme naturel, les tournures vivantes et les nuances culturelles du portugais parlé de São Paulo à Rio de Janeiro.',
        details: [
          'Construction progressive au gérondif (« estou estudando »)',
          'Rythme oral accessible et prononciation ouverte',
          'Vocabulaire quotidien et expressions brésiliennes',
        ],
        image: PT_BR_IMAGE,
        imageAlt: "Véranda d'étude lumineuse à São Paulo avec carnet ouvert, café et végétation",
        ctaLabel: 'Explorer le parcours PT-BR',
      },
    ] satisfies LandingVariantCard[],
    comparisonTitle: 'Comparer quelques différences concrètes',
    comparisonCategories: [
      {
        id: 'vocab',
        label: 'Vocabulaire',
        rows: [
          { topic: 'Objet du quotidien', fr: 'Téléphone portable', ptPt: 'telemóvel', ptBr: 'celular' },
          { topic: 'Repas', fr: 'Petit-déjeuner', ptPt: 'pequeno-almoço', ptBr: 'café da manhã' },
          { topic: 'Transport', fr: 'Train', ptPt: 'comboio', ptBr: 'trem' },
          { topic: 'Transport urbain', fr: 'Autobus', ptPt: 'autocarro', ptBr: 'ônibus' },
        ],
      },
      {
        id: 'grammar',
        label: 'Constructions',
        rows: [
          {
            topic: 'Action en cours',
            fr: 'Je suis en train d’étudier',
            ptPt: 'Estou a estudar',
            ptBr: 'Estou estudando',
          },
          {
            topic: 'Placement du pronom',
            fr: 'Il me l’a dit',
            ptPt: 'Ele disse-mo',
            ptBr: 'Ele me disse isso',
          },
          {
            topic: 'Forme de politesse',
            fr: 'Tu / vous (quotidien)',
            ptPt: 'tu / você (contextuel)',
            ptBr: 'você (usage majoritaire)',
          },
        ],
      },
      {
        id: 'expressions',
        label: 'Expressions',
        rows: [
          {
            topic: 'Saluer avec aisance',
            fr: 'Tout va bien ?',
            ptPt: 'Está tudo bem?',
            ptBr: 'Tudo bem? / Tudo certo?',
          },
          {
            topic: 'Remercier simplement',
            fr: 'Merci beaucoup',
            ptPt: 'Muito obrigado(a)',
            ptBr: 'Muito obrigado(a) / Valeu',
          },
          {
            topic: 'Accueillir un visiteur',
            fr: 'Bienvenue !',
            ptPt: 'Bem-vindo(a)!',
            ptBr: 'Seja bem-vindo(a)!',
          },
        ],
      },
    ] satisfies VariantComparisonCategory[],
  },
  levelsSection: {
    kicker: 'Progression CECRL',
    title: 'Six niveaux clairs, du premier mot à la maîtrise',
    description:
      'Chaque niveau s’articule en cours, modules, leçons détaillées et séries d’exercices évalués pour avancer étape par étape.',
    items: [
      {
        level: 'A1',
        title: 'Débutant',
        outcome:
          'Se présenter, saluer, poser des questions simples et maîtriser les bases du présent pour les premiers échanges.',
      },
      {
        level: 'A2',
        title: 'Élémentaire',
        outcome:
          'Décrire sa routine, s’orienter en voyage, faire des achats et raconter des événements simples au passé.',
      },
      {
        level: 'B1',
        title: 'Intermédiaire',
        outcome:
          'Participer à une conversation suivie, exprimer une opinion, raconter une expérience et comprendre des textes courants.',
      },
      {
        level: 'B2',
        title: 'Intermédiaire avancé',
        outcome:
          'Argumenter avec nuance, utiliser le subjonctif avec assurance et suivre des échanges naturels ou professionnels.',
      },
      {
        level: 'C1',
        title: 'Avancé',
        outcome:
          'S’exprimer avec spontanéité et précision, adapter son registre et comprendre des contenus riches et variés.',
      },
      {
        level: 'C2',
        title: 'Maîtrise',
        outcome:
          'Saisir les subtilités stylistiques, les tournures idiomatiques complexes et produire un discours fluide et nuancé.',
      },
    ] satisfies LandingLevelItem[],
  },
  pedagogySection: {
    kicker: 'Pédagogie & accompagnement',
    title: 'Une démarche sérieuse, pensée pour la régularité',
    description:
      'Apprendre une langue demande de la clarté, de la pratique régulière et un cadre qui donne envie de revenir. DAVID LUSÓFONO réunit explications accessibles en français, entraînement corrigé et accompagnement humain direct.',
    mentorImage: DAVID_PORTRAIT,
    mentorAlt: 'Portrait de David, créateur et formateur de DAVID LUSÓFONO',
    pillars: [
      {
        index: '01',
        title: 'Comprendre avant de mémoriser',
        description:
          'Chaque leçon propose des explications rédigées en français, des règles grammaticales lisibles, du vocabulaire ciblé et des exemples en portugais authentique.',
      },
      {
        index: '02',
        title: 'Pratiquer activement chaque jour',
        description:
          'Les exercices interactifs variés et le défi quotidien de 10 questions transforment la lecture passive en réflexes durables, avec correction immédiate.',
      },
      {
        index: '03',
        title: 'Suivre ses vrais progrès',
        description:
          'Votre tableau de bord enregistre vos leçons terminées, votre objectif quotidien, vos séries et vos résultats réels sur tous vos appareils.',
      },
    ] satisfies LandingPedagogyPillar[],
    supportHeading: 'Un accompagnement humain lorsque vous en avez besoin',
    supportDescription:
      'Une question sur un point de grammaire, une hésitation entre portugais européen et brésilien, ou besoin de conseil pour organiser vos révisions ? Écrivez directement à David sur WhatsApp.',
  },
  finalCta: {
    title: 'Prêt à faire du portugais un rendez-vous quotidien ?',
    description:
      'Créez votre compte gratuitement ou connectez-vous pour enregistrer vos leçons, relever le défi du jour et suivre votre progression réelle.',
    primaryLabel: 'Commencer',
    primaryAuthenticatedLabel: 'Ouvrir mon espace',
    secondaryLabel: 'Explorer les cours',
  },
} as const;
