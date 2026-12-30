import React, { useMemo, useState } from 'react';
import { Upload, Link2, FolderOpen, X, Loader2, Film, Image as ImageIcon } from 'lucide-react';
import type { CEFRLevelOrAll, ContentVariant, MediaAsset } from '../../types';
import {
  adminSaveMediaAsset,
  detectMediaKind,
  uploadFileToStorage,
} from '../../lib/communityData';
import { formatBytes, isValidHttpsUrl } from '../../lib/videoUtils';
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
 * 1) Upload directly from phone/computer to Firebase Storage (saved in Media Library for reuse)
 * 2) External HTTPS link (YouTube, Vimeo, direct MP4/MOV/WebM)
 * 3) Select an existing video from the centralized Media Library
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
  const [mode, setMode] = useState<'upload' | 'link' | 'library'>('upload');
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
            }}
            className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline cursor-pointer"
          >
            <X className="w-3 h-3" />
            Retirer la vidéo
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1">
        {[
          { id: 'upload', label: 'Importer un fichier', icon: Upload },
          { id: 'link', label: 'Lien externe', icon: Link2 },
          { id: 'library', label: `Médiathèque (${reusableVideos.length})`, icon: FolderOpen },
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

      {mode === 'upload' && (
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
              <Upload className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
              <span className="text-xs font-medium text-center text-slate-700 dark:text-slate-300">
                Choisir une vidéo (téléphone ou ordinateur · MP4, MOV, WebM)
              </span>
              <span className="text-[10px] text-slate-500">
                Stockée sur Firebase Storage · max 200 Mo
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
      )}

      {mode === 'link' && (
        <input
          type="url"
          placeholder="https://www.youtube.com/watch?v=... ou Vimeo ou MP4 HTTPS"
          value={videoUrl}
          onChange={(e) => onChangeVideoUrl(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg"
        />
      )}

      {mode === 'library' && (
        <select
          value=""
          onChange={(e) => {
            const found = reusableVideos.find((m) => m.id === e.target.value);
            if (found) {
              onChangeVideoUrl(found.url);
              if (found.thumbnailUrl && onChangeThumbnailUrl) {
                onChangeThumbnailUrl(found.thumbnailUrl);
              }
            }
          }}
          className="w-full px-3 py-2 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          <option value="">Sélectionner une vidéo déjà importée…</option>
          {reusableVideos.map((m) => (
            <option key={m.id} value={m.id}>
              [{m.level}] {m.title}
              {m.sizeBytes ? ` (${formatBytes(m.sizeBytes)})` : ''}
            </option>
          ))}
        </select>
      )}

      {/* Optional Thumbnail */}
      {onChangeThumbnailUrl && !compact && (
        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <input
            type="url"
            placeholder="Miniature HTTPS (optionnel)"
            value={thumbnailUrl}
            onChange={(e) => onChangeThumbnailUrl(e.target.value)}
            className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131A24] rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap">
            {thumbUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5" />
            )}
            Importer une miniature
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

      {videoUrl && isValidHttpsUrl(videoUrl) && (
        <div className="space-y-1.5">
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
            Vidéo associée — aperçu intégré :
          </p>
          <VideoPlayer
            url={videoUrl}
            thumbnailUrl={thumbnailUrl}
            title={label}
            compact
          />
        </div>
      )}
    </div>
  );
};
