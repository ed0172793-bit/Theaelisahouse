import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Application error caught by ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FDF8F9] text-[#35232A] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm p-8 text-center space-y-4">
            <h1 className="font-display text-2xl font-normal">
              Un imprévu est survenu
            </h1>
            <p className="text-sm text-[#705660] leading-relaxed">
              Une erreur empêche l’affichage temporaire de la page. Essayez de
              recharger la boutique.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium rounded-sm hover:bg-[#82314D] transition-tactile cursor-pointer"
            >
              Recharger la page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
