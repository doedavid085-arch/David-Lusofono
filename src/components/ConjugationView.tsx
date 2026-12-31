import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  GraduationCap,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { CEFR_LEVELS, type CEFRLevel, type Lesson, type VariantChoice } from '../types';
import type {
  TenseKey,
  VariantDisplayMode,
  VerbCategoryType,
  VerbEntry,
  VerbGroup,
} from '../types/conjugation';
import { CONJUGATION_LESSONS } from '../data/conjugationCatalog';
import {
  analyzeConjugatedForm,
  formatVerbWithMeaning,
  getBilingualDisambiguationNotes,
  getVerbSuggestions,
  PRONOUN_GUIDES,
  searchVerbs,
  USAGE_REGISTER_LABELS,
  VERB_CATEGORY_LABELS,
  verbHasAnyPtBrDifference,
} from '../lib/conjugationEngine';
import { mergeVerbCatalog } from '../lib/conjugationService';
import { VerbDetailPanel } from './VerbDetailPanel';
import { ConjugationQuizPanel } from './ConjugationQuizPanel';

type SubTab = 'encyclopedia' | 'guides' | 'pronouns' | 'practice';

interface ConjugationViewProps {
  lessons: Lesson[];
  preferredVariant: VariantChoice;
  isAdmin?: boolean;
}

export const ConjugationView: React.FC<ConjugationViewProps> = ({
  lessons,
  preferredVariant,
  isAdmin = false,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('encyclopedia');
  const [variantMode, setVariantMode] = useState<VariantDisplayMode>(
    preferredVariant === 'PT-BR' ? 'PT-BR' : 'BOTH',
  );
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<CEFRLevel | 'ALL'>('ALL');
  const [groupFilter, setGroupFilter] = useState<VerbGroup | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<VerbCategoryType | 'ALL'>('ALL');
  const [prepositionFilter, setPrepositionFilter] = useState<string>('ALL');
  const [frequentOnly, setFrequentOnly] = useState(false);

  const [selectedVerbId, setSelectedVerbId] = useState<string | null>(null);
  const [highlightTense, setHighlightTense] = useState<TenseKey | null>(null);
  const [practiceFocusVerb, setPracticeFocusVerb] = useState<VerbEntry | null>(null);
  const [selectedGuideId, setSelectedGuideId] = useState<string>(CONJUGATION_LESSONS[0].id);

  // Learners see ONLY published verified verbs
  const allVerbs = useMemo(() => mergeVerbCatalog(lessons, false), [lessons]);

  const availablePrepositions = useMemo(() => {
    const set = new Set<string>();
    for (const v of allVerbs) {
      for (const p of v.prepositions) set.add(p);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [allVerbs]);

  const searchResults = useMemo(() => {
    return searchVerbs(allVerbs, query, {
      level: levelFilter,
      group: groupFilter,
      category: categoryFilter,
      preposition: prepositionFilter,
      frequentOnly,
    });
  }, [allVerbs, query, levelFilter, groupFilter, categoryFilter, prepositionFilter, frequentOnly]);

  // Reverse conjugated-form lookup (exposes ambiguities like "fosse" -> ser & ir!)
  const reverseAnalyses = useMemo(() => {
    if (query.trim().length < 2) return [];
    return analyzeConjugatedForm(allVerbs, query).filter((a) => a.isExact);
  }, [allVerbs, query]);

  const disambiguationNotes = useMemo(
    () => getBilingualDisambiguationNotes(query),
    [query],
  );

  const typoSuggestions = useMemo(() => {
    if (query.trim().length < 3 || searchResults.length > 0 || reverseAnalyses.length > 0) {
      return [];
    }
    return getVerbSuggestions(allVerbs, query, 5);
  }, [allVerbs, query, searchResults.length, reverseAnalyses.length]);

  const selectedVerb = useMemo(
    () => (selectedVerbId ? allVerbs.find((v) => v.id === selectedVerbId) || null : null),
    [allVerbs, selectedVerbId],
  );

  const openVerb = (verbId: string, tense?: TenseKey) => {
    setSelectedVerbId(verbId);
    setHighlightTense(tense || null);
    setSubTab('encyclopedia');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetFilters = () => {
    setQuery('');
    setLevelFilter('ALL');
    setGroupFilter('ALL');
    setCategoryFilter('ALL');
    setPrepositionFilter('ALL');
    setFrequentOnly(false);
  };

  const activeGuide = CONJUGATION_LESSONS.find((g) => g.id === selectedGuideId) || CONJUGATION_LESSONS[0];

  const tabs: { id: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'encyclopedia', label: `Encyclopédie (${allVerbs.length})`, icon: BookMarked },
    { id: 'guides', label: `Leçons & guides (${CONJUGATION_LESSONS.length})`, icon: GraduationCap },
    { id: 'pronouns', label: 'Pronoms & PT-PT/BR', icon: Users },
    { id: 'practice', label: 'Série de 10 exercices', icon: Sparkles },
  ];

  return (
    <div className="space-y-6 dl-fade-up">
      {/* Page Hero */}
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
              Encyclopédie pédagogique · A1 à C2 · PT-PT &amp; PT-BR
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50 tracking-tight">
              Verbes et conjugaison
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 max-w-2xl">
              Consultez tous les temps simples et composés, comparez les vraies différences entre le portugais européen et brésilien, recherchez une forme conjuguée et entraînez-vous par séries de 10 questions.
            </p>
          </div>

          <div
            role="group"
            aria-label="Variante affichée"
            className="inline-flex items-center p-1 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark self-start shrink-0"
          >
            {(['PT-PT', 'PT-BR', 'BOTH'] as VariantDisplayMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setVariantMode(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                  variantMode === mode
                    ? 'bg-forest-600 text-white'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                {mode === 'BOTH' ? 'Les deux' : mode}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar -mx-1 px-1 pt-2 border-t border-stone-200 dark:border-emerald-950/70">
          <div className="inline-flex items-center gap-1.5">
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSubTab(item.id);
                    if (item.id !== 'encyclopedia') setSelectedVerbId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    subTab === item.id
                      ? 'bg-forest-600 text-white'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-forest-50 dark:hover:bg-elevated-dark'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ENCYCLOPEDIA TAB */}
      {subTab === 'encyclopedia' && selectedVerb && (
        <VerbDetailPanel
          verb={selectedVerb}
          variantMode={variantMode}
          onChangeVariantMode={setVariantMode}
          onBack={() => {
            setSelectedVerbId(null);
            setHighlightTense(null);
          }}
          highlightTense={highlightTense}
          showCopySnippet={isAdmin}
          onPracticeVerb={(v) => {
            setPracticeFocusVerb(v);
            setSelectedVerbId(null);
            setSubTab('practice');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {subTab === 'encyclopedia' && !selectedVerb && (
        <div className="space-y-5">
          {/* Smart Search & Filters */}
          <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 sm:p-5 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Recherche bilingue FR ↔ PT : infinitif (apprendre, falar), sens secondaire (rester), forme conjuguée (sou, era, fosse, aprendi, falávamos)…"
                className="w-full pl-10 pr-10 py-3 min-h-[46px] rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-forest-500/40"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Effacer la recherche"
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrer par niveau CECRL"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as CEFRLevel | 'ALL')}
                className="px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
              >
                <option value="ALL">Tous niveaux</option>
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    Niveau {lvl}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrer par groupe"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value as VerbGroup | 'ALL')}
                className="px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
              >
                <option value="ALL">Tous groupes</option>
                <option value="-AR">-AR</option>
                <option value="-ER">-ER</option>
                <option value="-IR">-IR</option>
                <option value="-OR">-OR</option>
                <option value="irregulier">Irréguliers</option>
              </select>

              <select
                aria-label="Filtrer par type"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as VerbCategoryType | 'ALL')}
                className="px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
              >
                <option value="ALL">Tous types</option>
                {(Object.keys(VERB_CATEGORY_LABELS) as VerbCategoryType[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {VERB_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrer par préposition"
                value={prepositionFilter}
                onChange={(e) => setPrepositionFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
              >
                <option value="ALL">Toutes prépositions</option>
                {availablePrepositions.map((p) => (
                  <option key={p} value={p}>
                    + {p}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setFrequentOnly((v) => !v)}
                className={`px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                  frequentOnly
                    ? 'bg-terracotta-500 text-white border-terracotta-500'
                    : 'border-stone-200 dark:border-emerald-950/70 text-stone-700 dark:text-stone-300'
                }`}
              >
                Verbes fréquents
              </button>

              {(query || levelFilter !== 'ALL' || groupFilter !== 'ALL' || categoryFilter !== 'ALL' || prepositionFilter !== 'ALL' || frequentOnly) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-terracotta-600 dark:text-terracotta-400 hover:underline px-2 cursor-pointer"
                >
                  Réinitialiser
                </button>
              )}
            </div>
          </div>

          {/* Bilingual Disambiguation Banner (e.g. être -> SER & ESTAR, avoir -> TER & HAVER) */}
          {disambiguationNotes.length > 0 && (
            <div className="dl-card rounded-2xl border border-forest-200 dark:border-emerald-900/70 bg-forest-50/75 dark:bg-elevated-dark p-4 sm:p-5 space-y-2.5">
              {disambiguationNotes.map((note) => (
                <div key={note.term} className="space-y-2">
                  <p className="text-xs sm:text-sm text-stone-800 dark:text-stone-100 leading-relaxed">
                    <strong className="text-forest-800 dark:text-emerald-300">Nuance bilingue :</strong>{' '}
                    {note.explanationFr}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {note.verbIds.map((id) => {
                      const v = allVerbs.find((item) => item.id === id);
                      if (!v) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => openVerb(id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl bg-surface-light dark:bg-surface-dark border border-forest-300 dark:border-emerald-800 text-forest-800 dark:text-emerald-300 hover:bg-forest-600 hover:text-white transition-colors cursor-pointer"
                        >
                          {formatVerbWithMeaning(v)}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Reverse Conjugated Form Ambiguity Banner */}
          {reverseAnalyses.length > 0 && (
            <div className="dl-card rounded-2xl border border-iris-200 dark:border-iris-800/70 bg-iris-50/70 dark:bg-iris-950/30 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-semibold text-iris-900 dark:text-iris-100">
                  Analyse inverse pour « {query.trim()} » — {reverseAnalyses.length}{' '}
                  {reverseAnalyses.length > 1 ? 'analyses possibles (forme ambiguë ou partagée)' : 'analyse exacte'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {reverseAnalyses.slice(0, 12).map((a, idx) => (
                  <button
                    key={`${a.verb.id}-${a.tense}-${a.pronoun}-${idx}`}
                    type="button"
                    onClick={() => openVerb(a.verb.id, a.tense)}
                    className="text-left rounded-xl bg-surface-light dark:bg-surface-dark border border-iris-200/70 dark:border-iris-800/60 p-3 hover:border-forest-500 transition-colors cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                      {formatVerbWithMeaning(a.verb)}
                    </p>
                    <p className="text-xs text-iris-700 dark:text-iris-300 mt-0.5">
                      {a.pronoun} · {a.tenseLabelFr}
                      {a.variantNote !== 'identique' ? ` · ${a.variantNote}` : ''}
                    </p>
                    <p className="font-mono text-xs text-forest-700 dark:text-emerald-300 mt-1">
                      → {a.form}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Verb Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {searchResults.map(({ verb, matchReasons }) => {
              const differs = verbHasAnyPtBrDifference(verb);
              const displayLabel = formatVerbWithMeaning(verb);
              return (
                <button
                  key={verb.id}
                  type="button"
                  onClick={() => openVerb(verb.id)}
                  className="text-left dl-card dl-card-interactive rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-lg sm:text-xl font-semibold text-stone-900 dark:text-stone-50 leading-snug">
                        {verb.infinitive.toUpperCase()}{' '}
                        <span className="font-sans text-sm font-normal text-stone-600 dark:text-stone-300">
                          ({displayLabel.slice(verb.infinitive.length + 2, -1)})
                        </span>
                      </h3>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 shrink-0">
                        {verb.group}
                      </span>
                    </div>
                    {verb.secondaryMeanings && verb.secondaryMeanings.length > 0 && (
                      <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                        Aussi : {verb.secondaryMeanings.join(', ')}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {verb.levels.slice(0, 3).map((lvl) => (
                        <span
                          key={lvl}
                          className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-terracotta-50 dark:bg-terracotta-950/40 text-terracotta-700 dark:text-terracotta-300"
                        >
                          {lvl}
                        </span>
                      ))}
                      {verb.verbTypes.slice(0, 2).map((t) => (
                        <span
                          key={t}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300"
                        >
                          {VERB_CATEGORY_LABELS[t]}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-stone-100 dark:border-emerald-950/50 text-xs">
                    <span className={differs ? 'text-iris-600 dark:text-iris-400 font-medium' : 'text-stone-500 dark:text-stone-400'}>
                      {differs ? 'Variante PT-PT/BR' : 'Identique PT/BR'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-forest-700 dark:text-emerald-400">
                      Consulter
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  {matchReasons.length > 0 && query.trim().length >= 2 && (
                    <p className="text-[10px] text-iris-600 dark:text-iris-400 truncate">
                      {matchReasons.slice(0, 2).join(' · ')}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {searchResults.length === 0 && (
            <div className="rounded-2xl border border-dashed border-stone-300 dark:border-emerald-900/70 p-8 text-center space-y-3">
              <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                Aucun verbe trouvé pour « {query} ».
              </p>
              {typoSuggestions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Voulez-vous dire :
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {typoSuggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => openVerb(s.id)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-forest-200 dark:border-emerald-900/70 bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 hover:bg-forest-600 hover:text-white transition-colors cursor-pointer"
                      >
                        {formatVerbWithMeaning(s)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-terracotta-600 dark:text-terracotta-400 hover:underline cursor-pointer"
              >
                Afficher toute l’encyclopédie
              </button>
            </div>
          )}
        </div>
      )}

      {/* GUIDES / LESSONS TAB */}
      {subTab === 'guides' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2">
            {CONJUGATION_LESSONS.map((guide) => (
              <button
                key={guide.id}
                type="button"
                onClick={() => setSelectedGuideId(guide.id)}
                className={`w-full text-left rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                  activeGuide.id === guide.id
                    ? 'border-forest-600 bg-forest-600 text-white'
                    : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-100 hover:border-forest-400'
                }`}
              >
                <p className="text-sm font-semibold">{guide.title}</p>
                <p
                  className={`font-mono text-[10px] mt-1 ${
                    activeGuide.id === guide.id ? 'text-white/80' : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  Niveaux {guide.levels.join(' · ')}
                </p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8">
            <article className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-7 space-y-5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1.5">
                  {activeGuide.levels.map((lvl) => (
                    <span
                      key={lvl}
                      className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-terracotta-50 dark:bg-terracotta-950/40 text-terracotta-700 dark:text-terracotta-300"
                    >
                      {lvl}
                    </span>
                  ))}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50">
                  {activeGuide.title}
                </h2>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {activeGuide.summary}
                </p>
              </div>

              <div className="rounded-xl bg-forest-50/70 dark:bg-elevated-dark border border-forest-200/70 dark:border-emerald-900/60 p-4 space-y-1.5">
                <p className="text-xs font-semibold text-forest-800 dark:text-emerald-300">
                  À retenir
                </p>
                <ul className="list-disc pl-5 text-xs sm:text-sm text-stone-800 dark:text-stone-200 space-y-1">
                  {activeGuide.keyPoints.map((kp, i) => (
                    <li key={i}>{kp}</li>
                  ))}
                </ul>
              </div>

              {activeGuide.rules.map((r, i) => (
                <div key={i} className="space-y-2">
                  <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
                    {r.heading}
                  </h3>
                  <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                    {r.explanation}
                  </p>
                  <div className="space-y-2 pt-1">
                    {r.examples.map((ex, j) => (
                      <div
                        key={j}
                        className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/50 p-3 space-y-0.5 text-sm"
                      >
                        <p className="font-semibold text-stone-900 dark:text-stone-50">
                          {ex.ptBr && variantMode === 'BOTH' && (
                            <span className="font-mono text-[10px] text-forest-600 mr-1.5">PT-PT</span>
                          )}
                          {variantMode === 'PT-BR' && ex.ptBr ? ex.ptBr : ex.pt}
                        </p>
                        {ex.ptBr && variantMode === 'BOTH' && (
                          <p className="font-semibold text-iris-700 dark:text-iris-300">
                            <span className="font-mono text-[10px] mr-1.5">PT-BR</span>
                            {ex.ptBr}
                          </p>
                        )}
                        <p className="text-xs text-stone-600 dark:text-stone-400">{ex.fr}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {activeGuide.ptVsBrNote && (
                <div className="rounded-xl bg-iris-50/70 dark:bg-iris-950/30 border border-iris-200 dark:border-iris-800/60 p-3.5 text-xs sm:text-sm text-iris-900 dark:text-iris-100">
                  <strong>PT-PT vs PT-BR :</strong> {activeGuide.ptVsBrNote}
                </div>
              )}

              {activeGuide.commonMistake && (
                <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/50 p-3.5 text-xs sm:text-sm text-rose-900 dark:text-rose-100">
                  <strong>Piège fréquent :</strong> {activeGuide.commonMistake}
                </div>
              )}

              {activeGuide.relatedVerbIds.length > 0 && (
                <div className="pt-3 border-t border-stone-100 dark:border-emerald-950/60 space-y-2">
                  <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                    Verbes modèles à consulter :
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeGuide.relatedVerbIds.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => openVerb(id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl border border-forest-200 dark:border-emerald-900/60 bg-forest-50 dark:bg-elevated-dark text-forest-700 dark:text-emerald-300 hover:bg-forest-600 hover:text-white transition-colors cursor-pointer"
                      >
                        {id}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </article>
          </div>
        </div>
      )}

      {/* PRONOUNS & PT-PT/PT-BR TAB */}
      {subTab === 'pronouns' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRONOUN_GUIDES.map((guide) => (
            <section
              key={guide.pronoun}
              className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                    {guide.pronoun}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">{guide.personLabel}</p>
                </div>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-stone-100 dark:bg-elevated-dark text-stone-600 dark:text-stone-300">
                  {USAGE_REGISTER_LABELS[guide.register]}
                </span>
              </div>

              <div className="space-y-2 text-xs sm:text-sm">
                <div className="rounded-xl bg-forest-50/70 dark:bg-elevated-dark p-3 border border-forest-200/60 dark:border-emerald-900/50">
                  <p className="font-mono text-[10px] font-semibold text-forest-700 dark:text-emerald-400 mb-0.5">
                    PORTUGAL (PT-PT)
                  </p>
                  <p className="text-stone-800 dark:text-stone-200">{guide.ptPtUsage}</p>
                  <p className="font-semibold text-forest-800 dark:text-emerald-300 mt-1">
                    {guide.examplePtPt}
                  </p>
                </div>
                <div className="rounded-xl bg-iris-50/70 dark:bg-iris-950/25 p-3 border border-iris-200/60 dark:border-iris-800/50">
                  <p className="font-mono text-[10px] font-semibold text-iris-700 dark:text-iris-400 mb-0.5">
                    BRÉSIL (PT-BR)
                  </p>
                  <p className="text-stone-800 dark:text-stone-200">{guide.ptBrUsage}</p>
                  <p className="font-semibold text-iris-800 dark:text-iris-300 mt-1">
                    {guide.examplePtBr}
                  </p>
                </div>
              </div>

              <p className="text-xs text-stone-500 dark:text-stone-400 pt-1">
                <strong>Accord :</strong> {guide.verbAgreement} · <em>{guide.exampleFr}</em>
              </p>
            </section>
          ))}
        </div>
      )}

      {/* PRACTICE TAB */}
      {subTab === 'practice' && (
        <ConjugationQuizPanel
          verbs={allVerbs}
          variantMode={variantMode}
          focusVerb={practiceFocusVerb}
          onClearFocusVerb={() => setPracticeFocusVerb(null)}
          onOpenVerb={(verbId) => openVerb(verbId)}
        />
      )}
    </div>
  );
};
