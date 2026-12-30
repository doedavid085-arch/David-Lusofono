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
      ? 'inline-flex items-center justify-center gap-1 p-1.5 min-w-[30px] min-h-[30px] rounded-md border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4D89]/40'
      : size === 'sm'
        ? 'inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4D89]/40'
        : 'inline-flex items-center justify-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4D89]/40';

  const toneClasses = isPlaying
    ? 'border-[#1B4D89] bg-[#1B4D89] text-white dark:border-[#60A5FA] dark:bg-[#2563A6]'
    : isError
      ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A24] text-[#1B4D89] dark:text-[#60A5FA] hover:bg-[#F0F5FB] dark:hover:bg-[#1B4D89]/25 hover:border-[#1B4D89]/40 dark:hover:border-[#60A5FA]/40';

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
              isPlaying ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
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
