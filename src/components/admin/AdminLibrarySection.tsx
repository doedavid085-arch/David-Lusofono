import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Headphones,
  Link2,
  Mic,
  Square,
  Download,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Edit3,
  X,
  Plus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  CEFR_LEVELS,
  type CEFRLevelOrAll,
  type ContentVariant,
  type Course,
  type Lesson,
  type MediaAsset,
} from '../../types';
import {
  adminDeleteMediaAsset,
  adminSaveMediaAsset,
} from '../../lib/communityData';
import {
  getAudioEmbedInfo,
  getPdfEmbedInfo,
  VOICE_LANGUAGE_LABELS,
  type VoiceLanguage,
} from '../../lib/courseStudio';
import { formatBytes, isValidHttpsUrl } from '../../lib/videoUtils';
import { PdfPreview } from '../VideoPlayer';
import { TeacherVoicePlayer } from '../TeacherVoicePlayer';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminLibrarySectionProps {
  mode: 'pdf' | 'audio';
  adminUid: string;
  mediaAssets: MediaAsset[];
  courses: Course[];
  lessons: Lesson[];
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

export const AdminLibrarySection: React.FC<AdminLibrarySectionProps> = ({
  mode,
  adminUid,
  mediaAssets,
  courses,
  lessons,
  onRefresh,
  notify,
}) => {
  const isPdf = mode === 'pdf';

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [level, setLevel] = useState<CEFRLevelOrAll>('A1');
  const [variant, setVariant] = useState<ContentVariant>('BOTH');
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>('FR+PT');
  const [courseId, setCourseId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [published, setPublished] = useState(true);
  const [busy, setBusy] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [filterLevel, setFilterLevel] = useState<CEFRLevelOrAll | 'FILTER_ALL'>('FILTER_ALL');

  // Preview, Edit & Confirm Delete
  const [preview, setPreview] = useState<MediaAsset | null>(null);
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<MediaAsset | null>(null);

  // Local PDF inspector (zero Base64 to Firestore)
  const [localPdf, setLocalPdf] = useState<{ name: string; size: number; objectUrl: string } | null>(null);

  // Local Audio Recorder
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedAudio, setRecordedAudio] = useState<{ url: string; size: number; ext: string } | null>(null);
  const [recordErr, setRecordErr] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (localPdf?.objectUrl) URL.revokeObjectURL(localPdf.objectUrl);
      if (recordedAudio?.url) URL.revokeObjectURL(recordedAudio.url);
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [localPdf, recordedAudio]);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaAssets
      .filter((m) =>
        isPdf ? m.kind === 'pdf' || m.kind === 'document' : m.kind === 'audio',
      )
      .filter((m) => filterLevel === 'FILTER_ALL' || m.level === filterLevel)
      .filter(
        (m) =>
          !q ||
          m.title.toLowerCase().includes(q) ||
          (m.description || '').toLowerCase().includes(q),
      );
  }, [mediaAssets, isPdf, search, filterLevel]);

  const embedInfo = useMemo(
    () => (isPdf ? getPdfEmbedInfo(url) : getAudioEmbedInfo(url)),
    [isPdf, url],
  );

  const handleLocalPdfSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localPdf?.objectUrl) URL.revokeObjectURL(localPdf.objectUrl);
    setLocalPdf({ name: file.name, size: file.size, objectUrl: URL.createObjectURL(file) });
    if (!title.trim()) setTitle(file.name.replace(/\.[^/.]+$/, '').slice(0, 120));
    e.target.value = '';
  };

  const handleLocalAudioSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (recordedAudio?.url) URL.revokeObjectURL(recordedAudio.url);
    setRecordedAudio({
      url: URL.createObjectURL(file),
      size: file.size,
      ext: file.name.split('.').pop() || 'mp3',
    });
    if (!title.trim()) setTitle(file.name.replace(/\.[^/.]+$/, '').slice(0, 120));
    e.target.value = '';
  };

  const startRecording = async () => {
    setRecordErr('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordErr('Enregistrement microphone non supporté par ce navigateur.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported?.('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported?.('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (recordedAudio?.url) URL.revokeObjectURL(recordedAudio.url);
        setRecordedAudio({
          url: URL.createObjectURL(blob),
          size: blob.size,
          ext: finalMime.includes('mp4') ? 'm4a' : finalMime.includes('ogg') ? 'ogg' : 'webm',
        });
        for (const t of stream.getTracks()) t.stop();
      };
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch {
      setRecordErr('Accès au microphone refusé ou indisponible.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim() || !isValidHttpsUrl(url) || embedInfo.kind === 'invalid') {
      notify('err', 'Saisissez un titre et une URL https:// ou Google Drive valide.');
      return;
    }
    setBusy(true);
    try {
      const effectiveNote = isPdf
        ? note.trim()
        : `[Langue : ${VOICE_LANGUAGE_LABELS[voiceLang]}] ${note.trim()}`.trim();
      await adminSaveMediaAsset(adminUid, {
        title,
        description,
        pedagogicalNote: effectiveNote,
        kind: isPdf ? 'pdf' : 'audio',
        folder: isPdf ? 'documents-pdf' : 'explications-vocales',
        mimeType: isPdf ? 'application/pdf' : 'audio/mpeg',
        sizeBytes: isPdf ? localPdf?.size : recordedAudio?.size,
        url,
        level,
        variant,
        linkedCourseId: courseId,
        linkedLessonId: lessonId,
        published,
      });
      await onRefresh();
      setTitle('');
      setUrl('');
      setDescription('');
      setNote('');
      setCourseId('');
      setLessonId('');
      notify('ok', isPdf ? 'Document PDF enregistré dans la bibliothèque.' : 'Audio enregistré dans la bibliothèque.');
    } catch {
      notify('err', 'Erreur lors de l’enregistrement.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await adminSaveMediaAsset(adminUid, {
        ...editing,
        id: editing.id,
      });
      await onRefresh();
      setEditing(null);
      notify('ok', 'Ressource mise à jour.');
    } catch {
      notify('err', 'Impossible de mettre à jour cette ressource.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await adminDeleteMediaAsset(confirmDelete);
      await onRefresh();
      setConfirmDelete(null);
      notify('ok', isPdf ? 'Document supprimé.' : 'Audio supprimé.');
    } catch {
      notify('err', 'Impossible de supprimer cette ressource.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest zero-cost storage banner */}
      <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-4 text-xs text-amber-950 dark:text-amber-100 leading-relaxed space-y-1">
        <p className="font-semibold">
          {isPdf
            ? 'Bibliothèque des documents et fichiers PDF (100 % gratuit, sans Blaze)'
            : 'Bibliothèque des explications vocales & audio (100 % gratuit, sans Blaze)'}
        </p>
        <p>
          Firebase Storage exige le forfait Blaze et Cloudflare R2 exige une carte bancaire. Aucun fichier n’est stocké en Base64 dans Firestore. Utilisez l’outil local ci-dessous pour vérifier un fichier (ou enregistrer votre voix), puis déposez-le dans <strong>Google Drive</strong> (15 Go gratuits, partage « Tous les utilisateurs disposant du lien ») ou tout hébergement HTTPS et collez le lien à gauche pour le rendre accessible à tous les apprenants.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form: Add external/Google Drive PDF or Audio */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-6 space-y-3 h-fit"
        >
          <h3 className="font-display text-xl font-semibold flex items-center gap-2">
            {isPdf ? (
              <FileText className="w-5 h-5 text-terracotta-600 dark:text-terracotta-400" />
            ) : (
              <Headphones className="w-5 h-5 text-iris-600 dark:text-iris-400" />
            )}
            {isPdf ? 'Ajouter un document PDF' : 'Ajouter un audio pédagogique'}
          </h3>

          <input
            type="text"
            required
            placeholder={isPdf ? 'Titre (ex. Fiche conjugaison présent)' : 'Titre (ex. Explication orale – Articles)'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />

          <input
            type="url"
            required
            placeholder={
              isPdf
                ? 'Lien Google Drive ou PDF HTTPS direct'
                : 'Lien Google Drive ou audio .mp3/.m4a/.ogg HTTPS'
            }
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          {url.trim() && (
            embedInfo.kind === 'invalid' ? (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                URL HTTPS invalide.
              </p>
            ) : (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Source détectée : {embedInfo.label}
              </p>
            )
          )}

          {!isPdf && (
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as VoiceLanguage)}
              className="w-full px-2.5 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              {(Object.entries(VOICE_LANGUAGE_LABELS) as [VoiceLanguage, string][]).map(([k, lbl]) => (
                <option key={k} value={k}>
                  Langue de l’audio : {lbl}
                </option>
              ))}
            </select>
          )}

          <textarea
            rows={2}
            placeholder="Description courte (optionnel)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Note pédagogique affichée avec la ressource (optionnel)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as CEFRLevelOrAll)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="ALL">Tous niveaux</option>
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as ContentVariant)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="BOTH">PT-PT &amp; PT-BR</option>
              <option value="PT-PT">PT-PT</option>
              <option value="PT-BR">PT-BR</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Cours associé (opt.)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.level} · {c.title}</option>
              ))}
            </select>
            <select
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
              className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Leçon associée (opt.)</option>
              {lessons
                .filter((l) => !courseId || l.courseId === courseId)
                .map((l) => (
                  <option key={l.id} value={l.id}>{l.level} · {l.title}</option>
                ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
            />
            Publier immédiatement dans la bibliothèque
          </label>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] w-full text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {isPdf ? 'Enregistrer le document PDF' : 'Enregistrer l’audio'}
          </button>
        </form>

        {/* Local helper tool + existing library list */}
        <div className="lg:col-span-7 space-y-6">
          {/* Local inspection / voice recording studio */}
          <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-3">
            <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {isPdf
                ? 'Vérifier un PDF depuis votre ordinateur ou téléphone (aperçu local)'
                : 'Enregistrer votre voix ou tester un fichier audio (aperçu local)'}
            </h4>

            {isPdf ? (
              <div className="space-y-3">
                <label className="flex flex-col items-center justify-center gap-1.5 p-4 border border-dashed border-stone-300 dark:border-emerald-900/70 rounded-xl bg-canvas-light dark:bg-canvas-dark cursor-pointer hover:border-forest-600">
                  <Upload className="w-4 h-4 text-stone-400" />
                  <span className="text-xs font-medium text-stone-700 dark:text-stone-200">
                    Sélectionner un fichier PDF pour vérification
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleLocalPdfSelect}
                    className="hidden"
                  />
                </label>
                {localPdf && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium truncate">
                        {localPdf.name} · <span className="text-amber-700 dark:text-amber-300">{formatBytes(localPdf.size)} (non publié)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setLocalPdf(null)}
                        className="text-rose-600 hover:underline cursor-pointer"
                      >
                        Fermer
                      </button>
                    </div>
                    <object
                      data={localPdf.objectUrl}
                      type="application/pdf"
                      className="w-full h-60 rounded-xl bg-stone-100 dark:bg-stone-900"
                    >
                      <p className="p-4 text-xs text-stone-500">Aperçu PDF non supporté par ce navigateur.</p>
                    </object>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {!recording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                      {recordedAudio ? 'Réenregistrer' : 'Enregistrer ma voix'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Arrêter ({Math.floor(recordSeconds / 60)}:{String(recordSeconds % 60).padStart(2, '0')})
                    </button>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium border border-stone-300 dark:border-emerald-900/70 rounded-xl cursor-pointer hover:bg-stone-100 dark:hover:bg-elevated-dark">
                    <Upload className="w-3.5 h-3.5" />
                    Tester un fichier audio
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm"
                      onChange={handleLocalAudioSelect}
                      className="hidden"
                    />
                  </label>
                </div>
                {recordErr && <p className="text-xs text-rose-600 dark:text-rose-400">{recordErr}</p>}
                {recordedAudio && (
                  <div className="space-y-2 p-3 rounded-xl bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-amber-700 dark:text-amber-300 font-medium">
                        Aperçu local · {formatBytes(recordedAudio.size)} ({recordedAudio.ext.toUpperCase()})
                      </span>
                      <button
                        type="button"
                        onClick={() => setRecordedAudio(null)}
                        className="text-rose-600 hover:underline cursor-pointer"
                      >
                        Supprimer
                      </button>
                    </div>
                    <audio controls src={recordedAudio.url} className="w-full h-10" />
                    <a
                      href={recordedAudio.url}
                      download={`${title.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'audio_david'}.${recordedAudio.ext}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-iris-600 hover:bg-iris-500 rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Télécharger pour déposer sur Google Drive
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Search & filter bar */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              placeholder="Rechercher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-[180px] px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <select
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value as typeof filterLevel)}
              className="px-2.5 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="FILTER_ALL">Tous niveaux</option>
              <option value="ALL">Multi-niveaux</option>
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          {/* Items list */}
          <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark divide-y divide-stone-200 dark:divide-emerald-950/70">
            {items.length === 0 ? (
              <p className="p-8 text-center text-sm text-stone-500">
                {isPdf
                  ? 'Aucun document PDF enregistré pour le moment.'
                  : 'Aucun enregistrement audio référencé pour le moment.'}
              </p>
            ) : (
              items.map((asset) => {
                const course = courses.find((c) => c.id === asset.linkedCourseId);
                const lesson = lessons.find((l) => l.id === asset.linkedLessonId);
                return (
                  <div key={asset.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                        {asset.title}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {asset.storagePath ? 'Importé (Storage)' : 'Lien externe'} · {asset.level} · {asset.variant}
                        {asset.sizeBytes ? ` · ${formatBytes(asset.sizeBytes)}` : ''} ·{' '}
                        {asset.published ? 'Publié' : 'Brouillon'}
                      </p>
                      {(course || lesson) && (
                        <p className="text-[11px] text-forest-600 dark:text-emerald-400 truncate mt-0.5">
                          {[course && `Cours : ${course.title}`, lesson && `Leçon : ${lesson.title}`]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={asset.published ? 'Dépublier' : 'Publier'}
                        onClick={async () => {
                          await adminSaveMediaAsset(adminUid, { ...asset, id: asset.id, published: !asset.published });
                          await onRefresh();
                          notify('ok', !asset.published ? 'Ressource publiée.' : 'Ressource dépubliée.');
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
                        <Eye className="w-4 h-4" />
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
                        onClick={() => setConfirmDelete(asset)}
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
      </div>

      {/* Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/70 p-4">
          <div className="relative w-full max-w-2xl dl-card bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="absolute top-4 right-4 p-1.5 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h4 className="font-display text-xl font-semibold pr-8">{preview.title}</h4>
            {isPdf ? (
              <PdfPreview url={preview.url} title={preview.title} />
            ) : (
              <TeacherVoicePlayer
                voice={{
                  title: preview.title,
                  url: preview.url,
                  kind: 'audio',
                  sourceType: preview.storagePath ? 'uploaded' : 'external',
                  sizeBytes: preview.sizeBytes,
                  note: preview.pedagogicalNote,
                  allowDownload: true,
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/70 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="relative w-full max-w-lg dl-card bg-surface-light dark:bg-surface-dark border border-stone-200 dark:border-emerald-950/70 rounded-2xl p-6 space-y-3"
          >
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="absolute top-4 right-4 p-1.5 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h4 className="font-display text-xl font-semibold pr-8">
              Modifier {isPdf ? 'le document' : 'l’audio'}
            </h4>
            <input
              type="text"
              required
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <input
              type="url"
              required
              value={editing.url}
              onChange={(e) => setEditing({ ...editing, url: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Note pédagogique"
              value={editing.pedagogicalNote || ''}
              onChange={(e) => setEditing({ ...editing, pedagogicalNote: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={editing.linkedCourseId || ''}
                onChange={(e) => setEditing({ ...editing, linkedCourseId: e.target.value })}
                className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="">Aucun cours lié</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.level} · {c.title}</option>
                ))}
              </select>
              <select
                value={editing.linkedLessonId || ''}
                onChange={(e) => setEditing({ ...editing, linkedLessonId: e.target.value })}
                className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              >
                <option value="">Aucune leçon liée</option>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>{l.level} · {l.title}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs font-medium border border-stone-300 dark:border-emerald-900/70 rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={isPdf ? 'Supprimer ce document PDF ?' : 'Supprimer cet audio ?'}
        description={`« ${confirmDelete?.title || ''} » sera retiré de la bibliothèque.`}
        busy={busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
