import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  ExternalLink,
  FileText,
  FolderGit2,
  ListChecks,
  Search,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { getDayLabel } from '../lib/date';
import { getProblemUrl } from '../lib/progressUtils';
import { useCourseworkStore } from '../../../store/useCourseworkStore';
import { useWebDevStore } from '../../../store/useWebDevStore';
import { useEventsStore } from '../../../store/useEventsStore';
import { useHobbiesStore } from '../../../store/useHobbiesStore';
import { usePlansStore } from '../../plans/store/usePlansStore';
import { getPlanTaskEffectiveDay } from '../../plans/lib/planUtils';
import { sanitizeHttpUrl } from '../../../lib/urlUtils';

const QUICK_ROUTES = [
  { label: 'Home', path: '/', hint: 'Personal dashboard overview' },
  { label: 'Calendar', path: '/calendar', hint: 'Events, deadlines & schedule' },
  { label: 'Coursework & CG', path: '/coursework', hint: 'Courses, assignments, notes & grades' },
  { label: 'Web Development', path: '/webdev', hint: 'Projects & learning library' },
  { label: 'Plans', path: '/plans', hint: 'AI-imported & custom study plans' },
  { label: 'Import Plan with AI', path: '/plans/import', hint: 'Copy prompt & paste plan JSON' },
  { label: 'Hobbies & Life', path: '/hobbies', hint: 'Interests, notes & gentle goals' },
  { label: 'Workspace Settings', path: '/settings', hint: 'Profile, appearance & backups' },
  { label: 'DSA Overview', path: '/dsa', hint: 'Striver 180 progress, streaks & heatmap' },
  { label: 'DSA Day-wise Plan', path: '/dsa/plan', hint: 'Sprint 1 & Sprint 2 daily tracker' },
  { label: 'DSA Backlog', path: '/dsa/backlog', hint: 'Overdue & smart rebalancing' },
  { label: 'DSA Revision Queue', path: '/dsa/revisions', hint: 'Spaced repetition due items' },
  { label: 'DSA Pattern Cheat Sheet', path: '/dsa/patterns', hint: 'Patterns & editable notes' },
  { label: 'DSA Notes Library', path: '/dsa/notes', hint: 'Search all saved DSA notes' },
  { label: 'DSA Analytics & Mistakes', path: '/dsa/analytics', hint: 'Mistake tags & weak patterns' },
  { label: 'DSA Flashcards', path: '/dsa/flashcards', hint: 'Active recall from your notes' },
  { label: 'DSA Mock Interview', path: '/dsa/mock', hint: 'Timed random interview session' },
  { label: 'DSA Weekly Review', path: '/dsa/review', hint: 'Weekly wins & next week plan' },
  { label: 'DSA Settings & Backup', path: '/dsa/settings', hint: 'Start date, goal, JSON/MD export' },
];

type PaletteEntry =
  | { kind: 'route'; label: string; hint: string; path: string }
  | { kind: 'course'; id: string; label: string; hint: string; path: string }
  | { kind: 'project'; id: string; label: string; hint: string; path: string }
  | { kind: 'event'; id: string; label: string; hint: string; path: string }
  | { kind: 'hobby'; id: string; label: string; hint: string; path: string }
  | { kind: 'plan'; id: string; label: string; hint: string; path: string };

export function CommandPalette() {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const progress = useAppStore((s) => s.progress);
  const allProblems = useAllProblems();

  const courses = useCourseworkStore((s) => s.courses);
  const projects = useWebDevStore((s) => s.projects);
  const events = useEventsStore((s) => s.events);
  const hobbies = useHobbiesStore((s) => s.categories);
  const plans = usePlansStore((s) => s.plans);
  const planBundles = usePlansStore((s) => s.planBundles);

  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const matchedRoutes: PaletteEntry[] = QUICK_ROUTES.filter(
      (r) => !q || r.label.toLowerCase().includes(q) || r.hint.toLowerCase().includes(q)
    )
      .slice(0, q ? 4 : 6)
      .map((r) => ({ kind: 'route', ...r }));

    const workspaceMatches: PaletteEntry[] = [];
    if (q) {
      for (const c of courses) {
        if (
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.semester.toLowerCase().includes(q)
        ) {
          workspaceMatches.push({
            kind: 'course',
            id: c.id,
            label: `${c.code ? `${c.code} · ` : ''}${c.name}`,
            hint: c.semester || 'Coursework',
            path: `/coursework/${c.id}`,
          });
        }
      }
      for (const p of projects) {
        if (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.techStack.some((t) => t.toLowerCase().includes(q))
        ) {
          workspaceMatches.push({
            kind: 'project',
            id: p.id,
            label: p.name,
            hint: `Web Dev · ${p.status}`,
            path: '/webdev',
          });
        }
      }
      for (const ev of events) {
        if (ev.title.toLowerCase().includes(q) || ev.notes.toLowerCase().includes(q)) {
          workspaceMatches.push({
            kind: 'event',
            id: ev.id,
            label: ev.title,
            hint: `Calendar · ${ev.start.slice(0, 10)}`,
            path: '/calendar',
          });
        }
      }
      for (const h of hobbies) {
        if (h.name.toLowerCase().includes(q)) {
          workspaceMatches.push({
            kind: 'hobby',
            id: h.id,
            label: `${h.emoji} ${h.name}`,
            hint: 'Hobbies & life',
            path: '/hobbies',
          });
        }
      }
      for (const pl of plans) {
        if (
          pl.title.toLowerCase().includes(q) ||
          (pl.description || '').toLowerCase().includes(q) ||
          pl.tags.some((t) => t.toLowerCase().includes(q))
        ) {
          workspaceMatches.push({
            kind: 'plan',
            id: `plan-${pl.id}`,
            label: pl.title,
            hint: `Plan · ${pl.doneTasks}/${pl.totalTasks} tasks`,
            path: `/plans/${pl.id}`,
          });
        }
        const bundle = planBundles[pl.id];
        if (bundle) {
          for (const task of bundle.tasks) {
            if (
              task.title.toLowerCase().includes(q) ||
              (task.topic || '').toLowerCase().includes(q)
            ) {
              const effDay = getPlanTaskEffectiveDay(task);
              workspaceMatches.push({
                kind: 'plan',
                id: `task-${pl.id}-${task.id}`,
                label: task.title,
                hint: `${pl.title} · Day ${effDay}${task.topic ? ` · ${task.topic}` : ''}`,
                path: `/plans/${pl.id}?day=${effDay}`,
              });
            }
          }
        }
      }
    }

    const matchedWorkspace = workspaceMatches.slice(0, 8);

    const matchedProblems = allProblems
      .filter((p) => {
        if (!q) return true;
        const prog = progress[p.id];
        return (
          p.title.toLowerCase().includes(q) ||
          p.topic.toLowerCase().includes(q) ||
          p.pattern.toLowerCase().includes(q) ||
          p.platform.toLowerCase().includes(q) ||
          prog?.customTags?.some((t) => t.toLowerCase().includes(q)) ||
          prog?.approach?.toLowerCase().includes(q)
        );
      })
      .slice(0, 10);

    return { matchedRoutes, matchedWorkspace, matchedProblems };
  }, [query, allProblems, progress, courses, projects, events, hobbies, plans, planBundles]);

  const navEntries = [...results.matchedRoutes, ...results.matchedWorkspace];
  const totalItems = navEntries.length + results.matchedProblems.length;

  if (!open) return null;

  const activateItem = (index: number) => {
    if (index < navEntries.length) {
      const entry = navEntries[index];
      navigate(entry.path);
      setOpen(false);
    } else {
      const prob = results.matchedProblems[index - navEntries.length];
      if (prob) {
        openDrawer(prob.id);
        setOpen(false);
      }
    }
  };

  const renderEntryIcon = (entry: PaletteEntry) => {
    if (entry.kind === 'course') return <BookOpen className="w-4 h-4 shrink-0 opacity-75" />;
    if (entry.kind === 'project') return <FolderGit2 className="w-4 h-4 shrink-0 opacity-75" />;
    if (entry.kind === 'event') return <Calendar className="w-4 h-4 shrink-0 opacity-75" />;
    if (entry.kind === 'hobby') return <Compass className="w-4 h-4 shrink-0 opacity-75" />;
    if (entry.kind === 'plan') return <ListChecks className="w-4 h-4 shrink-0 opacity-75" />;
    return <ArrowRight className="w-4 h-4 shrink-0 opacity-70" />;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 backdrop-blur-sm pt-16 sm:pt-24 px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIdx((i) => (totalItems > 0 ? (i + 1) % totalItems : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIdx((i) => (totalItems > 0 ? (i - 1 + totalItems) % totalItems : 0));
              } else if (e.key === 'Enter' && totalItems > 0) {
                e.preventDefault();
                activateItem(selectedIdx);
              }
            }}
            placeholder="Jump to page, course, project, event, or DSA problem..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close command palette"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-2">
          {results.matchedRoutes.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Pages
              </div>
              {results.matchedRoutes.map((route, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={route.path}
                    type="button"
                    onClick={() => activateItem(idx)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-sm transition ${
                      active
                        ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{route.label}</div>
                      <div className={`text-xs ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>
                        {route.hint}
                      </div>
                    </div>
                    {renderEntryIcon(route)}
                  </button>
                );
              })}
            </div>
          )}

          {results.matchedWorkspace.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Workspace items
              </div>
              {results.matchedWorkspace.map((entry, idx) => {
                const globalIdx = results.matchedRoutes.length + idx;
                const active = globalIdx === selectedIdx;
                return (
                  <button
                    key={`${entry.kind}-${entry.kind !== 'route' ? entry.id : idx}`}
                    type="button"
                    onClick={() => activateItem(globalIdx)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-sm transition ${
                      active
                        ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{entry.label}</div>
                      <div className={`text-xs truncate ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>
                        {entry.hint}
                      </div>
                    </div>
                    {renderEntryIcon(entry)}
                  </button>
                );
              })}
            </div>
          )}

          {results.matchedProblems.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                DSA Problems
              </div>
              {results.matchedProblems.map((prob, idx) => {
                const globalIdx = navEntries.length + idx;
                const active = globalIdx === selectedIdx;
                const prog = progress[prob.id];
                const safeUrl = sanitizeHttpUrl(getProblemUrl(prob, prog));
                return (
                  <div
                    key={prob.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl transition ${
                      active
                        ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => activateItem(globalIdx)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="text-sm font-semibold truncate">{prob.title}</div>
                      <div className={`text-xs truncate ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>
                        {getDayLabel(prob.day)} · {prob.topic} · {prob.pattern}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          openDrawer(prob.id);
                          setOpen(false);
                        }}
                        title="Open notes"
                        aria-label={`Open notes for ${prob.title}`}
                        className="p-1.5 rounded hover:opacity-80"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open problem link"
                          aria-label={`Open external link for ${prob.title}`}
                          className="p-1.5 rounded hover:opacity-80"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalItems === 0 && (
            <div className="py-8 text-center text-sm text-[var(--text-muted)]">
              No matching pages, items, or DSA problems found.
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>Arrows to navigate · Enter to open · Esc to close</span>
          <span>Ctrl/Cmd + K</span>
        </div>
      </div>
    </div>
  );
}
