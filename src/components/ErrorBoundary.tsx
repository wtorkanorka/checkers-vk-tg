import { Component } from 'react';
import type { ReactNode } from 'react';
import { logger } from '../utils/logger';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown, errorInfo: unknown) {
    logger.error('React Error Boundary caught an error', error instanceof Error ? error.stack : undefined);
    console.error('Error boundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div
          className="fixed inset-0 z-[99999] flex flex-col items-center justify-center p-4 bg-red-900/95 text-red-100 border border-red-700 rounded-lg shadow-2xl text-sm"
        >
          <h2 className="font-bold text-red-300 mb-2">Ошибка в приложении</h2>
          <p className="mb-4 text-left max-w-lg">{this.state.errorMessage}</p>
          <button
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' });
            }}
            className="px-4 py-2 bg-red-700 hover:bg-red-600 rounded text-white"
          >
            Попробовать снова
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
