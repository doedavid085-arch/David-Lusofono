import React, { useEffect, useState } from 'react';
import { Trash2, Edit3, Plus, Film } from 'lucide-react';
import {
  DEFAULT_SERIES_SIZE,
  EXERCISE_TYPE_LABELS,
  type Exercise,
  type ExerciseType,
  type Lesson,
  type MediaAsset,
} from '../../types';
import { adminDeleteExercise, adminSaveExercise } from '../../lib/dataService';
import { isValidHttpsUrl } from '../../lib/videoUtils';
import { VideoInputField } from './VideoInputField';

interface AdminExercisesTabProps {
  adminUid: string;
  lessons: Lesson[];
  exercises: Exercise[];
  mediaAssets: MediaAsset[];
  hasDatabaseContent: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

export const AdminExercisesTab: React.FC<AdminExercisesTabProps> = ({
  adminUid,
  lessons,
  exercises,
  mediaAssets,
  hasDatabaseContent,
  onRefresh,
  notify,
}) => {
  const [exId, setExId] = useState<string | undefined>();
  const [lessonId, setLessonId] = useState('');
  const [type, setType] = useState<ExerciseType>('qcm');
  const [prompt, setPrompt] = useState('');
  const [gap, setGap] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoThumbnailUrl, setVideoThumbnailUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoExplanation, setVideoExplanation] = useState('');
  const [showVideoAfterAttempt, setShowVideoAfterAttempt] = useState(true);
  const [optionsText, setOptionsText] = useState('');
  const [correct, setCorrect] = useState('');
  const [acceptedText, setAcceptedText] = useState('');
  const [explanation, setExplanation] = useState('');
  const [points, setPoints] = useState(10);
  const [timeLimit, setTimeLimit] = useState(0);
  const [published, setPublished] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!lessonId && lessons.length > 0) setLessonId(lessons[0].id);
  }, [lessons, lessonId]);

  const targetLesson = lessons.find((l) => l.id === lessonId);
  const lessonExercises = exercises.filter((e) => e.lessonId === lessonId);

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
    setCorrect('');
    setAcceptedText('');
    setExplanation('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetLesson || !prompt.trim() || !correct.trim()) return;
    if (!hasDatabaseContent) {
      notify('err', 'Publiez d’abord le catalogue initial dans la base de données.');
      return;
    }
    if (!isValidHttpsUrl(audioUrl) || !isValidHttpsUrl(videoUrl) || !isValidHttpsUrl(videoThumbnailUrl)) {
      notify('err', 'Les liens audio, vidéo et miniature doivent commencer par https://.');
      return;
    }

    const options =
      type === 'qcm'
        ? optionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 6)
        : [];
    const acceptedAnswers = [
      correct.trim(),
      ...acceptedText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ].slice(0, 8);

    setBusy(true);
    try {
      await adminSaveExercise(adminUid, {
        id: exId,
        lessonId: targetLesson.id,
        courseId: targetLesson.courseId,
        level: targetLesson.level,
        variant: targetLesson.variant,
        type,
        order: exId
          ? exercises.find((x) => x.id === exId)?.order || 1
          : lessonExercises.length + 1,
        prompt,
        sentenceWithGap: gap,
        audioUrl,
        videoUrl,
        videoThumbnailUrl,
        videoTitle,
        videoExplanation,
        showVideoAfterAttempt,
        options,
        correctAnswer: correct,
        acceptedAnswers,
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
        className="lg:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3 h-fit"
      >
        <div>
          <h3 className="font-display text-xl font-semibold">
            {exId ? 'Modifier l’exercice' : 'Nouvel exercice'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Règle appliquée : séries de {DEFAULT_SERIES_SIZE} questions par leçon ({lessonExercises.length}/{DEFAULT_SERIES_SIZE} sur cette leçon).
          </p>
        </div>

        <select
          value={lessonId}
          onChange={(e) => setLessonId(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        >
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.level} · {l.title}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-3 gap-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ExerciseType)}
            className="col-span-1 px-2 py-2 text-xs bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            {Object.entries(EXERCISE_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={100}
            value={points}
            onChange={(e) => setPoints(Number(e.target.value))}
            title="Points"
            placeholder="Points"
            className="px-2 py-2 text-xs bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <input
            type="number"
            min={0}
            max={600}
            value={timeLimit}
            onChange={(e) => setTimeLimit(Number(e.target.value))}
            title="Temps indicatif (secondes)"
            placeholder="Sec"
            className="px-2 py-2 text-xs bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
        </div>

        <textarea
          rows={2}
          required
          placeholder="Consigne / question (ex. Choisissez entre SER et ESTAR)"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        />

        {type === 'dictation' && (
          <input
            type="url"
            placeholder="URL audio HTTPS pour la dictée (depuis la médiathèque)"
            value={audioUrl}
            onChange={(e) => setAudioUrl(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
        )}

        {type !== 'qcm' && (
          <input
            type="text"
            placeholder="Phrase support / verbe / indice"
            value={gap}
            onChange={(e) => setGap(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
        )}

        {type === 'qcm' && (
          <input
            type="text"
            placeholder="Choix séparés par des virgules"
            value={optionsText}
            onChange={(e) => setOptionsText(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
          />
        )}

        <input
          type="text"
          required
          placeholder="Bonne réponse officielle"
          value={correct}
          onChange={(e) => setCorrect(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <input
          type="text"
          placeholder="Variantes acceptées (virgules, optionnel)"
          value={acceptedText}
          onChange={(e) => setAcceptedText(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <textarea
          rows={2}
          placeholder="Correction écrite détaillée / explication de la règle"
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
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
          <div className="space-y-2 p-3 rounded-lg bg-slate-50 dark:bg-[#0F151E] border border-slate-200 dark:border-slate-800">
            <input
              type="text"
              placeholder="Titre court de la vidéo (ex. Règle SER vs ESTAR)"
              value={videoTitle}
              onChange={(e) => setVideoTitle(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-md"
            />
            <textarea
              rows={2}
              placeholder="Notes pédagogiques accompagnant la vidéo"
              value={videoExplanation}
              onChange={(e) => setVideoExplanation(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#131A24] border border-slate-300 dark:border-slate-700 rounded-md"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showVideoAfterAttempt}
                onChange={(e) => setShowVideoAfterAttempt(e.target.checked)}
              />
              Afficher la vidéo uniquement après la tentative (recommandé pour la correction)
            </label>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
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
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {exId ? 'Mettre à jour' : 'Ajouter'}
          </button>
          {exId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:underline cursor-pointer"
            >
              Annuler
            </button>
          )}
        </div>
      </form>

      <div className="lg:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl divide-y divide-slate-200 dark:divide-slate-800 h-fit">
        {lessonExercises.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Aucun exercice sur cette leçon pour le moment.
          </p>
        ) : (
          lessonExercises.map((ex, idx) => (
            <div key={ex.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">
                  {idx + 1}. {ex.prompt}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                  <span>{EXERCISE_TYPE_LABELS[ex.type]} · {ex.points} pts</span>
                  <span>· Réponse : {ex.correctAnswer}</span>
                  {ex.videoUrl && (
                    <span className="inline-flex items-center gap-1 text-[#1B4D89] dark:text-[#60A5FA] font-medium">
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
                    onClick={() => {
                      setExId(ex.id);
                      setLessonId(ex.lessonId);
                      setType(ex.type);
                      setPrompt(ex.prompt);
                      setGap(ex.sentenceWithGap);
                      setAudioUrl(ex.audioUrl || '');
                      setVideoUrl(ex.videoUrl || '');
                      setVideoThumbnailUrl(ex.videoThumbnailUrl || '');
                      setVideoTitle(ex.videoTitle || '');
                      setVideoExplanation(ex.videoExplanation || '');
                      setShowVideoAfterAttempt(ex.showVideoAfterAttempt !== false);
                      setOptionsText((ex.options || []).join(', '));
                      setCorrect(ex.correctAnswer);
                      setAcceptedText((ex.acceptedAnswers || []).filter((a) => a !== ex.correctAnswer).join(', '));
                      setExplanation(ex.explanation);
                      setPoints(ex.points);
                      setTimeLimit(ex.timeLimitSeconds || 0);
                      setPublished(ex.published);
                    }}
                    className="p-2 text-slate-500 hover:text-[#1B4D89] cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminDeleteExercise(ex.id);
                      await onRefresh();
                      notify('ok', 'Exercice supprimé.');
                    }}
                    className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
