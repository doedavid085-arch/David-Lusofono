import React from 'react';
import {
  ArrowRight,
  BookOpen,
  MessageCircle,
  Moon,
  Sun,
  CheckCircle2,
  Compass,
  PenLine,
} from 'lucide-react';
import {
  CEFR_LABELS,
  CEFR_LEVELS,
  DAVID_PORTRAIT,
  HERO_IMAGE,
  PT_BR_IMAGE,
  PT_PT_IMAGE,
  WHATSAPP_DISPLAY,
  WHATSAPP_URL,
  type CEFRLevel,
  type ThemeMode,
  type VariantChoice,
} from '../types';

interface LandingPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  isAuthenticated: boolean;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onEnterWorkspace: (view?: 'dashboard' | 'courses' | 'support', level?: CEFRLevel, variant?: VariantChoice) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  isAuthenticated,
  onOpenAuth,
  onEnterWorkspace,
}) => {
  return (
    <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0B1017] text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#FAFBFD]/95 dark:bg-[#0B1017]/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#accueil"
            className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            DAVID LUSÓFONO
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#parcours"
              className="hover:text-[#1B4D89] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap shrink-0"
            >
              Parcours
            </a>
            <a
              href="#variantes"
              className="hover:text-[#1B4D89] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap shrink-0"
            >
              Variantes
            </a>
            <a
              href="#methode"
              className="hover:text-[#1B4D89] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap shrink-0"
            >
              Méthode
            </a>
            <a
              href="#aide"
              className="hover:text-[#1B4D89] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap shrink-0"
            >
              Aide
            </a>
          </nav>

          <button
            type="button"
            onClick={() => (isAuthenticated ? onEnterWorkspace('dashboard') : onOpenAuth('register'))}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] dark:bg-[#2563A6] dark:hover:bg-[#1B4D89] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuthenticated ? 'Mon espace' : 'Commencer'}
          </button>
        </div>
      </header>

      <main id="accueil">
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                <p className="text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA] tracking-wide">
                  Portugais européen &amp; brésilien · A1 à C2
                </p>
                <h1
                  className="font-display font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.08]"
                  style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.65rem)', textWrap: 'balance' }}
                >
                  Aprenda português. Evolua todos os dias.
                </h1>
                <p className="text-base lg:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Une plateforme d’apprentissage structurée et exigeante pour maîtriser le portugais du premier mot à la maîtrise complète, avec suivi personnel de vos progrès et accompagnement direct.
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => (isAuthenticated ? onEnterWorkspace('dashboard') : onOpenAuth('register'))}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] dark:bg-[#2563A6] dark:hover:bg-[#1B4D89] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isAuthenticated ? 'Reprendre mes cours' : 'Créer mon compte gratuit'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('courses')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Explorer le programme
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                  <span>6 niveaux CECRL</span>
                  <span aria-hidden="true">·</span>
                  <span>PT-PT et PT-BR intégrés</span>
                  <span aria-hidden="true">·</span>
                  <span>Exercices corrigés enregistrés</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#1B4D89] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                    aria-label="Basculer le thème clair ou sombre"
                  >
                    {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                    {theme === 'light' ? 'Mode sombre' : 'Mode clair'}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-[#1B4D89]/15 to-slate-200 dark:from-[#1B4D89]/30 dark:to-slate-900">
                <img
                  src={HERO_IMAGE}
                  alt="Toits d'Alfama à Lisbonne surplombant le Tage avec azulejos bleus au premier plan"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <p className="text-xs font-medium tracking-wide text-slate-200">
                    Lisbonne · São Paulo · Monde lusophone
                  </p>
                  <p className="font-display text-lg font-medium mt-0.5">
                    Apprendre une langue vivante, dans toute sa précision.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Two Variants Section */}
        <section id="variantes" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F151E]">
          <div className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 mb-4">
                Choisissez votre variante linguistique
              </h2>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Dès votre inscription, adaptez vos leçons, votre vocabulaire et vos exercices entre le portugais européen et le portugais brésilien. Vous pouvez changer de variante à tout moment.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <article className="group border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-[#FAFBFD] dark:bg-[#131A24] flex flex-col">
                <div className="aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={PT_PT_IMAGE}
                    alt="Table de café à Lisbonne avec bica, carnet et mur d'azulejos"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-6 lg:p-8 flex flex-col flex-1 justify-between gap-6">
                  <div>
                    <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-2">
                      PT-PT · Portugal
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50 mb-2">
                      Portugais européen
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Formes idiomatiques de Lisbonne et Porto, usage de « estar a + infinitif », placement enclitique des pronoms et vocabulaire quotidien européen.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('courses', undefined, 'PT-PT')}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline self-start cursor-pointer"
                  >
                    Découvrir le parcours PT-PT
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>

              <article className="group border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-[#FAFBFD] dark:bg-[#131A24] flex flex-col">
                <div className="aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={PT_BR_IMAGE}
                    alt="Véranda d'étude lumineuse à São Paulo avec carnet ouvert et végétation"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-6 lg:p-8 flex flex-col flex-1 justify-between gap-6">
                  <div>
                    <p className="text-xs font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-2">
                      PT-BR · Brésil
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50 mb-2">
                      Portugais brésilien
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Expressions courantes de São Paulo à Rio, construction au gérondif (« estou estudando »), rythme oral naturel et nuances culturelles brésiliennes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('courses', undefined, 'PT-BR')}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline self-start cursor-pointer"
                  >
                    Découvrir le parcours PT-BR
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* CEFR Progression Grid */}
        <section id="parcours" className="border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 mb-3">
                  Un cursus rigoureux du niveau A1 à C2
                </h2>
                <p className="text-base text-slate-600 dark:text-slate-300">
                  Chaque niveau s’organise clairement : Niveau · Module · Leçon · Exercices évalués.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEnterWorkspace('courses')}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voir tous les cours
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-slate-200 dark:border-slate-800">
              {CEFR_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => onEnterWorkspace('courses', level)}
                  className="text-left p-6 lg:p-7 border-r border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] hover:bg-[#F0F5FB]/60 dark:hover:bg-[#1A2433] transition-colors cursor-pointer group"
                >
                  <div className="flex items-baseline justify-between mb-3">
                    <span className="font-mono text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA] tabular-nums">
                      {level}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1B4D89] dark:group-hover:text-[#60A5FA] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50 mb-1.5">
                    {CEFR_LABELS[level].name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {CEFR_LABELS[level].subtitle}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Methodology Section */}
        <section id="methode" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F151E]">
          <div className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
            <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 mb-12">
              Une méthode conçue pour revenir chaque jour
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              <div className="space-y-3">
                <BookOpen className="w-5 h-5 text-[#1B4D89] dark:text-[#60A5FA]" />
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                  01. Leçons claires et vivantes
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Explications limpides en français, règles grammaticales structurées, vocabulaire essentiel, exemples authentiques et vidéos intégrées.
                </p>
              </div>
              <div className="space-y-3">
                <PenLine className="w-5 h-5 text-[#1B4D89] dark:text-[#60A5FA]" />
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                  02. Quatre types d’exercices
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  QCM, traduction, phrases à compléter et correction d’erreurs avec correction immédiate, explication détaillée et note enregistrée.
                </p>
              </div>
              <div className="space-y-3">
                <Compass className="w-5 h-5 text-[#1B4D89] dark:text-[#60A5FA]" />
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                  03. Progression réelle sauvegardée
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Vos notes, leçons terminées, objectifs quotidiens et graphiques d’évolution reflètent exclusivement votre travail personnel sur tous vos appareils.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Mentor & WhatsApp Assistance */}
        <section id="aide" className="border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-4">
                <div className="aspect-square max-w-xs mx-auto lg:mx-0 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                  <img
                    src={DAVID_PORTRAIT}
                    alt="Portrait de David, fondateur et formateur sur DAVID LUSÓFONO"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-8 space-y-6">
                <p className="text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA]">
                  Accompagnement direct
                </p>
                <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                  Besoin d’aide dans votre apprentissage ?
                </h2>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  Une question de grammaire, un choix entre portugais européen et brésilien, ou un conseil pour structurer vos révisions quotidiennes ? Écrivez directement à David sur WhatsApp.
                </p>

                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA] shrink-0" />
                    Numéro direct : <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{WHATSAPP_DISPLAY}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA] shrink-0" />
                    Réponse personnalisée pour vous aider à progresser sereinement
                  </li>
                </ul>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Contacter David sur WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => (isAuthenticated ? onEnterWorkspace('support') : onOpenAuth('login'))}
                    className="px-5 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isAuthenticated ? 'Espace assistance' : 'Se connecter'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F151E]">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              DAVID LUSÓFONO
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Aprenda português. Evolua todos os dias.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500 dark:text-slate-400">
            <a href="#parcours" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
              Parcours A1–C2
            </a>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
              WhatsApp {WHATSAPP_DISPLAY}
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              {theme === 'light' ? 'Passer en mode sombre' : 'Passer en mode clair'}
            </button>
            <span>© {new Date().getFullYear()} DAVID LUSÓFONO</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
