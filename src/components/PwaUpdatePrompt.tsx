import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';
import { Button } from './ui';

export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 z-50 max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-xl p-4 flex items-start gap-3"
    >
      <div className="w-8 h-8 rounded-full bg-[var(--tag-green-bg)] text-[var(--tag-green-text)] flex items-center justify-center shrink-0">
        <RefreshCw className="w-4 h-4" />
      </div>
      <div className="flex-1 space-y-2 min-w-0">
        <div className="text-sm font-semibold text-[var(--text-primary)]">Update available</div>
        <p className="text-xs text-[var(--text-secondary)]">
          A newer version of StudySpace is ready. Reload to get the latest updates.
        </p>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => void updateServiceWorker(true)}>
            Update now
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
            Later
          </Button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss update prompt"
        className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
