import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAFBFD] dark:bg-[#0B1017] px-6 py-12">
          <div className="max-w-md w-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] p-8 rounded-xl">
            <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400 mb-4" />
            <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Interruption temporaire
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
              Une erreur empêche l’affichage de cette vue. Rechargez la page pour reprendre votre apprentissage.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Recharger la plateforme
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
