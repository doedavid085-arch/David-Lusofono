import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Pause,
  Play,
  Square,
  Trash2,
  Download,
  Link2,
  FolderOpen,
  Headphones,
  AlertCircle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { AttachmentItem, MediaAsset } from '../../types';
import {
  getAudioEmbedInfo,
  VOICE_LANGUAGE_LABELS,
  type VoiceLanguage,
} from '../../lib/courseStudio';
import { formatBytes, isValidHttpsUrl } from '../../lib/videoUtils';
import { TeacherVoicePlayer } from '../TeacherVoicePlayer';

interface VoiceExplanationFieldProps {
  voices: AttachmentItem[];
  mediaAssets: MediaAsset[];
  /** When true (Mode B - vocal uniquement), expands automatically and spotlights recording. */
  spotlight?: boolean;
  onChange: (next: AttachmentItem[]) => void;
  notify?: (type: 'ok' | 'err', text: string) => void;
}

function pickSupportedAudioMime(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported?.(mime)) return mime;
  }
  return '';
}

function extensionForMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes('mp4') || m.includes('m4a')) return 'm4a';
  if (m.includes('ogg')) return 'ogg';
  if (m.includes('wav')) return 'wav';
  return 'webm';
}

function formatDuration(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export const VoiceExplanationField: React.FC<VoiceExplanationFieldProps> = ({
  voices,
  mediaAssets,
  spotlight = false,
  onChange,
  notify,
}) => {
  const [enabled, setEnabled] = useState(voices.length > 0 || spotlight);
  const [tab, setTab] = useState<'record' | 'link' | 'library'>('record');
  const [voiceTitle, setVoiceTitle] = useState('Explication vocale de la leçon');
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>('FR+PT');
  const [voiceNote, setVoiceNote] = useState('');
  const [allowDownload, setAllowDownload] = useState(true);
  const [audioUrl, setAudioUrl] = useState('');
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);

  // MediaRecorder state (real local recording preview + download to host freely on Drive/HTTPS)
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);
  const [recordedBlobInfo, setRecordedBlobInfo] = useState<{
    fileName: string;
    size: number;
    mime: string;
    ext: string;
    durationSeconds: number;
    source: 'mic' | 'file';
  } | null>(null);
  const [recordError, setRecordError] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recordedSecondsRef = useRef(0);

  useEffect(() => {
    if (voices.length > 0 || spotlight) setEnabled(true);
  }, [voices.length, spotlight]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) t.stop();
      }
      if (recordedBlobUrl) URL.revokeObjectURL(recordedBlobUrl);
    };
  }, [recordedBlobUrl]);

  const audioLibrary = mediaAssets.filter((m) => m.kind === 'audio');
  const audioInfo = getAudioEmbedInfo(audioUrl);

  const canRecord =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const startTimer = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      recordedSecondsRef.current += 1;
      setRecordSeconds(recordedSecondsRef.current);
    }, 1000);
  };

  const pauseTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = async () => {
    setRecordError('');
    if (!canRecord) {
      setRecordError(
        'L’enregistrement micro n’est pas pris en charge par ce navigateur. Importez un fichier audio depuis votre appareil ou utilisez un lien Google Drive / HTTPS.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorderRef.current = recorder;
      recordedSecondsRef.current = 0;
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const ext = extensionForMime(finalMime);
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (recordedBlobUrl) URL.revokeObjectURL(recordedBlobUrl);
        const url = URL.createObjectURL(blob);
        const safeName = `${voiceTitle.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'explication_vocale'}.${ext}`;
        setRecordedBlobUrl(url);
        setRecordedBlobInfo({
          fileName: safeName,
          size: blob.size,
          mime: finalMime,
          ext,
          durationSeconds: recordedSecondsRef.current,
          source: 'mic',
        });
        for (const t of stream.getTracks()) t.stop();
        streamRef.current = null;
      };

      recorder.start();
      setRecordingState('recording');
      startTimer();
    } catch {
      setRecordError(
        'Accès au microphone refusé ou indisponible. Vérifiez les autorisations du navigateur puis réessayez.',
      );
    }
  };

  const pauseRecording = () => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== 'recording' || typeof rec.pause !== 'function') return;
    rec.pause();
    pauseTimer();
    setRecordingState('paused');
  };

  const resumeRecording = () => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== 'paused' || typeof rec.resume !== 'function') return;
    rec.resume();
    startTimer();
    setRecordingState('recording');
  };

  const stopRecording = () => {
    pauseTimer();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecordingState('idle');
  };

  const clearRecording = () => {
    if (recordedBlobUrl) URL.revokeObjectURL(recordedBlobUrl);
    setRecordedBlobUrl(null);
    setRecordedBlobInfo(null);
    setRecordSeconds(0);
    recordedSecondsRef.current = 0;
  };

  const handleLocalAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRecordError('');
    if (recordedBlobUrl) URL.revokeObjectURL(recordedBlobUrl);
    const url = URL.createObjectURL(file);
    const ext = file.name.split('.').pop() || 'mp3';
    setRecordedBlobUrl(url);
    setRecordedBlobInfo({
      fileName: file.name,
      size: file.size,
      mime: file.type || 'audio/mpeg',
      ext,
      durationSeconds: 0,
      source: 'file',
    });

    // Read real audio duration metadata locally in the browser
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setRecordedBlobInfo((prev) =>
          prev ? { ...prev, durationSeconds: Math.round(probe.duration) } : prev,
        );
      }
    };

    if (!voiceTitle.trim() || voiceTitle === 'Explication vocale de la leçon') {
      setVoiceTitle(file.name.replace(/\.[^/.]+$/, '').slice(0, 100));
    }
    e.target.value = '';
  };

  const saveVoiceLink = () => {
    const clean = audioUrl.trim();
    if (!clean || !isValidHttpsUrl(clean) || audioInfo.kind === 'invalid') {
      notify?.('err', 'Veuillez saisir une URL audio HTTPS ou Google Drive valide.');
      return;
    }
    const nextItem: AttachmentItem = {
      title: voiceTitle.trim().slice(0, 120) || 'Explication vocale de l’enseignant',
      url: clean,
      kind: 'audio',
      sourceType: 'external',
      fileName: recordedBlobInfo?.fileName,
      durationSeconds: recordedBlobInfo?.durationSeconds || undefined,
      allowDownload,
      role: 'teacher_voice',
      voiceLanguage: voiceLang,
      note: voiceNote.trim().slice(0, 300) || undefined,
    };

    if (replaceIndex !== null && replaceIndex >= 0 && replaceIndex < voices.length) {
      const updated = voices.map((v, i) => (i === replaceIndex ? nextItem : v));
      onChange(updated);
      setReplaceIndex(null);
      notify?.('ok', 'Explication vocale remplacée.');
    } else {
      onChange([...voices, nextItem]);
      notify?.('ok', 'Explication vocale associée à la leçon.');
    }
    setAudioUrl('');
    setVoiceNote('');
  };

  const canPauseResume =
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.prototype.pause === 'function' &&
    typeof MediaRecorder.prototype.resume === 'function';

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 ${
        spotlight
          ? 'border-iris-400 dark:border-iris-400/60 bg-iris-50/70 dark:bg-iris-600/15'
          : 'border-iris-200 dark:border-iris-400/30 bg-iris-50/40 dark:bg-iris-600/10'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-stone-800 dark:text-stone-100 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <Headphones className="w-4 h-4 text-iris-600 dark:text-iris-400" />
          {spotlight
            ? 'Explication vocale de l’enseignant (Mode Vocal)'
            : 'Ajouter une explication vocale (facultatif)'}
        </label>
        <span className="text-[11px] text-stone-500 dark:text-stone-400">
          Voix humaine · distincte des boutons PT-PT / PT-BR
        </span>
      </div>

      {!enabled ? (
        <p className="text-[11px] text-stone-500 dark:text-stone-400">
          Une leçon peut être enregistrée et publiée uniquement à l’écrit, sans aucun audio.
        </p>
      ) : (
        <div className="space-y-3 pt-1">
          {/* Attached published voices */}
          {voices.length > 0 && (
            <div className="space-y-2.5">
              {voices.map((v, idx) => (
                <div key={`${v.url}-${idx}`} className="space-y-1.5">
                  <TeacherVoicePlayer voice={v} compact />
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" />
                      Lien HTTPS associé (sera enregistré avec la leçon)
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setReplaceIndex(idx);
                          setVoiceTitle(v.title || 'Explication vocale de la leçon');
                          setVoiceLang(v.voiceLanguage || 'FR+PT');
                          setVoiceNote(v.note || '');
                          setAudioUrl(v.url);
                          setAllowDownload(v.allowDownload !== false);
                          setTab('link');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-iris-700 dark:text-iris-300 hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Remplacer
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (replaceIndex === idx) setReplaceIndex(null);
                          onChange(voices.filter((_, i) => i !== idx));
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Supprimer
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {replaceIndex !== null && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
              <span>Mode remplacement actif pour l’explication n°{replaceIndex + 1}.</span>
              <button
                type="button"
                onClick={() => {
                  setReplaceIndex(null);
                  setAudioUrl('');
                }}
                className="font-semibold underline cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}

          {/* Language & metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Titre (ex. Explication de SER et ESTAR)"
              value={voiceTitle}
              onChange={(e) => setVoiceTitle(e.target.value)}
              className="px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as VoiceLanguage)}
              className="px-2.5 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              {(Object.entries(VOICE_LANGUAGE_LABELS) as [VoiceLanguage, string][]).map(([k, lbl]) => (
                <option key={k} value={k}>
                  Langue : {lbl}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            placeholder="Note courte sous le lecteur audio (optionnel)"
            value={voiceNote}
            onChange={(e) => setVoiceNote(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />

          {/* Tabs */}
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'record', label: 'Enregistrer / importer audio', icon: Mic },
              { id: 'link', label: 'Lien audio HTTPS / Drive', icon: Link2 },
              { id: 'library', label: `Bibliothèque audio (${audioLibrary.length})`, icon: FolderOpen },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'border-iris-600 bg-iris-600 text-white'
                      : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab === 'record' && (
            <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-3.5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {recordingState === 'idle' && (
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-lg cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    {recordedBlobUrl ? 'Recommencer l’enregistrement' : 'Enregistrer mon explication'}
                  </button>
                )}

                {recordingState !== 'idle' && (
                  <>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-mono text-xs font-semibold tabular-nums ${
                        recordingState === 'recording'
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          recordingState === 'recording' ? 'bg-rose-600 animate-pulse' : 'bg-amber-500'
                        }`}
                      />
                      {recordingState === 'recording' ? 'Enregistrement' : 'En pause'} ·{' '}
                      {formatDuration(recordSeconds)}
                    </span>

                    {canPauseResume && recordingState === 'recording' && (
                      <button
                        type="button"
                        onClick={pauseRecording}
                        className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] text-xs font-medium border border-stone-300 dark:border-emerald-900 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </button>
                    )}

                    {canPauseResume && recordingState === 'paused' && (
                      <button
                        type="button"
                        onClick={resumeRecording}
                        className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] text-xs font-medium border border-forest-300 dark:border-emerald-800 bg-forest-50 dark:bg-elevated-dark rounded-lg text-forest-700 dark:text-emerald-300 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Reprendre
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Arrêter
                    </button>
                  </>
                )}

                <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium border border-stone-300 dark:border-emerald-900/70 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Importer un audio local
                  <input
                    type="file"
                    accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm"
                    onChange={handleLocalAudioFile}
                    className="hidden"
                  />
                </label>
              </div>

              {recordError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{recordError}</span>
                </p>
              )}

              {recordedBlobUrl && recordedBlobInfo && (
                <div className="space-y-2.5 p-3 rounded-xl bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold text-amber-800 dark:text-amber-300">
                        Aperçu local non publié (non enregistré sur le serveur)
                      </p>
                      <p className="text-stone-600 dark:text-stone-400 truncate">
                        {recordedBlobInfo.fileName} · {formatBytes(recordedBlobInfo.size)}
                        {recordedBlobInfo.durationSeconds > 0
                          ? ` · ${formatDuration(recordedBlobInfo.durationSeconds)}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearRecording}
                      className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer shrink-0"
                    >
                      Supprimer
                    </button>
                  </div>

                  <audio controls src={recordedBlobUrl} className="w-full h-10" />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={recordedBlobUrl}
                      download={recordedBlobInfo.fileName}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Télécharger mon audio
                    </a>
                    <button
                      type="button"
                      onClick={() => setTab('link')}
                      className="text-[11px] font-medium text-iris-700 dark:text-iris-300 hover:underline cursor-pointer"
                    >
                      Étape suivante : coller le lien Google Drive →
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                <strong>Stockage honnête à 0 € :</strong> la demande micro ne s’active qu’au clic. Aucun audio n’est stocké en Base64 dans Firestore et aucun service payant (Blaze / R2) n’est activé. Enregistrez ou testez votre fichier ici, téléchargez-le, déposez-le dans Google Drive (partage « Tous les utilisateurs disposant du lien »), puis collez le lien dans l’onglet « Lien audio HTTPS / Drive » pour le publier aux apprenants.
              </p>
            </div>
          )}

          {tab === 'link' && (
            <div className="space-y-2.5">
              <input
                type="url"
                placeholder="https://drive.google.com/file/d/.../view ou lien direct .mp3/.m4a/.ogg HTTPS"
                value={audioUrl}
                onChange={(e) => setAudioUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
              />
              {audioUrl.trim() && (
                audioInfo.kind === 'invalid' ? (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Veuillez saisir une URL commençant par https://
                  </p>
                ) : (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Source détectée : {audioInfo.label}
                  </p>
                )
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[11px] text-stone-600 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={allowDownload}
                    onChange={(e) => setAllowDownload(e.target.checked)}
                  />
                  Autoriser le téléchargement par les apprenants
                </label>
                <button
                  type="button"
                  onClick={saveVoiceLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-iris-600 hover:bg-iris-500 rounded-lg cursor-pointer"
                >
                  {replaceIndex !== null ? <RefreshCw className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {replaceIndex !== null ? 'Remplacer l’audio' : 'Associer à la leçon'}
                </button>
              </div>
            </div>
          )}

          {tab === 'library' && (
            <div className="space-y-2">
              {audioLibrary.length === 0 ? (
                <p className="text-xs text-stone-500">
                  Aucun fichier audio dans la bibliothèque. Ajoutez-en un dans la section « Bibliothèque audio » ou via l’onglet « Lien audio HTTPS / Drive ».
                </p>
              ) : (
                <select
                  value=""
                  onChange={(e) => {
                    const found = audioLibrary.find((a) => a.id === e.target.value);
                    if (!found) return;
                    const item: AttachmentItem = {
                      title: found.title,
                      url: found.url,
                      kind: 'audio',
                      sourceType: found.storagePath ? 'uploaded' : 'external',
                      sizeBytes: found.sizeBytes,
                      mimeType: found.mimeType,
                      allowDownload: true,
                      role: 'teacher_voice',
                      voiceLanguage: voiceLang,
                      note: found.pedagogicalNote || undefined,
                    };
                    if (replaceIndex !== null && replaceIndex < voices.length) {
                      onChange(voices.map((v, i) => (i === replaceIndex ? item : v)));
                      setReplaceIndex(null);
                    } else {
                      onChange([...voices, item]);
                    }
                    notify?.('ok', `Audio « ${found.title} » associé à la leçon.`);
                  }}
                  className="w-full px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
                >
                  <option value="">Choisir un audio dans la bibliothèque…</option>
                  {audioLibrary.map((a) => (
                    <option key={a.id} value={a.id}>
                      [{a.level}] {a.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
