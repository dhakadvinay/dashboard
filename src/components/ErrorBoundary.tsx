import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-page)] text-[var(--text-primary)] p-6">
          <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-[var(--bg-card)] p-6 space-y-4 shadow-lg">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-semibold">Something went wrong</h1>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              An unexpected error occurred in the UI. Your synced progress in Firestore/local cache
              is safe.
            </p>
            {this.state.error?.message && (
              <pre className="text-xs bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg p-3 overflow-x-auto text-rose-600 dark:text-rose-300">
                {this.state.error.message}
              </pre>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--btn-primary)] hover:bg-[var(--btn-primary-hover)] text-sm font-medium text-[var(--btn-primary-text)] transition"
            >
              <RotateCcw className="w-4 h-4" />
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
