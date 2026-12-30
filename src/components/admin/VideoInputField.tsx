import React, { useMemo, useState } from 'react';
import {
  Upload,
  Link2,
  FolderOpen,
  X,
  Loader2,
  Film,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import type { CEFRLevelOrAll, ContentVariant, MediaAsset } from '../../types';
import {
  adminSaveMediaAsset,
  detectMediaKind,
  uploadFileToStorage,
} from '../../lib/communityData';
import { formatBytes, getVideoSourceInfo, isValidHttpsUrl } from '../../lib/videoUtils';
import { VideoPlayer } from '../VideoPlayer';

interface VideoInputFieldProps {
  adminUid: string;
  label?: string;
  folder?: string;
  level?: CEFRLevelOrAll;
  variant?: ContentVariant;
  linkedCourseId?: string;
  linkedModuleId?: string;
  linkedLessonId?: string;
  linkedExerciseId?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  mediaAssets: MediaAsset[];
  onChangeVideoUrl: (url: string) => void;
  onChangeThumbnailUrl?: (url: string) => void;
  onMediaCreated?: () => Promise<void>;
  notify?: (type: 'ok' | 'err', text: string) => void;
  compact?: boolean;
}

/**
 * Reusable admin control offering 3 ways to attach a video:
 * 1) External HTTPS link (default — YouTube public/unlisted, Vimeo public/unlisted with privacy hash, or direct MP4/WebM/MOV)
 * 2) Select an existing video from the centralized Media Library (reuse across contents)
 * 3) Direct file upload from phone/computer (preserved for future activation when Firebase Blaze or compatible storage is enabled)
 */
export const VideoInputField: React.FC<VideoInputFieldProps> = ({
  adminUid,
  label = 'Vidéo pédagogique',
  folder = 'videos',
  level = 'ALL',
  variant = 'BOTH',
  linkedCourseId,
  linkedModuleId,
  linkedLessonId,
  linkedExerciseId,
  videoUrl,
  thumbnailUrl = '',
  mediaAssets,
  onChangeVideoUrl,
  onChangeThumbnailUrl,
  onMediaCreated,
  notify,
  compact = false,
}) => {
  const [mode, setMode] = useState<'link' | 'library' | 'upload'>('link');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [thumbUploading, setThumbUploading] = useState(false);
  const [localError, setLocalError] = useState('');

  const reusableVideos = useMemo(
    () =>
      mediaAssets.filter(
        (m) => m.kind === 'video' || m.kind === 'external_link',
      ),
    [mediaAssets],
  );

  const sourceInfo = useMemo(() => getVideoSourceInfo(videoUrl), [videoUrl]);

  const effectiveThumbnail =
    thumbnailUrl && isValidHttpsUrl(thumbnailUrl)
      ? thumbnailUrl.trim()
      : sourceInfo.autoThumbnailUrl || '';

  const reportError = (msg: string) => {
    setLocalError(msg);
    notify?.('err', msg);
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalError('');
    setUploading(true);
    setProgress(0);
    try {
      const uploaded = await uploadFileToStorage(file, folder, setProgress);
      onChangeVideoUrl(uploaded.downloadUrl);

      // Register in centralized Media Library so it can be reused without re-uploading
      const kind = detectMediaKind(uploaded.mimeType, file.name);
      await adminSaveMediaAsset(adminUid, {
        title: file.name.replace(/\.[^/.]+$/, '').slice(0, 140) || 'Vidéo importée',
        kind: kind === 'video' ? 'video' : 'external_link',
        folder,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        storagePath: uploaded.storagePath,
        url: uploaded.downloadUrl,
        thumbnailUrl: thumbnailUrl || '',
        level,
        variant,
        linkedCourseId,
        linkedModuleId,
        linkedLessonId,
        linkedExerciseId,
        published: true,
      });
      await onMediaCreated?.();
      notify?.('ok', `Vidéo importée (${formatBytes(uploaded.sizeBytes)}) et ajoutée à la médiathèque.`);
    } catch (err) {
      reportError(
        err instanceof Error
          ? err.message
          : 'Impossible d’importer la vidéo vers Firebase Storage.',
      );
    } finally {
      setUploading(false);
      setProgress(0);
      e.target.value = '';
    }
  };

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onChangeThumbnailUrl) return;
    setLocalError('');
    setThumbUploading(true);
    try {
      const uploaded = await uploadFileToStorage(file, 'miniatures');
      onChangeThumbnailUrl(uploaded.downloadUrl);
      notify?.('ok', 'Miniature importée.');
    } catch (err) {
      reportError(
        err instanceof Error
          ? err.message
          : 'Impossible d’importer la miniature.',
      );
    } finally {
      setThumbUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className={`rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0F151E] ${compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <Film className="w-3.5 h-3.5 text-[#1B4D89] dark:text-[#60A5FA]" />
          {label}
        </p>
        {videoUrl && (
          <button
            type="button"
            onClick={() => {
              onChangeVideoUrl('');
              onChangeThumbnailUrl?.('');
              setLocalError('');
            }}
            className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline cursor-pointer"
          >
            <X className="w-3 h-3" />
            Retirer la vidéo
          </button>
        )}
      </div>

      {/* Mode Switcher — External YouTube/Vimeo first */}
      <div className="flex flex-wrap gap-1">
        {[
          { id: 'link', label: 'YouTube / Vimeo', icon: Link2 },
          { id: 'library', label: `Médiathèque (${reusableVideos.length})`, icon: FolderOpen },
          { id: 'upload', label: 'Import direct (futur)', icon: Upload },
        ].map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMode(item.id as typeof mode);
                setLocalError('');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                active
                  ? 'border-[#1B4D89] bg-white dark:bg-[#1B4D89]/25 text-[#1B4D89] dark:text-[#60A5FA]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3 h-3" />
              {item.label}
            </button>
          );
        })}
      </div>

      {mode === 'link' && (
        <div className="space-y-2">
          <input
            type="url"
            placeholder="Collez un lien YouTube (non répertorié ou public) ou Vimeo (avec identifiant privé)"
            value={videoUrl}
            onChange={(e) => {
              onChangeVideoUrl(e.target.value);
              setLocalError('');
            }}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          {!videoUrl.trim() ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Gratuit et recommandé : YouTube (watch, youtu.be, shorts, live) ou Vimeo (public ou non répertorié).
            </p>
          ) : sourceInfo.kind === 'invalid' ? (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{sourceInfo.errorMessage}</span>
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Source détectée : {sourceInfo.label}
              </span>
              {sourceInfo.autoThumbnailUrl && onChangeThumbnailUrl && thumbnailUrl.trim() !== sourceInfo.autoThumbnailUrl && (
                <button
                  type="button"
                  onClick={() => onChangeThumbnailUrl(sourceInfo.autoThumbnailUrl!)}
                  className="inline-flex items-center gap-1 text-[#1B4D89] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  Appliquer la miniature YouTube
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {mode === 'library' && (
        <select
          value=""
          onChange={(e) => {
            const found = reusableVideos.find((m) => m.id === e.target.value);
            if (found) {
              onChangeVideoUrl(found.url);
              if (onChangeThumbnailUrl) {
                const info = getVideoSourceInfo(found.url);
                const nextThumb = found.thumbnailUrl || info.autoThumbnailUrl || '';
                if (nextThumb) onChangeThumbnailUrl(nextThumb);
              }
            }
          }}
          className="w-full px-3 py-2 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="">Sélectionner une vidéo déjà enregistrée dans la médiathèque…</option>
          {reusableVideos.map((m) => {
            const info = getVideoSourceInfo(m.url);
            const tag = info.label && info.kind !== 'empty' && info.kind !== 'invalid' ? ` · ${info.label}` : '';
            return (
              <option key={m.id} value={m.id}>
                [{m.level}]{tag} {m.title}
                {m.sizeBytes ? ` (${formatBytes(m.sizeBytes)})` : ''}
              </option>
            );
          })}
        </select>
      )}

      {mode === 'upload' && (
        <div className="space-y-2">
          <div className="px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 text-[11px] text-amber-900 dark:text-amber-200">
            Option conservée pour une activation future : Firebase Storage requiert actuellement le forfait Blaze. Utilisez l’onglet <strong>YouTube / Vimeo</strong> gratuitement en attendant.
          </div>
          <label className="flex flex-col items-center justify-center gap-1.5 p-3.5 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#131A24] cursor-pointer hover:border-[#1B4D89] transition-colors">
            {uploading ? (
              <div className="w-full space-y-2 text-center">
                <div className="flex items-center justify-center gap-2 text-xs font-mono tabular-nums text-[#1B4D89] dark:text-[#60A5FA]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Importation : {progress}%
                </div>
                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1B4D89] dark:bg-[#60A5FA] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ) : (
              <>
                <Upload className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-medium text-center text-slate-700 dark:text-slate-300">
                  Choisir une vidéo (MP4, MOV, WebM · max 200 Mo)
                </span>
                <span className="text-[10px] text-slate-500">
                  Stockage Firebase Storage (désactivé sans forfait Blaze)
                </span>
              </>
            )}
            <input
              type="file"
              disabled={uploading}
              accept="video/*,.mp4,.mov,.webm,.m4v"
              onChange={handleVideoFileChange}
              className="hidden"
            />
          </label>
        </div>
      )}

      {/* Optional Thumbnail */}
      {onChangeThumbnailUrl && !compact && (
        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <input
            type="url"
            placeholder={
              sourceInfo.autoThumbnailUrl
                ? 'Miniature automatique YouTube active (ou collez une URL HTTPS)'
                : 'URL miniature HTTPS (optionnel)'
            }
            value={thumbnailUrl}
            onChange={(e) => onChangeThumbnailUrl(e.target.value)}
            className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          {sourceInfo.autoThumbnailUrl && !thumbnailUrl.trim() && (
            <button
              type="button"
              onClick={() => onChangeThumbnailUrl(sourceInfo.autoThumbnailUrl!)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#1B4D89]/40 text-[#1B4D89] dark:text-[#60A5FA] bg-white dark:bg-[#131A24] rounded-lg cursor-pointer hover:bg-[#F0F5FB] dark:hover:bg-[#1B4D89]/20 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto YouTube
            </button>
          )}
          <label
            title="Import direct conservé pour activation future (Firebase Storage)"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131A24] rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap text-slate-600 dark:text-slate-300"
          >
            {thumbUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5" />
            )}
            Import image
            <input
              type="file"
              disabled={thumbUploading}
              accept="image/*"
              onChange={handleThumbUpload}
              className="hidden"
            />
          </label>
        </div>
      )}

      {localError && (
        <p className="text-xs text-rose-600 dark:text-rose-400">{localError}</p>
      )}

      {videoUrl && isValidHttpsUrl(videoUrl) && sourceInfo.kind !== 'invalid' && (
        <div className="space-y-1.5">
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
            Aperçu intégré ({sourceInfo.label}) :
          </p>
          <VideoPlayer
            url={videoUrl}
            thumbnailUrl={effectiveThumbnail || undefined}
            title={label}
            compact
          />
        </div>
      )}
    </div>
  );
};
