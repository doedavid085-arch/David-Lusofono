import React, { useEffect, useState } from 'react';
import { Trash2, Edit3, Plus, Film, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  DEFAULT_SERIES_SIZE,
  type Exercise,
  type Lesson,
  type MediaAsset,
} from '../../types';
import { adminDeleteExercise, adminSaveExercise } from '../../lib/dataService';
import {
  encodeMatchingExercisePayload,
  encodeOrderingExercisePayload,
  formatMatchingCorrectDisplay,
  getLogicalExerciseHint,
  getLogicalExerciseType,
  LOGICAL_EXERCISE_TYPE_LABELS,
  parseMatchingPairs,
  parseOrderingSegments,
  type LogicalExerciseType,
} from '../../lib/exerciseFormats';
import { isValidHttpsUrl } from '../../lib/videoUtils';
import { VideoInputField } from './VideoInputField';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminExercisesTabProps {
  adminUid: string;
  lessons: Lesson[];
  exercises: Exercise[];
  mediaAssets: MediaAsset[];
  hasDatabaseContent: boolean;
  initialLessonId?: string | null;
  navigationNonce?: number;
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

export const AdminExercisesTab: React.FC<AdminExercisesTabProps> = ({
  adminUid,
  lessons,
  exercises,
  mediaAssets,
  hasDatabaseContent,
  initialLessonId,
  navigationNonce,
  onRefresh,
  notify,
}) => {
  const [exId, setExId] = useState<string | undefined>();
  const [lessonId, setLessonId] = useState('');
  const [type, setType] = useState<LogicalExerciseType>('qcm');
  const [prompt, setPrompt] = useState('');
  const [gap, setGap] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoThumbnailUrl, setVideoThumbnailUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoExplanation, setVideoExplanation] = useState('');
  const [showVideoAfterAttempt, setShowVideoAfterAttempt] = useState(true);
  const [optionsText, setOptionsText] = useState('');
  const [pairsText, setPairsText] = useState('');
  const [orderSegmentsText, setOrderSegmentsText] = useState('');
  const [correct, setCorrect] = useState('');
  const [acceptedText, setAcceptedText] = useState('');
  const [explanation, setExplanation] = useState('');
  const [points, setPoints] = useState(10);
  const [timeLimit, setTimeLimit] = useState(0);
  const [published, setPublished] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Exercise | null>(null);

  useEffect(() => {
    if (initialLessonId && lessons.some((l) => l.id === initialLessonId)) {
      setLessonId(initialLessonId);
    } else if (!lessonId && lessons.length > 0) {
      setLessonId(lessons[0].id);
    }
  }, [lessons, lessonId, initialLessonId, navigationNonce]);

  const targetLesson = lessons.find((l) => l.id === lessonId);
  const lessonExercises = exercises
    .filter((e) => e.lessonId === lessonId)
    .sort((a, b) => a.order - b.order);
  const publishedCount = lessonExercises.filter((e) => e.published).length;

  const resetForm = () => {
    setExId(undefined);
    setPrompt('');
    setGap('');
    setAudioUrl('');
    setVideoUrl('');
    setVideoThumbnailUrl('');
    setVideoTitle('');
    setVideoExplanation('');
    setShowVideoAfterAttempt(true);
    setOptionsText('');
    setPairsText('');
    setOrderSegmentsText('');
    setCorrect('');
    setAcceptedText('');
    setExplanation('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetLesson || !prompt.trim()) return;
    if (!hasDatabaseContent) {
      notify('err', 'Publiez d’abord le catalogue initial dans la base de données.');
      return;
    }
    if (!isValidHttpsUrl(audioUrl) || !isValidHttpsUrl(videoUrl) || !isValidHttpsUrl(videoThumbnailUrl)) {
      notify('err', 'Les liens audio, vidéo et miniature doivent commencer par https://.');
      return;
    }
    if (!exId && lessonExercises.length >= DEFAULT_SERIES_SIZE) {
      notify(
        'err',
        `Cette leçon contient déjà ${DEFAULT_SERIES_SIZE} questions (limite d’une série). Supprimez ou modifiez une question existante.`,
      );
      return;
    }

    let saveType: Exercise['type'] = 'qcm';
    let saveGap = gap;
    let saveOptions: string[] = [];
    let saveCorrect = correct.trim();
    let saveAccepted: string[] = [];

    if (type === 'matching') {
      const pairs = pairsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [left = '', right = ''] = line.split('|').map((s) => s.trim());
          return { left, right };
        })
        .filter((p) => p.left && p.right)
        .slice(0, 6);

      if (pairs.length < 2) {
        notify('err', 'Ajoutez au moins 2 paires au format « Terme PT | Traduction FR » (une par ligne).');
        return;
      }
      const encoded = encodeMatchingExercisePayload(pairs, gap);
      if (encoded.correctAnswer.length >= 400) {
        notify('err', 'Les paires sont trop longues au total (max 400 caractères). Raccourcissez les libellés.');
        return;
      }
      saveType = encoded.type;
      saveGap = encoded.sentenceWithGap;
      saveOptions = encoded.options;
      saveCorrect = encoded.correctAnswer;
      saveAccepted = [encoded.correctAnswer];
    } else if (type === 'ordering') {
      const segments = orderSegmentsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);

      if (segments.length < 2) {
        notify('err', 'Ajoutez entre 2 et 6 segments/mots dans l’ordre correct (un par ligne).');
        return;
      }
      const encoded = encodeOrderingExercisePayload(segments, gap);
      saveType = encoded.type;
      saveGap = encoded.sentenceWithGap;
      saveOptions = encoded.options;
      saveCorrect = encoded.correctAnswer;
      saveAccepted = [
        encoded.correctAnswer,
        ...acceptedText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ].slice(0, 8);
    } else {
      if (!saveCorrect) {
        notify('err', 'Saisissez la bonne réponse officielle.');
        return;
      }
      saveType = type;
      saveOptions =
        type === 'qcm'
          ? optionsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 6)
          : [];
      if (type === 'qcm') {
        if (saveOptions.length < 2) {
          notify('err', 'Ajoutez au moins 2 choix séparés par des virgules pour un QCM.');
          return;
        }
        const norm = (v: string) => v.trim().toLowerCase();
        if (!saveOptions.some((opt) => norm(opt) === norm(saveCorrect))) {
          notify('err', 'La bonne réponse doit correspondre exactement à l’un des choix du QCM.');
          return;
        }
      }
      saveAccepted = [
        saveCorrect,
        ...acceptedText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ].slice(0, 8);
    }

    setBusy(true);
    try {
      await adminSaveExercise(adminUid, {
        id: exId,
        lessonId: targetLesson.id,
        courseId: targetLesson.courseId,
        level: targetLesson.level,
        variant: targetLesson.variant,
        type: saveType,
        order: exId
          ? exercises.find((x) => x.id === exId)?.order || 1
          : lessonExercises.length + 1,
        prompt,
        sentenceWithGap: saveGap,
        audioUrl,
        videoUrl,
        videoThumbnailUrl,
        videoTitle,
        videoExplanation,
        showVideoAfterAttempt,
        options: saveOptions,
        correctAnswer: saveCorrect,
        acceptedAnswers: saveAccepted,
        explanation,
        points: Number(points) || 10,
        timeLimitSeconds: Number(timeLimit) || 0,
        published,
      });
      await onRefresh();
      resetForm();
      notify('ok', exId ? 'Exercice mis à jour.' : 'Exercice ajouté avec sa correction.');
    } catch {
      notify('err', 'Impossible d’enregistrer l’exercice.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-6 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-3 h-fit"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-xl font-semibold">
              {exId ? 'Modifier l’exercice' : 'Nouvel exercice'}
            </h3>
            <span
              className={`font-mono text-xs font-semibold px-2.5 py-0.5 rounded-md ${
                publishedCount === DEFAULT_SERIES_SIZE
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
              }`}
            >
              {publishedCount}/{DEFAULT_SERIES_SIZE} publiées
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Règle pédagogique : <strong>{DEFAULT_SERIES_SIZE} questions</strong> par série publiée. La correction et la note sur 10 ne s’affichent qu’après la validation finale.
          </p>
          {publishedCount > 0 && publishedCount < DEFAULT_SERIES_SIZE && (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              Ajoutez encore {DEFAULT_SERIES_SIZE - publishedCount} question(s) publiée(s) pour atteindre la série complète de {DEFAULT_SERIES_SIZE}.
            </p>
          )}
          {publishedCount === DEFAULT_SERIES_SIZE && (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Série complète de {DEFAULT_SERIES_SIZE} questions prête pour les apprenants.
            </p>
          )}
        </div>

        <select
          value={lessonId}
          onChange={(e) => setLessonId(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        >
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.level} · {l.title} ({exercises.filter((x) => x.lessonId === l.id).length}/{DEFAULT_SERIES_SIZE})
            </option>
          ))}
        </select>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as LogicalExerciseType)}
            className="col-span-1 px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          >
            {(Object.entries(LOGICAL_EXERCISE_TYPE_LABELS) as [LogicalExerciseType, string][]).map(
              ([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ),
            )}
          </select>
          <input
            type="number"
            min={1}
            max={100}
            value={points}
            onChange={(e) => setPoints(Number(e.target.value))}
            title="Points"
            placeholder="Points"
            className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <input
            type="number"
            min={0}
            max={600}
            value={timeLimit}
            onChange={(e) => setTimeLimit(Number(e.target.value))}
            title="Temps indicatif (secondes)"
            placeholder="Sec"
            className="px-2 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
        </div>

        <textarea
          rows={2}
          required
          placeholder={
            type === 'matching'
              ? 'Consigne (ex. Associez chaque salutation portugaise à sa traduction)'
              : type === 'ordering'
                ? 'Consigne (ex. Remettez les mots dans le bon ordre pour former la phrase)'
                : 'Consigne / question (ex. Choisissez entre SER et ESTAR)'
          }
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        />

        {type === 'dictation' && (
          <input
            type="url"
            placeholder="URL audio HTTPS pour la dictée (depuis la médiathèque)"
            value={audioUrl}
            onChange={(e) => setAudioUrl(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
        )}

        {type !== 'qcm' && (
          <input
            type="text"
            placeholder={
              type === 'matching' || type === 'ordering'
                ? 'Indice court (optionnel)'
                : 'Phrase support / verbe / indice'
            }
            value={gap}
            onChange={(e) => setGap(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
        )}

        {type === 'matching' && (
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-stone-600 dark:text-stone-300">
              Paires à associer (2 à 6 lignes · format : <code>Terme PT | Traduction FR</code>)
            </label>
            <textarea
              rows={4}
              required
              placeholder={'Bom dia | Bonjour\nObrigado | Merci\nAdeus | Au revoir\nDesculpe | Excusez-moi'}
              value={pairsText}
              onChange={(e) => setPairsText(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
          </div>
        )}

        {type === 'ordering' && (
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-stone-600 dark:text-stone-300">
              Segments / mots dans l’ordre CORRECT (2 à 6 lignes — mélangés automatiquement pour l’apprenant)
            </label>
            <textarea
              rows={4}
              required
              placeholder={'Eu\ngosto\nmuito\nde\nLisboa.'}
              value={orderSegmentsText}
              onChange={(e) => setOrderSegmentsText(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            />
          </div>
        )}

        {type === 'qcm' && (
          <input
            type="text"
            placeholder="Choix séparés par des virgules"
            value={optionsText}
            onChange={(e) => setOptionsText(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
        )}

        {type !== 'matching' && type !== 'ordering' && (
          <input
            type="text"
            required
            placeholder="Bonne réponse officielle"
            value={correct}
            onChange={(e) => setCorrect(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
        )}

        {type !== 'matching' && (
          <input
            type="text"
            placeholder="Variantes acceptées (virgules, optionnel)"
            value={acceptedText}
            onChange={(e) => setAcceptedText(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
        )}

        <textarea
          rows={2}
          placeholder="Correction écrite détaillée / explication de la règle"
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        />

        {/* Explanatory Video attached to the exercise */}
        <VideoInputField
          adminUid={adminUid}
          label="Vidéo explicative / correction vidéo"
          folder="exercices"
          level={targetLesson?.level || 'ALL'}
          variant={targetLesson?.variant || 'BOTH'}
          linkedCourseId={targetLesson?.courseId}
          linkedLessonId={targetLesson?.id}
          linkedExerciseId={exId}
          videoUrl={videoUrl}
          thumbnailUrl={videoThumbnailUrl}
          mediaAssets={mediaAssets}
          onChangeVideoUrl={setVideoUrl}
          onChangeThumbnailUrl={setVideoThumbnailUrl}
          onMediaCreated={onRefresh}
          notify={notify}
        />

        {videoUrl && (
          <div className="space-y-2 p-3 rounded-lg bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70">
            <input
              type="text"
              placeholder="Titre court de la vidéo (ex. Règle SER vs ESTAR)"
              value={videoTitle}
              onChange={(e) => setVideoTitle(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-md"
            />
            <textarea
              rows={2}
              placeholder="Notes pédagogiques accompagnant la vidéo"
              value={videoExplanation}
              onChange={(e) => setVideoExplanation(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-md"
            />
            <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
              <input
                type="checkbox"
                checked={showVideoAfterAttempt}
                onChange={(e) => setShowVideoAfterAttempt(e.target.checked)}
              />
              Afficher la vidéo uniquement après la tentative (recommandé pour la correction)
            </label>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
          />
          Publier immédiatement
        </label>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {exId ? 'Mettre à jour' : 'Ajouter'}
          </button>
          {exId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-stone-500 hover:underline cursor-pointer"
            >
              Annuler
            </button>
          )}
        </div>
      </form>

      <div className="lg:col-span-6 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70 h-fit">
        {lessonExercises.length === 0 ? (
          <p className="p-8 text-center text-sm text-stone-500">
            Aucun exercice sur cette leçon pour le moment.
          </p>
        ) : (
          lessonExercises.map((ex, idx) => {
            const logicalType = getLogicalExerciseType(ex);
            const displayCorrect =
              logicalType === 'matching' ? formatMatchingCorrectDisplay(ex) : ex.correctAnswer;
            return (
              <div key={ex.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {idx + 1}. {ex.prompt}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-2">
                    <span>
                      {LOGICAL_EXERCISE_TYPE_LABELS[logicalType]} · {ex.points} pts ·{' '}
                      {ex.published ? 'Publiée' : 'Brouillon'}
                    </span>
                    <span className="truncate max-w-full">· Réponse : {displayCorrect}</span>
                    {ex.videoUrl && (
                      <span className="inline-flex items-center gap-1 text-forest-600 dark:text-emerald-400 font-medium">
                        <Film className="w-3 h-3" />
                        Vidéo {ex.showVideoAfterAttempt !== false ? '(après tentative)' : '(visible)'}
                      </span>
                    )}
                  </p>
                </div>
                {hasDatabaseContent && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title={ex.published ? 'Mettre en brouillon' : 'Publier'}
                      onClick={async () => {
                        await adminSaveExercise(adminUid, {
                          ...ex,
                          id: ex.id,
                          published: !ex.published,
                        });
                        await onRefresh();
                        notify('ok', !ex.published ? 'Exercice publié.' : 'Exercice passé en brouillon.');
                      }}
                      className="p-2 text-stone-500 hover:text-forest-600 cursor-pointer"
                    >
                      {ex.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      title="Modifier"
                      onClick={() => {
                        const lType = getLogicalExerciseType(ex);
                        setExId(ex.id);
                        setLessonId(ex.lessonId);
                        setType(lType);
                        setPrompt(ex.prompt);
                        setGap(getLogicalExerciseHint(ex));
                        setAudioUrl(ex.audioUrl || '');
                        setVideoUrl(ex.videoUrl || '');
                        setVideoThumbnailUrl(ex.videoThumbnailUrl || '');
                        setVideoTitle(ex.videoTitle || '');
                        setVideoExplanation(ex.videoExplanation || '');
                        setShowVideoAfterAttempt(ex.showVideoAfterAttempt !== false);
                        if (lType === 'matching') {
                          setPairsText(
                            parseMatchingPairs(ex)
                              .map((p) => `${p.left} | ${p.right}`)
                              .join('\n'),
                          );
                          setOptionsText('');
                          setOrderSegmentsText('');
                          setCorrect('');
                          setAcceptedText('');
                        } else if (lType === 'ordering') {
                          setOrderSegmentsText(parseOrderingSegments(ex).join('\n'));
                          setPairsText('');
                          setOptionsText('');
                          setCorrect('');
                          setAcceptedText(
                            (ex.acceptedAnswers || [])
                              .filter((a) => a !== ex.correctAnswer)
                              .join(', '),
                          );
                        } else {
                          setOptionsText((ex.options || []).join(', '));
                          setPairsText('');
                          setOrderSegmentsText('');
                          setCorrect(ex.correctAnswer);
                          setAcceptedText(
                            (ex.acceptedAnswers || [])
                              .filter((a) => a !== ex.correctAnswer)
                              .join(', '),
                          );
                        }
                        setExplanation(ex.explanation);
                        setPoints(ex.points);
                        setTimeLimit(ex.timeLimitSeconds || 0);
                        setPublished(ex.published);
                      }}
                      className="p-2 text-stone-500 hover:text-forest-600 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Supprimer"
                      onClick={() => setDeleteTarget(ex)}
                      className="p-2 text-stone-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer cet exercice ?"
        description={
          deleteTarget
            ? `La question « ${deleteTarget.prompt.slice(0, 80)} » sera définitivement supprimée de Firestore.`
            : ''
        }
        busy={busy}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await adminDeleteExercise(deleteTarget.id);
            if (exId === deleteTarget.id) resetForm();
            await onRefresh();
            setDeleteTarget(null);
            notify('ok', 'Exercice supprimé.');
          } catch {
            notify('err', 'Impossible de supprimer cet exercice.');
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
