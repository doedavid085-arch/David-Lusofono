import React from 'react';
import { MessageCircle, Mail, Clock, ExternalLink } from 'lucide-react';
import { DAVID_PORTRAIT, WHATSAPP_DISPLAY, WHATSAPP_MESSAGE, WHATSAPP_URL } from '../types';

export const SupportView: React.FC = () => {
  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <p className="text-sm font-medium text-[#1B4D89] dark:text-[#60A5FA] mb-1">
          Contact &amp; assistance
        </p>
        <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-50">
          Besoin d’aide ?
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
          Échangez directement avec David pour toute question sur les leçons, les exercices ou votre organisation d’étude.
        </p>
      </div>

      {/* Primary WhatsApp Card */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-6">
        <div className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shrink-0 bg-slate-100 dark:bg-slate-800">
          <img
            src={DAVID_PORTRAIT}
            alt="David, formateur DAVID LUSÓFONO"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 space-y-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
              Assistance directe sur WhatsApp
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Numéro officiel :{' '}
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {WHATSAPP_DISPLAY}
              </span>
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Message prérempli : « {WHATSAPP_MESSAGE} »
          </p>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            Contacter David sur WhatsApp
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        </div>
      </div>

      {/* Prepared Structure for Future Internal Messaging */}
      <div className="border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0F151E] rounded-xl p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <Mail className="w-5 h-5 text-[#1B4D89] dark:text-[#60A5FA] shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
              Messagerie interne (prochaine évolution)
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              La structure de base de données et les règles d’accès sécurisées sont déjà préparées pour accueillir une future messagerie privée entre chaque apprenant et David. En attendant cette version complète, le bouton WhatsApp ci-dessus reste votre accès direct et immédiat.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
          <Clock className="w-3.5 h-3.5" />
          <span>Support actif par WhatsApp · Messagerie intégrée planifiée en phase 2</span>
        </div>
      </div>
    </div>
  );
};
