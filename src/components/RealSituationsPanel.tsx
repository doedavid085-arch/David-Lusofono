import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Info,
  MessageSquare,
  RotateCcw,
  Send,
  Square,
  Volume2,
} from 'lucide-react';
import { CONVERSATION_SCENARIOS, REAL_SITUATIONS } from '../data/situationsCatalog';
import {
  evaluateLearnerPortugueseResponse,
  type ConversationEvaluation,
} from '../lib/conversationEvaluator';
import type { PracticeVariant } from '../types/practice';
import {
  getPronunciationState,
  stopAllPronunciation,
  subscribePronunciation,
  togglePronunciation,
  type PronunciationState,
} from '../lib/pronunciation';

interface RealSituationsPanelProps {
  mode: 'situations' | 'simulator';
  variant: PracticeVariant;
  completedSituationIds: string[];
  onCompleteSituation: (id: string) => void;
}

export const RealSituationsPanel: React.FC<RealSituationsPanelProps> = ({
  mode,
  variant,
  completedSituationIds,
  onCompleteSituation,
}) => {
  const [selectedSitId, setSelectedSitId] = useState(REAL_SITUATIONS[0].id);
  const [sitReply, setSitReply] = useState('');
  const [sitEval, setSitEval] = useState<ConversationEvaluation | null>(null);

  // Simulator state
  const [convId, setConvId] = useState(CONVERSATION_SCENARIOS[0].id);
  const [turnIndex, setTurnIndex] = useState(0);
  const [convInput, setConvInput] = useState('');
  const [history, setHistory] = useState<
    { turnIdx: number; learnerText: string; evalResult: ConversationEvaluation }[]
  >([]);

  const [audioState, setAudioState] = useState<PronunciationState>(() => getPronunciationState());

  useEffect(() => {
    const unsub = subscribePronunciation(() => setAudioState(getPronunciationState()));
    return () => {
      unsub();
      stopAllPronunciation();
    };
  }, []);

  const afterAudioBtn = (id: string, textPt: string, textPtBr?: string, forcedVariant?: PracticeVariant) => {
    const v = forcedVariant || variant;
    const text = v === 'PT-BR' && textPtBr ? textPtBr : textPt;
    const active = audioState.activeId === id && audioState.status === 'playing';
    return (
      <button
        type="button"
        aria-label={active ? 'Arrêter la lecture' : `Écouter (${v})`}
        onClick={() => void togglePronunciation({ id, text, variant: v })}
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

  // ==================== INTERACTIVE CONVERSATION SIMULATOR ====================
  if (mode === 'simulator') {
    const scenario = CONVERSATION_SCENARIOS.find((s) => s.id === convId) || CONVERSATION_SCENARIOS[0];
    const isFinished = turnIndex >= scenario.turns.length;
    const activeTurn = scenario.turns[Math.min(turnIndex, scenario.turns.length - 1)];

    const handleSendTurn = (e: React.FormEvent) => {
      e.preventDefault();
      if (!convInput.trim() || isFinished) return;
      const result = evaluateLearnerPortugueseResponse(convInput, activeTurn, scenario.variant);
      setHistory((prev) => [...prev, { turnIdx: turnIndex, learnerText: convInput.trim(), evalResult: result }]);
      setConvInput('');
      setTurnIndex((t) => t + 1);
    };

    const resetScenario = (nextId?: string) => {
      if (nextId) setConvId(nextId);
      setTurnIndex(0);
      setConvInput('');
      setHistory([]);
    };

    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 text-xs text-amber-900 dark:text-amber-100 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            <strong>Moteur d’analyse pédagogique local (gratuit) :</strong> ce simulateur n’utilise aucune IA payante. Vos phrases sont analysées instantanément par des règles linguistiques explicites (mots-clés, verbes, politesse, accents, variantes PT-PT/PT-BR) avec des reformulations naturelles.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {CONVERSATION_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => resetScenario(sc.id)}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                sc.id === scenario.id
                  ? 'border-terracotta-500 bg-terracotta-50 dark:bg-terracotta-950/30'
                  : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark hover:bg-forest-50/50 dark:hover:bg-elevated-dark'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-mono font-semibold text-iris-700 dark:text-iris-300 mb-1">
                <span>{sc.level}</span>
                <span>{sc.variant}</span>
              </div>
              <p className="text-xs font-semibold text-stone-900 dark:text-stone-50">{sc.title}</p>
            </button>
          ))}
        </div>

        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
                {scenario.settingFr} · Vous : {scenario.roleLearnerFr}
              </p>
              <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                {scenario.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => resetScenario()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-900/70 text-stone-700 dark:text-stone-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Recommencer
            </button>
          </div>

          <div className="space-y-4">
            {history.map((h) => {
              const turn = scenario.turns[h.turnIdx];
              const ptPrompt = scenario.variant === 'PT-BR' && turn.interlocutorPtBr ? turn.interlocutorPtBr : turn.interlocutorPt;
              return (
                <div key={h.turnIdx} className="space-y-2.5">
                  <div className="max-w-[90%] rounded-2xl rounded-tl-sm border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark p-3.5 text-sm">
                    <p className="text-[10px] font-semibold text-stone-500 mb-0.5">{scenario.roleInterlocutorFr}</p>
                    <p className="font-medium text-stone-900 dark:text-stone-50">
                      {ptPrompt}
                      {afterAudioBtn(`hist-p-${h.turnIdx}`, turn.interlocutorPt, turn.interlocutorPtBr, scenario.variant)}
                    </p>
                    <p className="text-xs text-stone-500 mt-1">{turn.interlocutorFr}</p>
                  </div>

                  <div className="ml-auto max-w-[90%] rounded-2xl rounded-tr-sm bg-forest-600 text-white p-3.5 text-sm">
                    <p className="text-[10px] opacity-80 mb-0.5">Votre réponse</p>
                    <p>{h.learnerText}</p>
                  </div>

                  <div className="rounded-xl border border-iris-200 dark:border-iris-800/60 bg-iris-50/50 dark:bg-iris-950/25 p-3.5 text-xs space-y-1.5">
                    <p className="font-semibold text-iris-900 dark:text-iris-100">
                      Retour pédagogique ({h.evalResult.score}/100) — {h.evalResult.summaryFr}
                    </p>
                    {h.evalResult.strengthsFr.length > 0 && (
                      <p className="text-emerald-800 dark:text-emerald-300">
                        Points forts : {h.evalResult.strengthsFr.join(' ')}
                      </p>
                    )}
                    {h.evalResult.improvementsFr.length > 0 && (
                      <p className="text-amber-800 dark:text-amber-300">
                        À améliorer : {h.evalResult.improvementsFr.join(' ')}
                      </p>
                    )}
                    {h.evalResult.accentWarningsFr.map((w, i) => (
                      <p key={i} className="text-rose-700 dark:text-rose-300">{w}</p>
                    ))}
                    <p className="text-stone-800 dark:text-stone-200 pt-1">
                      <strong>Formulation naturelle ({scenario.variant}) :</strong>{' '}
                      « {scenario.variant === 'PT-BR' ? h.evalResult.suggestedReformulationPtBr : h.evalResult.suggestedReformulationPt} »
                      {afterAudioBtn(
                        `hist-ref-${h.turnIdx}`,
                        h.evalResult.suggestedReformulationPt,
                        h.evalResult.suggestedReformulationPtBr,
                        scenario.variant,
                      )}
                    </p>
                    {h.evalResult.ptVsBrNoteFr && (
                      <p className="text-iris-700 dark:text-iris-300">{h.evalResult.ptVsBrNoteFr}</p>
                    )}
                  </div>
                </div>
              );
            })}

            {!isFinished ? (
              <div className="space-y-3 pt-2 border-t border-stone-100 dark:border-emerald-950/60">
                <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-forest-200 dark:border-emerald-900/70 bg-forest-50/70 dark:bg-emerald-950/35 p-4 text-sm">
                  <p className="text-[10px] font-semibold text-forest-700 dark:text-emerald-300 mb-1">
                    {scenario.roleInterlocutorFr} · Échange {turnIndex + 1} / {scenario.turns.length}
                  </p>
                  <p className="font-semibold text-stone-900 dark:text-stone-50">
                    {scenario.variant === 'PT-BR' && activeTurn.interlocutorPtBr
                      ? activeTurn.interlocutorPtBr
                      : activeTurn.interlocutorPt}
                    {afterAudioBtn('active-turn', activeTurn.interlocutorPt, activeTurn.interlocutorPtBr, scenario.variant)}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-300 mt-1">{activeTurn.interlocutorFr}</p>
                  <p className="text-xs text-iris-700 dark:text-iris-300 mt-2">
                    <strong>Consigne :</strong> {activeTurn.goalFr}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {activeTurn.hintsPt.map((hint, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setConvInput((prev) => (prev ? `${prev} ${hint}` : hint))}
                      className="text-[11px] px-2.5 py-1 rounded-lg border border-stone-200 dark:border-emerald-900/60 text-stone-700 dark:text-stone-300 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
                    >
                      + {hint}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSendTurn} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={convInput}
                    onChange={(e) => setConvInput(e.target.value)}
                    placeholder="Répondez en portugais…"
                    className="flex-1 px-4 py-3 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
                  />
                  <button
                    type="submit"
                    disabled={!convInput.trim()}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-3 text-sm font-semibold rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white disabled:opacity-45 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Envoyer
                  </button>
                </form>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-100">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Conversation terminée ! Relisez les reformulations naturelles ci-dessus.
                </div>
                <button
                  type="button"
                  onClick={() => resetScenario()}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-forest-600 text-white cursor-pointer"
                >
                  Rejouer ce dialogue
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== 15 REAL-WORLD SITUATIONS ====================
  const sit = REAL_SITUATIONS.find((s) => s.id === selectedSitId) || REAL_SITUATIONS[0];

  const handleEvaluateSituation = (e: React.FormEvent) => {
    e.preventDefault();
    const res = evaluateLearnerPortugueseResponse(
      sitReply,
      {
        expectedKeywords: sit.expectedKeywords,
        expectedVerbs: sit.expectedVerbs,
        politenessRecommended: sit.politenessMarkers.length > 0,
        sampleIdealPt: sit.naturalAlternativePt,
        sampleIdealPtBr: sit.naturalAlternativePtBr,
      },
      variant,
    );
    setSitEval(res);
    if (sitReply.trim().length >= 5) {
      onCompleteSituation(sit.id);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
        {REAL_SITUATIONS.map((item) => {
          const active = item.id === sit.id;
          const done = completedSituationIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedSitId(item.id);
                setSitReply('');
                setSitEval(null);
              }}
              className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                active
                  ? 'border-terracotta-500 bg-terracotta-50 dark:bg-terracotta-950/30'
                  : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark hover:bg-forest-50/50 dark:hover:bg-elevated-dark'
              }`}
            >
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold text-iris-700 dark:text-iris-300">
                  #{item.number} · {item.level}
                </p>
                <p className="text-xs font-semibold text-stone-900 dark:text-stone-50 truncate">
                  {item.title}
                </p>
              </div>
              {done && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-8 dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-5">
        <div>
          <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
            Situation #{sit.number} / 15 · Niveau {sit.level}
          </p>
          <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
            {sit.title}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/40 p-3.5">
            <p className="font-semibold text-stone-800 dark:text-stone-100 mb-1">1. Contexte</p>
            <p className="text-stone-600 dark:text-stone-300">{sit.contextFr}</p>
          </div>
          <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/40 p-3.5">
            <p className="font-semibold text-stone-800 dark:text-stone-100 mb-1">2. Objectif de communication</p>
            <p className="text-stone-600 dark:text-stone-300">{sit.objectiveFr}</p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">3. Vocabulaire utile</p>
          <div className="flex flex-wrap gap-2">
            {sit.vocabulary.map((v, i) => {
              const pt = variant === 'PT-BR' && v.ptBr ? v.ptBr : v.pt;
              return (
                <span
                  key={i}
                  className="inline-flex items-center px-2.5 py-1 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-canvas-light/60 dark:bg-canvas-dark/40 text-xs"
                >
                  <strong className="text-forest-800 dark:text-emerald-200">{pt}</strong>
                  <span className="text-stone-500 ml-1">({v.fr})</span>
                  {afterAudioBtn(`sit-v-${sit.id}-${i}`, v.pt, v.ptBr)}
                </span>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">4. Expressions clés</p>
          <div className="space-y-1.5">
            {sit.keyExpressions.map((ex, i) => {
              const pt = variant === 'PT-BR' && ex.ptBr ? ex.ptBr : ex.pt;
              return (
                <div
                  key={i}
                  className="text-xs rounded-lg border border-stone-200 dark:border-emerald-950/60 px-3 py-2 bg-canvas-light/40 dark:bg-canvas-dark/30"
                >
                  <span className="font-semibold text-stone-900 dark:text-stone-50">{pt}</span>
                  {afterAudioBtn(`sit-ex-${sit.id}-${i}`, ex.pt, ex.ptBr)}
                  <span className="text-stone-500 ml-2">— {ex.fr}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">5. Dialogue modèle</p>
          <div className="space-y-2">
            {sit.dialogue.map((line, i) => {
              const pt = variant === 'PT-BR' && line.ptBr ? line.ptBr : line.pt;
              return (
                <div
                  key={i}
                  className={`rounded-xl p-3 text-xs ${
                    line.role === 'learner'
                      ? 'bg-forest-50 dark:bg-emerald-950/30 border border-forest-200 dark:border-emerald-900/60'
                      : 'bg-canvas-light/70 dark:bg-canvas-dark/50 border border-stone-200 dark:border-emerald-950/70'
                  }`}
                >
                  <p className="font-semibold text-stone-800 dark:text-stone-100">
                    {line.speaker} : {pt}
                    {afterAudioBtn(`sit-dl-${sit.id}-${i}`, line.pt, line.ptBr)}
                  </p>
                  <p className="text-stone-500 dark:text-stone-400 mt-0.5">{line.fr}</p>
                </div>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleEvaluateSituation} className="space-y-3 pt-2 border-t border-stone-100 dark:border-emerald-950/60">
          <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">
            6. À vous de répondre ! ({sit.instructionsFr})
          </p>
          <p className="text-xs text-iris-700 dark:text-iris-300 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            {sit.learnerTaskPromptFr}
          </p>
          <textarea
            rows={3}
            value={sitReply}
            onChange={(e) => setSitReply(e.target.value)}
            placeholder={`Ex : ${sit.sampleLearnerPromptPt}`}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
          />
          <button
            type="submit"
            disabled={!sitReply.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white disabled:opacity-45 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Vérifier ma réponse
          </button>
        </form>

        {sitEval && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2 text-xs">
            <p className="font-semibold text-emerald-900 dark:text-emerald-100">
              7. Correction pédagogique ({sitEval.score}/100) — {sitEval.summaryFr}
            </p>
            <p className="text-stone-700 dark:text-stone-300">{sit.correctionFr}</p>
            {sitEval.improvementsFr.length > 0 && (
              <p className="text-amber-800 dark:text-amber-300">
                Pistes : {sitEval.improvementsFr.join(' ')}
              </p>
            )}
            {sitEval.accentWarningsFr.map((w, i) => (
              <p key={i} className="text-rose-700 dark:text-rose-300">{w}</p>
            ))}
            <div className="pt-1 space-y-1">
              <p className="font-semibold text-stone-900 dark:text-stone-50">
                8. Formulation naturelle PT-PT : « {sit.naturalAlternativePt} »
                {afterAudioBtn(`sit-alt-pt-${sit.id}`, sit.naturalAlternativePt, undefined, 'PT-PT')}
              </p>
              <p className="font-semibold text-iris-800 dark:text-iris-200">
                Formulation naturelle PT-BR : « {sit.naturalAlternativePtBr} »
                {afterAudioBtn(`sit-alt-br-${sit.id}`, sit.naturalAlternativePtBr, sit.naturalAlternativePtBr, 'PT-BR')}
              </p>
            </div>
            <p className="text-stone-600 dark:text-stone-300 pt-1">
              <strong>9. Activité de réinvestissement :</strong> {sit.reinvestmentActivityFr}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
