import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Download, ExternalLink, FileText } from 'lucide-react';
import { getVideoMimeType, getVideoSourceInfo, isValidHttpsUrl } from '../lib/videoUtils';

interface VideoPlayerProps {
  url: string;
  title?: string;
  thumbnailUrl?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Embeds YouTube (public/unlisted) and Vimeo (public/unlisted with privacy hash)
 * directly in-app via a safe HTTPS iframe, or plays direct MP4/M4V/MOV/WebM videos
 * natively with explicit MIME hints and codec fallback guidance.
 */
export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  url,
  title = 'Vidéo pédagogique',
  thumbnailUrl,
  className = '',
  compact = false,
}) => {
  const [playbackError, setPlaybackError] = useState(false);

  const safeUrl = useMemo(() => {
    const trimmed = url.trim();
    if (!trimmed || !isValidHttpsUrl(trimmed)) return '';
    return trimmed;
  }, [url]);

  useEffect(() => {
    setPlaybackError(false);
  }, [safeUrl]);

  const sourceInfo = useMemo(() => getVideoSourceInfo(safeUrl), [safeUrl]);
  const mimeType = useMemo(() => getVideoMimeType(safeUrl), [safeUrl]);

  if (!safeUrl) return null;

  const safePoster =
    thumbnailUrl && isValidHttpsUrl(thumbnailUrl)
      ? thumbnailUrl.trim()
      : sourceInfo.autoThumbnailUrl || undefined;

  if (sourceInfo.embedUrl) {
    return (
      <div
        className={`rounded-xl overflow-hidden border border-stone-200 dark:border-emerald-950/70 bg-black aspect-video ${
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
    if (playbackError) {
      const isMov = mimeType === 'video/quicktime';
      return (
        <div
          className={`rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-5 space-y-3 text-sm text-amber-950 dark:text-amber-100 ${className}`}
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
            <div className="space-y-1">
              <p className="font-medium">
                La lecture directe de cette vidéo n’est pas prise en charge par ce navigateur.
              </p>
              <p className="text-xs opacity-90">
                {isMov
                  ? 'Le format .MOV (codec HEVC / QuickTime) n’est pas toujours lisible dans tous les navigateurs. Pour une lecture universelle, privilégiez MP4 (H.264) ou YouTube/Vimeo non répertorié.'
                  : 'Vérifiez que le lien HTTPS est accessible publiquement et que le format est encodé en MP4 (H.264/AAC) ou WebM.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg"
            >
              Ouvrir la vidéo
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={safeUrl}
              download
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-amber-400 dark:border-amber-700 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/40"
            >
              <Download className="w-3.5 h-3.5" />
              Télécharger
            </a>
          </div>
        </div>
      );
    }

    return (
      <div
        className={`rounded-xl overflow-hidden border border-stone-200 dark:border-emerald-950/70 bg-black ${
          compact ? 'max-h-72' : ''
        } ${className}`}
      >
        <video
          controls
          playsInline
          preload="metadata"
          poster={safePoster}
          aria-label={title}
          onError={() => setPlaybackError(true)}
          className={`w-full ${compact ? 'max-h-72' : 'max-h-[480px]'} bg-black`}
        >
          {mimeType ? (
            <source src={safeUrl} type={mimeType} />
          ) : (
            <source src={safeUrl} />
          )}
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
      className="inline-flex items-center gap-2 text-sm font-medium text-forest-600 dark:text-emerald-400 hover:underline"
    >
      Ouvrir la vidéo : {title}
      <ExternalLink className="w-4 h-4 shrink-0" />
    </a>
  );
};

import { getPdfEmbedInfo } from '../lib/courseStudio';

interface PdfPreviewProps {
  url: string;
  title?: string;
  compact?: boolean;
  allowDownload?: boolean;
  sourceLabel?: string;
}

/**
 * Displays an inline HTTPS PDF document preview (Google Drive `/preview` iframe or
 * direct HTTPS `<object>` PDF viewer) with open/download fallbacks for mobile browsers.
 */
export const PdfPreview: React.FC<PdfPreviewProps> = ({
  url,
  title = 'Document PDF',
  compact = false,
  allowDownload = true,
  sourceLabel,
}) => {
  const safeUrl = url.trim();
  if (!safeUrl || !isValidHttpsUrl(safeUrl)) return null;

  const pdfInfo = getPdfEmbedInfo(safeUrl);
  if (pdfInfo.kind === 'invalid' || !pdfInfo.previewUrl) return null;

  return (
    <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark overflow-hidden">
      <div className="px-4 py-2.5 border-b border-stone-200 dark:border-emerald-950/70 flex flex-wrap items-center justify-between gap-2 bg-canvas-light dark:bg-canvas-dark">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 min-w-0">
          <FileText className="w-3.5 h-3.5 text-iris-600 dark:text-iris-400 shrink-0" />
          <span className="truncate">{title}</span>
          <span className="text-[10px] font-mono text-stone-500 dark:text-stone-400 shrink-0 hidden sm:inline">
            · {sourceLabel || pdfInfo.label}
          </span>
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-forest-600 dark:text-emerald-400 hover:underline"
          >
            Ouvrir
            <ExternalLink className="w-3 h-3" />
          </a>
          {allowDownload && pdfInfo.downloadUrl && (
            <a
              href={pdfInfo.downloadUrl}
              download
              className="inline-flex items-center gap-1 text-xs font-medium text-terracotta-600 dark:text-terracotta-400 hover:underline"
            >
              <Download className="w-3 h-3" />
              Télécharger
            </a>
          )}
        </div>
      </div>

      {pdfInfo.kind === 'gdrive' ? (
        <iframe
          src={pdfInfo.previewUrl}
          title={title}
          loading="lazy"
          allow="autoplay"
          className={`w-full ${compact ? 'h-72' : 'h-[480px]'} border-0 bg-stone-100 dark:bg-stone-900`}
        />
      ) : (
        <object
          data={pdfInfo.previewUrl}
          type="application/pdf"
          aria-label={title}
          className={`w-full ${compact ? 'h-64' : 'h-[460px]'} bg-stone-100 dark:bg-stone-900`}
        >
          <div className="p-6 text-center space-y-2 text-xs text-stone-600 dark:text-stone-400">
            <p>Votre navigateur n’affiche pas ce PDF directement dans la page.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg"
              >
                Ouvrir le PDF
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={`https://docs.google.com/gview?url=${encodeURIComponent(safeUrl)}&embedded=true`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-stone-300 dark:border-emerald-900/70 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark"
              >
                Lecteur alternatif
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </object>
      )}
    </div>
  );
};
