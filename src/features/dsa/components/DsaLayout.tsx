import { Suspense, useMemo, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  ClockAlert,
  FileText,
  Flame,
  Layers,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Swords,
  Target,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { getTodayPlanDay, toDateKey } from '../lib/date';
import {
  computeStreaks,
  getEffectiveDay,
  getSolvedDatesMap,
  isEffectiveBacklog,
} from '../lib/progressUtils';
import { SyncBadge } from '../../../components/SyncBadge';
import { TimerBar } from './TimerBar';
import { Banner, Button, Card, PageHeader } from '../../../components/ui';
import { PageSkeleton } from '../../../components/AppShellLayout';

const DSA_TABS = [
  { to: '/dsa', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dsa/plan', label: 'Plan', icon: CalendarDays, end: false },
  { to: '/dsa/backlog', label: 'Backlog', icon: ClockAlert, end: false },
  { to: '/dsa/revisions', label: 'Revisions', icon: RefreshCw, end: false },
  { to: '/dsa/patterns', label: 'Patterns', icon: Layers, end: false },
  { to: '/dsa/notes', label: 'Notes', icon: FileText, end: false },
  { to: '/dsa/analytics', label: 'Mistakes', icon: BarChart3, end: false },
  { to: '/dsa/flashcards', label: 'Flashcards', icon: Sparkles, end: false },
  { to: '/dsa/mock', label: 'Mock', icon: Swords, end: false },
  { to: '/dsa/review', label: 'Weekly', icon: CalendarCheck2, end: false },
  { to: '/dsa/settings', label: 'DSA Settings', icon: Settings, end: false },
] as const;

export function DsaLayout() {
  const settings = useAppStore((s) => s.settings);
  const progress = useAppStore((s) => s.progress);
  const dataLoading = useAppStore((s) => s.dataLoading);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setAddProblemModalOpen = useAppStore((s) => s.setAddProblemModalOpen);
  const allProblems = useAllProblems();

  const [bannerDismissed, setBannerDismissed] = useState(false);

  const stats = useMemo(() => {
    const today = toDateKey();
    const todayPlanDay = getTodayPlanDay(settings.planStartDate, today);
    let backlog = 0;
    let dueRevisions = 0;
    let todayQuestions = 0;
    let doneToday = 0;
    let minToday = 0;

    for (const p of allProblems) {
      const prog = progress[p.id];
      const isBacklog = isEffectiveBacklog(p, prog, settings.planStartDate, today);
      if (isBacklog) backlog += 1;

      if (prog?.nextRevisionDate && prog.nextRevisionDate <= today && prog.status === 'done') {
        dueRevisions += 1;
      }

      if (prog?.status === 'done' && prog.doneDate === today) {
        doneToday += 1;
        minToday += prog.actualMin || p.estMin;
      } else if (
        prog?.status !== 'done' &&
        prog?.status !== 'skipped' &&
        !isBacklog &&
        getEffectiveDay(p, prog) === todayPlanDay
      ) {
        todayQuestions += 1;
      }
    }

    const goalReached =
      settings.dailyGoalType === 'questions'
        ? doneToday >= settings.dailyGoal
        : minToday >= settings.dailyGoal;

    const activityByDate = getSolvedDatesMap(progress);
    const streaks = computeStreaks(activityByDate, today);

    return {
      backlog,
      dueRevisions,
      todayQuestions,
      doneToday,
      minToday,
      goalReached,
      streaks,
    };
  }, [allProblems, progress, settings.planStartDate, settings.dailyGoal, settings.dailyGoalType]);

  return (
    <div className="space-y-5">
      <PageHeader
        section="DSA Tracker"
        title="DSA Tracker"
        subtitle="Keep what you've already built close to the rest of your workspace."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Quick search problems"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">
                ⌘K
              </kbd>
            </Button>
            <Button size="sm" onClick={() => setAddProblemModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Problem</span>
            </Button>
          </div>
        }
      />

      <Banner
        tone="green"
        eyebrow="A PLACE FOR WHAT YOU BUILT"
        headline="Your app, now part of your workspace."
        description="Striver's 180 12-day sprint tracker, spaced repetition, pattern sheets, and focus timer — unchanged under the hood."
        action={<SyncBadge />}
      />

      {/* Live summary strip: Today's focus + Streak */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card padding="sm" className="flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              <Target className="w-3.5 h-3.5 text-[var(--tag-green-text)]" />
              <span>Today&apos;s focus</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm font-medium text-[var(--text-primary)]">
              <Link to="/dsa/revisions" className="hover:underline">
                <strong>{stats.dueRevisions}</strong> due revisions
              </Link>
              <Link to="/dsa/plan" className="hover:underline">
                <strong>{stats.todayQuestions}</strong> today&apos;s questions
              </Link>
              <Link to="/dsa/backlog" className="hover:underline">
                <strong>{stats.backlog}</strong> backlog
              </Link>
            </div>
          </div>
        </Card>

        <Card padding="sm" className="flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>Streak</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm font-medium text-[var(--text-primary)]">
              <span>
                <strong>{stats.streaks.current}d</strong> current
              </span>
              <span className="text-[var(--text-secondary)]">
                <strong>{stats.streaks.longest}d</strong> longest
              </span>
              <span className="text-[var(--text-secondary)]">
                Today:{' '}
                <strong>
                  {settings.dailyGoalType === 'questions'
                    ? `${stats.doneToday}/${settings.dailyGoal}`
                    : `${stats.minToday}/${settings.dailyGoal}m`}
                </strong>
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Main Tracker Container with Secondary Top Tab Bar */}
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 px-3 sm:px-5 pt-3">
          <nav
            aria-label="DSA Tracker sections"
            className="flex items-center gap-1 overflow-x-auto pb-3 no-scrollbar"
          >
            {DSA_TABS.map((item) => {
              const Icon = item.icon;
              const badge =
                item.to === '/dsa/backlog' && stats.backlog > 0
                  ? stats.backlog
                  : item.to === '/dsa/revisions' && stats.dueRevisions > 0
                  ? stats.dueRevisions
                  : null;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition shrink-0 ${
                      isActive
                        ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {badge !== null && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500 text-white">
                      {badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <TimerBar />

        {!bannerDismissed && (stats.dueRevisions > 0 || !stats.goalReached) && (
          <div className="px-4 sm:px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 text-xs flex items-center justify-between gap-2 text-amber-800 dark:text-amber-300">
            <div className="flex items-center gap-2 flex-wrap">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>
                {stats.dueRevisions > 0 && (
                  <>
                    <strong>{stats.dueRevisions}</strong> revision
                    {stats.dueRevisions === 1 ? '' : 's'} due today.{' '}
                  </>
                )}
                {!stats.goalReached && (
                  <>
                    Today&apos;s goal:{' '}
                    {settings.dailyGoalType === 'questions'
                      ? `${stats.doneToday}/${settings.dailyGoal} questions`
                      : `${stats.minToday}/${settings.dailyGoal} min`}
                    .
                  </>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss reminder"
              className="p-0.5 hover:opacity-75"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="p-4 sm:p-6 dsa-themed">
          {dataLoading ? (
            <PageSkeleton />
          ) : (
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          )}
        </div>
      </Card>
    </div>
  );
}
