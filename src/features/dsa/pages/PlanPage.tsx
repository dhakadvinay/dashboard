import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Filter,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { DAY_META } from '../data/problems';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import {
  formatShortDate,
  getDayDate,
  getDayLabel,
  getTodayPlanDay,
  toDateKey,
} from '../lib/date';
import {
  getEffectiveDay,
  getEffectiveStatus,
  hasAnyNotes,
} from '../lib/progressUtils';
import { ProblemRow } from '../components/ProblemRow';
import { Problem } from '../types';

export function PlanPage() {
  const settings = useAppStore((s) => s.settings);
  const progress = useAppStore((s) => s.progress);
  const allProblems = useAllProblems();

  const today = toDateKey();
  const todayPlanDay = getTodayPlanDay(settings.planStartDate, today);

  const [sprintTab, setSprintTab] = useState<'all' | '1' | '2'>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [patternFilter, setPatternFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [onlyRevision, setOnlyRevision] = useState(false);
  const [onlyHasNotes, setOnlyHasNotes] = useState(false);
  const [sortBy, setSortBy] = useState<'order' | 'estMin' | 'status' | 'confidence'>('order');
  const [showFilters, setShowFilters] = useState(false);

  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    const target = todayPlanDay >= 1 && todayPlanDay <= 12 ? todayPlanDay : 1;
    init[target] = true;
    return init;
  });

  const filterMeta = useMemo(() => {
    const platforms = new Set<string>();
    const topics = new Set<string>();
    const patterns = new Set<string>();
    const tags = new Set<string>();
    for (const p of allProblems) {
      platforms.add(p.platform);
      topics.add(p.topic);
      patterns.add(p.pattern);
      for (const t of progress[p.id]?.customTags || []) tags.add(t);
    }
    return {
      platforms: Array.from(platforms).sort(),
      topics: Array.from(topics),
      patterns: Array.from(patterns).sort(),
      tags: Array.from(tags).sort(),
    };
  }, [allProblems, progress]);

  const filteredGrouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const groups: Record<number, Problem[]> = {};

    for (const p of allProblems) {
      const prog = progress[p.id];
      const effDay = getEffectiveDay(p, prog);
      const sprint = effDay <= 7 ? 1 : 2;
      if (sprintTab !== 'all' && String(sprint) !== sprintTab) continue;

      const effStatus = getEffectiveStatus(p, prog, settings.planStartDate, today);
      if (statusFilter !== 'all' && effStatus !== statusFilter) continue;
      if (platformFilter !== 'all' && p.platform !== platformFilter) continue;
      if (topicFilter !== 'all' && p.topic !== topicFilter) continue;
      if (patternFilter !== 'all' && p.pattern !== patternFilter) continue;
      if (tagFilter !== 'all' && !(prog?.customTags || []).includes(tagFilter)) continue;
      if (onlyBookmarked && !prog?.bookmarked) continue;
      if (onlyRevision && !prog?.needsRevision) continue;
      if (onlyHasNotes && !hasAnyNotes(prog)) continue;

      if (q) {
        const hay = [
          p.title,
          p.topic,
          p.pattern,
          p.platform,
          prog?.approach || '',
          prog?.learnings || '',
          prog?.mistakes || '',
          ...(prog?.customTags || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }

      if (!groups[effDay]) groups[effDay] = [];
      groups[effDay].push(p);
    }

    const statusRank: Record<string, number> = {
      backlog: 0,
      inprogress: 1,
      todo: 2,
      done: 3,
      skipped: 4,
    };

    for (const dayKey of Object.keys(groups)) {
      const d = Number(dayKey);
      groups[d].sort((a, b) => {
        if (sortBy === 'estMin') return a.estMin - b.estMin;
        if (sortBy === 'status') {
          const sa = getEffectiveStatus(a, progress[a.id], settings.planStartDate, today);
          const sb = getEffectiveStatus(b, progress[b.id], settings.planStartDate, today);
          return statusRank[sa] - statusRank[sb];
        }
        if (sortBy === 'confidence') {
          return (progress[a.id]?.confidence || 0) - (progress[b.id]?.confidence || 0);
        }
        return a.day - b.day || a.order - b.order;
      });
    }

    return groups;
  }, [
    allProblems,
    progress,
    settings.planStartDate,
    today,
    sprintTab,
    search,
    statusFilter,
    platformFilter,
    topicFilter,
    patternFilter,
    tagFilter,
    onlyBookmarked,
    onlyRevision,
    onlyHasNotes,
    sortBy,
  ]);

  const dayNumbers = Object.keys(filteredGrouped)
    .map(Number)
    .sort((a, b) => a - b);

  const toggleDay = (d: number) =>
    setExpandedDays((prev) => ({ ...prev, [d]: !prev[d] }));

  const expandAll = () => {
    const next: Record<number, boolean> = {};
    for (const d of dayNumbers) next[d] = true;
    setExpandedDays(next);
  };

  const collapseAll = () => setExpandedDays({});

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Day-wise Study Plan</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            12-day structured roadmap across 2 sprints • Hover a row and press{' '}
            <kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px]">n</kbd>{' '}
            for notes or{' '}
            <kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px]">d</kbd>{' '}
            to toggle done
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-200/70 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start">
          {(
            [
              { id: 'all', label: 'All (12 Days)' },
              { id: '1', label: 'Sprint 1 (D1–7)' },
              { id: '2', label: 'Sprint 2 (D1–5)' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSprintTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                sprintTab === t.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              data-global-search="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, pattern, topic, notes, #tag... (press /)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition ${
              showFilters
                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Filters
          </button>

          <button
            type="button"
            onClick={expandAll}
            className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Collapse
          </button>
        </div>

        {showFilters && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="todo">Todo</option>
                <option value="inprogress">In Progress</option>
                <option value="done">Done</option>
                <option value="backlog">Backlog</option>
                <option value="skipped">Skipped</option>
              </select>

              <select
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Platforms</option>
                {filterMeta.platforms.map((pl) => (
                  <option key={pl} value={pl}>
                    {pl}
                  </option>
                ))}
              </select>

              <select
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Topics</option>
                {filterMeta.topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={patternFilter}
                onChange={(e) => setPatternFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Patterns</option>
                {filterMeta.patterns.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Custom Tags</option>
                {filterMeta.tags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                >
                  <option value="order">Sort: Sheet Order</option>
                  <option value="status">Sort: Status</option>
                  <option value="estMin">Sort: Est. Time</option>
                  <option value="confidence">Sort: Confidence</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setOnlyBookmarked((v) => !v)}
                className={`px-2.5 py-1 rounded-full border ${
                  onlyBookmarked
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-500'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                Bookmarked
              </button>
              <button
                type="button"
                onClick={() => setOnlyRevision((v) => !v)}
                className={`px-2.5 py-1 rounded-full border ${
                  onlyRevision
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-500'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                Needs Revision
              </button>
              <button
                type="button"
                onClick={() => setOnlyHasNotes((v) => !v)}
                className={`px-2.5 py-1 rounded-full border ${
                  onlyHasNotes
                    ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-500'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                Has Notes
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setPlatformFilter('all');
                  setTopicFilter('all');
                  setPatternFilter('all');
                  setTagFilter('all');
                  setOnlyBookmarked(false);
                  setOnlyRevision(false);
                  setOnlyHasNotes(false);
                }}
                className="ml-auto text-indigo-500 hover:underline"
              >
                Reset filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Day Cards */}
      {dayNumbers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
          No problems match your current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {dayNumbers.map((day) => {
            const list = filteredGrouped[day];
            const isToday = day === todayPlanDay;
            const dayDate = getDayDate(settings.planStartDate, day);
            const done = list.filter((p) => progress[p.id]?.status === 'done').length;
            const estTotal = list.reduce((acc, p) => acc + p.estMin, 0);
            const pct = list.length > 0 ? Math.round((done / list.length) * 100) : 0;
            const isOpen = Boolean(expandedDays[day] ?? Boolean(search.trim()));
            const meta = DAY_META[day];

            return (
              <section
                key={day}
                className={`rounded-2xl border overflow-hidden transition ${
                  isToday
                    ? 'border-indigo-500/60 bg-indigo-500/[0.03] shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleDay(day)}
                  aria-expanded={isOpen}
                  className="w-full px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-slate-100/60 dark:hover:bg-slate-900/80 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm sm:text-base font-bold">
                          {getDayLabel(day)}
                        </span>
                        {meta && (
                          <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                            — {meta.subtitle}
                          </span>
                        )}
                        {isToday && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-600 text-white">
                            Today
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3 mt-0.5">
                        <span>{formatShortDate(dayDate)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {Math.round((estTotal / 60) * 10) / 10}h ({estTotal}m)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pl-6 sm:pl-0 shrink-0">
                    <div className="w-28 sm:w-36 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct === 100 ? 'bg-emerald-500' : 'bg-indigo-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 min-w-[48px] text-right">
                      {done}/{list.length}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-3 sm:px-4 pb-3.5 pt-1 space-y-2 border-t border-slate-200/70 dark:border-slate-800/70">
                    {list.map((p) => (
                      <ProblemRow key={p.id} problem={p} progress={progress[p.id]} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
