import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Info,
  Mic,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { SPEAKING_PROMPTS } from '../data/practiceCatalog';
import type { PracticeVariant } from '../types/practice';
import {
  getPronunciationState,
  stopAllPronunciation,
  subscribePronunciation,
  togglePronunciation,
  type PronunciationState,
} from '../lib/pronunciation';

interface SpeakingStudioPanelProps {
  variant: PracticeVariant;
  completedIds: string[];
  onMarkCompleted: (id: string) => void;
}

export const SpeakingStudioPanel: React.FC<SpeakingStudioPanelProps> = ({
  variant,
  completedIds,
  onMarkCompleted,
}) => {
  const [selectedId, setSelectedId] = useState(SPEAKING_PROMPTS[0].id);
  const [recording, setRecording] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [audioState, setAudioState] = useState<PronunciationState>(() => getPronunciationState());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const activePrompt = SPEAKING_PROMPTS.find((p) => p.id === selectedId) || SPEAKING_PROMPTS[0];
  const currentUrl = audioUrls[activePrompt.id];

  useEffect(() => {
    const unsub = subscribePronunciation(() => setAudioState(getPronunciationState()));
    return () => {
      unsub();
      stopAllPronunciation();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      Object.values(audioUrls).forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopRecording = () => {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setRecordError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordError('Votre navigateur ne prend pas en charge l’enregistrement audio local (MediaRecorder).');
      return;
    }
    try {
      stopAllPronunciation();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrls((prev) => {
          if (prev[activePrompt.id]) {
            try {
              URL.revokeObjectURL(prev[activePrompt.id]);
            } catch {
              // ignore
            }
          }
          return { ...prev, [activePrompt.id]: url };
        });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      };

      recorder.start();
      setRecording(true);
    } catch {
      setRecordError('Accès au microphone refusé ou indisponible. Vérifiez les permissions de votre navigateur.');
      setRecording(false);
    }
  };

  const clearRecording = (id: string) => {
    setAudioUrls((prev) => {
      const next = { ...prev };
      if (next[id]) {
        try {
          URL.revokeObjectURL(next[id]);
        } catch {
          // ignore
        }
        delete next[id];
      }
      return next;
    });
  };

  const modelText =
    variant === 'PT-BR' && activePrompt.targetTextPtBr
      ? activePrompt.targetTextPtBr
      : activePrompt.targetTextPt;

  const isPlayingModel = audioState.activeId === `sp-model-${activePrompt.id}` && audioState.status === 'playing';

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 text-xs text-amber-900 dark:text-amber-100 flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          <strong>Information transparente :</strong> l’enregistrement vocal fonctionne <strong>gratuitement en local</strong> dans votre navigateur (aucun fichier envoyé sur un serveur). L’analyse phonétique automatique notée nécessiterait un moteur vocal externe payant : nous ne simulons pas de faux score de prononciation. Réécoutez-vous et comparez avec le modèle audio ({variant}).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {SPEAKING_PROMPTS.map((prompt) => {
          const active = prompt.id === activePrompt.id;
          const done = completedIds.includes(prompt.id);
          return (
            <button
              key={prompt.id}
              type="button"
              onClick={() => {
                if (recording) stopRecording();
                setSelectedId(prompt.id);
                setRecordError(null);
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'border-terracotta-500 bg-terracotta-50 dark:bg-terracotta-950/30'
                  : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark hover:bg-forest-50/50 dark:hover:bg-elevated-dark'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono text-[10px] font-semibold text-iris-700 dark:text-iris-300">
                  {prompt.level}
                </span>
                {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
              </div>
              <p className="text-xs font-semibold text-stone-900 dark:text-stone-50 line-clamp-2">
                {prompt.title}
              </p>
            </button>
          );
        })}
      </div>

      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-5">
        <div>
          <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
            Atelier oral · Durée conseillée : ~{activePrompt.durationSecHint} s
          </p>
          <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
            {activePrompt.title}
          </h3>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            {activePrompt.instructionsFr}
          </p>
        </div>

        <div className="rounded-xl border border-forest-200 dark:border-emerald-900/60 bg-forest-50/60 dark:bg-emerald-950/25 p-4 space-y-2">
          <p className="text-xs font-semibold text-forest-800 dark:text-emerald-200">
            Modèle à écouter puis répéter ({variant})
          </p>
          <p className="text-base sm:text-lg font-medium text-stone-900 dark:text-stone-50 leading-relaxed">
            {modelText}
            <button
              type="button"
              aria-label={isPlayingModel ? 'Arrêter le modèle' : 'Écouter le modèle'}
              onClick={() => {
                void togglePronunciation({
                  id: `sp-model-${activePrompt.id}`,
                  text: modelText,
                  variant,
                });
              }}
              className={`inline-flex items-center justify-center ml-2 w-8 h-8 rounded-full border align-middle cursor-pointer ${
                isPlayingModel
                  ? 'bg-terracotta-500 border-terracotta-500 text-white'
                  : 'bg-surface-light dark:bg-surface-dark border-forest-300 dark:border-emerald-800 text-forest-700 dark:text-emerald-300'
              }`}
            >
              {isPlayingModel ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </p>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            Traduction : {activePrompt.translationFr}
          </p>
        </div>

        <ul className="space-y-1.5 text-xs text-stone-700 dark:text-stone-300 list-disc pl-5">
          {activePrompt.phoneticTipsFr.map((tip, idx) => (
            <li key={idx}>{tip}</li>
          ))}
        </ul>

        <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {!recording ? (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                S’enregistrer au micro
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Arrêter l’enregistrement
              </button>
            )}

            <button
              type="button"
              onClick={() => onMarkCompleted(activePrompt.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-xl border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {completedIds.includes(activePrompt.id) ? 'Activité validée' : 'Marquer comme pratiqué'}
            </button>
          </div>

          {recordError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{recordError}</p>
          )}

          {currentUrl && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <audio controls src={currentUrl} className="h-9 max-w-full" />
              <button
                type="button"
                onClick={() => clearRecording(activePrompt.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-emerald-900/70 text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Supprimer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
