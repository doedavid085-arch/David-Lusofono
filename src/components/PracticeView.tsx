import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Gamepad2,
  Headphones,
  Languages,
  MessageSquare,
  Mic,
  PenTool,
  Repeat,
  Square,
  TrendingUp,
  Volume2,
  Zap,
} from 'lucide-react';
import { CEFR_LEVELS, type CEFRLevel, type Lesson } from '../types';
import type {
  PracticeProgressStore,
  PracticeQuestion,
  PracticeSkillKey,
  PracticeVariant,
  PracticeWorkshopId,
} from '../types/practice';
import {
  buildTenQuestionSeries,
  LISTENING_DIALOGUES,
  PRACTICE_WORKSHOP_LABELS,
  READING_TEXTS,
  VOCAB_THEMES,
} from '../data/practiceCatalog';
import { mergeVerbCatalog } from '../lib/conjugationService';
import { getCustomPracticeActivities } from '../lib/practiceService';
import {
  computeSkillMastery,
  getPracticeRecommendations,
  loadPracticeProgress,
  markSituationCompleted,
  markSpeakingCompleted,
  markWritingCompleted,
  recordPracticeAttempt,
} from '../lib/practiceProgress';
import { ConjugationQuizPanel } from './ConjugationQuizPanel';
import { PracticeQuizRunner } from './PracticeQuizRunner';
import { SpeakingStudioPanel } from './SpeakingStudioPanel';
import { WritingStudioPanel } from './WritingStudioPanel';
import { RealSituationsPanel } from './RealSituationsPanel';
import {
  getPronunciationState,
  stopAllPronunciation,
  subscribePronunciation,
  togglePronunciation,
  type PronunciationState,
} from '../lib/pronunciation';

type PracticeTabId =
  | PracticeWorkshopId
  | 'situations'
  | 'simulator'
  | 'mastery';

interface PracticeViewProps {
  lessons: Lesson[];
  userUid?: string | null;
  defaultVariant?: PracticeVariant;
  isAdmin?: boolean;
  onOpenConjugationVerb?: (verbId: string) => void;
}

const QUIZ_WORKSHOP_SKILL: Record<
  Exclude<PracticeWorkshopId, 'conjugation' | 'writing' | 'speaking'>,
  PracticeSkillKey
> = {
  grammar: 'grammar',
  vocabulary: 'vocabulary',
  listening: 'listening',
  reading: 'reading',
  translation: 'translation',
  games: 'vocabulary',
};

export const PracticeView: React.FC<PracticeViewProps> = ({
  lessons,
  userUid,
  defaultVariant = 'PT-PT',
  isAdmin = false,
  onOpenConjugationVerb,
}) => {
  const [activeTab, setActiveTab] = useState<PracticeTabId>('grammar');
  const [variant, setVariant] = useState<PracticeVariant>(defaultVariant);
  const [levelFilter, setLevelFilter] = useState<CEFRLevel | 'ALL'>('ALL');
  const [seriesSeed, setSeriesSeed] = useState(0);
  const [progressStore, setProgressStore] = useState<PracticeProgressStore>(() =>
    loadPracticeProgress(userUid),
  );
  const [audioState, setAudioState] = useState<PronunciationState>(() => getPronunciationState());

  useEffect(() => {
    setProgressStore(loadPracticeProgress(userUid));
  }, [userUid]);

  useEffect(() => {
    const unsub = subscribePronunciation(() => setAudioState(getPronunciationState()));
    return () => {
      unsub();
      stopAllPronunciation();
    };
  }, []);

  const verbs = useMemo(() => mergeVerbCatalog(lessons, isAdmin), [lessons, isAdmin]);
  const customActivities = useMemo(
    () => getCustomPracticeActivities(lessons, false),
    [lessons],
  );

  const customQuestionsFor = (workshop: PracticeWorkshopId): PracticeQuestion[] =>
    customActivities
      .filter(
        (a) =>
          a.workshop === workshop &&
          a.kind === 'quiz_question' &&
          a.correctAnswer &&
          a.correctAnswer.trim().length > 0,
      )
      .map((a) => ({
        id: `cust-${a.id}`,
        workshop: a.workshop,
        skill:
          workshop === 'conjugation' || workshop === 'games'
            ? 'vocabulary'
            : (workshop as PracticeSkillKey),
        kind: 'mcq',
        level: a.level,
        promptFr: a.promptFr,
        promptPt: a.promptPt,
        promptPtBr: a.promptPtBr,
        audioTextPt: a.promptPt,
        audioTextPtBr: a.promptPtBr,
        options: a.options && a.options.length >= 2 ? a.options : undefined,
        correctAnswer: a.correctAnswer || '',
        explanationFr: a.explanationFr,
      }));

  const activeQuizSeries = useMemo(() => {
    if (
      activeTab !== 'grammar' &&
      activeTab !== 'vocabulary' &&
      activeTab !== 'listening' &&
      activeTab !== 'reading' &&
      activeTab !== 'translation' &&
      activeTab !== 'games'
    ) {
      return [];
    }
    // seriesSeed intentionally forces fresh shuffle
    void seriesSeed;
    return buildTenQuestionSeries(activeTab, levelFilter, customQuestionsFor(activeTab));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, levelFilter, seriesSeed, customActivities]);

  const skillMastery = useMemo(() => computeSkillMastery(progressStore), [progressStore]);
  const recommendations = useMemo(
    () => getPracticeRecommendations(progressStore),
    [progressStore],
  );

  const afterAudioBtn = (id: string, textPt: string, textPtBr?: string) => {
    const text = variant === 'PT-BR' && textPtBr ? textPtBr : textPt;
    const active = audioState.activeId === id && audioState.status === 'playing';
    return (
      <button
        type="button"
        aria-label={active ? 'Arrêter la lecture' : `Écouter (${variant})`}
        onClick={() => void togglePronunciation({ id, text, variant })}
        className={`inline-flex items-center justify-center ml-1.5 w-6 h-6 rounded-full border align-middle cursor-pointer shrink-0 ${
          active
            ? 'bg-terracotta-500 border-terracotta-500 text-white'
            : 'border-stone-200 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-forest-700 dark:text-emerald-300'
        }`}
      >
        {active ? <Square className="w-2.5 h-2.5 fill-current" /> : <Volume2 className="w-3 h-3" />}
      </button>
    );
  };

  const tabs: {
    id: PracticeTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'conjugation', label: 'Conjugaison', icon: Languages },
    { id: 'grammar', label: 'Grammaire', icon: Zap },
    { id: 'vocabulary', label: 'Vocabulaire', icon: BookOpen },
    { id: 'listening', label: 'Écoute', icon: Headphones },
    { id: 'reading', label: 'Lecture', icon: Compass },
    { id: 'writing', label: 'Écriture', icon: PenTool },
    { id: 'speaking', label: 'Oral', icon: Mic },
    { id: 'translation', label: 'Traduction', icon: Repeat },
    { id: 'games', label: 'Jeux', icon: Gamepad2 },
    { id: 'situations', label: '15 Situations', icon: Compass },
    { id: 'simulator', label: 'Dialogue réel', icon: MessageSquare },
    { id: 'mastery', label: 'Compétences', icon: TrendingUp },
  ];

  const isQuizTab =
    activeTab === 'grammar' ||
    activeTab === 'vocabulary' ||
    activeTab === 'listening' ||
    activeTab === 'reading' ||
    activeTab === 'translation' ||
    activeTab === 'games';

  return (
    <div className="space-y-6 dl-fade-up">
      {/* Header */}
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
              Espace d’entraînement actif · A1 à C2 · Séries de 10 questions
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50">
              Pratique &amp; situations réelles
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 max-w-2xl">
              9 ateliers complémentaires, 15 mises en situation de la vie quotidienne et professionnelle, simulateur de dialogue guidé et suivi par compétence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-stone-200 dark:border-emerald-900/70 p-0.5 bg-canvas-light dark:bg-canvas-dark">
              {(['PT-PT', 'PT-BR'] as PracticeVariant[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    stopAllPronunciation();
                    setVariant(v);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    variant === v
                      ? 'bg-forest-600 text-white'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>

            {isQuizTab && (
              <select
                aria-label="Filtrer par niveau CECRL"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as CEFRLevel | 'ALL')}
                className="px-3 py-2 text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
              >
                <option value="ALL">Tous niveaux (A1–C2)</option>
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    Priorité {lvl}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Navigation pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 pt-2 border-t border-stone-100 dark:border-emerald-950/60">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  stopAllPronunciation();
                  setActiveTab(t.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-terracotta-500 text-white font-semibold'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-forest-50 dark:hover:bg-elevated-dark border border-transparent hover:border-stone-200 dark:hover:border-emerald-900/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Atelier A — Conjugation (REUSED directly, zero duplication!) */}
      {activeTab === 'conjugation' && (
        <ConjugationQuizPanel
          verbs={verbs}
          variantMode={variant}
          onOpenVerb={onOpenConjugationVerb}
        />
      )}

      {/* Reading Support Texts above Quiz */}
      {activeTab === 'reading' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {READING_TEXTS.map((doc) => {
            const body = variant === 'PT-BR' && doc.textPtBr ? doc.textPtBr : doc.textPt;
            return (
              <div
                key={doc.id}
                className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between text-[10px] font-mono font-semibold text-iris-700 dark:text-iris-300">
                  <span>{doc.level} · {doc.genre}</span>
                  <span>{doc.register}</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
                  {doc.title}
                </h3>
                <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                  {body}
                  {afterAudioBtn(`rd-doc-${doc.id}`, doc.textPt, doc.textPtBr)}
                </p>
                <div className="pt-2 border-t border-stone-100 dark:border-emerald-950/60 space-y-1 text-[11px] text-stone-600 dark:text-stone-400">
                  <p><strong>Point grammatical :</strong> {doc.grammarFocusFr}</p>
                  <p><strong>Résumé conseillé :</strong> {doc.summaryPromptFr}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Listening Support Dialogues above Quiz */}
      {activeTab === 'listening' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {LISTENING_DIALOGUES.map((dlg) => (
            <div
              key={dlg.id}
              className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
                  {dlg.title}
                </h3>
                <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-iris-50 dark:bg-iris-950/40 text-iris-700 dark:text-iris-300">
                  {dlg.level}
                </span>
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400">{dlg.contextFr}</p>
              <div className="space-y-1.5 pt-1">
                {dlg.lines.map((line, i) => {
                  const text = variant === 'PT-BR' && line.ptBr ? line.ptBr : line.pt;
                  return (
                    <p key={i} className="text-xs text-stone-800 dark:text-stone-200 leading-relaxed">
                      <strong>{line.speaker} :</strong> {text}
                      {afterAudioBtn(`ls-dlg-${dlg.id}-${i}`, line.pt, line.ptBr)}
                    </p>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Vocabulary Theme Cards above Quiz */}
      {activeTab === 'vocabulary' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {VOCAB_THEMES.map((theme) => (
            <div
              key={theme.id}
              className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
                  {theme.title}
                </h3>
                <span className="font-mono text-[10px] font-semibold text-iris-700 dark:text-iris-300">
                  {theme.level}
                </span>
              </div>
              <div className="space-y-1.5">
                {theme.items.map((item, i) => {
                  const pt = variant === 'PT-BR' && item.ptBr ? item.ptBr : item.pt;
                  return (
                    <div
                      key={i}
                      className="flex flex-wrap items-baseline justify-between gap-2 text-xs border-b border-stone-100 dark:border-emerald-950/50 pb-1.5 last:border-none"
                    >
                      <span className="font-semibold text-forest-800 dark:text-emerald-200">
                        {pt}
                        {afterAudioBtn(`vc-th-${theme.id}-${i}`, item.pt, item.ptBr)}
                      </span>
                      <span className="text-stone-600 dark:text-stone-300">{item.fr}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reusable STRICTLY 10-question Runner */}
      {isQuizTab && (
        <PracticeQuizRunner
          title={PRACTICE_WORKSHOP_LABELS[activeTab].title}
          subtitle={PRACTICE_WORKSHOP_LABELS[activeTab].description}
          workshop={activeTab}
          skill={QUIZ_WORKSHOP_SKILL[activeTab]}
          levelLabel={levelFilter}
          questions={activeQuizSeries}
          variant={variant}
          enableTimerOption={activeTab === 'games'}
          onRestart={() => setSeriesSeed((s) => s + 1)}
          onComplete={({ score, total, missedPrompts, recommendationFr }) => {
            const next = recordPracticeAttempt(userUid, {
              workshop: activeTab,
              skill: QUIZ_WORKSHOP_SKILL[activeTab],
              level: levelFilter === 'ALL' ? 'B1' : levelFilter,
              title: PRACTICE_WORKSHOP_LABELS[activeTab].title,
              score,
              total,
              missedPrompts,
              recommendationFr,
            });
            setProgressStore(next);
          }}
        />
      )}

      {/* Writing Atelier */}
      {activeTab === 'writing' && (
        <WritingStudioPanel
          variant={variant}
          completedIds={progressStore.completedWritingIds}
          onMarkCompleted={(id) => setProgressStore(markWritingCompleted(userUid, id))}
        />
      )}

      {/* Speaking Atelier */}
      {activeTab === 'speaking' && (
        <SpeakingStudioPanel
          variant={variant}
          completedIds={progressStore.completedSpeakingIds}
          onMarkCompleted={(id) => setProgressStore(markSpeakingCompleted(userUid, id))}
        />
      )}

      {/* 15 Real-world Situations */}
      {activeTab === 'situations' && (
        <RealSituationsPanel
          mode="situations"
          variant={variant}
          completedSituationIds={progressStore.completedSituations}
          onCompleteSituation={(id) => setProgressStore(markSituationCompleted(userUid, id))}
        />
      )}

      {/* Interactive Conversation Simulator */}
      {activeTab === 'simulator' && (
        <RealSituationsPanel
          mode="simulator"
          variant={variant}
          completedSituationIds={progressStore.completedSituations}
          onCompleteSituation={(id) => setProgressStore(markSituationCompleted(userUid, id))}
        />
      )}

      {/* Competency Mastery Dashboard */}
      {activeTab === 'mastery' && (
        <div className="space-y-5">
          <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                  Progression par compétence
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Suivi enregistré localement pour votre session · {progressStore.attempts.length} série(s) de 10 terminée(s) · {progressStore.completedSituations.length}/15 situations pratiquées
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {skillMastery.map((m) => (
                <div
                  key={m.skill}
                  className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/40 p-4 space-y-2"
                >
                  <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">
                    {m.label}
                  </p>
                  <p className="font-display text-2xl font-semibold text-forest-800 dark:text-emerald-200">
                    {m.averagePercent !== null ? `${m.averagePercent}%` : m.attemptsCount > 0 ? `${m.attemptsCount} faite(s)` : '—'}
                  </p>
                  <div className="w-full h-1.5 rounded-full bg-stone-200 dark:bg-emerald-950 overflow-hidden">
                    <div
                      className="h-full bg-forest-600 dark:bg-emerald-500 rounded-full"
                      style={{
                        width: `${m.averagePercent !== null ? m.averagePercent : m.attemptsCount > 0 ? 50 : 0}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    {m.attemptsCount === 0
                      ? 'Pas encore pratiqué'
                      : m.bestPercent !== null
                        ? `${m.attemptsCount} série(s) · Meilleur : ${m.bestPercent}%`
                        : `${m.attemptsCount} activité(s) validée(s)`}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-forest-200 dark:border-emerald-900/60 bg-forest-50/70 dark:bg-emerald-950/30 p-4 space-y-1.5">
              <p className="text-xs font-semibold text-forest-900 dark:text-emerald-100">
                Recommandations personnalisées
              </p>
              <ul className="text-xs text-forest-800 dark:text-emerald-200 list-disc pl-5 space-y-1">
                {recommendations.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
