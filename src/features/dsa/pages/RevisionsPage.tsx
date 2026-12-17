import { useMemo } from 'react';
import { CalendarCheck, ExternalLink, FileText, RefreshCw } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { diffDays, formatShortDate, toDateKey } from '../lib/date';
import { getProblemUrl } from '../lib/progressUtils';
import { Problem } from '../types';

export function RevisionsPage() {
  const progress = useAppStore((s) => s.progress);
  const reviewRevision = useAppStore((s) => s.reviewRevision);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const allProblems = useAllProblems();

  const today = toDateKey();

  const { overdue, dueToday, upcoming } = useMemo(() => {
    const overdueList: Problem[] = [];
    const todayList: Problem[] = [];
    const upcomingList: Problem[] = [];

    for (const p of allProblems) {
      const prog = progress[p.id];
      if (!prog || prog.status !== 'done' || !prog.nextRevisionDate) continue;
      if (prog.nextRevisionDate < today) overdueList.push(p);
      else if (prog.nextRevisionDate === today) todayList.push(p);
      else upcomingList.push(p);
    }

    // Weakest confidence first
    const sortByConfidence = (a: Problem, b: Problem) =>
      (progress[a.id]?.confidence || 0) - (progress[b.id]?.confidence || 0);

    overdueList.sort(sortByConfidence);
    todayList.sort(sortByConfidence);
    upcomingList.sort((a, b) =>
      (progress[a.id]?.nextRevisionDate || '').localeCompare(
        progress[b.id]?.nextRevisionDate || ''
      )
    );

    return { overdue: overdueList, dueToday: todayList, upcoming: upcomingList };
  }, [allProblems, progress, today]);

  const renderCard = (p: Problem, badge: string, badgeCls: string) => {
    const prog = progress[p.id];
    const url = getProblemUrl(p, prog);
    return (
      <div
        key={p.id}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold hover:text-indigo-500 inline-flex items-center gap-1"
            >
              <span>{p.title}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-60" />
            </a>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${badgeCls}`}>
              {badge}
            </span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>{p.topic}</span>
            <span>•</span>
            <span className="text-indigo-500 dark:text-indigo-300">{p.pattern}</span>
            <span>•</span>
            <span>Confidence: {prog?.confidence || 'Unset'}/5</span>
            <span>•</span>
            <span>Interval: {prog?.revisionIntervalDays || 1}d</span>
            <span>•</span>
            <span>Reviews done: {prog?.revisionsDone?.length || 0}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => openDrawer(p.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileText className="w-3.5 h-3.5" /> Notes
          </button>
          <button
            type="button"
            onClick={() => reviewRevision(p.id, 'hard')}
            className="px-3 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 text-rose-600 dark:text-rose-300 border border-rose-500/30 text-xs font-semibold transition"
          >
            Hard (1d)
          </button>
          <button
            type="button"
            onClick={() => reviewRevision(p.id, 'medium')}
            className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold transition"
          >
            Medium
          </button>
          <button
            type="button"
            onClick={() => reviewRevision(p.id, 'easy')}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition"
          >
            Easy
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
          <RefreshCw className="w-6 h-6 text-indigo-500" />
          Spaced Repetition Queue
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          SM-2 schedule (+1, +3, +7, +14, +30d) for solved problems marked &quot;Needs
          Revision&quot; or Confidence ≤ 3.
        </p>
      </div>

      {overdue.length === 0 && dueToday.length === 0 && upcoming.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center space-y-2">
          <CalendarCheck className="w-10 h-10 text-indigo-400 mx-auto" />
          <div className="text-base font-semibold">No Revisions Scheduled Yet</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Mark a solved problem with the Flag icon or set its confidence to 1–3 in the Notes
            drawer to add it to your spaced repetition queue.
          </p>
        </div>
      ) : (
        <>
          {overdue.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-rose-500 uppercase tracking-wider">
                Overdue ({overdue.length})
              </h2>
              <div className="space-y-2">
                {overdue.map((p) => {
                  const daysLate = diffDays(progress[p.id].nextRevisionDate!, today);
                  return renderCard(
                    p,
                    `${daysLate}d overdue`,
                    'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30'
                  );
                })}
              </div>
            </section>
          )}

          {dueToday.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-amber-500 uppercase tracking-wider">
                Due Today ({dueToday.length})
              </h2>
              <div className="space-y-2">
                {dueToday.map((p) =>
                  renderCard(
                    p,
                    'Due today',
                    'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30'
                  )
                )}
              </div>
            </section>
          )}

          {upcoming.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider">
                Upcoming ({upcoming.length})
              </h2>
              <div className="space-y-2">
                {upcoming.map((p) =>
                  renderCard(
                    p,
                    formatShortDate(progress[p.id].nextRevisionDate!),
                    'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-500/25'
                  )
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
