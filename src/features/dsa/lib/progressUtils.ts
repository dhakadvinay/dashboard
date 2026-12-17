import {
  AttemptRecord,
  Problem,
  ProblemProgress,
  ProblemStatus,
  UserSettings,
} from '../types';
import { getDayDate, toDateKey } from './date';

export function createDefaultProgress(): ProblemProgress {
  return {
    status: 'todo',
    doneDate: null,
    attempts: [],
    actualMin: 0,
    difficultyFelt: 0,
    confidence: 0,
    needsRevision: false,
    approach: '',
    bruteApproach: '',
    betterApproach: '',
    optimalApproach: '',
    learnings: '',
    mistakes: '',
    mistakeTags: [],
    complexity: '',
    timeComplexity: '',
    spaceComplexity: '',
    code: '',
    language: 'cpp',
    customUrl: '',
    rescheduledTo: null,
    revisionsDone: [],
    nextRevisionDate: null,
    revisionIntervalDays: 0,
    revisionEase: 2.5,
    bookmarked: false,
    customTags: [],
    hints: { hint1: '', hint2: '', hint3: '' },
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultSettings(): UserSettings {
  return {
    planStartDate: toDateKey(),
    dailyGoalType: 'questions',
    dailyGoal: 12,
    theme: 'dark',
    reminderTime: '20:00',
    notificationsEnabled: false,
    patternNotes: {},
    weeklyPlans: {},
    updatedAt: new Date().toISOString(),
  };
}

export function getEffectiveDay(problem: Problem, progress?: ProblemProgress): number {
  return progress?.rescheduledTo ?? problem.day;
}

/**
 * Determines whether a problem is effectively in backlog:
 * - Explicitly set to 'backlog', OR
 * - Status is 'todo' or 'inprogress', and its effective scheduled date is strictly before today.
 */
export function isEffectiveBacklog(
  problem: Problem,
  progress: ProblemProgress | undefined,
  planStartDate: string,
  today: string = toDateKey()
): boolean {
  const status = progress?.status ?? 'todo';
  if (status === 'done' || status === 'skipped') return false;
  if (status === 'backlog') return true;
  const scheduledDay = getEffectiveDay(problem, progress);
  const scheduledDate = getDayDate(planStartDate, scheduledDay);
  return scheduledDate < today;
}

export function getEffectiveStatus(
  problem: Problem,
  progress: ProblemProgress | undefined,
  planStartDate: string,
  today: string = toDateKey()
): ProblemStatus {
  const raw = progress?.status ?? 'todo';
  if (raw === 'done' || raw === 'skipped') return raw;
  if (isEffectiveBacklog(problem, progress, planStartDate, today)) return 'backlog';
  return raw;
}

export function hasAnyNotes(progress?: ProblemProgress): boolean {
  if (!progress) return false;
  return Boolean(
    progress.approach.trim() ||
      progress.bruteApproach.trim() ||
      progress.betterApproach.trim() ||
      progress.optimalApproach.trim() ||
      progress.learnings.trim() ||
      progress.mistakes.trim() ||
      progress.code.trim() ||
      progress.complexity.trim() ||
      progress.timeComplexity.trim() ||
      progress.spaceComplexity.trim() ||
      progress.hints.hint1.trim() ||
      progress.hints.hint2.trim() ||
      progress.hints.hint3.trim()
  );
}

export function getProblemUrl(problem: Problem, progress?: ProblemProgress): string {
  const custom = progress?.customUrl?.trim();
  return custom || problem.url;
}

export function computeIndependentRate(progressMap: Record<string, ProblemProgress>): {
  totalAttempts: number;
  solvedAlone: number;
  rate: number;
} {
  let totalAttempts = 0;
  let solvedAlone = 0;
  for (const p of Object.values(progressMap)) {
    for (const a of p.attempts || []) {
      totalAttempts += 1;
      if (a.result === 'solved_alone') solvedAlone += 1;
    }
  }
  return {
    totalAttempts,
    solvedAlone,
    rate: totalAttempts > 0 ? Math.round((solvedAlone / totalAttempts) * 100) : 0,
  };
}

export function getSolvedDatesMap(progressMap: Record<string, ProblemProgress>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of Object.values(progressMap)) {
    if (p.status === 'done' && p.doneDate) {
      counts[p.doneDate] = (counts[p.doneDate] || 0) + 1;
    }
    for (const rev of p.revisionsDone || []) {
      if (rev.date) {
        counts[rev.date] = (counts[rev.date] || 0) + 1;
      }
    }
  }
  return counts;
}

export function computeStreaks(
  activityByDate: Record<string, number>,
  today: string = toDateKey()
): { current: number; longest: number } {
  const activeDates = Object.keys(activityByDate)
    .filter((d) => activityByDate[d] > 0)
    .sort();
  if (activeDates.length === 0) return { current: 0, longest: 0 };

  let longest = 0;
  let run = 0;
  let prevDate: string | null = null;

  const toEpochDay = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };

  for (const d of activeDates) {
    if (prevDate !== null && toEpochDay(d) - toEpochDay(prevDate) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prevDate = d;
  }

  // Current streak: count backwards from today (or yesterday if today has 0 so far)
  const todayEpoch = toEpochDay(today);
  const set = new Set(activeDates);
  let cursor = activityByDate[today] > 0 ? today : null;
  if (!cursor) {
    const yesterday = new Date((todayEpoch - 1) * 86400000).toISOString().slice(0, 10);
    if (set.has(yesterday)) cursor = yesterday;
  }

  let current = 0;
  if (cursor) {
    let ep = toEpochDay(cursor);
    while (true) {
      const key = new Date(ep * 86400000).toISOString().slice(0, 10);
      if (set.has(key)) {
        current += 1;
        ep -= 1;
      } else {
        break;
      }
    }
  }

  return { current, longest };
}

export function formatAttemptLabel(result: AttemptRecord['result']): string {
  switch (result) {
    case 'solved_alone':
      return 'Solved alone';
    case 'needed_hint':
      return 'Needed hint';
    case 'saw_solution':
      return 'Saw solution';
  }
}
