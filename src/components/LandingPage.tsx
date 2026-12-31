import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  BookOpen,
  CheckCircle2,
  Flame,
  LineChart,
  MessageCircle,
  Moon,
  PenLine,
  PlayCircle,
  Sun,
} from 'lucide-react';
import {
  WHATSAPP_DISPLAY,
  WHATSAPP_URL,
  type CEFRLevel,
  type ThemeMode,
  type VariantChoice,
} from '../types';
import { LANDING_CONTENT } from '../data/landingContent';
import { AudioPronounceButton } from './AudioPronounceButton';

interface LandingPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  isAuthenticated: boolean;
  onOpenAuth: (mode?: 'choice' | 'login' | 'register') => void;
  onEnterWorkspace: (
    view?: 'dashboard' | 'courses' | 'support',
    level?: CEFRLevel,
    variant?: VariantChoice,
  ) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  isAuthenticated,
  onOpenAuth,
  onEnterWorkspace,
}) => {
  const [activeComparison, setActiveComparison] = useState<'vocab' | 'grammar' | 'expressions'>(
    'vocab',
  );

  const handleStart = () => {
    if (isAuthenticated) {
      onEnterWorkspace('dashboard');
    } else {
      onOpenAuth('choice');
    }
  };

  const currentComparison =
    LANDING_CONTENT.variantsSection.comparisonCategories.find(
      (cat) => cat.id === activeComparison,
    ) ?? LANDING_CONTENT.variantsSection.comparisonCategories[0];

  return (
    <div className="min-h-screen bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 dark:border-emerald-950/70 bg-canvas-light/95 dark:bg-canvas-dark/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#accueil"
            className="font-display text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50 whitespace-nowrap shrink-0"
          >
            {LANDING_CONTENT.brand}
          </a>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-stone-300"
            aria-label="Navigation principale"
          >
            <a
              href="#fonctionnalites"
              className="hover:text-forest-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              Fonctionnalités
            </a>
            <a
              href="#variantes"
              className="hover:text-forest-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              Variantes
            </a>
            <a
              href="#niveaux"
              className="hover:text-forest-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              Niveaux
            </a>
            <a
              href="#pedagogie"
              className="hover:text-forest-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              Pédagogie
            </a>
            <a
              href="#aide"
              className="hover:text-forest-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              Aide
            </a>
          </nav>

          <button
            type="button"
            onClick={handleStart}
            className="px-4 py-2 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 dark:bg-forest-500 dark:hover:bg-forest-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500/50"
          >
            {isAuthenticated
              ? LANDING_CONTENT.hero.primaryCtaAuthenticated
              : LANDING_CONTENT.hero.primaryCta}
          </button>
        </div>
      </header>

      <main id="accueil">
        {/* Hero Split: Lisbon & Rio visual diptych + strong headline */}
        <section className="max-w-6xl mx-auto px-5 sm:px-6 pt-10 pb-12 sm:pt-14 lg:pt-18 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8 dl-fade-up">
              <div className="space-y-5">
                <p className="text-xs sm:text-sm font-medium text-forest-600 dark:text-emerald-400 tracking-wide">
                  {LANDING_CONTENT.hero.kicker}
                </p>
                <h1
                  className="font-display font-semibold tracking-tight text-stone-900 dark:text-stone-50 leading-[1.09]"
                  style={{
                    fontSize: 'clamp(2.2rem, 3.85vw, 3.45rem)',
                    textWrap: 'balance',
                  }}
                >
                  {LANDING_CONTENT.hero.headline}
                </h1>
                <p className="text-base lg:text-[17px] text-stone-600 dark:text-stone-300 leading-relaxed max-w-xl">
                  {LANDING_CONTENT.hero.description}
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={handleStart}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-forest-600 hover:bg-forest-700 dark:bg-forest-500 dark:hover:bg-forest-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500/50"
                  >
                    {isAuthenticated
                      ? LANDING_CONTENT.hero.primaryCtaAuthenticated
                      : LANDING_CONTENT.hero.primaryCta}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#fonctionnalites"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-emerald-900/60 hover:bg-stone-100 dark:hover:bg-elevated-dark/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {LANDING_CONTENT.hero.secondaryCta}
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500 dark:text-stone-400">
                  {LANDING_CONTENT.hero.metaItems.map((item, idx) => (
                    <React.Fragment key={item}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>{item}</span>
                    </React.Fragment>
                  ))}
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="inline-flex items-center gap-1.5 text-stone-600 dark:text-stone-300 hover:text-forest-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                    aria-label="Basculer le thème clair ou sombre"
                  >
                    {theme === 'light' ? (
                      <Moon className="w-3.5 h-3.5" />
                    ) : (
                      <Sun className="w-3.5 h-3.5" />
                    )}
                    {theme === 'light' ? 'Mode sombre' : 'Mode clair'}
                  </button>
                </div>
              </div>
            </div>

            {/* Dual Visual Diptych: Lisbon (Portugal) & Rio de Janeiro (Brazil) */}
            <div className="lg:col-span-6 grid grid-cols-1 gap-3.5 lg:grid-rows-[1.15fr_1fr] dl-fade-up dl-delay-1">
              <div className="relative aspect-[16/10] lg:aspect-auto lg:min-h-[220px] rounded-xl overflow-hidden border border-stone-200 dark:border-emerald-950/70 bg-gradient-to-br from-forest-600/20 to-stone-200 dark:from-forest-600/35 dark:to-forest-900 group">
                <img
                  src={LANDING_CONTENT.hero.lisbonImage}
                  alt={LANDING_CONTENT.hero.lisbonAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-forest-900/80 via-forest-900/20 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 text-white flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-stone-200">
                      {LANDING_CONTENT.hero.lisbonSubcaption}
                    </p>
                    <p className="font-display text-lg font-medium leading-snug">
                      {LANDING_CONTENT.hero.lisbonCaption}
                    </p>
                  </div>
                </div>
              </div>

              <div className="relative aspect-[16/10] lg:aspect-auto lg:min-h-[190px] rounded-xl overflow-hidden border border-stone-200 dark:border-emerald-950/70 bg-gradient-to-br from-forest-600/15 to-stone-200 dark:from-forest-600/35 dark:to-forest-900 group">
                <img
                  src={LANDING_CONTENT.hero.rioImage}
                  alt={LANDING_CONTENT.hero.rioAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-forest-900/80 via-forest-900/20 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 text-white flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-stone-200">
                      {LANDING_CONTENT.hero.rioSubcaption}
                    </p>
                    <p className="font-display text-lg font-medium leading-snug">
                      {LANDING_CONTENT.hero.rioCaption}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Factual Structure Strip */}
          <div className="mt-12 lg:mt-16 border-y border-stone-200 dark:border-emerald-950/70 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-stone-200 dark:divide-emerald-950/70">
            {LANDING_CONTENT.highlights.map((item) => (
              <div
                key={item.value}
                className="py-5 px-4 sm:px-6 first:pl-0 lg:first:pl-2"
              >
                <p className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50 tabular-nums">
                  {item.value}
                </p>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-1">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Features Section — Strictly Mapped to Live Capabilities */}
        <section
          id="fonctionnalites"
          className="border-b border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-canvas-dark"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-24">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <p className="text-xs sm:text-sm font-medium text-forest-600 dark:text-emerald-400 mb-2">
                  {LANDING_CONTENT.featuresSection.kicker}
                </p>
                <h2
                  className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-stone-900 dark:text-stone-50"
                  style={{ textWrap: 'balance' }}
                >
                  {LANDING_CONTENT.featuresSection.title}
                </h2>
                <p className="text-base text-stone-600 dark:text-stone-300 mt-3 leading-relaxed">
                  {LANDING_CONTENT.featuresSection.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterWorkspace('courses')}
                className="inline-flex items-center gap-2 text-sm font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
              >
                Explorer les cours disponibles
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Asymmetric Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Dominant Card 1: Structured Courses & Study Desk Visual */}
              <article className="lg:col-span-7 border border-stone-200 dark:border-emerald-950/70 rounded-xl overflow-hidden bg-canvas-light dark:bg-surface-dark flex flex-col">
                <div className="grid grid-cols-1 sm:grid-cols-12 flex-1">
                  <div className="sm:col-span-7 p-6 lg:p-8 flex flex-col justify-between gap-6">
                    <div className="space-y-3">
                      <BookOpen className="w-5 h-5 text-forest-600 dark:text-emerald-400" />
                      <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                        Cours structurés et leçons progressives
                      </h3>
                      <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                        Suivez une organisation limpide du niveau A1 au C2 : chaque cours est découpé en modules puis en leçons complètes réunissant explications en français, grammaire, vocabulaire, exemples contextualisés et ressources jointes.
                      </p>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Explication · Grammaire · Vocabulaire · Exemples · Ressources
                    </p>
                  </div>
                  <div className="sm:col-span-5 min-h-[220px] sm:min-h-full bg-gradient-to-br from-forest-600/12 to-stone-200 dark:from-forest-600/30 dark:to-forest-900 overflow-hidden">
                    <img
                      src={LANDING_CONTENT.featuresSection.studyDeskImage}
                      alt={LANDING_CONTENT.featuresSection.studyDeskAlt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </article>

              {/* Card 2: Interactive Exercises (6 live formats) */}
              <article className="lg:col-span-5 border border-stone-200 dark:border-emerald-950/70 rounded-xl p-6 lg:p-8 bg-canvas-light dark:bg-surface-dark flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <PenLine className="w-5 h-5 text-forest-600 dark:text-emerald-400" />
                  <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                    Exercices interactifs avec corrections
                  </h3>
                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    Testez vos acquis en séries jusqu’à 10 questions avec correction détaillée immédiate et enregistrement de vos scores.
                  </p>
                </div>
                <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-stone-700 dark:text-stone-200 border-t border-stone-200 dark:border-emerald-950/70 pt-5">
                  {LANDING_CONTENT.featuresSection.exerciseFormats.map((format) => (
                    <li key={format} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-forest-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">{format}</span>
                    </li>
                  ))}
                </ul>
              </article>

              {/* Row 2: Three balanced operational capabilities */}
              <article className="lg:col-span-4 border border-stone-200 dark:border-emerald-950/70 rounded-xl p-6 lg:p-7 bg-canvas-light dark:bg-surface-dark space-y-3">
                <Flame className="w-5 h-5 text-forest-600 dark:text-emerald-400" />
                <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                  Défi quotidien de 10 questions
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  Un rendez-vous gratuit chaque jour publié pour tous les apprenants inscrits, avec suivi de votre série en cours, de votre meilleur record et de l’historique de vos tentatives.
                </p>
              </article>

              <article className="lg:col-span-4 border border-stone-200 dark:border-emerald-950/70 rounded-xl p-6 lg:p-7 bg-canvas-light dark:bg-surface-dark space-y-3">
                <PlayCircle className="w-5 h-5 text-forest-600 dark:text-emerald-400" />
                <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                  Vidéos pédagogiques intégrées
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  Visionnez les vidéos YouTube et Vimeo directement dans vos cours, leçons, exercices et défis quotidiens, sans quitter votre espace d’apprentissage.
                </p>
              </article>

              <article className="lg:col-span-4 border border-stone-200 dark:border-emerald-950/70 rounded-xl p-6 lg:p-7 bg-canvas-light dark:bg-surface-dark space-y-3">
                <LineChart className="w-5 h-5 text-forest-600 dark:text-emerald-400" />
                <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                  Espace personnel synchronisé
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  Retrouvez votre tableau de bord personnel, ajustez votre objectif quotidien et observez l’évolution réelle de vos notes sur téléphone, tablette et ordinateur.
                </p>
              </article>

              {/* Row 3: Two editorial strips */}
              <article className="lg:col-span-6 border border-stone-200 dark:border-emerald-950/70 rounded-xl p-6 lg:p-7 bg-canvas-light dark:bg-surface-dark flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
                    Grammaire, conjugaison et vocabulaire intégrés aux leçons
                  </h3>
                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    Chaque leçon combine règles de grammaire expliquées en français, lexique essentiel, exemples concrets et exercices de conjugaison ciblés selon votre niveau et votre variante.
                  </p>
                </div>
              </article>

              <article className="lg:col-span-6 border border-stone-200 dark:border-emerald-950/70 rounded-xl p-6 lg:p-7 bg-canvas-light dark:bg-surface-dark flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-stone-900 dark:text-stone-50">
                    <BarChart2 className="w-4 h-4 text-forest-600 dark:text-emerald-400 shrink-0" />
                    <h3 className="font-display text-lg font-semibold">
                      Annonces et sondages de la communauté
                    </h3>
                  </div>
                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    Restez informé des nouveaux cours publiés et exprimez vos besoins via les sondages directement accessibles depuis votre espace membre.
                  </p>
                </div>
              </article>
            </div>

            <p className="mt-8 text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-3xl leading-relaxed">
              {LANDING_CONTENT.featuresSection.roadmapNote}
            </p>
          </div>
        </section>

        {/* Two Variants Section: PT-PT vs PT-BR + Interactive Linguistic Comparison */}
        <section id="variantes" className="border-b border-stone-200 dark:border-emerald-950/70">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-24">
            <div className="max-w-2xl mb-12">
              <p className="text-xs sm:text-sm font-medium text-forest-600 dark:text-emerald-400 mb-2">
                {LANDING_CONTENT.variantsSection.kicker}
              </p>
              <h2
                className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 mb-3"
                style={{ textWrap: 'balance' }}
              >
                {LANDING_CONTENT.variantsSection.title}
              </h2>
              <p className="text-base text-stone-600 dark:text-stone-300 leading-relaxed">
                {LANDING_CONTENT.variantsSection.description}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
              {LANDING_CONTENT.variantsSection.cards.map((card) => (
                <article
                  key={card.id}
                  className="group border border-stone-200 dark:border-emerald-950/70 rounded-xl overflow-hidden bg-surface-light dark:bg-surface-dark flex flex-col"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-elevated-dark">
                    <img
                      src={card.image}
                      alt={card.imageAlt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  </div>
                  <div className="p-6 lg:p-8 flex flex-col flex-1 justify-between gap-6">
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-medium text-forest-600 dark:text-emerald-400 mb-1.5">
                          {card.label} · {card.region}
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                          {card.title}
                        </h3>
                      </div>
                      <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                        {card.description}
                      </p>
                      <ul className="space-y-2 text-sm text-stone-700 dark:text-stone-300 pt-1">
                        {card.details.map((detail) => (
                          <li key={detail} className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-forest-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <span>{detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEnterWorkspace('courses', undefined, card.id)}
                      className="inline-flex items-center gap-2 text-sm font-medium text-forest-600 dark:text-emerald-400 hover:underline self-start cursor-pointer"
                    >
                      {card.ctaLabel}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Interactive PT-PT vs PT-BR comparison table */}
            <div className="mt-12 border border-stone-200 dark:border-emerald-950/70 rounded-xl bg-surface-light dark:bg-surface-dark overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-emerald-950/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                    {LANDING_CONTENT.variantsSection.comparisonTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-0.5">
                    Choisissez une catégorie pour observer les différences d’usage.
                  </p>
                </div>

                <div
                  className="inline-flex items-center gap-1 p-1 bg-stone-100 dark:bg-canvas-dark rounded-lg border border-stone-200 dark:border-emerald-950/70 self-start sm:self-auto"
                  role="tablist"
                  aria-label="Catégories de comparaison entre portugais européen et brésilien"
                >
                  {LANDING_CONTENT.variantsSection.comparisonCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={activeComparison === cat.id}
                      onClick={() => setActiveComparison(cat.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeComparison === cat.id
                          ? 'bg-surface-light dark:bg-forest-600 text-stone-900 dark:text-white shadow-xs'
                          : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-emerald-950/70 text-xs font-medium text-stone-500 dark:text-stone-400 bg-canvas-light/70 dark:bg-canvas-dark">
                      <th className="py-3 px-5 sm:px-6 whitespace-nowrap">Français</th>
                      <th className="py-3 px-5 sm:px-6 whitespace-nowrap">
                        Portugais européen (PT-PT)
                      </th>
                      <th className="py-3 px-5 sm:px-6 whitespace-nowrap">
                        Portugais brésilien (PT-BR)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200/80 dark:divide-emerald-950/70 text-sm">
                    {currentComparison.rows.map((row) => (
                      <tr
                        key={row.fr}
                        className="hover:bg-stone-100/60 dark:hover:bg-elevated-dark/70 transition-colors"
                      >
                        <td className="py-3.5 px-5 sm:px-6 text-stone-700 dark:text-stone-300 font-medium">
                          {row.fr}
                        </td>
                        <td className="py-3.5 px-5 sm:px-6 text-forest-600 dark:text-emerald-300">
                          <div className="flex items-center justify-between gap-2">
                            <span>{row.ptPt}</span>
                            <AudioPronounceButton
                              text={row.ptPt}
                              variant="PT-PT"
                              size="icon"
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-5 sm:px-6 text-stone-900 dark:text-stone-100">
                          <div className="flex items-center justify-between gap-2">
                            <span>{row.ptBr}</span>
                            <AudioPronounceButton
                              text={row.ptBr}
                              variant="PT-BR"
                              size="icon"
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* CEFR Levels A1 to C2 */}
        <section
          id="niveaux"
          className="border-b border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-canvas-dark"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-24">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <p className="text-xs sm:text-sm font-medium text-forest-600 dark:text-emerald-400 mb-2">
                  {LANDING_CONTENT.levelsSection.kicker}
                </p>
                <h2
                  className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 mb-3"
                  style={{ textWrap: 'balance' }}
                >
                  {LANDING_CONTENT.levelsSection.title}
                </h2>
                <p className="text-base text-stone-600 dark:text-stone-300 leading-relaxed">
                  {LANDING_CONTENT.levelsSection.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterWorkspace('courses')}
                className="inline-flex items-center gap-2 text-sm font-medium text-forest-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
              >
                Voir le catalogue complet
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-stone-200 dark:border-emerald-950/70 rounded-xl overflow-hidden">
              {LANDING_CONTENT.levelsSection.items.map((item) => (
                <button
                  key={item.level}
                  type="button"
                  onClick={() => onEnterWorkspace('courses', item.level)}
                  className="text-left p-6 lg:p-7 border-r border-b border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-surface-dark hover:bg-forest-50/80 dark:hover:bg-elevated-dark transition-colors cursor-pointer group flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-mono text-sm font-medium text-forest-600 dark:text-emerald-400 tabular-nums">
                        {item.level}
                      </span>
                      <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-forest-600 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                      {item.level} – {item.title}
                    </h3>
                    <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                      {item.outcome}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Pedagogy, Credibility & Direct Support */}
        <section id="pedagogie" className="border-b border-stone-200 dark:border-emerald-950/70">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-24 space-y-16">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-medium text-forest-600 dark:text-emerald-400 mb-2">
                {LANDING_CONTENT.pedagogySection.kicker}
              </p>
              <h2
                className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 mb-4"
                style={{ textWrap: 'balance' }}
              >
                {LANDING_CONTENT.pedagogySection.title}
              </h2>
              <p className="text-base text-stone-600 dark:text-stone-300 leading-relaxed">
                {LANDING_CONTENT.pedagogySection.description}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2 border-t border-stone-200 dark:border-emerald-950/70">
              {LANDING_CONTENT.pedagogySection.pillars.map((pillar) => (
                <div key={pillar.index} className="pt-6 space-y-2.5">
                  <p className="font-mono text-xs font-medium text-forest-600 dark:text-emerald-400 tabular-nums">
                    {pillar.index}.
                  </p>
                  <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              ))}
            </div>

            {/* Direct Mentorship / Support Anchor */}
            <div
              id="aide"
              className="border border-stone-200 dark:border-emerald-950/70 rounded-xl bg-surface-light dark:bg-surface-dark p-6 sm:p-8 lg:p-10"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                <div className="lg:col-span-4">
                  <div className="aspect-square max-w-[260px] mx-auto lg:mx-0 rounded-xl overflow-hidden border border-stone-200 dark:border-emerald-950/70 bg-stone-100 dark:bg-elevated-dark">
                    <img
                      src={LANDING_CONTENT.pedagogySection.mentorImage}
                      alt={LANDING_CONTENT.pedagogySection.mentorAlt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="lg:col-span-8 space-y-5">
                  <p className="text-xs sm:text-sm font-medium text-forest-600 dark:text-emerald-400">
                    Accompagnement direct
                  </p>
                  <h3
                    className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50"
                    style={{ textWrap: 'balance' }}
                  >
                    {LANDING_CONTENT.pedagogySection.supportHeading}
                  </h3>
                  <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed max-w-2xl">
                    {LANDING_CONTENT.pedagogySection.supportDescription}
                  </p>
                  <p className="text-sm text-stone-600 dark:text-stone-300">
                    Contact direct sur WhatsApp :{' '}
                    <span className="font-mono tabular-nums font-medium text-stone-900 dark:text-stone-100">
                      {WHATSAPP_DISPLAY}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-3.5 pt-2">
                    <a
                      href={WHATSAPP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Contacter David sur WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        isAuthenticated ? onEnterWorkspace('support') : onOpenAuth('choice')
                      }
                      className="px-5 py-2.5 text-sm font-medium text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-emerald-900/60 hover:bg-stone-100 dark:hover:bg-elevated-dark/70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isAuthenticated ? 'Espace assistance' : 'Commencer'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Atlantic Final Conversion Band */}
        <section className="bg-forest-800 dark:bg-forest-900 text-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <h2
                className="font-display text-3xl lg:text-4xl font-semibold tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {LANDING_CONTENT.finalCta.title}
              </h2>
              <p className="text-sm sm:text-base text-stone-200/90 leading-relaxed">
                {LANDING_CONTENT.finalCta.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-forest-800 bg-surface-light hover:bg-stone-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {isAuthenticated
                  ? LANDING_CONTENT.finalCta.primaryAuthenticatedLabel
                  : LANDING_CONTENT.finalCta.primaryLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onEnterWorkspace('courses')}
                className="px-5 py-3 text-sm font-medium text-white border border-white/30 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {LANDING_CONTENT.finalCta.secondaryLabel}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-canvas-dark">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-md">
            <p className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              {LANDING_CONTENT.brand}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
              {LANDING_CONTENT.slogan}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-stone-500 dark:text-stone-400">
            <a
              href="#fonctionnalites"
              className="hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              Fonctionnalités
            </a>
            <a
              href="#variantes"
              className="hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              Variantes
            </a>
            <a
              href="#niveaux"
              className="hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              Niveaux A1–C2
            </a>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              WhatsApp {WHATSAPP_DISPLAY}
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              className="hover:text-stone-900 dark:hover:text-stone-100 transition-colors cursor-pointer"
            >
              {theme === 'light' ? 'Mode sombre' : 'Mode clair'}
            </button>
            <span>© {new Date().getFullYear()} {LANDING_CONTENT.brand}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
