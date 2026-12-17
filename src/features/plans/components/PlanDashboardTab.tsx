import { useMemo } from 'react';
import { Clock, Flame, TrendingUp } from 'lucide-react';
import { Card } from '../../../components/ui';
import { computeStreaks } from '../../dsa/lib/progressUtils';
import { formatShortDate, toDateKey } from '../../dsa/lib/date';
import {
  computeProjectedEndDate,
  formatMinutesLabel,
  getPlanSolvedDatesMap,
  getPlanTaskEffectiveDay,
} from '../lib/planUtils';
import type { PlanDayDoc, PlanDoc, PlanTaskDoc } from '../types';
import { HorizontalBarList, PlanDonePerDayChart, ProgressRing } from './PlanCharts';

interface PlanDashboardTabProps {
  plan: PlanDoc;
  days: PlanDayDoc[];
  tasks: PlanTaskDoc[];
}

export function PlanDashboardTab({ plan, days, tasks }: PlanDashboardTabProps) {
  const stats = useMemo(() => {
    const today = toDateKey();
    let doneCount = 0;
    let totalEstMin = 0;
    let totalActualMin = 0;
    let doneEstMin = 0;

    const topicTotals: Record<string, { done: number; total: number }> = {};
    const dayStats: Record<number, { done: number; total: number }> = {};

    for (const t of tasks) {
      const isDone = t.status === 'done';
      const est = t.estMinutes ?? 0;
      totalEstMin += est;
      totalActualMin += t.actualMin || 0;

      const topicKey = t.topic || 'General';
      if (!topicTotals[topicKey]) topicTotals[topicKey] = { done: 0, total: 0 };
      topicTotals[topicKey].total += 1;

      const effDay = getPlanTaskEffectiveDay(t);
      if (!dayStats[effDay]) dayStats[effDay] = { done: 0, total: 0 };
      dayStats[effDay].total += 1;

      if (isDone) {
        doneCount += 1;
        doneEstMin += est;
        topicTotals[topicKey].done += 1;
        dayStats[effDay].done += 1;
      }
    }

    const activityByDate = getPlanSolvedDatesMap(tasks);
    const streaks = computeStreaks(activityByDate, today);
    const projection = computeProjectedEndDate(plan, tasks, today);

    const sortedDays = [...days].sort((a, b) => a.day - b.day);
    const dayBars = sortedDays.map((d) => ({
      label: `D${d.day}`,
      done: dayStats[d.day]?.done || 0,
      total: dayStats[d.day]?.total || 0,
    }));

    const topicItems = Object.entries(topicTotals)
      .sort((a, b) => b[1].total - a[1].total)
      .map(([label, v]) => ({
        label,
        value: v.done,
        max: v.total,
        rightLabel: `${v.done}/${v.total}`,
      }));

    return {
      doneCount,
      totalTasks: tasks.length,
      totalEstMin,
      doneEstMin,
      totalActualMin,
      streaks,
      projection,
      dayBars,
      topicItems,
    };
  }, [plan, days, tasks]);

  const projectedDisplay =
    /^\d{4}-\d{2}-\d{2}$/.test(stats.projection.label)
      ? formatShortDate(stats.projection.label)
      : stats.projection.label;

  return (
    <div className="space-y-5 dsa-themed">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card padding="md" className="flex items-center gap-4">
          <ProgressRing
            done={stats.doneCount}
            total={stats.totalTasks}
            size={92}
            strokeWidth={8}
            label="Done"
          />
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Completion
            </div>
            <div className="text-lg font-bold text-[var(--text-primary)]">
              {stats.doneCount} / {stats.totalTasks} tasks
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              {days.length} day{days.length === 1 ? '' : 's'} in plan
            </div>
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)] flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-500" />
            <span>Plan Streak</span>
          </div>
          <div className="flex items-baseline gap-5">
            <div>
              <div className="text-2xl font-bold text-amber-500">{stats.streaks.current}d</div>
              <div className="text-xs text-[var(--text-muted)]">Current</div>
            </div>
            <div className="border-l border-[var(--border-subtle)] pl-5">
              <div className="text-2xl font-bold text-[var(--text-primary)]">
                {stats.streaks.longest}d
              </div>
              <div className="text-xs text-[var(--text-muted)]">Longest</div>
            </div>
          </div>
          <div className="text-xs text-[var(--text-secondary)]">
            7-day pace: {stats.projection.pacePerDay.toFixed(1)} tasks/day
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)] flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-[var(--tag-green-text)]" />
            <span>Time &amp; Projection</span>
          </div>
          <div className="text-sm font-bold text-[var(--text-primary)]">
            Est. Finish: <span className="text-[var(--tag-green-text)]">{projectedDisplay}</span>
          </div>
          <div className="text-xs text-[var(--text-secondary)] space-y-0.5">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>
                Actual: {formatMinutesLabel(stats.totalActualMin)} vs Est. total:{' '}
                {formatMinutesLabel(stats.totalEstMin)}
              </span>
            </div>
            <div>Completed est. work: {formatMinutesLabel(stats.doneEstMin)}</div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="md" className="space-y-3">
          <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
            Done per Day
          </h3>
          {stats.dayBars.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No days in this plan yet.</p>
          ) : (
            <PlanDonePerDayChart days={stats.dayBars} />
          )}
        </Card>

        <Card padding="md" className="space-y-3">
          <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
            Progress by Topic
          </h3>
          {stats.topicItems.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Add tasks to see topic breakdown.</p>
          ) : (
            <HorizontalBarList
              items={stats.topicItems}
              barClass="bg-[var(--tag-green-text)]"
            />
          )}
        </Card>
      </div>
    </div>
  );
}
