import type { VariantChoice } from '../types';

export type PronunciationStatus = 'idle' | 'loading' | 'playing' | 'error';

export type VoiceMatchKind = 'exact' | 'other-pt' | 'generic-pt' | 'unavailable';

export interface VoiceSelectionResult {
  voice: SpeechSynthesisVoice | null;
  match: VoiceMatchKind;
  detectedLang: string | null;
  detectedName: string | null;
  notice: string | null;
}

export interface PronunciationSources {
  audioUrl?: string;
  audioUrlPtPt?: string;
  audioUrlPtBr?: string;
}

export interface PronunciationPlayOptions {
  id: string;
  text: string;
  variant: VariantChoice;
  sources?: PronunciationSources;
  rate?: number;
}

export interface PronunciationState {
  activeId: string | null;
  status: PronunciationStatus;
  variant: VariantChoice | null;
  sourceType: 'native' | 'tts' | null;
  voiceMatch: VoiceMatchKind | null;
  voiceLang: string | null;
  voiceName: string | null;
  notice: string | null;
  error: string | null;
  sequenceId: string | null;
  sequenceIndex: number;
  sequenceTotal: number;
  sequencePaused: boolean;
}

const INITIAL_STATE: PronunciationState = {
  activeId: null,
  status: 'idle',
  variant: null,
  sourceType: null,
  voiceMatch: null,
  voiceLang: null,
  voiceName: null,
  notice: null,
  error: null,
  sequenceId: null,
  sequenceIndex: -1,
  sequenceTotal: 0,
  sequencePaused: false,
};

let currentState: PronunciationState = { ...INITIAL_STATE };
let activeAudioEl: HTMLAudioElement | null = null;
let playbackToken = 0;
let activeSequence: {
  id: string;
  items: { text: string; id?: string }[];
  variant: VariantChoice;
  rate: number;
  index: number;
  paused: boolean;
} | null = null;
const listeners = new Set<() => void>();

function emitState(next: PronunciationState): void {
  currentState = next;
  for (const listener of listeners) {
    listener();
  }
}

export function subscribePronunciation(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPronunciationState(): PronunciationState {
  return currentState;
}

export function normalizeVoiceLang(lang: string | undefined | null): string {
  return (lang || '').trim().toLowerCase().replace(/_/g, '-');
}

export function isValidAudioUrl(url: string | undefined | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveNativeAudioUrl(
  variant: VariantChoice,
  sources?: PronunciationSources,
): string | null {
  if (!sources) return null;
  const preferred = variant === 'PT-PT' ? sources.audioUrlPtPt : sources.audioUrlPtBr;
  if (isValidAudioUrl(preferred)) return preferred.trim();
  if (isValidAudioUrl(sources.audioUrl)) return sources.audioUrl.trim();
  return null;
}

export function cleanPronunciationText(raw: string): string {
  return raw
    .replace(/[«»""]/g, '')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/_{2,}/g, ' ')
    .replace(/\(\s*([a-zà-öø-ÿ]+)\s*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function extractQuotedPortugueseSegments(text: string): string[] {
  if (!text) return [];
  const matches: string[] = [];
  const seen = new Set<string>();
  const regex = /«\s*([^»]{2,120}?)\s*»/g;
  let match: RegExpExecArray | null = null;
  while ((match = regex.exec(text)) !== null) {
    const candidate = match[1].replace(/\.+$/g, '').trim();
    const key = candidate.toLowerCase();
    // Skip very short single grammar keywords/articles or pure French helper labels
    if (candidate.length < 2 || seen.has(key)) continue;
    // Skip obvious French-only terms unlikely to be Portuguese pronunciation examples
    if (/^(être|avoir|je|tu|nous|vous|ils|elles|s'il|merci|bonjour)$/i.test(key)) continue;
    seen.add(key);
    matches.push(candidate);
  }
  return matches.slice(0, 10);
}

/**
 * Selects a Portuguese Web Speech voice honestly:
 * - Never claims a voice is PT-PT or PT-BR unless its BCP-47 tag matches.
 * - Prefers exact match (pt-PT or pt-BR), then generic `pt`, then opposite Portuguese variant with an explicit notice.
 * - Returns null (unavailable) if NO Portuguese voice exists so a French/English voice never mispronounces Portuguese.
 */
export function selectPortugueseVoice(
  voices: readonly SpeechSynthesisVoice[],
  variant: VariantChoice,
): VoiceSelectionResult {
  const desiredPrefix = variant === 'PT-PT' ? 'pt-pt' : 'pt-br';
  const oppositePrefix = variant === 'PT-PT' ? 'pt-br' : 'pt-pt';
  const desiredLabel = variant === 'PT-PT' ? 'PT-PT (européen)' : 'PT-BR (brésilien)';
  const oppositeLabel = variant === 'PT-BR' ? 'PT-PT (européen)' : 'PT-BR (brésilien)';

  const matchesTag = (lang: string, prefix: string) =>
    lang === prefix || lang.startsWith(`${prefix}-`);

  const sortPreferred = (list: SpeechSynthesisVoice[]) =>
    [...list].sort((a, b) => Number(Boolean(b.localService)) - Number(Boolean(a.localService)));

  const exactList = voices.filter((v) => matchesTag(normalizeVoiceLang(v.lang), desiredPrefix));
  if (exactList.length > 0) {
    const chosen = sortPreferred(exactList)[0];
    return {
      voice: chosen,
      match: 'exact',
      detectedLang: chosen.lang || desiredPrefix,
      detectedName: chosen.name || null,
      notice: null,
    };
  }

  const genericList = voices.filter((v) => normalizeVoiceLang(v.lang) === 'pt');
  if (genericList.length > 0) {
    const chosen = sortPreferred(genericList)[0];
    return {
      voice: chosen,
      match: 'generic-pt',
      detectedLang: chosen.lang || 'pt',
      detectedName: chosen.name || null,
      notice: `Voix ${desiredLabel} non distinguée par ce navigateur — lecture avec une voix portugaise générique (${chosen.lang || 'pt'}).`,
    };
  }

  const oppositeList = voices.filter((v) => matchesTag(normalizeVoiceLang(v.lang), oppositePrefix));
  if (oppositeList.length > 0) {
    const chosen = sortPreferred(oppositeList)[0];
    return {
      voice: chosen,
      match: 'other-pt',
      detectedLang: chosen.lang || oppositePrefix,
      detectedName: chosen.name || null,
      notice: `Aucune voix ${desiredLabel} sur cet appareil — lecture effectuée avec une voix ${oppositeLabel} (${chosen.lang}).`,
    };
  }

  return {
    voice: null,
    match: 'unavailable',
    detectedLang: null,
    detectedName: null,
    notice: null,
  };
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

async function waitForVoices(timeoutMs = 700): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSynthesisSupported()) return [];
  const synth = window.speechSynthesis;
  const initial = synth.getVoices();
  if (initial.length > 0) return initial;

  return new Promise<SpeechSynthesisVoice[]>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.('voiceschanged', finish);
    window.setTimeout(finish, timeoutMs);
  });
}

export function stopAllPronunciation(): void {
  playbackToken += 1;
  activeSequence = null;

  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore media reset errors
    }
    activeAudioEl.onended = null;
    activeAudioEl.onerror = null;
    activeAudioEl.oncanplay = null;
    activeAudioEl = null;
  }

  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors on strict browsers
    }
  }

  if (
    currentState.status !== 'idle' ||
    currentState.activeId !== null ||
    currentState.sequenceId !== null
  ) {
    emitState({ ...INITIAL_STATE });
  }
}

export interface PronunciationSequenceOptions {
  id: string;
  items: { text: string; id?: string }[];
  variant: VariantChoice;
  rate?: number;
}

async function runSequenceStep(token: number): Promise<void> {
  if (!activeSequence || token !== playbackToken || activeSequence.paused) return;
  const seq = activeSequence;
  if (seq.index >= seq.items.length) {
    activeSequence = null;
    emitState({ ...INITIAL_STATE });
    return;
  }

  const currentItem = seq.items[seq.index];
  const cleanText = cleanPronunciationText(currentItem.text);
  if (!cleanText) {
    seq.index += 1;
    await runSequenceStep(token);
    return;
  }

  if (!isSpeechSynthesisSupported()) {
    activeSequence = null;
    emitState({
      ...INITIAL_STATE,
      activeId: seq.id,
      status: 'error',
      variant: seq.variant,
      sourceType: 'tts',
      voiceMatch: 'unavailable',
      sequenceId: seq.id,
      error:
        'La synthèse vocale n’est pas prise en charge par ce navigateur. Utilisez Chrome, Edge ou Safari pour écouter le tableau.',
    });
    return;
  }

  const voices = await waitForVoices();
  if (token !== playbackToken || !activeSequence || activeSequence.paused) return;

  const selection = selectPortugueseVoice(voices, seq.variant);
  if (!selection.voice) {
    activeSequence = null;
    emitState({
      ...INITIAL_STATE,
      activeId: seq.id,
      status: 'error',
      variant: seq.variant,
      sourceType: 'tts',
      voiceMatch: 'unavailable',
      sequenceId: seq.id,
      error:
        'Aucune voix portugaise (PT-PT ou PT-BR) n’est disponible sur ce navigateur. Les conjugaisons restent consultables normalement.',
    });
    return;
  }

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.voice = selection.voice;
  utterance.lang = selection.voice.lang || (seq.variant === 'PT-PT' ? 'pt-PT' : 'pt-BR');
  utterance.rate = seq.rate;
  utterance.pitch = 1.0;

  emitState({
    activeId: currentItem.id || seq.id,
    status: 'playing',
    variant: seq.variant,
    sourceType: 'tts',
    voiceMatch: selection.match,
    voiceLang: selection.detectedLang,
    voiceName: selection.detectedName,
    notice: selection.notice,
    error: null,
    sequenceId: seq.id,
    sequenceIndex: seq.index,
    sequenceTotal: seq.items.length,
    sequencePaused: false,
  });

  utterance.onend = () => {
    if (token !== playbackToken || !activeSequence || activeSequence.paused) return;
    activeSequence.index += 1;
    window.setTimeout(() => {
      if (token === playbackToken && activeSequence && !activeSequence.paused) {
        void runSequenceStep(token);
      }
    }, 320);
  };

  utterance.onerror = (event) => {
    if (token !== playbackToken) return;
    if (event.error === 'canceled' || event.error === 'interrupted') return;
    activeSequence = null;
    emitState({
      ...INITIAL_STATE,
      activeId: seq.id,
      status: 'error',
      variant: seq.variant,
      sourceType: 'tts',
      voiceMatch: selection.match,
      voiceLang: selection.detectedLang,
      voiceName: selection.detectedName,
      error: 'La lecture séquentielle a été interrompue par le navigateur.',
    });
  };

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  } catch {
    activeSequence = null;
    emitState({
      ...INITIAL_STATE,
      activeId: seq.id,
      status: 'error',
      variant: seq.variant,
      sourceType: 'tts',
      error: 'Impossible de démarrer la lecture séquentielle sur cet appareil.',
    });
  }
}

export async function playPronunciationSequence(
  options: PronunciationSequenceOptions,
): Promise<void> {
  const validItems = options.items.filter((i) => cleanPronunciationText(i.text).length > 0);
  if (validItems.length === 0) return;

  stopAllPronunciation();
  const token = ++playbackToken;
  activeSequence = {
    id: options.id,
    items: validItems,
    variant: options.variant,
    rate: options.rate ?? 0.9,
    index: 0,
    paused: false,
  };
  await runSequenceStep(token);
}

export function pausePronunciationSequence(): void {
  if (!activeSequence || activeSequence.paused) return;
  activeSequence.paused = true;
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors
    }
  }
  emitState({
    ...currentState,
    status: 'idle',
    sequencePaused: true,
    sequenceId: activeSequence.id,
    sequenceIndex: activeSequence.index,
    sequenceTotal: activeSequence.items.length,
  });
}

export async function resumePronunciationSequence(): Promise<void> {
  if (!activeSequence || !activeSequence.paused) return;
  activeSequence.paused = false;
  const token = ++playbackToken;
  await runSequenceStep(token);
}

export function clearPronunciationFeedback(id?: string): void {
  if (id && currentState.activeId !== id) return;
  if (currentState.status === 'playing' || currentState.status === 'loading') return;
  emitState({ ...INITIAL_STATE });
}

async function playWithSpeechSynthesis(
  token: number,
  options: PronunciationPlayOptions,
  cleanText: string,
): Promise<void> {
  if (!isSpeechSynthesisSupported()) {
    emitState({
      activeId: options.id,
      status: 'error',
      variant: options.variant,
      sourceType: 'tts',
      voiceMatch: 'unavailable',
      voiceLang: null,
      voiceName: null,
      notice: null,
      error: null,
      sequenceId: null,
      sequenceIndex: -1,
      sequenceTotal: 0,
      sequencePaused: false,
    });
    return;
  }

  emitState({
    activeId: options.id,
    status: 'loading',
    variant: options.variant,
    sourceType: 'tts',
    voiceMatch: null,
    voiceLang: null,
    voiceName: null,
    notice: null,
    error: null,
    sequenceId: null,
    sequenceIndex: -1,
    sequenceTotal: 0,
    sequencePaused: false,
  });

  const voices = await waitForVoices();
  if (token !== playbackToken) return;

  const selection = selectPortugueseVoice(voices, options.variant);
  if (!selection.voice) {
    emitState({
      activeId: options.id,
      status: 'error',
      variant: options.variant,
      sourceType: 'tts',
      voiceMatch: 'unavailable',
      voiceLang: null,
      voiceName: null,
      notice: null,
      sequenceId: null,
      sequenceIndex: -1,
      sequenceTotal: 0,
      sequencePaused: false,
      error:
        'Aucune voix portugaise (PT-PT ou PT-BR) n’est disponible sur ce navigateur. Installez une voix portugaise dans les paramètres de votre appareil ou utilisez un enregistrement natif lorsqu’il est fourni.',
    });
    return;
  }

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.voice = selection.voice;
  utterance.lang = selection.voice.lang || (options.variant === 'PT-PT' ? 'pt-PT' : 'pt-BR');
  utterance.rate = options.rate ?? 0.94;
  utterance.pitch = 1.0;

  utterance.onstart = () => {
    if (token !== playbackToken) return;
    emitState({
      ...currentState,
      activeId: options.id,
      status: 'playing',
      variant: options.variant,
      sourceType: 'tts',
      voiceMatch: selection.match,
      voiceLang: selection.detectedLang,
      voiceName: selection.detectedName,
      notice: selection.notice,
      error: null,
      sequenceId: null,
      sequenceIndex: -1,
      sequenceTotal: 0,
      sequencePaused: false,
    });
  };

  utterance.onend = () => {
    if (token !== playbackToken) return;
    emitState({
      ...INITIAL_STATE,
      activeId: options.id,
      status: 'idle',
      variant: options.variant,
      sourceType: 'tts',
      voiceMatch: selection.match,
      voiceLang: selection.detectedLang,
      voiceName: selection.detectedName,
      notice: selection.notice,
    });
  };

  utterance.onerror = (event) => {
    if (token !== playbackToken) return;
    if (event.error === 'canceled' || event.error === 'interrupted') {
      emitState({ ...INITIAL_STATE });
      return;
    }
    emitState({
      ...INITIAL_STATE,
      activeId: options.id,
      status: 'error',
      variant: options.variant,
      sourceType: 'tts',
      voiceMatch: selection.match,
      voiceLang: selection.detectedLang,
      voiceName: selection.detectedName,
      error: 'La lecture audio a été interrompue ou bloquée par le navigateur. Réessayez.',
    });
  };

  try {
    window.speechSynthesis.cancel();
    emitState({
      ...INITIAL_STATE,
      activeId: options.id,
      status: 'playing',
      variant: options.variant,
      sourceType: 'tts',
      voiceMatch: selection.match,
      voiceLang: selection.detectedLang,
      voiceName: selection.detectedName,
      notice: selection.notice,
    });
    window.speechSynthesis.speak(utterance);
  } catch {
    if (token !== playbackToken) return;
    emitState({
      ...INITIAL_STATE,
      activeId: options.id,
      status: 'error',
      variant: options.variant,
      sourceType: 'tts',
      voiceMatch: selection.match,
      voiceLang: selection.detectedLang,
      voiceName: selection.detectedName,
      error: 'Impossible de lancer la synthèse vocale sur cet appareil.',
    });
  }
}

export async function togglePronunciation(options: PronunciationPlayOptions): Promise<void> {
  // Toggle off if this exact button is currently playing or loading
  if (
    currentState.activeId === options.id &&
    (currentState.status === 'playing' || currentState.status === 'loading')
  ) {
    stopAllPronunciation();
    return;
  }

  stopAllPronunciation();
  const token = ++playbackToken;

  const nativeUrl = resolveNativeAudioUrl(options.variant, options.sources);
  const cleanText = cleanPronunciationText(options.text);

  if (nativeUrl) {
    emitState({
      ...INITIAL_STATE,
      activeId: options.id,
      status: 'loading',
      variant: options.variant,
      sourceType: 'native',
      voiceMatch: 'exact',
      voiceLang: options.variant === 'PT-PT' ? 'pt-PT' : 'pt-BR',
      voiceName: 'Enregistrement natif',
    });

    const audio = new Audio(nativeUrl);
    audio.preload = 'none';
    activeAudioEl = audio;

    audio.oncanplay = () => {
      if (token !== playbackToken) return;
      emitState({
        ...INITIAL_STATE,
        activeId: options.id,
        status: 'playing',
        variant: options.variant,
        sourceType: 'native',
        voiceMatch: 'exact',
        voiceLang: options.variant === 'PT-PT' ? 'pt-PT' : 'pt-BR',
        voiceName: 'Enregistrement natif',
      });
    };

    audio.onended = () => {
      if (token !== playbackToken) return;
      activeAudioEl = null;
      emitState({ ...INITIAL_STATE });
    };

    audio.onerror = () => {
      if (token !== playbackToken) return;
      activeAudioEl = null;
      if (cleanText) {
        void playWithSpeechSynthesis(token, options, cleanText);
      } else {
        emitState({
          ...INITIAL_STATE,
          activeId: options.id,
          status: 'error',
          variant: options.variant,
          sourceType: 'native',
          error: 'Impossible de charger l’enregistrement audio.',
        });
      }
    };

    try {
      await audio.play();
      if (token === playbackToken && currentState.status !== 'playing') {
        emitState({
          ...INITIAL_STATE,
          activeId: options.id,
          status: 'playing',
          variant: options.variant,
          sourceType: 'native',
          voiceMatch: 'exact',
          voiceLang: options.variant === 'PT-PT' ? 'pt-PT' : 'pt-BR',
          voiceName: 'Enregistrement natif',
        });
      }
    } catch {
      if (token !== playbackToken) return;
      activeAudioEl = null;
      if (cleanText) {
        void playWithSpeechSynthesis(token, options, cleanText);
      } else {
        emitState({
          ...INITIAL_STATE,
          activeId: options.id,
          status: 'error',
          variant: options.variant,
          sourceType: 'native',
          error: 'La lecture audio a été bloquée par le navigateur. Cliquez à nouveau pour réessayer.',
        });
      }
    }
    return;
  }

  if (!cleanText) {
    emitState({
      ...INITIAL_STATE,
      activeId: options.id,
      status: 'error',
      variant: options.variant,
      sourceType: 'tts',
      error: 'Aucun texte portugais à prononcer.',
    });
    return;
  }

  await playWithSpeechSynthesis(token, options, cleanText);
}
