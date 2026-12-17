import { useMemo } from 'react';
import { CalendarCheck, FileText, RefreshCw } from 'lucide-react';
import { Button, Card, EmptyState, Tag } from '../../../components/ui';
import { diffDays, formatShortDate, toDateKey } from '../../dsa/lib/date';
import { usePlansStore } from '../store/usePlansStore';
import type { PlanDoc, PlanTaskDoc } from '../types';

interface PlanRevisionsTabProps {
  plan: PlanDoc;
  tasks: PlanTaskDoc[];
}

export function PlanRevisionsTab({ plan, tasks }: PlanRevisionsTabProps) {
  const reviewTaskRevision = usePlansStore((s) => s.reviewTaskRevision);
  const openTaskDrawer = usePlansStore((s) => s.openTaskDrawer);
  const today = toDateKey();

  const { overdue, dueToday, upcoming } = useMemo(() => {
    const overdueList: PlanTaskDoc[] = [];
    const todayList: PlanTaskDoc[] = [];
    const upcomingList: PlanTaskDoc[] = [];

    for (const t of tasks) {
      if (t.status !== 'done' || !t.nextRevisionDate) continue;
      if (t.nextRevisionDate < today) overdueList.push(t);
      else if (t.nextRevisionDate === today) todayList.push(t);
      else upcomingList.push(t);
    }

    const byConf = (a: PlanTaskDoc, b: PlanTaskDoc) =>
      (a.confidence || 0) - (b.confidence || 0);
    overdueList.sort(byConf);
    todayList.sort(byConf);
    upcomingList.sort((a, b) =>
      (a.nextRevisionDate || '').localeCompare(b.nextRevisionDate || '')
    );

    return { overdue: overdueList, dueToday: todayList, upcoming: upcomingList };
  }, [tasks, today]);

  const renderCard = (t: PlanTaskDoc, badge: string, tone: 'warning' | 'peach' | 'neutral') => (
    <Card
      key={t.id}
      padding="sm"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-[var(--text-primary)]">{t.title}</span>
          <Tag tone={tone}>{badge}</Tag>
        </div>
        <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
          <span>Day {t.day}</span>
          {t.topic && (
            <>
              <span>·</span>
              <span>{t.topic}</span>
            </>
          )}
          <span>·</span>
          <span>Confidence: {t.confidence || 'Unset'}/5</span>
          <span>·</span>
          <span>Interval: {t.revisionIntervalDays || 1}d</span>
          <span>·</span>
          <span>Reviews: {t.revisionsDone?.length || 0}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => openTaskDrawer({ planId: plan.id, taskId: t.id })}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Notes</span>
        </Button>
        <button
          type="button"
          onClick={() => reviewTaskRevision(plan.id, t.id, 'hard')}
          className="px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-xs font-semibold transition"
        >
          Hard (1d)
        </button>
        <button
          type="button"
          onClick={() => reviewTaskRevision(plan.id, t.id, 'medium')}
          className="px-3 py-1.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold transition"
        >
          Medium
        </button>
        <button
          type="button"
          onClick={() => reviewTaskRevision(plan.id, t.id, 'easy')}
          className="px-3 py-1.5 rounded-full bg-[var(--tag-green-bg)] hover:opacity-90 text-[var(--tag-green-text)] border border-[var(--border-strong)] text-xs font-semibold transition"
        >
          Easy
        </button>
      </div>
    </Card>
  );

  return (
    <div className="space-y-5">
      <Card padding="md" className="space-y-1">
        <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-[var(--tag-green-text)]" />
          <span>Spaced Revision Queue</span>
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Completed tasks marked &quot;Needs Revision&quot; or rated Confidence ≤ 3 come back at
          +1, +3, +7, +14, +30 days.
        </p>
      </Card>

      {overdue.length === 0 && dueToday.length === 0 && upcoming.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="w-5 h-5" />}
          title="No revisions scheduled yet"
          description="Flag any completed task for revision or set its confidence to 1–3 in the Notes drawer to add it here."
        />
      ) : (
        <div className="space-y-5">
          {overdue.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-rose-600 dark:text-rose-400">
                Overdue ({overdue.length})
              </h3>
              <div className="space-y-2">
                {overdue.map((t) => {
                  const daysLate = diffDays(t.nextRevisionDate!, today);
                  return renderCard(t, `${daysLate}d overdue`, 'warning');
                })}
              </div>
            </section>
          )}

          {dueToday.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-amber-700 dark:text-amber-300">
                Due Today ({dueToday.length})
              </h3>
              <div className="space-y-2">
                {dueToday.map((t) => renderCard(t, 'Due today', 'peach'))}
              </div>
            </section>
          )}

          {upcoming.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Upcoming ({upcoming.length})
              </h3>
              <div className="space-y-2">
                {upcoming.map((t) =>
                  renderCard(t, formatShortDate(t.nextRevisionDate!), 'neutral')
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
