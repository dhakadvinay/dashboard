import { useMemo, useState } from 'react';
import { CalendarArrowUp, CalendarRange, CheckCircle2, ClockAlert } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import {
  formatShortDate,
  getDayDate,
  getDayLabel,
  getTodayPlanDay,
  toDateKey,
} from '../lib/date';
import { isEffectiveBacklog } from '../lib/progressUtils';
import { ProblemRow } from '../components/ProblemRow';
import { Problem } from '../types';

export function BacklogPage() {
  const settings = useAppStore((s) => s.settings);
  const progress = useAppStore((s) => s.progress);
  const rescheduleProblem = useAppStore((s) => s.rescheduleProblem);
  const moveAllBacklogToToday = useAppStore((s) => s.moveAllBacklogToToday);
  const spreadBacklogOverDays = useAppStore((s) => s.spreadBacklogOverDays);
  const allProblems = useAllProblems();

  const [spreadDays, setSpreadDays] = useState(3);
  const [busy, setBusy] = useState(false);

  const today = toDateKey();
  const todayDay = Math.max(1, getTodayPlanDay(settings.planStartDate, today));

  const grouped = useMemo(() => {
    const map: Record<number, Problem[]> = {};
    for (const p of allProblems) {
      if (isEffectiveBacklog(p, progress[p.id], settings.planStartDate, today)) {
        if (!map[p.day]) map[p.day] = [];
        map[p.day].push(p);
      }
    }
    return map;
  }, [allProblems, progress, settings.planStartDate, today]);

  const origDays = Object.keys(grouped)
    .map(Number)
    .sort((a, b) => a - b);
  const totalBacklog = origDays.reduce((acc, d) => acc + grouped[d].length, 0);
  const totalMin = origDays.reduce(
    (acc, d) => acc + grouped[d].reduce((s, p) => s + p.estMin, 0),
    0
  );

  const handleMoveAll = async () => {
    setBusy(true);
    try {
      await moveAllBacklogToToday();
    } finally {
      setBusy(false);
    }
  };

  const handleSpread = async () => {
    setBusy(true);
    try {
      await spreadBacklogOverDays(spreadDays);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
            <ClockAlert className="w-6 h-6 text-rose-500" />
            Backlog Queue
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Unfinished problems from past dates or manually flagged as backlog •{' '}
            <strong>{totalBacklog}</strong> items (~{totalMin}m)
          </p>
        </div>

        {totalBacklog > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleMoveAll()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition disabled:opacity-50"
            >
              <CalendarArrowUp className="w-4 h-4" />
              Move all to Today (Day {todayDay})
            </button>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
              <span className="text-xs text-slate-500 pl-2">Spread over</span>
              <input
                type="number"
                min={1}
                max={14}
                value={spreadDays}
                onChange={(e) =>
                  setSpreadDays(Math.max(1, Math.min(14, Number(e.target.value) || 3)))
                }
                aria-label="Number of days to spread backlog over"
                className="w-12 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs text-center"
              />
              <span className="text-xs text-slate-500">days</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSpread()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50"
              >
                <CalendarRange className="w-3.5 h-3.5" />
                Smart Rebalance
              </button>
            </div>
          </div>
        )}
      </div>

      {totalBacklog === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <div className="text-base font-semibold">Zero Backlog!</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            You are completely caught up with your schedule. Keep the momentum going!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {origDays.map((origDay) => {
            const list = grouped[origDay];
            const origDate = getDayDate(settings.planStartDate, origDay);
            return (
              <section
                key={origDay}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-rose-500">
                      Originally {getDayLabel(origDay)} ({formatShortDate(origDate)})
                    </h2>
                    <p className="text-xs text-slate-400">
                      {list.length} problem{list.length === 1 ? '' : 's'} pending
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {list.map((p) => (
                    <div key={p.id} className="space-y-1.5">
                      <ProblemRow problem={p} progress={progress[p.id]} />
                      <div className="flex items-center justify-end gap-2 pr-2 text-[11px]">
                        <span className="text-slate-400">Reschedule to:</span>
                        <button
                          type="button"
                          onClick={() => rescheduleProblem(p.id, todayDay)}
                          className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-500 hover:bg-indigo-500/25 font-medium"
                        >
                          Today (Day {todayDay})
                        </button>
                        <select
                          value={progress[p.id]?.rescheduledTo ?? ''}
                          onChange={(e) => {
                            const val = e.target.value ? Number(e.target.value) : null;
                            rescheduleProblem(p.id, val);
                          }}
                          aria-label={`Reschedule ${p.title} to day`}
                          className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-0.5 text-[11px]"
                        >
                          <option value="">Pick day...</option>
                          {Array.from({ length: 16 }, (_, i) => i + 1).map((d) => (
                            <option key={d} value={d}>
                              Day {d} ({formatShortDate(getDayDate(settings.planStartDate, d))})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
