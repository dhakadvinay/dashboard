import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import {
  addDays,
  formatShortDate,
  getDayLabel,
  getTodayPlanDay,
  getWeekStart,
  toDateKey,
} from '../lib/date';
import {
  computeIndependentRate,
  computeStreaks,
  getEffectiveDay,
  getSolvedDatesMap,
  isEffectiveBacklog,
} from '../lib/progressUtils';
import {
  ActivityHeatmap,
  DonePerDayChart,
  HorizontalBarList,
  ProgressRing,
} from '../components/SvgCharts';
import { ProblemRow } from '../components/ProblemRow';

export function DashboardPage() {
  const settings = useAppStore((s) => s.settings);
  const progress = useAppStore((s) => s.progress);
  const allProblems = useAllProblems();

  const stats = useMemo(() => {
    const today = toDateKey();
    const todayPlanDay = getTodayPlanDay(settings.planStartDate, today);
    const weekStart = getWeekStart(today);

    let doneCount = 0;
    let backlogCount = 0;
    let dueRevCount = 0;
    let doneTodayCount = 0;
    let minToday = 0;
    let totalEstMin = 0;
    let totalActualMin = 0;
    let doneEstMin = 0;
    let weekSolved = 0;

    const topicTotals: Record<string, { done: number; total: number }> = {};
    const patternTotals: Record<string, { done: number; total: number }> = {};
    const dayStats: Record<number, { done: number; total: number }> = {};

    const dueRevisionsList = [];
    const backlogList = [];
    const todayNewList = [];

    for (const p of allProblems) {
      const prog = progress[p.id];
      const isDone = prog?.status === 'done';
      totalEstMin += p.estMin;

      if (!topicTotals[p.topic]) topicTotals[p.topic] = { done: 0, total: 0 };
      topicTotals[p.topic].total += 1;
      if (!patternTotals[p.pattern]) patternTotals[p.pattern] = { done: 0, total: 0 };
      patternTotals[p.pattern].total += 1;

      const effDay = getEffectiveDay(p, prog);
      if (effDay >= 1 && effDay <= 12) {
        if (!dayStats[effDay]) dayStats[effDay] = { done: 0, total: 0 };
        dayStats[effDay].total += 1;
        if (isDone) dayStats[effDay].done += 1;
      }

      if (isDone) {
        doneCount += 1;
        doneEstMin += p.estMin;
        totalActualMin += prog.actualMin || p.estMin;
        topicTotals[p.topic].done += 1;
        patternTotals[p.pattern].done += 1;

        if (prog.doneDate === today) {
          doneTodayCount += 1;
          minToday += prog.actualMin || p.estMin;
        }
        if (prog.doneDate && prog.doneDate >= weekStart && prog.doneDate <= today) {
          weekSolved += 1;
        }
        if (prog.nextRevisionDate && prog.nextRevisionDate <= today) {
          dueRevCount += 1;
          dueRevisionsList.push(p);
        }
      } else {
        if (prog?.actualMin) totalActualMin += prog.actualMin;
        if (isEffectiveBacklog(p, prog, settings.planStartDate, today)) {
          backlogCount += 1;
          backlogList.push(p);
        } else if (effDay === todayPlanDay && prog?.status !== 'skipped') {
          todayNewList.push(p);
        }
      }
    }

    const activityByDate = getSolvedDatesMap(progress);
    const streaks = computeStreaks(activityByDate, today);
    const indep = computeIndependentRate(progress);

    // Projected completion based on recent 7-day pace
    let last7Solved = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(today, -i);
      last7Solved += activityByDate[d] || 0;
    }
    const pacePerDay = last7Solved > 0 ? last7Solved / 7 : 0;
    const remaining = allProblems.length - doneCount;
    const projectedDate =
      remaining === 0
        ? 'Completed!'
        : pacePerDay > 0
        ? formatShortDate(addDays(today, Math.ceil(remaining / pacePerDay)))
        : 'Solve a few problems to estimate';

    // Today's focus: up to 5 items (due revisions first, then backlog, then today's new)
    const focusItems = [...dueRevisionsList, ...backlogList, ...todayNewList].slice(0, 5);

    const dayBars = Array.from({ length: 12 }, (_, idx) => {
      const day = idx + 1;
      return {
        label: day <= 7 ? `D${day}` : `S2·${day - 7}`,
        done: dayStats[day]?.done || 0,
        total: dayStats[day]?.total || 0,
      };
    });

    return {
      today,
      todayPlanDay,
      doneCount,
      total: allProblems.length,
      backlogCount,
      dueRevCount,
      doneTodayCount,
      minToday,
      totalEstMin,
      doneEstMin,
      totalActualMin,
      weekSolved,
      activityByDate,
      streaks,
      indep,
      pacePerDay,
      projectedDate,
      focusItems,
      dayBars,
      topicItems: Object.entries(topicTotals).map(([label, v]) => ({
        label,
        value: v.done,
        max: v.total,
        rightLabel: `${v.done}/${v.total}`,
      })),
      patternItems: Object.entries(patternTotals)
        .sort((a, b) => b[1].total - a[1].total)
        .slice(0, 12)
        .map(([label, v]) => ({
          label,
          value: v.done,
          max: v.total,
          rightLabel: `${v.done}/${v.total}`,
        })),
    };
  }, [allProblems, progress, settings.planStartDate]);

  const goalVal =
    settings.dailyGoalType === 'questions' ? stats.doneTodayCount : stats.minToday;
  const goalPct = Math.min(100, Math.round((goalVal / Math.max(1, settings.dailyGoal)) * 100));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Plan started {formatShortDate(settings.planStartDate)} • Today is{' '}
            {stats.todayPlanDay >= 1 && stats.todayPlanDay <= 12
              ? getDayLabel(stats.todayPlanDay)
              : stats.todayPlanDay < 1
              ? `starts in ${1 - stats.todayPlanDay} day(s)`
              : `Day ${stats.todayPlanDay} (post-sprint review)`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/dsa/plan"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
          >
            Open Today&apos;s Plan
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Overall Ring */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex items-center gap-4">
          <ProgressRing done={stats.doneCount} total={stats.total} size={96} strokeWidth={9} />
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Overall Progress
            </div>
            <div className="text-lg font-bold">
              {stats.doneCount} / {stats.total}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {stats.backlogCount} backlog • {stats.dueRevCount} due rev
            </div>
          </div>
        </div>

        {/* Today's Goal */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-indigo-400" />
              Today&apos;s Goal
            </span>
            <span className="text-xs font-bold text-indigo-500">{goalPct}%</span>
          </div>
          <div>
            <div className="text-2xl font-bold">
              {goalVal}
              <span className="text-sm font-normal text-slate-400">
                {' '}
                / {settings.dailyGoal}{' '}
                {settings.dailyGoalType === 'questions' ? 'problems' : 'min'}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Independent solve rate: <strong>{stats.indep.rate}%</strong> ({stats.indep.solvedAlone}/
            {stats.indep.totalAttempts})
          </div>
        </div>

        {/* Streaks */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col justify-between space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-400" />
            Consistency Streak
          </div>
          <div className="flex items-baseline gap-4">
            <div>
              <div className="text-2xl font-bold text-amber-500">{stats.streaks.current}d</div>
              <div className="text-xs text-slate-400">Current streak</div>
            </div>
            <div className="border-l border-slate-200 dark:border-slate-800 pl-4">
              <div className="text-2xl font-bold">{stats.streaks.longest}d</div>
              <div className="text-xs text-slate-400">Longest streak</div>
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            This week: <strong>{stats.weekSolved}</strong> solved
          </div>
        </div>

        {/* Pace & Time */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col justify-between space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Pace &amp; Time
          </div>
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Est. Finish: <span className="text-emerald-500">{stats.projectedDate}</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Actual vs Est (solved): {stats.totalActualMin}m vs {stats.doneEstMin}m
            </div>
            <div>7-day pace: {stats.pacePerDay.toFixed(1)} problems/day</div>
          </div>
        </div>
      </div>

      {/* Today's Focus + Weekly Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                Today&apos;s Focus
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Prioritized: due revisions first, then backlog, then today&apos;s new problems.
              </p>
            </div>
            <Link to="/dsa/revisions" className="text-xs text-indigo-500 hover:underline font-medium">
              All revisions →
            </Link>
          </div>

          {stats.focusItems.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Nothing urgent queued for right now! Jump into the{' '}
              <Link to="/dsa/plan" className="text-indigo-500 underline">
                Day-wise Plan
              </Link>{' '}
              or try a{' '}
              <Link to="/dsa/mock" className="text-indigo-500 underline">
                Mock Interview
              </Link>
              .
            </div>
          ) : (
            <div className="space-y-2">
              {stats.focusItems.map((p) => (
                <ProblemRow key={p.id} problem={p} progress={progress[p.id]} />
              ))}
            </div>
          )}
        </div>

        {/* Weekly Summary Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                Weekly Summary
              </h2>
              <Link to="/dsa/review" className="text-xs text-indigo-500 hover:underline font-medium">
                Weekly review →
              </Link>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Week starting {formatShortDate(getWeekStart(stats.today))}
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 p-3">
                <div className="text-xl font-bold text-emerald-500">{stats.weekSolved}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Solved this week</div>
              </div>
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 p-3">
                <div className="text-xl font-bold text-rose-500">{stats.dueRevCount}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Due revisions</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <div className="font-semibold text-indigo-500 flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" /> Retention Tip
            </div>
            <p className="leading-relaxed">
              Rate problems honestly (1–5 confidence). Any problem with confidence ≤ 3 or flagged
              automatically enters your +1/+3/+7/+14/+30d SM-2 revision queue.
            </p>
          </div>
        </div>
      </div>

      {/* Heatmap & 12-day Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-semibold">Activity Heatmap</h2>
          <ActivityHeatmap activityByDate={stats.activityByDate} weeks={16} />
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-semibold">12-Day Plan Completion</h2>
          <DonePerDayChart days={stats.dayBars} />
        </div>
      </div>

      {/* Topic & Pattern Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-semibold">Progress by Topic</h2>
          <HorizontalBarList items={stats.topicItems} barClass="bg-emerald-500" />
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Top Patterns Progress</h2>
            <Link to="/dsa/patterns" className="text-xs text-indigo-500 hover:underline">
              Cheat Sheet →
            </Link>
          </div>
          <HorizontalBarList items={stats.patternItems} barClass="bg-indigo-500" />
        </div>
      </div>
    </div>
  );
}
