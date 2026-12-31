import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Calendar, Edit3, Film, Users } from 'lucide-react';
import {
  CEFR_LEVELS,
  CHALLENGE_CATEGORY_LABELS,
  type CEFRLevelOrAll,
  type ChallengeAttempt,
  type ChallengeCategory,
  type ChallengeQuestion,
  type ContentVariant,
  type DailyChallenge,
  type MediaAsset,
} from '../../types';
import {
  adminDeleteDailyChallenge,
  adminLoadAllChallengeAttempts,
  adminSaveDailyChallenge,
} from '../../lib/communityData';
import { formatDateKey, formatShortDate } from '../../lib/videoUtils';
import { VideoInputField } from './VideoInputField';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminChallengesTabProps {
  adminUid: string;
  challenges: DailyChallenge[];
  mediaAssets: MediaAsset[];
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

const QUESTION_TYPE_LABELS: Record<ChallengeQuestion['type'], string> = {
  qcm: 'QCM',
  translation: 'Traduction',
  fill_blank: 'Texte à trous',
  comprehension: 'Compréhension',
  conjugation: 'Conjugaison',
  error_correction: 'Correction d’erreur',
};

export const AdminChallengesTab: React.FC<AdminChallengesTabProps> = ({
  adminUid,
  challenges,
  mediaAssets,
  onRefresh,
  notify,
}) => {
  const [editingId, setEditingId] = useState<string | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<DailyChallenge | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dateKey, setDateKey] = useState(formatDateKey());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState<CEFRLevelOrAll>('A1');
  const [variant, setVariant] = useState<ContentVariant>('BOTH');
  const [category, setCategory] = useState<ChallengeCategory>('mixte');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoThumbnailUrl, setVideoThumbnailUrl] = useState('');
  const [videoExplanation, setVideoExplanation] = useState('');
  const [published, setPublished] = useState(true);
  const [questions, setQuestions] = useState<ChallengeQuestion[]>([]);

  // Draft question
  const [qType, setQType] = useState<ChallengeQuestion['type']>('qcm');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptions, setQOptions] = useState('');
  const [qCorrect, setQCorrect] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qVideoUrl, setQVideoUrl] = useState('');
  const [qVideoExplanation, setQVideoExplanation] = useState('');

  const [attempts, setAttempts] = useState<ChallengeAttempt[]>([]);

  useEffect(() => {
    adminLoadAllChallengeAttempts().then(setAttempts).catch(() => {});
  }, [challenges.length]);

  const resetForm = () => {
    setEditingId(undefined);
    setDateKey(formatDateKey());
    setTitle('');
    setDescription('');
    setLevel('A1');
    setVariant('BOTH');
    setCategory('mixte');
    setVideoUrl('');
    setVideoThumbnailUrl('');
    setVideoExplanation('');
    setPublished(true);
    setQuestions([]);
    setQPrompt('');
    setQOptions('');
    setQCorrect('');
    setQExplanation('');
    setQVideoUrl('');
    setQVideoExplanation('');
  };

  const loadForEdit = (ch: DailyChallenge) => {
    setEditingId(ch.id);
    setDateKey(ch.dateKey);
    setTitle(ch.title);
    setDescription(ch.description || '');
    setLevel(ch.level);
    setVariant(ch.variant);
    setCategory(ch.category);
    setVideoUrl(ch.videoUrl || '');
    setVideoThumbnailUrl(ch.videoThumbnailUrl || '');
    setVideoExplanation(ch.videoExplanation || '');
    setPublished(ch.published);
    setQuestions(ch.questions || []);
  };

  const addQuestion = () => {
    if (!qPrompt.trim() || !qCorrect.trim()) {
      notify('err', 'Saisissez la question et la bonne réponse.');
      return;
    }
    if (questions.length >= 10) {
      notify('err', 'Un défi du jour comporte exactement 10 questions.');
      return;
    }
    setQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}-${prev.length}`,
        type: qType,
        prompt: qPrompt.trim(),
        options:
          qType === 'qcm'
            ? qOptions.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 6)
            : [],
        correctAnswer: qCorrect.trim(),
        explanation: qExplanation.trim(),
        videoUrl: qVideoUrl.trim(),
        videoExplanation: qVideoExplanation.trim(),
      },
    ]);
    setQPrompt('');
    setQOptions('');
    setQCorrect('');
    setQExplanation('');
    setQVideoUrl('');
    setQVideoExplanation('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('err', 'Veuillez renseigner un titre.');
      return;
    }
    if (published && questions.length !== 10) {
      notify(
        'err',
        `Un défi publié doit contenir exactement 10 questions (actuellement ${questions.length}/10). Décochez « Publier » pour enregistrer un brouillon.`,
      );
      return;
    }
    if (questions.length === 0) {
      notify('err', 'Ajoutez au moins 1 question (10 requises pour publier).');
      return;
    }

    try {
      await adminSaveDailyChallenge(adminUid, {
        id: editingId,
        dateKey,
        title,
        description,
        level,
        variant,
        category,
        videoUrl,
        videoThumbnailUrl,
        videoExplanation,
        questions,
        published,
      });
      await onRefresh();
      resetForm();
      notify(
        'ok',
        published
          ? `Défi du ${dateKey} publié pour tous les apprenants (10 questions).`
          : `Brouillon enregistré pour le ${dateKey}.`,
      );
    } catch {
      notify('err', 'Erreur lors de la sauvegarde du défi.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSave}
        className="lg:col-span-6 border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl p-6 space-y-4 h-fit"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-forest-600 dark:text-emerald-400" />
            <h3 className="font-display text-xl font-semibold">
              {editingId ? 'Modifier le défi' : 'Créer un défi quotidien'}
            </h3>
          </div>
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              questions.length === 10
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-terracotta-600 dark:text-terracotta-400'
            }`}
          >
            {questions.length}/10 questions
          </span>
        </div>

        <p className="text-xs text-stone-500 dark:text-stone-400">
          Accessible gratuitement à tous les apprenants inscrits. Exactement 10 questions requises pour publier.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            required
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            className="px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ChallengeCategory)}
            className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          >
            {Object.entries(CHALLENGE_CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <input
          type="text"
          required
          placeholder="Titre du défi (ex. SER ou ESTAR en 10 questions)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        />
        <textarea
          rows={2}
          placeholder="Présentation courte du défi (optionnel)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as CEFRLevelOrAll)}
            className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          >
            <option value="ALL">Tous niveaux</option>
            {CEFR_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <select
            value={variant}
            onChange={(e) => setVariant(e.target.value as ContentVariant)}
            className="px-2.5 py-2 text-sm bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          >
            <option value="BOTH">PT-PT &amp; PT-BR</option>
            <option value="PT-PT">PT-PT</option>
            <option value="PT-BR">PT-BR</option>
          </select>
        </div>

        {/* Overall challenge video */}
        <VideoInputField
          adminUid={adminUid}
          label="Vidéo associée à l’ensemble du défi (optionnel)"
          folder="defis"
          level={level}
          variant={variant}
          videoUrl={videoUrl}
          thumbnailUrl={videoThumbnailUrl}
          mediaAssets={mediaAssets}
          onChangeVideoUrl={setVideoUrl}
          onChangeThumbnailUrl={setVideoThumbnailUrl}
          onMediaCreated={onRefresh}
          notify={notify}
        />
        {videoUrl && (
          <input
            type="text"
            placeholder="Explication accompagnant la vidéo du défi (optionnel)"
            value={videoExplanation}
            onChange={(e) => setVideoExplanation(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-canvas-light dark:bg-canvas-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
        )}

        {/* Question builder */}
        <div className="p-4 rounded-lg bg-canvas-light dark:bg-canvas-dark border border-stone-200 dark:border-emerald-950/70 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold">
              Ajouter la question {Math.min(10, questions.length + 1)}/10
            </p>
            <div className="w-24 h-1.5 bg-stone-200 dark:bg-elevated-dark rounded-full overflow-hidden">
              <div
                className="h-full bg-forest-600 dark:bg-emerald-400"
                style={{ width: `${(questions.length / 10) * 100}%` }}
              />
            </div>
          </div>
          <select
            value={qType}
            onChange={(e) => setQType(e.target.value as ChallengeQuestion['type'])}
            className="w-full px-2.5 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-md"
          >
            {Object.entries(QUESTION_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Énoncé de la question"
            value={qPrompt}
            onChange={(e) => setQPrompt(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-md"
          />
          {qType === 'qcm' && (
            <input
              type="text"
              placeholder="Options (séparées par des virgules)"
              value={qOptions}
              onChange={(e) => setQOptions(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-md"
            />
          )}
          <input
            type="text"
            placeholder="Bonne réponse exacte"
            value={qCorrect}
            onChange={(e) => setQCorrect(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-md"
          />
          <textarea
            rows={2}
            placeholder="Correction détaillée / explication"
            value={qExplanation}
            onChange={(e) => setQExplanation(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-md"
          />
          <VideoInputField
            adminUid={adminUid}
            label="Vidéo de cette question (optionnel)"
            folder="defis"
            level={level}
            variant={variant}
            videoUrl={qVideoUrl}
            mediaAssets={mediaAssets}
            onChangeVideoUrl={setQVideoUrl}
            onMediaCreated={onRefresh}
            notify={notify}
            compact
          />
          {qVideoUrl && (
            <input
              type="text"
              placeholder="Note vidéo (optionnel)"
              value={qVideoExplanation}
              onChange={(e) => setQVideoExplanation(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-md"
            />
          )}
          <button
            type="button"
            disabled={questions.length >= 10}
            onClick={addQuestion}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-forest-700 dark:bg-forest-600 text-white rounded-md cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter la question
          </button>
        </div>

        {questions.length > 0 && (
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="flex items-center justify-between text-xs p-2 rounded-md border border-stone-200 dark:border-emerald-950/70"
              >
                <span className="truncate flex items-center gap-1.5">
                  <span className="font-mono text-stone-400">{idx + 1}.</span>
                  <span className="truncate">{q.prompt}</span>
                  {q.videoUrl && <Film className="w-3 h-3 text-forest-600 shrink-0" />}
                </span>
                <button
                  type="button"
                  onClick={() => setQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                  className="text-rose-600 cursor-pointer shrink-0 ml-2"
                >
                  Retirer
                </button>
              </div>
            ))}
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
          />
          Publier ce défi (10 questions requises · accessible à tous les apprenants)
        </label>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl transition-colors cursor-pointer"
          >
            {editingId ? 'Mettre à jour le défi' : 'Enregistrer le défi'}
          </button>
          {editingId && (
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

      <div className="lg:col-span-6 space-y-6">
        <div className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70">
          <div className="p-4 text-xs font-semibold text-stone-500">
            Défis programmés &amp; publiés ({challenges.length})
          </div>
          {challenges.length === 0 ? (
            <p className="p-6 text-sm text-stone-500">Aucun défi quotidien programmé.</p>
          ) : (
            challenges.map((ch) => {
              const count = attempts.filter((a) => a.challengeId === ch.id).length;
              return (
                <div key={ch.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate flex items-center gap-1.5">
                      {ch.title}
                      {ch.videoUrl && <Film className="w-3.5 h-3.5 text-forest-600 shrink-0" />}
                    </p>
                    <p className="text-xs text-stone-500 font-mono">
                      {ch.dateKey} · {ch.level} · {ch.questions.length} q. ·{' '}
                      {ch.published ? 'Publié' : 'Brouillon'} · {count} participation{count > 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Modifier"
                      onClick={() => loadForEdit(ch)}
                      className="p-2 text-stone-500 hover:text-forest-600 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Supprimer"
                      onClick={() => setDeleteTarget(ch)}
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

        {/* Participations table */}
        <div className="border border-stone-200 dark:border-emerald-950/70 dl-card bg-surface-light dark:bg-surface-dark rounded-2xl divide-y divide-stone-200 dark:divide-emerald-950/70">
          <div className="p-4 flex items-center gap-2 text-xs font-semibold text-stone-500">
            <Users className="w-3.5 h-3.5" />
            Participations récentes ({attempts.length})
          </div>
          {attempts.length === 0 ? (
            <p className="p-6 text-sm text-stone-500">
              Aucune participation enregistrée pour le moment.
            </p>
          ) : (
            attempts.slice(0, 20).map((att) => (
              <div key={att.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">
                    {att.challengeTitle || `Défi du ${att.dateKey}`}
                  </p>
                  <p className="text-stone-500 font-mono">
                    {att.dateKey} · Apprenant {att.userId.slice(0, 8)}… · {formatShortDate(att.createdAt)}
                  </p>
                </div>
                <span className="font-mono font-semibold text-forest-600 dark:text-emerald-400 tabular-nums shrink-0">
                  {att.correctCount}/{att.totalQuestions} ({att.scorePercent}%)
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer ce défi quotidien ?"
        description={
          deleteTarget
            ? `Le défi « ${deleteTarget.title} » (${deleteTarget.dateKey}) sera définitivement supprimé de Firestore.`
            : ''
        }
        busy={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await adminDeleteDailyChallenge(deleteTarget.id);
            await onRefresh();
            setDeleteTarget(null);
            notify('ok', 'Défi supprimé.');
          } catch {
            notify('err', 'Impossible de supprimer ce défi.');
          } finally {
            setDeleting(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
