import type { ConversationTurnRule, PracticeVariant } from '../types/practice';

export interface ConversationEvaluation {
  score: number; // 0..100
  tone: 'excellent' | 'good' | 'partial' | 'needs_work';
  summaryFr: string;
  strengthsFr: string[];
  improvementsFr: string[];
  accentWarningsFr: string[];
  politenessCheckFr: string;
  verbCheckFr: string;
  keywordMatches: string[];
  missingKeywords: string[];
  suggestedReformulationPt: string;
  suggestedReformulationPtBr: string;
  ptVsBrNoteFr?: string;
}

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ç\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ACCENT_DICTIONARY: Record<string, string> = {
  voce: 'você',
  nao: 'não',
  sao: 'são',
  estao: 'estão',
  tambem: 'também',
  amanha: 'amanhã',
  portugues: 'português',
  cafe: 'café',
  horario: 'horário',
  endereco: 'endereço',
  numero: 'número',
  codigo: 'código',
  farmacia: 'farmácia',
  estacao: 'estação',
  informacao: 'informação',
  reuniao: 'reunião',
  apresentacao: 'apresentação',
  medico: 'médico',
  medicoa: 'médica',
  obrigadoa: 'obrigado/a',
  ate: 'até',
  esta: 'está (verbe être) / esta (démonstratif)',
  ja: 'já',
  la: 'lá',
  ai: 'aí',
  aqui: 'aqui',
  otimo: 'ótimo',
  possivel: 'possível',
  dificil: 'difícil',
  facil: 'fácil',
  aviao: 'avião',
  bilhete: 'bilhete',
  passagem: 'passagem',
  refeicao: 'refeição',
  situacao: 'situação',
  comunicacao: 'comunicação',
  instituicao: 'instituição',
  licenca: 'licença',
  servicos: 'serviços',
  preco: 'preço',
};

const POLITENESS_PATTERNS = [
  'bom dia',
  'boa tarde',
  'boa noite',
  'ola',
  'por favor',
  'faca favor',
  'se faz favor',
  'com licenca',
  'desculpe',
  'gostaria',
  'queria',
  'podia',
  'poderia',
  'obrigado',
  'obrigada',
  'muito obrigado',
  'muito obrigada',
  'agradeco',
];

const FRENCH_LEAK_WORDS = ['bonjour', 'merci', 'svp', 's il vous plait', 'je voudrais', 'je veux', 'est-ce que', 'avec', 'dans', 'pourquoi', 'oui', 'non'];

/**
 * Analyse déterministe et honnête d'une réponse portugaise rédigée par l'apprenant.
 * Aucun modèle d'IA payant n'est appelé : la vérification repose sur des règles
 * linguistiques explicites (mots-clés, verbes attendus, politesse, accents, PT-PT/PT-BR).
 */
export function evaluateLearnerPortugueseResponse(
  rawResponse: string,
  turn: Pick<
    ConversationTurnRule,
    | 'expectedKeywords'
    | 'expectedVerbs'
    | 'politenessRecommended'
    | 'sampleIdealPt'
    | 'sampleIdealPtBr'
    | 'ptVsBrTipFr'
  >,
  variant: PracticeVariant = 'PT-PT',
): ConversationEvaluation {
  const trimmed = rawResponse.trim();
  const normalized = normalizeForMatch(trimmed);
  const lowerRaw = trimmed.toLowerCase();
  const words = normalized ? normalized.split(' ').filter(Boolean) : [];

  const strengthsFr: string[] = [];
  const improvementsFr: string[] = [];
  const accentWarningsFr: string[] = [];

  if (words.length === 0) {
    return {
      score: 0,
      tone: 'needs_work',
      summaryFr: 'Aucune réponse saisie. Écrivez une phrase en portugais pour recevoir une analyse.',
      strengthsFr: [],
      improvementsFr: ['Rédigez au moins une courte phrase en portugais (ex. en vous appuyant sur les indices).'],
      accentWarningsFr: [],
      politenessCheckFr: 'Non évalué (message vide).',
      verbCheckFr: 'Non évalué (message vide).',
      keywordMatches: [],
      missingKeywords: turn.expectedKeywords,
      suggestedReformulationPt: turn.sampleIdealPt,
      suggestedReformulationPtBr: turn.sampleIdealPtBr,
      ptVsBrNoteFr: turn.ptVsBrTipFr,
    };
  }

  let score = 0;

  // 1. Check French leak words
  const leakedFrench = FRENCH_LEAK_WORDS.filter((fw) =>
    new RegExp(`(^|\\s)${fw}(\\s|$)`).test(normalized),
  );
  if (leakedFrench.length > 0) {
    improvementsFr.push(
      `Attention aux mots en français repérés : ${leakedFrench.map((w) => `« ${w} »`).join(', ')}. Essayez de tout formuler en portugais.`,
    );
  } else {
    strengthsFr.push('Formulation entièrement en portugais (aucun mot français repéré).');
    score += 10;
  }

  // 2. Check sentence completeness
  if (words.length >= 4) {
    score += 15;
    strengthsFr.push(`Phrase structurée (${words.length} mots).`);
  } else if (words.length >= 2) {
    score += 8;
    improvementsFr.push('Essayez d’étoffer légèrement votre réponse avec une phrase complète (sujet + verbe + complément).');
  } else {
    improvementsFr.push('Réponse très courte : en situation réelle, une phrase complète est plus naturelle.');
  }

  // 3. Keywords match (accent-insensitive)
  const expectedKw = turn.expectedKeywords || [];
  const keywordMatches: string[] = [];
  const missingKeywords: string[] = [];
  for (const kw of expectedKw) {
    const nKw = normalizeForMatch(kw);
    if (nKw && normalized.includes(nKw)) {
      keywordMatches.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }
  if (expectedKw.length > 0) {
    const ratio = keywordMatches.length / expectedKw.length;
    score += Math.round(ratio * 35);
    if (keywordMatches.length > 0) {
      strengthsFr.push(`Vocabulaire attendu utilisé : ${keywordMatches.join(', ')}.`);
    }
    if (missingKeywords.length > 0) {
      improvementsFr.push(`Pensez à intégrer : ${missingKeywords.slice(0, 3).join(', ')}.`);
    }
  } else {
    score += 25;
  }

  // 4. Verb check
  const expectedVerbs = turn.expectedVerbs || [];
  let verbCheckFr = 'Aucun verbe précis imposé sur cet échange.';
  if (expectedVerbs.length > 0) {
    const matchedVerb = expectedVerbs.find((v) => normalized.includes(normalizeForMatch(v)));
    if (matchedVerb) {
      score += 20;
      verbCheckFr = `Verbe adapté détecté (« ${matchedVerb} »).`;
      strengthsFr.push(`Bonne mobilisation du verbe (${matchedVerb}).`);
    } else {
      verbCheckFr = `Verbes suggérés non détectés (${expectedVerbs.slice(0, 4).join(', ')}).`;
      improvementsFr.push(`Essayez d’utiliser une forme verbale adaptée : ${expectedVerbs.slice(0, 4).join(', ')}.`);
    }
  } else {
    score += 15;
  }

  // 5. Politeness check
  const hasPoliteness = POLITENESS_PATTERNS.some((p) => normalized.includes(p));
  let politenessCheckFr = '';
  if (turn.politenessRecommended === false) {
    politenessCheckFr = hasPoliteness
      ? 'Registre courtois appréciable.'
      : 'Registre neutre adapté à cet échange.';
    score += 15;
  } else if (hasPoliteness) {
    politenessCheckFr = 'Formule de politesse détectée — très naturel en contexte lusophone.';
    strengthsFr.push('Registre de politesse respecté.');
    score += 15;
  } else {
    politenessCheckFr = 'Ajoutez « por favor », « gostaria de… », « bom dia » ou « obrigado/a » pour un ton plus naturel.';
    improvementsFr.push(politenessCheckFr);
  }

  // 6. Accent checks (non-blocking, helpful orthographic feedback)
  const rawTokens = lowerRaw
    .replace(/[^a-zà-üç\s-]/gi, ' ')
    .split(/\s+/)
    .filter(Boolean);
  for (const token of rawTokens) {
    if (token === 'esta' && !lowerRaw.includes('está')) {
      accentWarningsFr.push('Vérifiez l’accent : « está » (verbe estar) prend un accent aigu, contrairement au démonstratif « esta ».');
    } else if (ACCENT_DICTIONARY[token] && token !== 'esta') {
      const suggestion = ACCENT_DICTIONARY[token];
      if (!accentWarningsFr.some((w) => w.includes(`« ${token} »`))) {
        accentWarningsFr.push(`Accent attendu : « ${token} » → « ${suggestion} ».`);
      }
    }
  }
  if (accentWarningsFr.length === 0) {
    score += 5;
  }

  // 7. Gentle variant note
  let ptVsBrNoteFr = turn.ptVsBrTipFr;
  if (variant === 'PT-PT' && /\bvocê\b/i.test(trimmed) && !ptVsBrNoteFr) {
    ptVsBrNoteFr = 'En PT-PT, on omet souvent « você » à l’oral poli (ex. « Pode ajudar-me? » ou « O senhor / A senhora »).';
  }
  if (variant === 'PT-BR' && /\bestou a\s+\w+/i.test(trimmed)) {
    ptVsBrNoteFr = 'En PT-BR, préférez le gérondif : « estou fazendo / indo / procurando » plutôt que « estou a + infinitif ».';
  }
  if (variant === 'PT-PT' && /\bestou\s+\w+ndo\b/i.test(trimmed)) {
    ptVsBrNoteFr = 'En PT-PT, on emploie couramment « estou a + infinitif » (ex. « estou a procurar ») plutôt que le gérondif.';
  }

  const finalScore = Math.max(0, Math.min(100, score));
  let tone: ConversationEvaluation['tone'] = 'needs_work';
  let summaryFr = 'Réponse à consolider : appuyez-vous sur les pistes et la reformulation proposée.';
  if (finalScore >= 85) {
    tone = 'excellent';
    summaryFr = 'Très bonne réponse ! Le sens, le vocabulaire et la politesse sont au rendez-vous.';
  } else if (finalScore >= 65) {
    tone = 'good';
    summaryFr = 'Bonne tentative compréhensible. Quelques petits ajustements la rendront encore plus naturelle.';
  } else if (finalScore >= 40) {
    tone = 'partial';
    summaryFr = 'Base prometteuse mais incomplète pour répondre pleinement à votre interlocuteur.';
  }

  return {
    score: finalScore,
    tone,
    summaryFr,
    strengthsFr,
    improvementsFr,
    accentWarningsFr,
    politenessCheckFr,
    verbCheckFr,
    keywordMatches,
    missingKeywords,
    suggestedReformulationPt: turn.sampleIdealPt,
    suggestedReformulationPtBr: turn.sampleIdealPtBr,
    ptVsBrNoteFr,
  };
}
