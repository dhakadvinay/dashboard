import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  FolderGit2,
  Home,
  ListChecks,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useWorkspaceUiStore } from '../store/useWorkspaceUiStore';
import { useAppStore } from '../features/dsa/store/useAppStore';

export const WORKSPACE_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/calendar', label: 'Calendar', icon: Calendar, end: false },
  { to: '/coursework', label: 'Coursework & CG', icon: BookOpen, end: false },
  { to: '/webdev', label: 'Web development', icon: FolderGit2, end: false },
  { to: '/plans', label: 'Plans', icon: ListChecks, end: false },
  { to: '/hobbies', label: 'Hobbies', icon: Compass, end: false },
  { to: '/dsa', label: 'DSA Tracker', icon: Code2, end: false },
] as const;

export function Sidebar() {
  const collapsed = useWorkspaceUiStore((s) => s.sidebarCollapsed);
  const setCollapsed = useWorkspaceUiStore((s) => s.setSidebarCollapsed);
  const shellMeta = useWorkspaceUiStore((s) => s.shellMeta);
  const appearance = useWorkspaceUiStore((s) => s.appearance);
  const toggleAppearance = useWorkspaceUiStore((s) => s.toggleAppearance);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);

  return (
    <aside
      className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-3 lg:left-3 z-30 rounded-3xl bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] transition-all duration-200 shadow-lg ${
        collapsed ? 'lg:w-[76px]' : 'lg:w-[236px]'
      }`}
    >
      {/* Brand header */}
      <div className="px-4 pt-5 pb-4 flex items-center justify-between gap-2">
        <NavLink to="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-lime)] text-[var(--accent-lime-ink)] flex items-center justify-center font-extrabold text-base shrink-0">
            {shellMeta.brandLetter || 'S'}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-xs font-extrabold tracking-[0.1em] uppercase text-white truncate">
                {shellMeta.brandName}
              </div>
              <div className="text-[11px] text-[var(--sidebar-muted)] truncate">
                {shellMeta.brandTagline}
              </div>
            </div>
          )}
        </NavLink>

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-lg text-[var(--sidebar-muted)] hover:text-white hover:bg-[var(--sidebar-pill)] transition shrink-0"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Nav */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {!collapsed && (
          <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sidebar-muted)]">
            WORKSPACE
          </div>
        )}
        <nav aria-label="Workspace navigation" className="space-y-1">
          {WORKSPACE_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition ${
                    collapsed ? 'justify-center' : ''
                  } ${
                    isActive
                      ? 'bg-[var(--sidebar-pill)] text-white shadow-sm'
                      : 'text-[var(--sidebar-text)]/85 hover:bg-[var(--sidebar-pill)]/60 hover:text-white'
                  }`
                }
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Quick Search & Theme triggers */}
        <div className="pt-3 space-y-1">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="Command Palette (Ctrl/Cmd+K)"
            aria-label="Open command palette"
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-pill)]/60 hover:text-white transition ${
              collapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Search className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Quick jump</span>}
            </span>
            {!collapsed && (
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--sidebar-card)] text-[10px] text-[var(--sidebar-text)]">
                ⌘K
              </kbd>
            )}
          </button>

          <button
            type="button"
            onClick={toggleAppearance}
            aria-label="Toggle light or dark mode"
            title={appearance === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-pill)]/60 hover:text-white transition ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {appearance === 'dark' ? (
              <Sun className="w-4 h-4 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 shrink-0" />
            )}
            {!collapsed && (
              <span>{appearance === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            )}
          </button>
        </div>
      </div>

      {/* Bottom "YOUR SPACE" card + Settings */}
      <div className="px-3 pb-4 pt-2 space-y-2">
        {!collapsed && (
          <div className="rounded-2xl bg-[var(--sidebar-card)] p-3.5 space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-lime)]">
              {shellMeta.sidebarCardEyebrow}
            </div>
            <div className="text-xs font-semibold text-white">{shellMeta.sidebarCardTitle}</div>
            <p className="text-[11px] leading-relaxed text-[var(--sidebar-muted)]">
              {shellMeta.sidebarCardBody}
            </p>
          </div>
        )}

        <NavLink
          to="/settings"
          title={collapsed ? 'Settings' : undefined}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition ${
              collapsed ? 'justify-center' : ''
            } ${
              isActive
                ? 'bg-[var(--sidebar-pill)] text-white shadow-sm'
                : 'text-[var(--sidebar-text)]/85 hover:bg-[var(--sidebar-pill)]/60 hover:text-white'
            }`
          }
        >
          <Settings className="w-[17px] h-[17px] shrink-0" />
          {!collapsed && <span>Settings</span>}
        </NavLink>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const appearance = useWorkspaceUiStore((s) => s.appearance);
  const toggleAppearance = useWorkspaceUiStore((s) => s.toggleAppearance);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);

  const primaryItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/calendar', label: 'Calendar', icon: Calendar, end: false },
    { to: '/coursework', label: 'Courses', icon: BookOpen, end: false },
    { to: '/dsa', label: 'DSA', icon: Code2, end: false },
  ];

  const moreItems = [
    { to: '/webdev', label: 'Web development', icon: FolderGit2 },
    { to: '/plans', label: 'Plans', icon: ListChecks },
    { to: '/hobbies', label: 'Hobbies', icon: Compass },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur-md grid grid-cols-5 h-16"
      >
        {primaryItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMoreOpen(false)}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  isActive ? 'text-[var(--text-primary)] font-bold' : 'text-[var(--text-muted)]'
                }`
              }
            >
              <Icon className="w-[18px] h-[18px]" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-label="More sections"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            moreOpen ? 'text-[var(--text-primary)] font-bold' : 'text-[var(--text-muted)]'
          }`}
        >
          <Menu className="w-[18px] h-[18px]" />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50 flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More workspace options"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-[var(--bg-card)] border-t border-[var(--border-subtle)] p-5 pb-20 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                More in workspace
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {moreItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      `flex flex-col items-center justify-center text-center gap-1.5 p-3 rounded-2xl border text-xs font-medium transition ${
                        isActive
                          ? 'border-[var(--btn-primary)] bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[var(--text-primary)]'
                      }`
                    }
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setCommandPaletteOpen(true);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)]"
              >
                <Search className="w-4 h-4" />
                <span>Quick Search</span>
              </button>
              <button
                type="button"
                onClick={toggleAppearance}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)]"
              >
                {appearance === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4" />
                    <span>Light mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4" />
                    <span>Dark mode</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
