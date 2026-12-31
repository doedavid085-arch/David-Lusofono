import React, { useMemo, useState, useSyncExternalStore } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardCopy,
  Lightbulb,
  Pause,
  Play,
  Sparkles,
  Square,
  Tag,
  Volume2,
} from 'lucide-react';
import type {
  ConjugationFormEntry,
  MoodKey,
  TenseKey,
  VariantDisplayMode,
  VerbEntry,
} from '../types/conjugation';
import {
  buildVerbLessonSnippet,
  formatVerbWithMeaning,
  getDisplayForm,
  getEffectiveTenses,
  MOODS_META,
  TENSES_META,
  USAGE_REGISTER_LABELS,
  VERB_CATEGORY_LABELS,
  VERB_REVIEW_STATUS_META,
  verbHasAnyPtBrDifference,
} from '../lib/conjugationEngine';
import {
  getPronunciationState,
  pausePronunciationSequence,
  playPronunciationSequence,
  resumePronunciationSequence,
  stopAllPronunciation,
  subscribePronunciation,
  togglePronunciation,
} from '../lib/pronunciation';
import { AudioPronounceButton } from './AudioPronounceButton';

interface VerbDetailPanelProps {
  verb: VerbEntry;
  variantMode: VariantDisplayMode;
  onChangeVariantMode: (mode: VariantDisplayMode) => void;
  onBack?: () => void;
  onPracticeVerb?: (verb: VerbEntry) => void;
  highlightTense?: TenseKey | null;
  isPreview?: boolean;
  showCopySnippet?: boolean;
}

/**
 * Compact inline speaker button placed IMMEDIATELY AFTER a conjugated form or word.
 * Speaks the exact form in the selected Portuguese variant (PT-PT or PT-BR).
 */
const InlineFormAudioButton: React.FC<{
  id: string;
  text: string;
  variant: 'PT-PT' | 'PT-BR';
  activeId: string | null;
  isPlaying: boolean;
}> = ({ id, text, variant, activeId, isPlaying }) => {
  const isMine = activeId === id && isPlaying;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void togglePronunciation({ id, text, variant, rate: 0.9 });
      }}
      aria-pressed={isMine}
      aria-label={`Écouter « ${text} » en ${variant}`}
      title={`Écouter « ${text} » (${variant})`}
      className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors shrink-0 cursor-pointer align-middle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600/40 ${
        isMine
          ? 'bg-forest-600 border-forest-600 text-white'
          : 'border-stone-200 dark:border-emerald-950/80 bg-canvas-light dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 hover:bg-forest-50 dark:hover:bg-forest-900/50'
      }`}
    >
      {isMine ? <Square className="w-2.5 h-2.5 fill-current" /> : <Volume2 className="w-3 h-3" />}
    </button>
  );
};

export const VerbDetailPanel: React.FC<VerbDetailPanelProps> = ({
  verb,
  variantMode,
  onChangeVariantMode,
  onBack,
  onPracticeVerb,
  highlightTense,
  isPreview = false,
  showCopySnippet = false,
}) => {
  const initialMood: MoodKey = useMemo(() => {
    if (highlightTense) {
      const found = TENSES_META.find((t) => t.key === highlightTense);
      if (found) return found.mood;
    }
    return 'indicativo';
  }, [highlightTense]);

  const [activeMood, setActiveMood] = useState<MoodKey>(initialMood);
  const [tenseGroup, setTenseGroup] = useState<'simple' | 'compound'>('simple');
  const [copied, setCopied] = useState(false);

  const audioState = useSyncExternalStore(
    subscribePronunciation,
    getPronunciationState,
    getPronunciationState,
  );

  const effectiveTenses = useMemo(() => getEffectiveTenses(verb), [verb]);
  const hasRealDiff = useMemo(() => verbHasAnyPtBrDifference(verb), [verb]);
  const audioVariant: 'PT-PT' | 'PT-BR' = variantMode === 'PT-BR' ? 'PT-BR' : 'PT-PT';

  const moodTenses = useMemo(() => {
    return TENSES_META.filter((t) => {
      if (t.mood !== activeMood) return false;
      const rows = effectiveTenses[t.key];
      if (!rows || rows.length === 0) return false;
      if (activeMood === 'indicativo' || activeMood === 'conjuntivo') {
        return tenseGroup === 'compound' ? t.isCompound : !t.isCompound;
      }
      return true;
    });
  }, [activeMood, effectiveTenses, tenseGroup]);

  const hasCompoundsInMood = useMemo(() => {
    if (activeMood !== 'indicativo' && activeMood !== 'conjuntivo') return false;
    return TENSES_META.some(
      (t) => t.mood === activeMood && t.isCompound && effectiveTenses[t.key]?.length,
    );
  }, [activeMood, effectiveTenses]);

  const handleCopySnippet = async () => {
    try {
      const snippet = buildVerbLessonSnippet(verb, variantMode);
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // clipboard blocked gracefully
    }
  };

  const playTableSequence = (seqId: string, rows: ConjugationFormEntry[]) => {
    const items = rows
      .map((row, idx) => {
        if (row.missing) return null;
        const disp = getDisplayForm(row, variantMode);
        const textToSpeak = variantMode === 'PT-BR' && row.ptBr ? row.ptBr : disp.primary;
        if (!textToSpeak || textToSpeak === '—') return null;
        return {
          id: `${seqId}-row-${idx}`,
          text: textToSpeak,
        };
      })
      .filter((item): item is { id: string; text: string } => Boolean(item));

    void playPronunciationSequence({
      id: seqId,
      items,
      variant: audioVariant,
      rate: 0.9,
    });
  };

  const statusMeta = VERB_REVIEW_STATUS_META[verb.reviewStatus];
  const verbHeadline = formatVerbWithMeaning(verb, true);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-950/70 text-stone-700 dark:text-stone-200 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Encyclopédie
              </button>
            )}
            {isPreview && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border ${statusMeta.toneClass}`}
              >
                {statusMeta.label}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* PT-PT / PT-BR / BOTH Switcher */}
            <div
              role="group"
              aria-label="Variante du portugais"
              className="inline-flex items-center p-1 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark"
            >
              {(['PT-PT', 'PT-BR', 'BOTH'] as VariantDisplayMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeVariantMode(mode)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    variantMode === mode
                      ? 'bg-forest-600 text-white'
                      : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  {mode === 'BOTH' ? 'Les deux' : mode}
                </button>
              ))}
            </div>

            {showCopySnippet && (
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-950/70 text-stone-700 dark:text-stone-200 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
              >
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                {copied ? 'Tableau copié' : 'Copier pour une leçon'}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            {/* Mandatory: Portuguese infinitive + French meaning in parentheses + audio AFTER */}
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50 tracking-tight">
                {verb.infinitive.toUpperCase()}{' '}
                <span className="font-normal text-lg sm:text-2xl text-stone-600 dark:text-stone-300">
                  ({verbHeadline.slice(verb.infinitive.length + 2, -1)})
                </span>
              </h2>
              <AudioPronounceButton
                text={verb.infinitive}
                variant={audioVariant}
                size="icon"
                className="align-middle"
              />
              <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 border border-forest-200/70 dark:border-emerald-900/60">
                Groupe {verb.group}
              </span>
            </div>

            {verb.secondaryMeanings && verb.secondaryMeanings.length > 0 && (
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
                Autres sens selon le contexte :{' '}
                <strong className="text-stone-800 dark:text-stone-200">
                  {verb.secondaryMeanings.join(', ')}
                </strong>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {verb.levels.map((lvl) => (
                <span
                  key={lvl}
                  className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-terracotta-50 dark:bg-terracotta-950/40 text-terracotta-700 dark:text-terracotta-300 border border-terracotta-200/70 dark:border-terracotta-800/60"
                >
                  {lvl}
                </span>
              ))}
              {verb.verbTypes.map((type) => (
                <span
                  key={type}
                  className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-iris-50 dark:bg-iris-950/40 text-iris-700 dark:text-iris-300 border border-iris-200/70 dark:border-iris-800/60"
                >
                  {VERB_CATEGORY_LABELS[type]}
                </span>
              ))}
              {verb.auxiliary && (
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-emerald-950/70">
                  Auxiliaire : {verb.auxiliary}
                </span>
              )}
            </div>
          </div>

          {onPracticeVerb && !isPreview && (
            <button
              type="button"
              onClick={() => onPracticeVerb(verb)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              S’entraîner (10 questions)
            </button>
          )}
        </div>

        {/* Honest audio notice when browser voice is missing or fallback used */}
        {audioState.error && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{audioState.error}</span>
          </div>
        )}
        {!audioState.error && audioState.notice && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-elevated-dark px-3.5 py-2 text-xs text-stone-600 dark:text-stone-300"
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-forest-600 dark:text-emerald-400" />
            <span>{audioState.notice}</span>
          </div>
        )}

        {/* Honest PT-PT / PT-BR summary note */}
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm ${
            hasRealDiff
              ? 'border-iris-200 dark:border-iris-800/60 bg-iris-50/70 dark:bg-iris-950/30 text-iris-900 dark:text-iris-100'
              : 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-100'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              {hasRealDiff
                ? 'Variantes PT-PT / PT-BR attestées sur ce verbe'
                : 'Morphologie identique en portugais européen et brésilien'}
            </p>
            <p className="opacity-90 leading-relaxed">
              {verb.ptVsBrNotes ||
                'Les formes conjuguées sont identiques en PT-PT et PT-BR. Seule l’habitude d’emploi des pronoms (« tu » au Portugal vs « você » au Brésil) peut varier.'}
            </p>
          </div>
        </div>
      </div>

      {/* Distinct Senses (for polysemous verbs like SER, ESTAR, FICAR) */}
      {verb.senses && verb.senses.length > 0 && (
        <section className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-3">
          <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
            Sens et nuances selon le contexte
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {verb.senses.map((sense, sIdx) => {
              const exPt = variantMode === 'PT-BR' && sense.examplePtBr ? sense.examplePtBr : sense.examplePt;
              const senseAudioId = `sense-${verb.id}-${sIdx}`;
              return (
                <div
                  key={sIdx}
                  className="rounded-xl border border-stone-200/80 dark:border-emerald-950/60 bg-canvas-light/60 dark:bg-canvas-dark/40 p-3.5 space-y-1.5"
                >
                  <p className="text-sm font-semibold text-forest-800 dark:text-emerald-300">
                    {sIdx + 1}. {sense.meaning}
                  </p>
                  {sense.construction && (
                    <p className="font-mono text-[11px] text-iris-700 dark:text-iris-300">
                      {sense.construction}
                    </p>
                  )}
                  <div className="text-sm text-stone-900 dark:text-stone-100 flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="font-medium">{exPt}</span>
                    <InlineFormAudioButton
                      id={senseAudioId}
                      text={exPt}
                      variant={audioVariant}
                      activeId={audioState.activeId}
                      isPlaying={audioState.status === 'playing'}
                    />
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400">{sense.exampleFr}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Double participle highlight */}
      {verb.doubleParticiple && (
        <div className="dl-card rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/25 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Double participe passé (verbo abundante)
          </div>
          <div className="grid sm:grid-cols-3 gap-3 text-xs sm:text-sm">
            <div className="rounded-xl bg-surface-light/90 dark:bg-surface-dark border border-amber-200/70 dark:border-amber-900/50 p-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">Régulier (ter / haver)</p>
                <p className="font-mono font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                  {verb.doubleParticiple.regular}
                </p>
              </div>
              <InlineFormAudioButton
                id={`dp-reg-${verb.id}`}
                text={verb.doubleParticiple.regular}
                variant={audioVariant}
                activeId={audioState.activeId}
                isPlaying={audioState.status === 'playing'}
              />
            </div>
            {verb.doubleParticiple.shortPt && (
              <div className="rounded-xl bg-surface-light/90 dark:bg-surface-dark border border-amber-200/70 dark:border-amber-900/50 p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Court PT-PT (ser / estar)</p>
                  <p className="font-mono font-semibold text-forest-700 dark:text-emerald-300 mt-0.5">
                    {verb.doubleParticiple.shortPt}
                  </p>
                </div>
                <InlineFormAudioButton
                  id={`dp-pt-${verb.id}`}
                  text={verb.doubleParticiple.shortPt}
                  variant="PT-PT"
                  activeId={audioState.activeId}
                  isPlaying={audioState.status === 'playing'}
                />
              </div>
            )}
            {verb.doubleParticiple.shortBr && (
              <div className="rounded-xl bg-surface-light/90 dark:bg-surface-dark border border-amber-200/70 dark:border-amber-900/50 p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">Court PT-BR (ser / estar)</p>
                  <p className="font-mono font-semibold text-iris-700 dark:text-iris-300 mt-0.5">
                    {verb.doubleParticiple.shortBr}
                  </p>
                </div>
                <InlineFormAudioButton
                  id={`dp-br-${verb.id}`}
                  text={verb.doubleParticiple.shortBr}
                  variant="PT-BR"
                  activeId={audioState.activeId}
                  isPlaying={audioState.status === 'playing'}
                />
              </div>
            )}
          </div>
          <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
            {verb.doubleParticiple.note}
          </p>
        </div>
      )}

      {/* Mood & Tense Tabs */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="overflow-x-auto no-scrollbar -mx-1 px-1">
            <div className="inline-flex items-center gap-1 p-1.5 rounded-2xl bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70">
              {MOODS_META.map((mood) => (
                <button
                  key={mood.key}
                  type="button"
                  onClick={() => {
                    setActiveMood(mood.key);
                    setTenseGroup('simple');
                  }}
                  className={`px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeMood === mood.key
                      ? 'bg-forest-600 text-white'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-forest-50 dark:hover:bg-elevated-dark'
                  }`}
                >
                  {mood.key === 'conjuntivo'
                    ? variantMode === 'PT-BR'
                      ? 'Subjuntivo'
                      : variantMode === 'PT-PT'
                        ? 'Conjuntivo'
                        : 'Conjuntivo / Subjuntivo'
                    : mood.labelFr}
                </button>
              ))}
            </div>
          </div>

          {hasCompoundsInMood && (
            <div className="inline-flex items-center p-1 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark self-start">
              <button
                type="button"
                onClick={() => setTenseGroup('simple')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  tenseGroup === 'simple'
                    ? 'bg-terracotta-500 text-white'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                Temps simples
              </button>
              <button
                type="button"
                onClick={() => setTenseGroup('compound')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  tenseGroup === 'compound'
                    ? 'bg-terracotta-500 text-white'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                Temps composés
              </button>
            </div>
          )}
        </div>

        <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
          {MOODS_META.find((m) => m.key === activeMood)?.descriptionFr}
          {' '}
          <span className="text-stone-500 dark:text-stone-400">
            Audio : synthèse vocale du navigateur ({audioVariant}).
          </span>
        </p>

        {/* Tense Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {moodTenses.map((tense) => {
            const rows = effectiveTenses[tense.key] || [];
            const isHighlighted = highlightTense === tense.key;
            const seqId = `seq-${verb.id}-${tense.key}-${variantMode}`;
            const isMySeq = audioState.sequenceId === seqId;
            const isSeqPlaying = isMySeq && audioState.status === 'playing';
            const isSeqPaused = isMySeq && audioState.sequencePaused;
            const hasPlayableRows = rows.some((r) => !r.missing && r.pt && r.pt !== '—');

            return (
              <section
                key={tense.key}
                className={`dl-card rounded-2xl border bg-surface-light dark:bg-surface-dark overflow-hidden ${
                  isHighlighted
                    ? 'border-terracotta-400 dark:border-terracotta-600 ring-2 ring-terracotta-500/20'
                    : 'border-stone-200 dark:border-emerald-950/70'
                }`}
              >
                <div className="px-4 py-3.5 border-b border-stone-200 dark:border-emerald-950/70 bg-canvas-light/70 dark:bg-canvas-dark/50 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-50">
                      {tense.labelFr}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300">
                        {tense.minLevel}+
                      </span>
                      {tense.defaultRegister && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60">
                          {USAGE_REGISTER_LABELS[tense.defaultRegister]}
                        </span>
                      )}
                      {tense.isCompound && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300">
                          Composé
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] font-medium text-iris-600 dark:text-iris-400">
                    {variantMode === 'PT-BR' ? tense.labelPtBr : tense.labelPtPt} · {tense.frEquivalence}
                  </p>

                  {/* Sequential Table Audio Bar */}
                  {hasPlayableRows && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {!isMySeq ? (
                        <button
                          type="button"
                          onClick={() => playTableSequence(seqId, rows)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-forest-200 dark:border-emerald-900/70 bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 hover:bg-forest-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          Écouter toutes les conjugaisons ({audioVariant})
                        </button>
                      ) : (
                        <>
                          {isSeqPlaying ? (
                            <button
                              type="button"
                              onClick={() => pausePronunciationSequence()}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-forest-600 text-white cursor-pointer"
                            >
                              <Pause className="w-3 h-3" />
                              Pause
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void resumePronunciationSequence()}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-forest-600 text-white cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              {isSeqPaused ? 'Reprendre' : 'Lire'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => stopAllPronunciation()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-stone-300 dark:border-emerald-900/70 text-stone-700 dark:text-stone-200 cursor-pointer"
                          >
                            <Square className="w-2.5 h-2.5 fill-current" />
                            Arrêter
                          </button>
                          <span className="font-mono text-[10px] text-stone-500 dark:text-stone-400 ml-1">
                            {Math.min(audioState.sequenceIndex + 1, audioState.sequenceTotal)}/{audioState.sequenceTotal}
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="divide-y divide-stone-100 dark:divide-emerald-950/50">
                  {rows.map((row, rIdx) => {
                    const display = getDisplayForm(row, variantMode);
                    const rowBtnId = `${seqId}-row-${rIdx}`;
                    const rowBrBtnId = `${seqId}-row-${rIdx}-br`;
                    const isRowActive =
                      audioState.activeId === rowBtnId && audioState.status === 'playing';
                    return (
                      <div
                        key={`${tense.key}-${row.pronoun}-${rIdx}`}
                        className={`px-4 py-2.5 flex items-start justify-between gap-3 text-sm transition-colors ${
                          row.missing
                            ? 'opacity-50'
                            : isRowActive
                              ? 'bg-emerald-50/80 dark:bg-emerald-950/35'
                              : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-medium text-stone-500 dark:text-stone-400 block sm:inline sm:mr-2">
                            {row.pronoun}
                          </span>
                          {row.register && row.register !== 'courant' && !tense.defaultRegister && (
                            <span className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-elevated-dark text-stone-500 dark:text-stone-400 mt-0.5 sm:mt-0">
                              {USAGE_REGISTER_LABELS[row.register]}
                            </span>
                          )}
                          {row.note && (
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-snug">
                              {row.note}
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          {row.missing ? (
                            <span className="font-mono text-xs text-stone-400 italic" title="Forme inexistante ou inusitée">
                              — (inusité)
                            </span>
                          ) : display.secondary ? (
                            <div className="flex flex-col items-end gap-1">
                              {/* Audio icon strictly AFTER the conjugated form */}
                              <span className="inline-flex items-center gap-1.5 font-semibold text-forest-700 dark:text-emerald-300">
                                <span className="font-mono text-[10px] font-normal text-stone-400">PT</span>
                                <span>{display.primary}</span>
                                <InlineFormAudioButton
                                  id={rowBtnId}
                                  text={display.primary}
                                  variant="PT-PT"
                                  activeId={audioState.activeId}
                                  isPlaying={audioState.status === 'playing'}
                                />
                              </span>
                              <span className="inline-flex items-center gap-1.5 font-semibold text-iris-700 dark:text-iris-300">
                                <span className="font-mono text-[10px] font-normal text-stone-400">BR</span>
                                <span>{display.secondary}</span>
                                <InlineFormAudioButton
                                  id={rowBrBtnId}
                                  text={display.secondary}
                                  variant="PT-BR"
                                  activeId={audioState.activeId}
                                  isPlaying={audioState.status === 'playing'}
                                />
                              </span>
                            </div>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 font-semibold ${
                                display.differs
                                  ? variantMode === 'PT-BR'
                                    ? 'text-iris-700 dark:text-iris-300'
                                    : 'text-forest-700 dark:text-emerald-300'
                                  : 'text-stone-900 dark:text-stone-100'
                              }`}
                            >
                              <span>{display.primary}</span>
                              <InlineFormAudioButton
                                id={rowBtnId}
                                text={display.primary}
                                variant={audioVariant}
                                activeId={audioState.activeId}
                                isPlaying={audioState.status === 'playing'}
                              />
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="px-4 py-2.5 bg-canvas-light/40 dark:bg-canvas-dark/30 border-t border-stone-100 dark:border-emerald-950/50 text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                  {tense.descriptionFr}
                </div>
              </section>
            );
          })}
        </div>

        {moodTenses.length === 0 && (
          <div className="rounded-2xl border border-dashed border-stone-300 dark:border-emerald-900/70 p-6 text-center text-sm text-stone-500 dark:text-stone-400">
            Aucun tableau disponible dans cette catégorie pour ce verbe.
          </div>
        )}
      </div>

      {/* Extra custom tables attached by admin */}
      {verb.extraTables && verb.extraTables.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
            Tableaux complémentaires
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {verb.extraTables.map((table) => (
              <section
                key={table.id}
                className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-stone-200 dark:border-emerald-950/70">
                  <h4 className="font-semibold text-sm text-stone-900 dark:text-stone-50">{table.title}</h4>
                  {table.subtitle && (
                    <p className="text-xs text-stone-500 dark:text-stone-400">{table.subtitle}</p>
                  )}
                </div>
                <div className="divide-y divide-stone-100 dark:divide-emerald-950/50">
                  {table.rows.map((r, i) => {
                    const disp = getDisplayForm(r, variantMode);
                    return (
                      <div key={i} className="px-4 py-2.5 flex items-center justify-between gap-2 text-sm">
                        <span className="text-xs text-stone-500 dark:text-stone-400">{r.pronoun}</span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900 dark:text-stone-100">
                          <span>{disp.secondary ? `${disp.primary} (PT) / ${disp.secondary} (BR)` : disp.primary}</span>
                          {!r.missing && disp.primary !== '—' && (
                            <InlineFormAudioButton
                              id={`ext-${verb.id}-${table.id}-${i}`}
                              text={disp.primary}
                              variant={audioVariant}
                              activeId={audioState.activeId}
                              isPlaying={audioState.status === 'playing'}
                            />
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* Pedagogical Sheet Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {(verb.uses.length > 0 || verb.constructions.length > 0 || verb.prepositions.length > 0) && (
          <section className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-4">
            <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
              Emplois, constructions &amp; prépositions
            </h3>
            {verb.prepositions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-forest-600 dark:text-emerald-400 mr-1" />
                {verb.prepositions.map((prep) => (
                  <span
                    key={prep}
                    className="font-mono text-xs px-2.5 py-1 rounded-lg bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 border border-forest-200/70 dark:border-emerald-900/60"
                  >
                    {verb.infinitive} {prep}
                  </span>
                ))}
              </div>
            )}
            {verb.constructions.length > 0 && (
              <ul className="space-y-1.5 text-sm text-stone-700 dark:text-stone-300 list-disc pl-5">
                {verb.constructions.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            )}
            {verb.uses.length > 0 && (
              <div className="pt-2 border-t border-stone-100 dark:border-emerald-950/50 space-y-1.5">
                <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
                  Principaux emplois
                </p>
                <ul className="space-y-1.5 text-sm text-stone-700 dark:text-stone-300 list-disc pl-5">
                  {verb.uses.map((u, idx) => (
                    <li key={idx}>{u}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {(verb.grammarNotes || verb.francophoneMistakes.length > 0) && (
          <section className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-4">
            <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50 flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-terracotta-500" />
              Notes &amp; erreurs fréquentes
            </h3>
            {verb.grammarNotes && (
              <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                {verb.grammarNotes}
              </p>
            )}
            {verb.francophoneMistakes.length > 0 && (
              <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/50 p-3.5 space-y-1.5">
                <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                  Erreurs fréquentes des francophones
                </p>
                <ul className="space-y-1 text-xs sm:text-sm text-rose-900/90 dark:text-rose-100/90 list-disc pl-5">
                  {verb.francophoneMistakes.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Contextual examples & Idioms (audio placed strictly AFTER the Portuguese text) */}
      {verb.examples.length > 0 && (
        <section className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-3">
          <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
            Exemples contextualisés
          </h3>
          <div className="space-y-3">
            {verb.examples.map((ex, i) => {
              const showBoth = variantMode === 'BOTH' && ex.ptBr && ex.ptBr !== ex.pt;
              const primaryPt = variantMode === 'PT-BR' && ex.ptBr ? ex.ptBr : ex.pt;
              return (
                <div
                  key={i}
                  className="rounded-xl border border-stone-200/80 dark:border-emerald-950/60 bg-canvas-light/60 dark:bg-canvas-dark/50 p-3.5 space-y-1"
                >
                  {ex.tenseLabel && (
                    <span className="inline-block font-mono text-[10px] px-2 py-0.5 rounded bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300">
                      {ex.tenseLabel}
                    </span>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-stone-900 dark:text-stone-50">
                    {showBoth && <span className="font-mono text-[10px] text-forest-600">PT-PT</span>}
                    <span>{primaryPt}</span>
                    <InlineFormAudioButton
                      id={`ex-pt-${verb.id}-${i}`}
                      text={primaryPt}
                      variant={audioVariant}
                      activeId={audioState.activeId}
                      isPlaying={audioState.status === 'playing'}
                    />
                  </div>
                  {showBoth && ex.ptBr && (
                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-iris-700 dark:text-iris-300">
                      <span className="font-mono text-[10px]">PT-BR</span>
                      <span>{ex.ptBr}</span>
                      <InlineFormAudioButton
                        id={`ex-br-${verb.id}-${i}`}
                        text={ex.ptBr}
                        variant="PT-BR"
                        activeId={audioState.activeId}
                        isPlaying={audioState.status === 'playing'}
                      />
                    </div>
                  )}
                  <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">{ex.fr}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {verb.idioms.length > 0 && (
        <section className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-3">
          <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
            Expressions idiomatiques
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {verb.idioms.map((id, i) => (
              <div
                key={i}
                className="rounded-xl border border-stone-200/80 dark:border-emerald-950/60 bg-canvas-light/60 dark:bg-canvas-dark/50 p-3 space-y-1"
              >
                <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-forest-700 dark:text-emerald-300">
                  <span>{id.pt}</span>
                  <InlineFormAudioButton
                    id={`idm-${verb.id}-${i}`}
                    text={id.pt}
                    variant={audioVariant}
                    activeId={audioState.activeId}
                    isPlaying={audioState.status === 'playing'}
                  />
                </div>
                {id.ptBr && id.ptBr !== id.pt && (
                  <p className="text-xs text-iris-700 dark:text-iris-300">BR : {id.ptBr}</p>
                )}
                <p className="text-xs text-stone-600 dark:text-stone-400">{id.fr}</p>
                {id.note && <p className="text-[11px] text-stone-500 italic">{id.note}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
