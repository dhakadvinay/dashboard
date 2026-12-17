import { sanitizeHttpUrl } from '../../../lib/urlUtils';
import { addDays, getDayDate, toDateKey } from '../../dsa/lib/date';
import {
  computeInitialRevisionSchedule,
  computeNextRevision,
} from '../../dsa/lib/sm2';
import type { ProblemProgress } from '../../dsa/types';
import type { PlanImportData } from '../schema';
import type {
  PlanDayDoc,
  PlanDoc,
  PlanResource,
  PlanTaskDoc,
  PlanTaskStatus,
} from '../types';

export function resolvePlanResourceUrl(res: PlanResource): {
  href: string | null;
  isSearchLink: boolean;
} {
  const safeDirect = sanitizeHttpUrl(res.url);
  if (safeDirect) {
    return { href: safeDirect, isSearchLink: false };
  }
  if (res.searchQuery && res.searchQuery.trim()) {
    return {
      href: `https://www.google.com/search?q=${encodeURIComponent(res.searchQuery.trim())}`,
      isSearchLink: true,
    };
  }
  return { href: null, isSearchLink: false };
}

export function getFirstTaskLink(task: PlanTaskDoc): {
  href: string | null;
  isSearchLink: boolean;
} {
  for (const r of task.resources || []) {
    const resolved = resolvePlanResourceUrl(r);
    if (resolved.href) return resolved;
  }
  for (const u of task.userLinks || []) {
    const safe = sanitizeHttpUrl(u.url);
    if (safe) return { href: safe, isSearchLink: false };
  }
  return { href: null, isSearchLink: false };
}

export function hasPlanTaskNotes(task: PlanTaskDoc): boolean {
  return Boolean(
    task.learnings.trim() ||
      task.mistakes.trim() ||
      task.approach.trim() ||
      (task.planNotes && task.planNotes.trim()) ||
      (task.userLinks && task.userLinks.length > 0)
  );
}

export function getPlanTaskEffectiveDay(task: PlanTaskDoc): number {
  return task.rescheduledTo ?? task.day;
}

export function getPlanEffectiveStartDate(plan: PlanDoc): string {
  return plan.startDate || plan.createdAt.slice(0, 10) || toDateKey();
}

export function isPlanTaskEffectiveBacklog(
  task: PlanTaskDoc,
  planStartDate: string | null,
  today: string = toDateKey()
): boolean {
  if (task.status === 'done' || task.status === 'skipped') return false;
  if (task.status === 'backlog') return true;
  if (!planStartDate) return false;
  const effDay = getPlanTaskEffectiveDay(task);
  const scheduledDate = getDayDate(planStartDate, effDay);
  return scheduledDate < today;
}

export function getPlanTaskEffectiveStatus(
  task: PlanTaskDoc,
  planStartDate: string | null,
  today: string = toDateKey()
): PlanTaskStatus {
  if (task.status === 'done' || task.status === 'skipped') return task.status;
  if (isPlanTaskEffectiveBacklog(task, planStartDate, today)) return 'backlog';
  return task.status;
}

export function computePlanInitialRevision(
  doneDate: string,
  confidence: number,
  needsRevision: boolean
) {
  return computeInitialRevisionSchedule(doneDate, confidence, needsRevision);
}

export function computePlanNextRevision(
  task: PlanTaskDoc,
  rating: 'easy' | 'medium' | 'hard',
  today: string = toDateKey()
) {
  const pseudoProgress = {
    confidence: task.confidence,
    needsRevision: task.needsRevision,
    revisionIntervalDays: task.revisionIntervalDays || 1,
    revisionEase: task.revisionEase || 2.5,
    revisionsDone: task.revisionsDone || [],
  } as unknown as ProblemProgress;
  return computeNextRevision(pseudoProgress, rating, today);
}

export function formatMinutesLabel(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function computeCurrentOrNextDay(plan: PlanDoc, today: string = toDateKey()): number {
  if (!plan.startDate) return 1;
  const start = plan.startDate;
  if (today < start) return 1;
  const totalDays = Math.max(1, plan.totalDays);
  for (let d = 1; d <= totalDays; d += 1) {
    if (getDayDate(start, d) === today) return d;
  }
  return totalDays;
}

export function getPlanSolvedDatesMap(tasks: PlanTaskDoc[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const t of tasks) {
    if (t.status === 'done' && t.doneDate) {
      counts[t.doneDate] = (counts[t.doneDate] || 0) + 1;
    }
    for (const rev of t.revisionsDone || []) {
      if (rev.date) {
        counts[rev.date] = (counts[rev.date] || 0) + 1;
      }
    }
  }
  return counts;
}

export function buildPlanSchemaExportJson(
  plan: PlanDoc,
  days: PlanDayDoc[],
  tasks: PlanTaskDoc[],
  includeProgress: boolean
): Record<string, unknown> {
  const sortedDays = [...days].sort((a, b) => a.day - b.day);
  const base: PlanImportData = {
    schemaVersion: 1,
    title: plan.title,
    description: plan.description,
    category: plan.category,
    startDate: plan.startDate,
    tags: plan.tags,
    days: sortedDays.map((d) => {
      const dayTasks = tasks
        .filter((t) => t.day === d.day)
        .sort((a, b) => a.order - b.order);
      const computedSum = dayTasks.reduce((s, t) => s + (t.estMinutes ?? 0), 0);
      return {
        day: d.day,
        title: d.title,
        goal: d.goal,
        estMinutes: d.estMinutes ?? (computedSum > 0 ? computedSum : null),
        checkpoint: d.checkpoint,
        tasks: dayTasks.map((t) => ({
          title: t.title,
          type: t.type,
          topic: t.topic,
          estMinutes: t.estMinutes,
          difficulty: t.difficulty,
          source: t.source,
          resources: t.resources,
          notes: t.planNotes,
        })),
      };
    }),
  };

  if (!includeProgress) return base;

  return {
    ...base,
    progressSnapshot: {
      exportedAt: new Date().toISOString(),
      status: plan.status,
      doneTasks: plan.doneTasks,
      totalTasks: plan.totalTasks,
      dayCheckpoints: sortedDays.map((d) => ({
        day: d.day,
        checkpointStatus: d.checkpointStatus,
      })),
      taskProgress: tasks.map((t) => ({
        day: t.day,
        order: t.order,
        title: t.title,
        status: t.status,
        doneDate: t.doneDate,
        actualMin: t.actualMin,
        confidence: t.confidence,
        needsRevision: t.needsRevision,
        approach: t.approach,
        learnings: t.learnings,
        mistakes: t.mistakes,
        userLinks: t.userLinks,
        revisionsDone: t.revisionsDone,
        nextRevisionDate: t.nextRevisionDate,
        rescheduledTo: t.rescheduledTo,
      })),
    },
  };
}

export function exportPlanNotesAsMarkdown(
  plan: PlanDoc,
  days: PlanDayDoc[],
  tasks: PlanTaskDoc[]
): string {
  const lines: string[] = [
    `# ${plan.title}`,
    `- **Category:** ${plan.category} | **Progress:** ${plan.doneTasks}/${plan.totalTasks} tasks`,
    plan.description ? `- **Description:** ${plan.description}` : '',
    plan.startDate ? `- **Start date:** ${plan.startDate}` : '',
    '',
  ].filter((l) => l !== '');

  const sortedDays = [...days].sort((a, b) => a.day - b.day);
  for (const d of sortedDays) {
    const dayDate = plan.startDate ? ` (${getDayDate(plan.startDate, d.day)})` : '';
    lines.push(`## Day ${d.day}: ${d.title}${dayDate}`);
    if (d.goal) lines.push(`> Goal: ${d.goal}`);
    if (d.checkpoint) {
      lines.push(
        `- **Checkpoint:** ${d.checkpoint}${
          d.checkpointStatus ? ` [${d.checkpointStatus === 'got_it' ? 'Got it' : 'Need review'}]` : ''
        }`
      );
    }
    lines.push('');

    const dayTasks = tasks
      .filter((t) => getPlanTaskEffectiveDay(t) === d.day)
      .sort((a, b) => a.order - b.order);

    for (const t of dayTasks) {
      const check = t.status === 'done' ? 'x' : ' ';
      lines.push(
        `- [${check}] **${t.title}** (${t.type}${t.topic ? ` · ${t.topic}` : ''}${
          t.estMinutes ? ` · ${t.estMinutes}m` : ''
        }${t.actualMin ? ` · ${t.actualMin}m actual` : ''})`
      );
      if (t.planNotes?.trim()) lines.push(`  - Plan note: ${t.planNotes.trim()}`);
      if (t.approach.trim()) lines.push(`  - **Approach:** ${t.approach.trim()}`);
      if (t.learnings.trim()) lines.push(`  - **What I learned:** ${t.learnings.trim()}`);
      if (t.mistakes.trim()) lines.push(`  - **Mistakes:** ${t.mistakes.trim()}`);
      if (t.userLinks?.length) {
        for (const l of t.userLinks) {
          lines.push(`  - Link: [${l.label}](${l.url})`);
        }
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function rebalanceBacklogDistribution(
  backlogTasks: PlanTaskDoc[],
  allTasks: PlanTaskDoc[],
  startDay: number,
  numDays: number,
  dailyMinutesBudget: number
): Map<string, number> {
  const n = Math.max(1, Math.min(30, numDays));
  const budget = Math.max(30, dailyMinutesBudget);

  const buckets = Array.from({ length: n }, (_, i) => ({
    day: startDay + i,
    minutes: 0,
  }));

  const backlogIds = new Set(backlogTasks.map((t) => t.id));
  for (const t of allTasks) {
    if (backlogIds.has(t.id)) continue;
    if (t.status === 'done' || t.status === 'skipped') continue;
    const effDay = getPlanTaskEffectiveDay(t);
    const b = buckets.find((x) => x.day === effDay);
    if (b) b.minutes += t.estMinutes ?? 30;
  }

  const sorted = [...backlogTasks].sort(
    (a, b) => (b.estMinutes ?? 30) - (a.estMinutes ?? 30)
  );
  const assignments = new Map<string, number>();

  for (const t of sorted) {
    buckets.sort((a, b) => {
      const aOver = a.minutes > budget ? 1 : 0;
      const bOver = b.minutes > budget ? 1 : 0;
      if (aOver !== bOver) return aOver - bOver;
      return a.minutes - b.minutes || a.day - b.day;
    });
    const target = buckets[0];
    target.minutes += t.estMinutes ?? 30;
    assignments.set(t.id, target.day);
  }

  return assignments;
}

export function computeProjectedEndDate(
  plan: PlanDoc,
  tasks: PlanTaskDoc[],
  today: string = toDateKey()
): { label: string; pacePerDay: number } {
  const remaining = tasks.filter((t) => t.status !== 'done' && t.status !== 'skipped').length;
  if (remaining === 0 && tasks.length > 0) {
    return { label: 'Completed!', pacePerDay: 0 };
  }
  const solvedMap = getPlanSolvedDatesMap(tasks);
  let last7 = 0;
  for (let i = 0; i < 7; i += 1) {
    last7 += solvedMap[addDays(today, -i)] || 0;
  }
  const pacePerDay = last7 / 7;
  if (pacePerDay <= 0) {
    if (plan.startDate && plan.totalDays > 0) {
      return {
        label: `Scheduled: ${getDayDate(plan.startDate, plan.totalDays)}`,
        pacePerDay: 0,
      };
    }
    return { label: 'Complete a few tasks to estimate', pacePerDay: 0 };
  }
  const estDaysLeft = Math.ceil(remaining / pacePerDay);
  return {
    label: addDays(today, estDaysLeft),
    pacePerDay,
  };
}
