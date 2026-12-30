import React, { useMemo } from 'react';
import { ExternalLink } from 'lucide-react';
import { getVideoSourceInfo, isValidHttpsUrl } from '../lib/videoUtils';

interface VideoPlayerProps {
  url: string;
  title?: string;
  thumbnailUrl?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Embeds YouTube (public/unlisted) and Vimeo (public/unlisted with privacy hash)
 * directly in-app via a safe HTTPS iframe, or plays direct MP4/MOV/WebM videos
 * natively. Never redirects learners away unless the URL cannot be embedded.
 */
export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  url,
  title = 'Vidéo pédagogique',
  thumbnailUrl,
  className = '',
  compact = false,
}) => {
  const safeUrl = useMemo(() => {
    const trimmed = url.trim();
    if (!trimmed || !isValidHttpsUrl(trimmed)) return '';
    return trimmed;
  }, [url]);

  const sourceInfo = useMemo(() => getVideoSourceInfo(safeUrl), [safeUrl]);

  if (!safeUrl) return null;

  const safePoster =
    thumbnailUrl && isValidHttpsUrl(thumbnailUrl)
      ? thumbnailUrl.trim()
      : sourceInfo.autoThumbnailUrl || undefined;

  if (sourceInfo.embedUrl) {
    return (
      <div
        className={`rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-black aspect-video ${
          compact ? 'max-h-72' : ''
        } ${className}`}
      >
        <iframe
          src={sourceInfo.embedUrl}
          title={title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>
    );
  }

  if (sourceInfo.kind === 'direct') {
    return (
      <div
        className={`rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-black ${
          compact ? 'max-h-72' : ''
        } ${className}`}
      >
        <video
          controls
          playsInline
          preload="metadata"
          poster={safePoster}
          src={safeUrl}
          aria-label={title}
          className={`w-full ${compact ? 'max-h-72' : 'max-h-[480px]'} bg-black`}
        >
          Votre navigateur ne prend pas en charge la lecture directe de cette vidéo.
        </video>
      </div>
    );
  }

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline"
    >
      Ouvrir la vidéo : {title}
      <ExternalLink className="w-4 h-4 shrink-0" />
    </a>
  );
};
