import { ProblemProgress, RevisionRecord } from '../types';
import { addDays, toDateKey } from './date';

export const REVISION_STEPS = [1, 3, 7, 14, 30];

/**
 * Computes initial or updated SM-2-like spaced repetition schedule
 * when a problem is marked done with needsRevision or low confidence (<= 3).
 */
export function computeInitialRevisionSchedule(
  doneDate: string,
  confidence: number,
  needsRevision: boolean
): { nextRevisionDate: string | null; revisionIntervalDays: number; revisionEase: number } {
  const shouldSchedule = needsRevision || (confidence > 0 && confidence <= 3);
  if (!shouldSchedule) {
    return {
      nextRevisionDate: null,
      revisionIntervalDays: 0,
      revisionEase: 2.5,
    };
  }

  // Weak items (confidence 1 or 2) come back in 1 day; confidence 3 starts at 1 or 2 days
  const firstInterval = confidence > 0 && confidence <= 2 ? 1 : 1;
  const baseEase = confidence > 0 && confidence <= 2 ? 2.1 : 2.4;

  return {
    nextRevisionDate: addDays(doneDate, firstInterval),
    revisionIntervalDays: firstInterval,
    revisionEase: baseEase,
  };
}

/**
 * SM-2 style adjustment on Easy / Medium / Hard review button click.
 */
export function computeNextRevision(
  progress: ProblemProgress,
  rating: 'easy' | 'medium' | 'hard',
  today: string = toDateKey()
): {
  nextRevisionDate: string;
  revisionIntervalDays: number;
  revisionEase: number;
  revisionsDone: RevisionRecord[];
} {
  const prevInterval = progress.revisionIntervalDays || 1;
  let ease = progress.revisionEase || 2.5;
  let nextInterval = 1;

  const stepIndex = REVISION_STEPS.findIndex((s) => s > prevInterval);

  if (rating === 'hard') {
    ease = Math.max(1.3, Number((ease - 0.25).toFixed(2)));
    nextInterval = 1;
  } else if (rating === 'medium') {
    ease = Math.max(1.4, Number((ease - 0.05).toFixed(2)));
    if (prevInterval <= 1) nextInterval = 3;
    else if (stepIndex !== -1) nextInterval = REVISION_STEPS[stepIndex];
    else nextInterval = Math.round(prevInterval * Math.max(1.5, ease * 0.7));
  } else {
    // easy
    ease = Math.min(3.0, Number((ease + 0.15).toFixed(2)));
    if (prevInterval <= 1) nextInterval = 3;
    else if (prevInterval <= 3) nextInterval = 7;
    else nextInterval = Math.min(60, Math.round(prevInterval * ease));
  }

  // Low confidence nudges interval slightly shorter
  if (progress.confidence > 0 && progress.confidence <= 2 && rating !== 'easy') {
    nextInterval = Math.max(1, Math.min(nextInterval, 3));
  }

  const record: RevisionRecord = {
    date: today,
    rating,
    intervalDays: nextInterval,
  };

  return {
    nextRevisionDate: addDays(today, nextInterval),
    revisionIntervalDays: nextInterval,
    revisionEase: ease,
    revisionsDone: [...(progress.revisionsDone || []), record],
  };
}
