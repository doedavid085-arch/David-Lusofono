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
        <div className="min-h-screen flex items-center justify-center bg-canvas-light dark:bg-canvas-dark px-6 py-12">
          <div className="dl-card max-w-md w-full border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-8 rounded-2xl">
            <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400 mb-4" />
            <h1 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50 mb-2">
              Interruption temporaire
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 mb-6 leading-relaxed">
              Une erreur empêche l’affichage de cette vue. Rechargez la page pour reprendre votre apprentissage.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-xl transition-colors cursor-pointer"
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
