import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  Link2,
  Trash2,
  ExternalLink,
  FileText,
  Film,
  Music,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Edit3,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  CEFR_LEVELS,
  MEDIA_KIND_LABELS,
  type CEFRLevelOrAll,
  type ContentVariant,
  type Course,
  type CourseModule,
  type Exercise,
  type Lesson,
  type MediaAsset,
  type MediaKind,
} from '../../types';
import {
  adminDeleteMediaAsset,
  adminSaveMediaAsset,
  createCancellableUpload,
  detectMediaKind,
  uploadFileToStorage,
  type UploadController,
} from '../../lib/communityData';
import { formatBytes, getVideoSourceInfo, isValidHttpsUrl } from '../../lib/videoUtils';
import { PdfPreview, VideoPlayer } from '../VideoPlayer';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminMediaTabProps {
  adminUid: string;
  mediaAssets: MediaAsset[];
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  exercises: Exercise[];
  initialKindFilter?: MediaKind | 'ALL';
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

export const AdminMediaTab: React.FC<AdminMediaTabProps> = ({
  adminUid,
  mediaAssets,
  courses,
  modules,
  lessons,
  exercises,
  initialKindFilter = 'ALL',
  onRefresh,
  notify,
}) => {
  const [filterKind, setFilterKind] = useState<MediaKind | 'ALL'>(initialKindFilter);
  useEffect(() => {
    setFilterKind(initialKindFilter);
  }, [initialKindFilter]);
  const [filterLevel, setFilterLevel] = useState<CEFRLevelOrAll | 'FILTER_ALL'>('FILTER_ALL');
  const [filterCourse, setFilterCourse] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState<MediaAsset | null>(null);
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeFileInfo, setActiveFileInfo] = useState<{ name: string; sizeBytes: number } | null>(null);
  const uploadControllerRef = useRef<UploadController | null>(null);
  const [thumbUploading, setThumbUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadNote, setUploadNote] = useState('');
  const [uploadThumbUrl, setUploadThumbUrl] = useState('');
  const [uploadFolder, setUploadFolder] = useState('videos');
  const [uploadLevel, setUploadLevel] = useState<CEFRLevelOrAll>('A1');
  const [uploadVariant, setUploadVariant] = useState<ContentVariant>('BOTH');
  const [uploadCourseId, setUploadCourseId] = useState('');
  const [uploadModuleId, setUploadModuleId] = useState('');
  const [uploadLessonId, setUploadLessonId] = useState('');
  const [uploadExerciseId, setUploadExerciseId] = useState('');
  const [uploadPublished, setUploadPublished] = useState(true);

  // External link state
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [linkNote, setLinkNote] = useState('');
  const [linkThumbUrl, setLinkThumbUrl] = useState('');
  const [linkKind, setLinkKind] = useState<MediaKind>('video');
  const [linkLevel, setLinkLevel] = useState<CEFRLevelOrAll>('A1');
  const [linkVariant, setLinkVariant] = useState<ContentVariant>('BOTH');
  const [linkCourseId, setLinkCourseId] = useState('');
  const [linkLessonId, setLinkLessonId] = useState('');
  const [linkExerciseId, setLinkExerciseId] = useState('');
  const [linkPublished, setLinkPublished] = useState(true);

  const linkSourceInfo = useMemo(() => getVideoSourceInfo(linkUrl), [linkUrl]);

  // Edit modal state
  const [editSaving, setEditSaving] = useState(false);

  const handleThumbUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onDone: (url: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setThumbUploading(true);
    try {
      const uploaded = await uploadFileToStorage(file, 'miniatures');
      onDone(uploaded.downloadUrl);
      notify('ok', 'Miniature importée.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Erreur d’import miniature.');
    } finally {
      setThumbUploading(false);
      e.target.value = '';
    }
  };

  const handleCancelUpload = () => {
    uploadControllerRef.current?.cancel();
    uploadControllerRef.current = null;
    setUploading(false);
    setProgress(0);
    setActiveFileInfo(null);
    setUploadError('Importation annulée par l’administrateur.');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    setProgress(0);
    setActiveFileInfo({ name: file.name, sizeBytes: file.size });
    try {
      const controller = createCancellableUpload(file, uploadFolder, setProgress);
      uploadControllerRef.current = controller;
      const uploaded = await controller.promise;
      const kind = detectMediaKind(uploaded.mimeType, file.name);
      await adminSaveMediaAsset(adminUid, {
        title: uploadTitle.trim() || file.name.replace(/\.[^/.]+$/, ''),
        description: uploadDesc,
        pedagogicalNote: uploadNote,
        thumbnailUrl: uploadThumbUrl,
        kind,
        folder: uploadFolder || 'general',
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        storagePath: uploaded.storagePath,
        url: uploaded.downloadUrl,
        level: uploadLevel,
        variant: uploadVariant,
        linkedCourseId: uploadCourseId,
        linkedModuleId: uploadModuleId,
        linkedLessonId: uploadLessonId,
        linkedExerciseId: uploadExerciseId,
        published: uploadPublished,
      });
      await onRefresh();
      setUploadTitle('');
      setUploadDesc('');
      setUploadNote('');
      setUploadThumbUrl('');
      setUploadCourseId('');
      setUploadModuleId('');
      setUploadLessonId('');
      setUploadExerciseId('');
      setActiveFileInfo(null);
      notify('ok', 'Fichier importé et enregistré dans la médiathèque.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Échec de l’import Firebase Storage. Vérifiez que Storage est activé et que storage.rules est publié.';
      setUploadError(msg);
      notify('err', msg);
    } finally {
      uploadControllerRef.current = null;
      setUploading(false);
      setProgress(0);
      e.target.value = '';
    }
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTitle.trim() || !isValidHttpsUrl(linkUrl) || !linkUrl.trim()) {
      notify('err', 'Veuillez saisir un titre et une URL https:// valide.');
      return;
    }
    if (!isValidHttpsUrl(linkThumbUrl)) {
      notify('err', 'La miniature doit être une URL https:// valide.');
      return;
    }
    try {
      const effectiveThumb =
        linkThumbUrl.trim() || linkSourceInfo.autoThumbnailUrl || '';
      const isCoursePresentation =
        Boolean(linkCourseId) && !linkLessonId && !linkExerciseId && linkKind === 'video';
      await adminSaveMediaAsset(adminUid, {
        title: linkTitle,
        description: linkDesc,
        pedagogicalNote: linkNote,
        thumbnailUrl: effectiveThumb,
        kind: linkKind,
        folder: isCoursePresentation ? 'presentation-cours' : 'liens',
        url: linkUrl,
        level: linkLevel,
        variant: linkVariant,
        linkedCourseId: linkCourseId,
        linkedLessonId: linkLessonId,
        linkedExerciseId: linkExerciseId,
        published: linkPublished,
      });
      await onRefresh();
      setLinkTitle('');
      setLinkUrl('');
      setLinkDesc('');
      setLinkNote('');
      setLinkThumbUrl('');
      setLinkCourseId('');
      setLinkLessonId('');
      setLinkExerciseId('');
      setLinkPublished(true);
      notify('ok', 'Ressource externe ajoutée à la médiathèque.');
    } catch {
      notify('err', 'Impossible d’enregistrer le lien.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.thumbnailUrl && !isValidHttpsUrl(editing.thumbnailUrl)) {
      notify('err', 'La miniature doit être une URL https:// valide.');
      return;
    }
    setEditSaving(true);
    try {
      await adminSaveMediaAsset(adminUid, {
        id: editing.id,
        title: editing.title,
        description: editing.description,
        pedagogicalNote: editing.pedagogicalNote,
        thumbnailUrl: editing.thumbnailUrl,
        kind: editing.kind,
        folder: editing.folder,
        mimeType: editing.mimeType,
        sizeBytes: editing.sizeBytes,
        storagePath: editing.storagePath,
        url: editing.url,
        level: editing.level,
        variant: editing.variant,
        linkedCourseId: editing.linkedCourseId,
        linkedModuleId: editing.linkedModuleId,
        linkedLessonId: editing.linkedLessonId,
        linkedExerciseId: editing.linkedExerciseId,
        published: editing.published,
      });
      await onRefresh();
      setEditing(null);
      notify('ok', 'Média mis à jour.');
    } catch {
      notify('err', 'Impossible de mettre à jour ce média.');
    } finally {
      setEditSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaAssets.filter((m) => {
      if (filterKind !== 'ALL' && m.kind !== filterKind) return false;
      if (filterLevel !== 'FILTER_ALL' && m.level !== filterLevel) return false;
      if (filterCourse !== 'ALL' && m.linkedCourseId !== filterCourse) return false;
      if (
        q &&
        !m.title.toLowerCase().includes(q) &&
        !(m.folder || '').toLowerCase().includes(q) &&
        !(m.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [mediaAssets, filterKind, filterLevel, filterCourse, search]);

  const iconFor = (kind: MediaKind) => {
    if (kind === 'video') return <Film className="w-4 h-4 text-forest-600 dark:text-emerald-400" />;
    if (kind === 'audio') return <Music className="w-4 h-4 text-forest-600 dark:text-emerald-400" />;
    if (kind === 'image') return <ImageIcon className="w-4 h-4 text-forest-600 dark:text-emerald-400" />;
    if (kind === 'external_link') return <Link2 className="w-4 h-4 text-forest-600 dark:text-emerald-400" />;
    return <FileText className="w-4 h-4 text-forest-600 dark:text-emerald-400" />;
  };

  const getLinkedLabel = (asset: MediaAsset) => {
    const parts: string[] = [];
    if (asset.linkedCourseId) {
      const c = courses.find((x) => x.id === asset.linkedCourseId);
      if (c) {
        const isIntro =
          !asset.linkedLessonId &&
          !asset.linkedExerciseId &&
          !asset.linkedModuleId &&
          (asset.folder === 'presentation-cours' || asset.kind === 'video');
        parts.push(isIntro ? `Présentation du cours : ${c.title}` : `Cours : ${c.title}`);
      }
    }
    if (asset.linkedLessonId) {
      const l = lessons.find((x) => x.id === asset.linkedLessonId);
      if (l) parts.push(`Leçon : ${l.title}`);
    }
    if (asset.linkedExerciseId) {
      const ex = exercises.find((x) => x.id === asset.linkedExerciseId);
      if (ex) parts.push(`Exercice : ${ex.prompt.slice(0, 32)}…`);
    }
    return parts.join(' · ');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PRIMARY: External YouTube (unlisted/public) / Vimeo (private/public) Link */}
        <form
          onSubmit={handleAddLink}
          className="border border-forest-600/30 dark:border-emerald-500/30 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-3 h-fit"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-semibold">
                Ajouter une vidéo YouTube / Vimeo
              </h3>
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Mode actif · Gratuit
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Publiez votre vidéo en mode <strong>Non répertorié</strong> sur YouTube ou Vimeo, puis collez son lien ici pour la lire directement dans DAVID LUSÓFONO.
            </p>
          </div>
          <input
            type="text"
            required
            placeholder="Titre de la vidéo ou ressource"
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <div className="space-y-1.5">
            <input
              type="url"
              required
              placeholder="https://youtu.be/... ou youtube.com/watch?v=... ou vimeo.com/ID/HASH"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            {linkUrl.trim() && (
              linkSourceInfo.kind === 'invalid' ? (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{linkSourceInfo.errorMessage}</span>
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Détecté : {linkSourceInfo.label}
                  </span>
                  {linkSourceInfo.autoThumbnailUrl && linkThumbUrl.trim() !== linkSourceInfo.autoThumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => setLinkThumbUrl(linkSourceInfo.autoThumbnailUrl!)}
                      className="inline-flex items-center gap-1 text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Utiliser miniature YouTube
                    </button>
                  )}
                </div>
              )
            )}
          </div>
          {linkUrl.trim() && isValidHttpsUrl(linkUrl) && linkSourceInfo.kind !== 'invalid' && linkKind === 'video' && (
            <VideoPlayer
              url={linkUrl}
              thumbnailUrl={linkThumbUrl || linkSourceInfo.autoThumbnailUrl || undefined}
              title={linkTitle || 'Aperçu'}
              compact
            />
          )}
          <textarea
            rows={2}
            placeholder="Description courte (optionnel)"
            value={linkDesc}
            onChange={(e) => setLinkDesc(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Explication pédagogique (optionnel)"
            value={linkNote}
            onChange={(e) => setLinkNote(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={linkKind}
              onChange={(e) => setLinkKind(e.target.value as MediaKind)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              {Object.entries(MEDIA_KIND_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={linkLevel}
              onChange={(e) => setLinkLevel(e.target.value as CEFRLevelOrAll)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="ALL">Tous niveaux</option>
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              value={linkVariant}
              onChange={(e) => setLinkVariant(e.target.value as ContentVariant)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="BOTH">PT-PT &amp; PT-BR</option>
              <option value="PT-PT">PT-PT</option>
              <option value="PT-BR">PT-BR</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={linkCourseId}
              onChange={(e) => setLinkCourseId(e.target.value)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Cours associé (opt.)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.level} · {c.title}
                </option>
              ))}
            </select>
            <select
              value={linkLessonId}
              onChange={(e) => setLinkLessonId(e.target.value)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Leçon associée (opt.)</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.level} · {l.title}
                </option>
              ))}
            </select>
          </div>
          <select
            value={linkExerciseId}
            onChange={(e) => setLinkExerciseId(e.target.value)}
            className="w-full px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          >
            <option value="">Exercice associé (optionnel)</option>
            {exercises.map((ex) => (
              <option key={ex.id} value={ex.id}>
                [{ex.level}] {ex.prompt.slice(0, 60)}
              </option>
            ))}
          </select>
          <input
            type="url"
            placeholder={
              linkSourceInfo.autoThumbnailUrl
                ? 'Miniature automatique YouTube active (ou URL HTTPS)'
                : 'URL miniature HTTPS (optionnel)'
            }
            value={linkThumbUrl}
            onChange={(e) => setLinkThumbUrl(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
            <input
              type="checkbox"
              checked={linkPublished}
              onChange={(e) => setLinkPublished(e.target.checked)}
            />
            Publier immédiatement pour les apprenants
          </label>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
            Ajouter à la médiathèque
          </button>
        </form>

        {/* SECONDARY (PRESERVED): Direct File Upload (Firebase Storage — requires Blaze) */}
        <div className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-3 h-fit">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-semibold">
                Import direct (activation future)
              </h3>
              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Firebase Storage
              </span>
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5 leading-relaxed">
              Conservé pour une activation future sans perte de code. Attention : <strong>Firebase Storage</strong> requiert le forfait Blaze et <strong>Cloudflare R2</strong> exige une carte bancaire enregistrée même pour son quota gratuit de 10 Go. Tant qu’aucune carte n’est ajoutée, utilisez <strong>YouTube non répertorié / Vimeo</strong> et les <strong>liens PDF HTTPS</strong> (100 % gratuits).
            </p>
          </div>
          <input
            type="text"
            placeholder="Titre de la vidéo ou du fichier"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Description courte (optionnel)"
            value={uploadDesc}
            onChange={(e) => setUploadDesc(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Explication pédagogique affichée avec la vidéo (optionnel)"
            value={uploadNote}
            onChange={(e) => setUploadNote(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Dossier"
              value={uploadFolder}
              onChange={(e) => setUploadFolder(e.target.value)}
              className="px-2.5 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <select
              value={uploadLevel}
              onChange={(e) => setUploadLevel(e.target.value as CEFRLevelOrAll)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="ALL">Tous niveaux</option>
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              value={uploadVariant}
              onChange={(e) => setUploadVariant(e.target.value as ContentVariant)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="BOTH">PT-PT &amp; PT-BR</option>
              <option value="PT-PT">PT-PT</option>
              <option value="PT-BR">PT-BR</option>
            </select>
          </div>

          {/* Associations */}
          <div className="grid grid-cols-2 gap-2">
            <select
              value={uploadCourseId}
              onChange={(e) => {
                setUploadCourseId(e.target.value);
                setUploadModuleId('');
              }}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Associer à un cours (opt.)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.level} · {c.title}
                </option>
              ))}
            </select>
            <select
              value={uploadModuleId}
              onChange={(e) => setUploadModuleId(e.target.value)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Module (opt.)</option>
              {modules
                .filter((m) => !uploadCourseId || m.courseId === uploadCourseId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
            </select>
            <select
              value={uploadLessonId}
              onChange={(e) => setUploadLessonId(e.target.value)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Leçon (opt.)</option>
              {lessons
                .filter((l) => !uploadCourseId || l.courseId === uploadCourseId)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.level} · {l.title}
                  </option>
                ))}
            </select>
            <select
              value={uploadExerciseId}
              onChange={(e) => setUploadExerciseId(e.target.value)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Exercice (opt.)</option>
              {exercises
                .filter((ex) => !uploadLessonId || ex.lessonId === uploadLessonId)
                .map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.prompt.slice(0, 40)}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              placeholder="URL miniature HTTPS (optionnel)"
              value={uploadThumbUrl}
              onChange={(e) => setUploadThumbUrl(e.target.value)}
              className="flex-1 px-3 py-1.5 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-300 dark:border-emerald-900/60 rounded-lg cursor-pointer hover:bg-stone-100 dark:hover:bg-elevated-dark whitespace-nowrap">
              {thumbUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
              Miniature
              <input
                type="file"
                disabled={thumbUploading}
                accept="image/*"
                onChange={(e) => handleThumbUpload(e, setUploadThumbUrl)}
                className="hidden"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
            <input
              type="checkbox"
              checked={uploadPublished}
              onChange={(e) => setUploadPublished(e.target.checked)}
            />
            Publier immédiatement pour les apprenants
          </label>

          <label className="flex flex-col items-center justify-center gap-2 p-5 border border-dashed border-stone-300 dark:border-emerald-900/70 rounded-lg cursor-pointer hover:bg-canvas-light dark:hover:bg-elevated-dark transition-colors">
            {uploading ? (
              <div className="w-full space-y-2 text-center">
                <div className="flex items-center justify-center gap-2 text-xs font-mono tabular-nums text-forest-600 dark:text-emerald-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Importation : {progress} %
                </div>
                {activeFileInfo && (
                  <p className="text-[11px] text-stone-600 dark:text-stone-300 truncate">
                    {activeFileInfo.name} · {formatBytes(activeFileInfo.sizeBytes)}
                  </p>
                )}
                <div className="w-full h-2 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-forest-600 dark:bg-emerald-500 transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    handleCancelUpload();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-medium text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Annuler l’envoi
                </button>
              </div>
            ) : (
              <>
                <Upload className="w-5 h-5 text-stone-400" />
                <span className="text-xs font-medium text-center text-stone-700 dark:text-stone-300">
                  Choisir une vidéo (MP4, MOV, M4V, WebM) ou un PDF · max 200 Mo
                </span>
                {activeFileInfo && (
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">
                    Dernier fichier sélectionné : {activeFileInfo.name} ({formatBytes(activeFileInfo.sizeBytes)})
                  </span>
                )}
              </>
            )}
            <input
              type="file"
              disabled={uploading}
              accept="video/*,.mp4,.mov,.webm,.m4v,audio/*,image/*,.pdf,.doc,.docx,.ppt,.pptx"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          {uploadError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{uploadError}</p>
          )}
        </div>
      </div>

      {/* Filters & List */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'video', 'audio', 'image', 'pdf', 'document', 'external_link'] as const).map(
              (k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilterKind(k)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    filterKind === k
                      ? 'bg-forest-600 text-white'
                      : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-elevated-dark'
                  }`}
                >
                  {k === 'ALL' ? 'Tous' : MEDIA_KIND_LABELS[k]}
                </button>
              ),
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value as typeof filterLevel)}
              className="px-2.5 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="FILTER_ALL">Tous niveaux</option>
              <option value="ALL">Multi-niveaux</option>
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg max-w-[200px]"
            >
              <option value="ALL">Tous les cours</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.level} · {c.title}
                </option>
              ))}
            </select>
            <input
              type="search"
              placeholder="Rechercher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="px-3 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg sm:w-52"
            />
          </div>
        </div>

        <div className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70">
          {filtered.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">
              Aucun fichier dans la médiathèque pour ce filtre.
            </p>
          ) : (
            filtered.map((asset) => {
              const linked = getLinkedLabel(asset);
              const srcInfo = getVideoSourceInfo(asset.url);
              const listThumb =
                asset.thumbnailUrl && isValidHttpsUrl(asset.thumbnailUrl)
                  ? asset.thumbnailUrl
                  : asset.kind === 'video' || asset.kind === 'external_link'
                    ? srcInfo.autoThumbnailUrl || ''
                    : '';
              const sourceTag =
                (asset.kind === 'video' || asset.kind === 'external_link') &&
                srcInfo.label &&
                srcInfo.kind !== 'empty' &&
                srcInfo.kind !== 'invalid'
                  ? ` · ${srcInfo.label}`
                  : '';
              return (
                <div key={asset.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    {listThumb ? (
                      <img
                        src={listThumb}
                        alt={asset.title}
                        referrerPolicy="no-referrer"
                        className="w-16 h-10 object-cover rounded-md shrink-0 border border-stone-200 dark:border-emerald-900/60"
                      />
                    ) : (
                      <div className="mt-0.5 shrink-0">{iconFor(asset.kind)}</div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{asset.title}</p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {MEDIA_KIND_LABELS[asset.kind]}
                        {sourceTag} · {asset.level} · {asset.variant}
                        {asset.sizeBytes ? ` · ${formatBytes(asset.sizeBytes)}` : ''} ·{' '}
                        {asset.published ? 'Publié' : 'Brouillon'}
                      </p>
                      {linked && (
                        <p className="text-[11px] text-forest-600 dark:text-emerald-400 truncate mt-0.5">
                          {linked}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title={asset.published ? 'Dépublier' : 'Publier'}
                      onClick={async () => {
                        await adminSaveMediaAsset(adminUid, {
                          ...asset,
                          id: asset.id,
                          published: !asset.published,
                        });
                        await onRefresh();
                        notify('ok', !asset.published ? 'Média publié.' : 'Média dépublié.');
                      }}
                      className="p-2 text-stone-500 hover:text-forest-600 cursor-pointer"
                    >
                      {asset.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      title="Prévisualiser"
                      onClick={() => setPreview(asset)}
                      className="p-2 text-stone-500 hover:text-forest-600 cursor-pointer"
                    >
                      <Film className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Modifier"
                      onClick={() => setEditing({ ...asset })}
                      className="p-2 text-stone-500 hover:text-forest-600 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Supprimer"
                      onClick={() => setDeleteTarget(asset)}
                      className="p-2 text-stone-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/70 p-4">
          <div className="relative w-full max-w-2xl dl-card bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="absolute top-4 right-4 p-1.5 text-stone-400 hover:text-stone-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <h4 className="font-display text-xl font-semibold pr-8">{preview.title}</h4>
              <p className="text-xs text-stone-500 mt-0.5">
                {MEDIA_KIND_LABELS[preview.kind]} · {preview.level} · {preview.variant}
              </p>
            </div>
            {preview.kind === 'image' && (
              <img
                src={preview.url}
                alt={preview.title}
                referrerPolicy="no-referrer"
                className="max-h-96 w-full object-contain rounded-lg bg-stone-100 dark:bg-surface-dark"
              />
            )}
            {preview.kind === 'audio' && (
              <audio controls src={preview.url} className="w-full" />
            )}
            {(preview.kind === 'video' || preview.kind === 'external_link') && (
              <VideoPlayer
                url={preview.url}
                title={preview.title}
                thumbnailUrl={preview.thumbnailUrl}
              />
            )}
            {preview.kind === 'pdf' && (
              <PdfPreview url={preview.url} title={preview.title} />
            )}
            {preview.kind === 'document' && (
              <a
                href={preview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 rounded-lg"
              >
                Ouvrir le document dans un nouvel onglet
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            {preview.pedagogicalNote && (
              <div className="p-3.5 rounded-lg bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 text-xs sm:text-sm text-stone-700 dark:text-stone-300 whitespace-pre-line">
                {preview.pedagogicalNote}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/70 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="relative w-full max-w-xl dl-card bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-2xl p-6 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="absolute top-4 right-4 p-1.5 text-stone-400 hover:text-stone-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h4 className="font-display text-xl font-semibold pr-8">Modifier le média</h4>
            <input
              type="text"
              required
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Description"
              value={editing.description || ''}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <textarea
              rows={3}
              placeholder="Explication pédagogique"
              value={editing.pedagogicalNote || ''}
              onChange={(e) => setEditing({ ...editing, pedagogicalNote: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={editing.level}
                onChange={(e) => setEditing({ ...editing, level: e.target.value as CEFRLevelOrAll })}
                className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="ALL">Tous niveaux</option>
                {CEFR_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <select
                value={editing.variant}
                onChange={(e) => setEditing({ ...editing, variant: e.target.value as ContentVariant })}
                className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="BOTH">PT-PT &amp; PT-BR</option>
                <option value="PT-PT">PT-PT</option>
                <option value="PT-BR">PT-BR</option>
              </select>
              <select
                value={editing.linkedCourseId || ''}
                onChange={(e) => setEditing({ ...editing, linkedCourseId: e.target.value })}
                className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="">Aucun cours lié</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.level} · {c.title}
                  </option>
                ))}
              </select>
              <select
                value={editing.linkedLessonId || ''}
                onChange={(e) => setEditing({ ...editing, linkedLessonId: e.target.value })}
                className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="">Aucune leçon liée</option>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.level} · {l.title}
                  </option>
                ))}
              </select>
            </div>
            <select
              value={editing.linkedExerciseId || ''}
              onChange={(e) => setEditing({ ...editing, linkedExerciseId: e.target.value })}
              className="w-full px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Aucun exercice lié</option>
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  [{ex.level}] {ex.prompt.slice(0, 60)}
                </option>
              ))}
            </select>
            <input
              type="url"
              placeholder="URL miniature HTTPS (optionnel)"
              value={editing.thumbnailUrl || ''}
              onChange={(e) => setEditing({ ...editing, thumbnailUrl: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={editing.published}
                onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
              />
              Publié pour les apprenants
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs text-stone-600 hover:underline cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl transition-colors cursor-pointer"
              >
                {editSaving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer cette ressource ?"
        description={
          deleteTarget
            ? `La ressource « ${deleteTarget.title} » sera retirée de la médiathèque Firestore.`
            : ''
        }
        busy={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await adminDeleteMediaAsset(deleteTarget);
            await onRefresh();
            setDeleteTarget(null);
            notify('ok', 'Ressource supprimée.');
          } catch {
            notify('err', 'Impossible de supprimer cette ressource.');
          } finally {
            setDeleting(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
