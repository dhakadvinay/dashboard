import { useMemo, useState } from 'react';
import { CalendarArrowUp, CalendarRange, CheckCircle2, ClockAlert } from 'lucide-react';
import { Button, Card, EmptyState } from '../../../components/ui';
import { formatShortDate, getDayDate, getTodayPlanDay, toDateKey } from '../../dsa/lib/date';
import { isPlanTaskEffectiveBacklog } from '../lib/planUtils';
import { usePlansStore } from '../store/usePlansStore';
import type { PlanDoc, PlanTaskDoc } from '../types';
import { PlanTaskRow } from './PlanTaskRow';

interface PlanBacklogTabProps {
  plan: PlanDoc;
  tasks: PlanTaskDoc[];
}

export function PlanBacklogTab({ plan, tasks }: PlanBacklogTabProps) {
  const rescheduleTask = usePlansStore((s) => s.rescheduleTask);
  const moveAllPlanBacklogToToday = usePlansStore((s) => s.moveAllPlanBacklogToToday);
  const spreadPlanBacklogOverDays = usePlansStore((s) => s.spreadPlanBacklogOverDays);
  const updatePlanMeta = usePlansStore((s) => s.updatePlanMeta);

  const [spreadDays, setSpreadDays] = useState(3);
  const [dailyMinGoal, setDailyMinGoal] = useState(plan.dailyMinutesGoal ?? 120);
  const [busy, setBusy] = useState(false);

  const today = toDateKey();
  const todayDay = plan.startDate
    ? Math.max(1, Math.min(Math.max(1, plan.totalDays), getTodayPlanDay(plan.startDate, today)))
    : 1;

  const grouped = useMemo(() => {
    const map: Record<number, PlanTaskDoc[]> = {};
    for (const t of tasks) {
      if (isPlanTaskEffectiveBacklog(t, plan.startDate, today)) {
        if (!map[t.day]) map[t.day] = [];
        map[t.day].push(t);
      }
    }
    return map;
  }, [tasks, plan.startDate, today]);

  const origDays = Object.keys(grouped)
    .map(Number)
    .sort((a, b) => a - b);
  const totalBacklog = origDays.reduce((acc, d) => acc + grouped[d].length, 0);
  const totalMin = origDays.reduce(
    (acc, d) => acc + grouped[d].reduce((s, t) => s + (t.estMinutes ?? 30), 0),
    0
  );

  const handleMoveAll = async () => {
    setBusy(true);
    try {
      await moveAllPlanBacklogToToday(plan.id);
    } finally {
      setBusy(false);
    }
  };

  const handleSpread = async () => {
    setBusy(true);
    try {
      if (dailyMinGoal !== plan.dailyMinutesGoal) {
        await updatePlanMeta(plan.id, { dailyMinutesGoal: dailyMinGoal });
      }
      await spreadPlanBacklogOverDays(plan.id, spreadDays, dailyMinGoal);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card padding="md" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <ClockAlert className="w-5 h-5 text-rose-500" />
            <span>Backlog Queue</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Unfinished tasks from past dates or marked as backlog ·{' '}
            <strong>{totalBacklog}</strong> item{totalBacklog === 1 ? '' : 's'} (~{totalMin}m)
          </p>
        </div>

        {totalBacklog > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={busy} onClick={() => void handleMoveAll()}>
              <CalendarArrowUp className="w-3.5 h-3.5" />
              <span>Move all to today (Day {todayDay})</span>
            </Button>

            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-1.5 text-xs">
              <span className="text-[var(--text-muted)] pl-1">Spread over</span>
              <input
                type="number"
                min={1}
                max={30}
                value={spreadDays}
                onChange={(e) =>
                  setSpreadDays(Math.max(1, Math.min(30, Number(e.target.value) || 3)))
                }
                aria-label="Days to spread backlog over"
                className="w-12 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-xs text-center"
              />
              <span className="text-[var(--text-muted)]">days @</span>
              <input
                type="number"
                min={30}
                max={720}
                step={15}
                value={dailyMinGoal}
                onChange={(e) =>
                  setDailyMinGoal(Math.max(30, Math.min(720, Number(e.target.value) || 120)))
                }
                aria-label="Daily minutes goal for backlog spreading"
                className="w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-xs text-center"
              />
              <span className="text-[var(--text-muted)]">m/day</span>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void handleSpread()}>
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Spread evenly</span>
              </Button>
            </div>
          </div>
        )}
      </Card>

      {totalBacklog === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-5 h-5 text-[var(--tag-green-text)]" />}
          title="Zero backlog"
          description="All past-due tasks in this plan are caught up."
        />
      ) : (
        <div className="space-y-4">
          {origDays.map((origDay) => {
            const list = grouped[origDay];
            const origDate = plan.startDate ? getDayDate(plan.startDate, origDay) : null;
            return (
              <Card key={origDay} padding="md" className="space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">
                    Originally Day {origDay}
                    {origDate ? ` (${formatShortDate(origDate)})` : ''}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {list.length} task{list.length === 1 ? '' : 's'} pending
                  </p>
                </div>

                <div className="space-y-2.5">
                  {list.map((t) => (
                    <div key={t.id} className="space-y-1.5">
                      <PlanTaskRow
                        planId={plan.id}
                        planStartDate={plan.startDate}
                        task={t}
                        totalDays={plan.totalDays}
                      />
                      <div className="flex flex-wrap items-center justify-end gap-2 pr-1 text-[11px]">
                        <span className="text-[var(--text-muted)]">Reschedule to:</span>
                        <button
                          type="button"
                          onClick={() => rescheduleTask(plan.id, t.id, todayDay)}
                          className="px-2.5 py-0.5 rounded-full bg-[var(--tag-green-bg)] text-[var(--tag-green-text)] font-semibold hover:opacity-90"
                        >
                          Today (Day {todayDay})
                        </button>
                        <select
                          aria-label={`Reschedule ${t.title} to day`}
                          value={t.rescheduledTo ?? ''}
                          onChange={(e) =>
                            rescheduleTask(
                              plan.id,
                              t.id,
                              e.target.value ? Number(e.target.value) : null
                            )
                          }
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px]"
                        >
                          <option value="">Pick day...</option>
                          {Array.from({ length: Math.max(1, plan.totalDays) }, (_, i) => i + 1).map(
                            (d) => (
                              <option key={d} value={d}>
                                Day {d}
                                {plan.startDate
                                  ? ` (${formatShortDate(getDayDate(plan.startDate, d))})`
                                  : ''}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
