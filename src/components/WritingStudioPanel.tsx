import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Square,
  Volume2,
} from 'lucide-react';
import { WRITING_PROMPTS } from '../data/practiceCatalog';
import type { PracticeVariant } from '../types/practice';
import {
  getPronunciationState,
  stopAllPronunciation,
  subscribePronunciation,
  togglePronunciation,
  type PronunciationState,
} from '../lib/pronunciation';

interface WritingStudioPanelProps {
  variant: PracticeVariant;
  completedIds: string[];
  onMarkCompleted: (id: string) => void;
}

export const WritingStudioPanel: React.FC<WritingStudioPanelProps> = ({
  variant,
  completedIds,
  onMarkCompleted,
}) => {
  const [selectedId, setSelectedId] = useState(WRITING_PROMPTS[0].id);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [showModel, setShowModel] = useState(false);
  const [audioState, setAudioState] = useState<PronunciationState>(() => getPronunciationState());

  useEffect(() => {
    const unsub = subscribePronunciation(() => setAudioState(getPronunciationState()));
    return () => {
      unsub();
      stopAllPronunciation();
    };
  }, []);

  const prompt = WRITING_PROMPTS.find((p) => p.id === selectedId) || WRITING_PROMPTS[0];
  const text = drafts[prompt.id] || '';
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const modelText = variant === 'PT-BR' ? prompt.modelPtBr : prompt.modelPt;
  const modelPlaying = audioState.activeId === `wr-model-${prompt.id}` && audioState.status === 'playing';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {WRITING_PROMPTS.map((item) => {
          const active = item.id === prompt.id;
          const done = completedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                setShowModel(false);
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'border-terracotta-500 bg-terracotta-50 dark:bg-terracotta-950/30'
                  : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark hover:bg-forest-50/50 dark:hover:bg-elevated-dark'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[10px] font-semibold text-iris-700 dark:text-iris-300">
                  {item.level} · {item.format.replace('_', ' ')}
                </span>
                {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
              </div>
              <p className="text-xs font-semibold text-stone-900 dark:text-stone-50 line-clamp-2">
                {item.title}
              </p>
            </button>
          );
        })}
      </div>

      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-5">
        <div>
          <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
            Objectif : {prompt.objectiveFr}
          </p>
          <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
            {prompt.title}
          </h3>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            {prompt.instructionsFr}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/40 p-3.5 space-y-2">
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
            Vocabulaire utile
          </p>
          <div className="flex flex-wrap gap-2">
            {prompt.keyVocabulary.map((v, i) => {
              const pt = variant === 'PT-BR' && v.ptBr ? v.ptBr : v.pt;
              const id = `wr-voc-${prompt.id}-${i}`;
              const playing = audioState.activeId === id && audioState.status === 'playing';
              return (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-surface-light dark:bg-surface-dark text-xs"
                >
                  <strong className="text-forest-800 dark:text-emerald-200">{pt}</strong>
                  <span className="text-stone-500">({v.fr})</span>
                  <button
                    type="button"
                    aria-label={`Écouter ${pt}`}
                    onClick={() => void togglePronunciation({ id, text: pt, variant })}
                    className="ml-0.5 text-forest-700 dark:text-emerald-300 cursor-pointer"
                  >
                    {playing ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                </span>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="dl-writing-editor" className="font-semibold text-stone-700 dark:text-stone-200">
              Votre texte en portugais
            </label>
            <span
              className={`font-mono ${
                wordCount >= prompt.minWords && wordCount <= prompt.maxWords
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              {wordCount} mot(s) · cible : {prompt.minWords}–{prompt.maxWords}
            </span>
          </div>
          <textarea
            id="dl-writing-editor"
            rows={7}
            value={text}
            onChange={(e) => setDrafts((prev) => ({ ...prev, [prompt.id]: e.target.value }))}
            placeholder="Rédigez votre production ici…"
            className="w-full px-4 py-3 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100 leading-relaxed"
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
            Grille d’auto-évaluation avant de comparer au modèle
          </p>
          <div className="space-y-1.5">
            {prompt.checklistFr.map((item, idx) => {
              const key = `${prompt.id}-${idx}`;
              return (
                <label
                  key={key}
                  className="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checkedMap[key])}
                    onChange={(e) =>
                      setCheckedMap((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="rounded border-stone-300"
                  />
                  {item}
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-100 dark:border-emerald-950/60">
          <button
            type="button"
            onClick={() => setShowModel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-forest-600 hover:bg-forest-700 text-white cursor-pointer"
          >
            {showModel ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showModel ? 'Masquer le modèle' : `Afficher le modèle corrigé (${variant})`}
          </button>

          <button
            type="button"
            onClick={() => onMarkCompleted(prompt.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-xl border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {completedIds.includes(prompt.id) ? 'Production validée' : 'Marquer comme terminé'}
          </button>
        </div>

        {showModel && (
          <div className="rounded-xl border border-iris-200 dark:border-iris-800/60 bg-iris-50/60 dark:bg-iris-950/25 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-iris-900 dark:text-iris-100">
              Modèle de référence ({variant})
            </p>
            <p className="text-sm text-stone-900 dark:text-stone-50 whitespace-pre-line leading-relaxed">
              {modelText}
              <button
                type="button"
                aria-label="Écouter le modèle rédigé"
                onClick={() =>
                  void togglePronunciation({
                    id: `wr-model-${prompt.id}`,
                    text: modelText,
                    variant,
                  })
                }
                className="inline-flex items-center justify-center ml-2 w-7 h-7 rounded-full border border-iris-300 dark:border-iris-700 text-iris-700 dark:text-iris-300 align-middle cursor-pointer"
              >
                {modelPlaying ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-300">
              <strong>Traduction indicative :</strong> {prompt.modelFr}
            </p>
            <p className="text-xs text-iris-800 dark:text-iris-200">
              <strong>Note pédagogique :</strong> {prompt.notesFr}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
