import React, { useEffect, useId, useSyncExternalStore } from 'react';
import { AlertCircle, Loader2, Square, Volume2 } from 'lucide-react';
import type { VariantChoice } from '../types';
import {
  clearPronunciationFeedback,
  getPronunciationState,
  resolveNativeAudioUrl,
  stopAllPronunciation,
  subscribePronunciation,
  togglePronunciation,
  type PronunciationSources,
} from '../lib/pronunciation';

interface AudioPronounceButtonProps {
  text: string;
  variant: VariantChoice;
  sources?: PronunciationSources;
  size?: 'icon' | 'sm' | 'md';
  showVariantLabel?: boolean;
  label?: string;
  rate?: number;
  className?: string;
}

export const AudioPronounceButton: React.FC<AudioPronounceButtonProps> = ({
  text,
  variant,
  sources,
  size = 'icon',
  showVariantLabel = false,
  label,
  rate,
  className = '',
}) => {
  const reactId = useId();
  const playbackId = `dl-audio-${reactId}`;

  const state = useSyncExternalStore(
    subscribePronunciation,
    getPronunciationState,
    getPronunciationState,
  );

  // Stop playback cleanly if this button unmounts while speaking
  useEffect(() => {
    return () => {
      const latest = getPronunciationState();
      if (
        latest.activeId === playbackId &&
        (latest.status === 'playing' || latest.status === 'loading')
      ) {
        stopAllPronunciation();
      }
    };
  }, [playbackId]);

  const isMine = state.activeId === playbackId;
  const isPlaying = isMine && state.status === 'playing';
  const isLoading = isMine && state.status === 'loading';
  const isError = isMine && state.status === 'error';
  const myNotice = isMine ? state.notice : null;
  const myError = isMine ? state.error : null;

  const hasNative = Boolean(resolveNativeAudioUrl(variant, sources));
  const variantFullLabel =
    variant === 'PT-PT' ? 'portugais européen (PT-PT)' : 'portugais brésilien (PT-BR)';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    void togglePronunciation({
      id: playbackId,
      text,
      variant,
      sources,
      rate,
    });
  };

  const baseButtonClasses =
    size === 'icon'
      ? 'inline-flex items-center justify-center gap-1 p-2 min-w-[36px] min-h-[36px] rounded-xl border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600/40'
      : size === 'sm'
        ? 'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600/40'
        : 'inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600/40';

  const toneClasses = isPlaying
    ? 'border-forest-600 bg-forest-600 text-white dark:border-emerald-500 dark:bg-emerald-600'
    : isError
      ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
      : 'border-stone-200 dark:border-emerald-950/80 bg-surface-light dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 hover:bg-forest-50 dark:hover:bg-forest-900/40 hover:border-forest-600/40 dark:hover:border-emerald-500/40';

  const buttonText = isPlaying
    ? 'Arrêter'
    : isLoading
      ? 'Chargement…'
      : label || (size === 'icon' ? '' : 'Écouter');

  return (
    <span className={`inline-flex flex-col items-start gap-1 max-w-full ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={isPlaying}
        aria-label={
          isPlaying
            ? `Arrêter la lecture de « ${text} »`
            : `Écouter « ${text} » en ${variantFullLabel}${hasNative ? ' (enregistrement natif)' : ''}`
        }
        title={
          isPlaying
            ? 'Arrêter la lecture'
            : `Écouter en ${variantFullLabel}${hasNative ? ' · audio natif' : ''}`
        }
        className={`${baseButtonClasses} ${toneClasses}`}
      >
        {isLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : isPlaying ? (
          <Square className="w-3 h-3 fill-current shrink-0" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
        )}
        {buttonText && <span>{buttonText}</span>}
        {showVariantLabel && !isLoading && (
          <span
            className={`font-mono text-[10px] tracking-tight ${
              isPlaying ? 'text-white/90' : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            {variant}
          </span>
        )}
      </button>

      {(myError || myNotice) && (
        <span
          role={myError ? 'alert' : 'status'}
          className={`inline-flex items-start gap-1.5 text-[11px] leading-snug max-w-xs ${
            myError
              ? 'text-rose-700 dark:text-rose-300'
              : 'text-amber-700 dark:text-amber-300'
          }`}
        >
          <AlertCircle className="w-3 h-3 shrink-0 mt-0.5" />
          <span>{myError || myNotice}</span>
          {!isPlaying && !isLoading && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearPronunciationFeedback(playbackId);
              }}
              className="underline ml-1 shrink-0 cursor-pointer"
            >
              OK
            </button>
          )}
        </span>
      )}
    </span>
  );
};
