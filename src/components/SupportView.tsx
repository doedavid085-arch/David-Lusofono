import React from 'react';
import { MessageCircle, Mail, Clock, ExternalLink } from 'lucide-react';
import { DAVID_PORTRAIT, WHATSAPP_DISPLAY, WHATSAPP_MESSAGE, WHATSAPP_URL } from '../types';

export const SupportView: React.FC = () => {
  return (
    <div className="max-w-4xl space-y-7 dl-fade-up">
      <header className="space-y-1.5">
        <p className="text-xs font-medium text-forest-600 dark:text-emerald-400">
          Contact &amp; assistance
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
          Besoin d’aide ?
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 max-w-2xl leading-relaxed">
          Échangez directement avec David pour toute question sur les leçons, les exercices ou votre organisation d’étude.
        </p>
      </header>

      {/* Primary WhatsApp Card */}
      <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-6">
        <div className="w-20 h-20 rounded-2xl overflow-hidden border border-stone-200 dark:border-emerald-900 shrink-0 bg-forest-50 dark:bg-elevated-dark">
          <img
            src={DAVID_PORTRAIT}
            alt="David, formateur DAVID LUSÓFONO"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 space-y-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
              Assistance directe sur WhatsApp
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
              Numéro officiel :{' '}
              <span className="font-mono tabular-nums text-stone-900 dark:text-stone-100">
                {WHATSAPP_DISPLAY}
              </span>
            </p>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
            Message prérempli : « {WHATSAPP_MESSAGE} »
          </p>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            Contacter David sur WhatsApp
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        </div>
      </div>

      {/* Prepared Structure for Future Internal Messaging */}
      <div className="dl-card border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-surface-dark rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-iris-50 dark:bg-iris-600/20 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-iris-600 dark:text-iris-400" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
              Messagerie interne (prochaine évolution)
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              La structure de base de données et les règles d’accès sécurisées sont déjà préparées pour accueillir une future messagerie privée entre chaque apprenant et David. En attendant, WhatsApp reste votre accès direct et immédiat.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 pt-3 border-t border-stone-200 dark:border-emerald-950/70">
          <Clock className="w-3.5 h-3.5" />
          <span>Support actif par WhatsApp · Messagerie intégrée prévue en phase 2</span>
        </div>
      </div>
    </div>
  );
};
