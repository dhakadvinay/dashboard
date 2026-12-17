import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { useAppStore } from '../features/dsa/store/useAppStore';

export function SyncBadge() {
  const syncState = useAppStore((s) => s.syncState);
  const demoMode = useAppStore((s) => s.demoMode);

  if (demoMode) {
    return (
      <span
        title="Running in local offline mode (no Firebase sync)"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30"
      >
        <CloudOff className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Local Mode</span>
      </span>
    );
  }

  if (syncState === 'offline') {
    return (
      <span
        title="Offline (changes saved locally)"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30"
      >
        <CloudOff className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Offline (changes saved locally)</span>
        <span className="sm:hidden">Offline</span>
      </span>
    );
  }

  if (syncState === 'syncing') {
    return (
      <span
        title="Syncing with Firestore"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)] border border-[var(--border-subtle)]"
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
        <span>Syncing</span>
      </span>
    );
  }

  return (
    <span
      title="Synced across devices"
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--tag-green-bg)] text-[var(--tag-green-text)] border border-[var(--border-subtle)]"
    >
      <Cloud className="w-3.5 h-3.5" />
      <span>Synced</span>
    </span>
  );
}
