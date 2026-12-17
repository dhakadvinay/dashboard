import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar, MobileNav } from './Sidebar';
import { useWorkspaceUiStore } from '../store/useWorkspaceUiStore';
import { useAppStore } from '../features/dsa/store/useAppStore';
import { SyncBadge } from './SyncBadge';

export function PageSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-5 w-36 rounded-lg bg-[var(--bg-subtle)]" />
      <div className="h-9 w-72 rounded-xl bg-[var(--bg-subtle)]" />
      <div className="h-32 rounded-2xl bg-[var(--bg-subtle)]" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-44 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="h-44 rounded-2xl bg-[var(--bg-subtle)]" />
      </div>
    </div>
  );
}

export function AppShellLayout() {
  const collapsed = useWorkspaceUiStore((s) => s.sidebarCollapsed);
  const syncState = useAppStore((s) => s.syncState);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar />

      <div
        className={`transition-all duration-200 pb-20 lg:pb-10 ${
          collapsed ? 'lg:pl-[92px]' : 'lg:pl-[252px]'
        }`}
      >
        <main className="max-w-[1200px] mx-auto px-4 sm:px-8 pt-5 sm:pt-8 space-y-6">
          {syncState === 'offline' && (
            <div className="flex justify-end">
              <SyncBadge />
            </div>
          )}
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
