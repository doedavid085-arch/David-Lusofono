import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  ExternalLink,
  Headphones,
  Download,
} from 'lucide-react';
import type { AttachmentItem } from '../types';
import { getAudioEmbedInfo, VOICE_LANGUAGE_LABELS } from '../lib/courseStudio';
import { formatBytes } from '../lib/videoUtils';

interface TeacherVoicePlayerProps {
  voice: AttachmentItem;
  compact?: boolean;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Custom accessible player exclusively for the teacher's pedagogical voice explanation.
 * Deliberately visually distinct from the Portuguese word pronunciation button.
 * Provides Play/Pause/Resume, interactive seek bar, elapsed/total duration, and Volume/Mute
 * for direct HTTPS audio files, while cleanly embedding Google Drive audio previews.
 */
export const TeacherVoicePlayer: React.FC<TeacherVoicePlayerProps> = ({
  voice,
  compact = false,
}) => {
  const info = getAudioEmbedInfo(voice.url);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(voice.durationSeconds || 0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(voice.durationSeconds || 0);
    setLoadError(false);
  }, [voice.url, voice.durationSeconds]);

  if (info.kind === 'invalid' || !info.playUrl) return null;

  const langLabel = voice.voiceLanguage
    ? VOICE_LANGUAGE_LABELS[voice.voiceLanguage]
    : null;

  const sourceLabel =
    voice.sourceType === 'uploaded'
      ? 'Audio importé'
      : info.kind === 'gdrive'
        ? 'Audio Google Drive'
        : 'Audio externe HTTPS';

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
      } catch {
        setLoadError(true);
      }
    } else {
      el.pause();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const nextTime = Number(e.target.value);
    setCurrentTime(nextTime);
    if (el) el.currentTime = nextTime;
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const nextVol = Number(e.target.value);
    setVolume(nextVol);
    setMuted(nextVol === 0);
    if (el) {
      el.volume = nextVol;
      el.muted = nextVol === 0;
    }
  };

  const toggleMute = () => {
    const el = audioRef.current;
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (el) el.muted = nextMuted;
  };

  const effectiveDuration = duration > 0 ? duration : 0;

  return (
    <div
      className={`rounded-2xl border border-iris-200 dark:border-iris-400/30 bg-iris-50/60 dark:bg-iris-600/10 ${
        compact ? 'p-3.5 space-y-2.5' : 'p-4 sm:p-5 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-iris-600 text-white flex items-center justify-center shrink-0">
            <Headphones className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-iris-700 dark:text-iris-300">
              Explication vocale de l’enseignant
              {langLabel ? ` · ${langLabel}` : ''}
            </p>
            <p className="text-sm font-semibold text-stone-900 dark:text-stone-50 truncate">
              {voice.title || 'Explication vocale'}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              {sourceLabel}
              {voice.fileName ? ` · ${voice.fileName}` : ''}
              {voice.sizeBytes ? ` · ${formatBytes(voice.sizeBytes)}` : ''}
              {effectiveDuration > 0 ? ` · ${formatClock(effectiveDuration)}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-xs">
          <a
            href={voice.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-iris-700 dark:text-iris-300 hover:underline"
          >
            Ouvrir
            <ExternalLink className="w-3 h-3" />
          </a>
          {voice.allowDownload !== false && info.downloadUrl && (
            <a
              href={info.downloadUrl}
              download={voice.fileName || true}
              className="inline-flex items-center gap-1 font-medium text-forest-700 dark:text-emerald-400 hover:underline"
            >
              <Download className="w-3 h-3" />
              Télécharger
            </a>
          )}
        </div>
      </div>

      {info.kind === 'gdrive' ? (
        <div className="rounded-xl overflow-hidden border border-iris-200 dark:border-iris-400/20 bg-surface-light dark:bg-canvas-dark h-20">
          <iframe
            src={info.playUrl}
            title={voice.title || 'Explication vocale'}
            allow="autoplay"
            loading="lazy"
            className="w-full h-full border-0"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-iris-200/80 dark:border-iris-400/20 bg-surface-light dark:bg-canvas-dark px-3 py-2.5 space-y-2">
          <audio
            ref={audioRef}
            preload="metadata"
            src={info.playUrl}
            onPlay={() => {
              setPlaying(true);
              setLoadError(false);
            }}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                setDuration(e.currentTarget.duration);
              }
            }}
            onError={() => {
              setPlaying(false);
              setLoadError(true);
            }}
            className="hidden"
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label={playing ? 'Mettre en pause' : 'Lire l’explication vocale'}
              className="w-9 h-9 rounded-full bg-iris-600 hover:bg-iris-500 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              {playing ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <div className="flex-1 min-w-0 space-y-1">
              <input
                type="range"
                min={0}
                max={effectiveDuration || 100}
                step={0.1}
                value={effectiveDuration ? Math.min(currentTime, effectiveDuration) : 0}
                disabled={!effectiveDuration}
                onChange={handleSeek}
                aria-label="Barre de progression audio"
                className="w-full h-1.5 accent-iris-600 cursor-pointer disabled:opacity-50"
              />
              <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-stone-500 dark:text-stone-400">
                <span>{formatClock(currentTime)}</span>
                <span>{effectiveDuration > 0 ? formatClock(effectiveDuration) : '--:--'}</span>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Réactiver le son' : 'Couper le son'}
                className="p-1.5 text-stone-500 hover:text-iris-600 dark:text-stone-400 dark:hover:text-iris-300 cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={handleVolume}
                aria-label="Volume"
                className="w-16 h-1.5 accent-iris-600 cursor-pointer"
              />
            </div>
          </div>

          {loadError && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Lecture intégrée indisponible pour ce lien. Utilisez « Ouvrir » ou « Télécharger » ci-dessus.
            </p>
          )}
        </div>
      )}

      {voice.note && (
        <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
          {voice.note}
        </p>
      )}
    </div>
  );
};
