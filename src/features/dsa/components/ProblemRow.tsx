import {
  AlertTriangle,
  Bookmark,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  Lock,
  Play,
  Trash2,
} from 'lucide-react';
import { Problem, ProblemProgress, ProblemStatus } from '../types';
import { useAppStore } from '../store/useAppStore';
import { getEffectiveStatus, getProblemUrl, hasAnyNotes } from '../lib/progressUtils';
import { getDayLabel } from '../lib/date';

interface ProblemRowProps {
  problem: Problem;
  progress?: ProblemProgress;
  hideTopic?: boolean;
}

const STATUS_STYLES: Record<ProblemStatus, { label: string; cls: string }> = {
  done: {
    label: 'Done',
    cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  },
  inprogress: {
    label: 'In Progress',
    cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  },
  backlog: {
    label: 'Backlog',
    cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
  },
  skipped: {
    label: 'Skipped',
    cls: 'bg-slate-500/15 text-slate-500 dark:text-slate-400 border-slate-500/30',
  },
  todo: {
    label: 'Todo',
    cls: 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-500/20',
  },
};

export function ProblemRow({ problem, progress, hideTopic = false }: ProblemRowProps) {
  const planStartDate = useAppStore((s) => s.settings.planStartDate);
  const toggleProblemDone = useAppStore((s) => s.toggleProblemDone);
  const setProblemStatus = useAppStore((s) => s.setProblemStatus);
  const updateProblemProgress = useAppStore((s) => s.updateProblemProgress);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const setFocusedProblemId = useAppStore((s) => s.setFocusedProblemId);
  const focusedProblemId = useAppStore((s) => s.focusedProblemId);
  const startTimerForProblem = useAppStore((s) => s.startTimerForProblem);
  const deleteCustomProblem = useAppStore((s) => s.deleteCustomProblem);

  const effectiveStatus = getEffectiveStatus(problem, progress, planStartDate);
  const isDone = effectiveStatus === 'done';
  const notesExist = hasAnyNotes(progress);
  const url = getProblemUrl(problem, progress);
  const isCustomLink = Boolean(progress?.customUrl?.trim());
  const isRescheduled =
    progress?.rescheduledTo !== null &&
    progress?.rescheduledTo !== undefined &&
    progress.rescheduledTo !== problem.day;
  const isFocused = focusedProblemId === problem.id;

  const cycleStatus = () => {
    const order: ProblemStatus[] = ['todo', 'inprogress', 'done', 'backlog', 'skipped'];
    const curIdx = order.indexOf(progress?.status ?? 'todo');
    const next = order[(curIdx + 1) % order.length];
    setProblemStatus(problem.id, next);
  };

  return (
    <div
      onMouseEnter={() => setFocusedProblemId(problem.id)}
      onFocus={() => setFocusedProblemId(problem.id)}
      className={`group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border transition ${
        isFocused
          ? 'border-indigo-500/60 bg-indigo-500/[0.04]'
          : 'border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/70 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      {/* Left: Checkbox + Title + Badges */}
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          type="button"
          role="checkbox"
          aria-checked={isDone}
          aria-label={`Mark ${problem.title} as ${isDone ? 'not done' : 'done'}`}
          onClick={() => toggleProblemDone(problem.id)}
          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
            isDone
              ? 'bg-emerald-500 border-emerald-500 text-white'
              : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500 bg-transparent'
          }`}
        >
          {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className={`text-sm font-medium hover:text-indigo-500 dark:hover:text-indigo-400 inline-flex items-center gap-1 transition ${
                isDone
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              <span>{problem.title}</span>
              <ExternalLink className="w-3 h-3 opacity-50 shrink-0" />
            </a>

            {!problem.urlVerified && !isCustomLink && (
              <button
                type="button"
                onClick={() => openDrawer(problem.id)}
                title="Link not verified, click to edit custom URL"
                className="inline-flex items-center gap-0.5 text-amber-500 hover:text-amber-400 text-xs"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
              </button>
            )}

            {problem.premium && (
              <span
                title="LeetCode Premium problem (check alternate free link in notes)"
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30"
              >
                <Lock className="w-2.5 h-2.5" />
                Premium
              </span>
            )}

            {isRescheduled && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25">
                from {getDayLabel(problem.day)}
              </span>
            )}

            {problem.isCustom && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-500/15 text-purple-600 dark:text-purple-300">
                Custom
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
              {problem.platform}
            </span>
            {!hideTopic && (
              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {problem.topic}
              </span>
            )}
            <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-medium">
              {problem.pattern}
            </span>
            <span className="inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400">
              <Clock className="w-3 h-3" />
              {problem.estMin}m
              {progress?.actualMin ? ` (${progress.actualMin}m actual)` : ''}
            </span>

            {problem.alternateUrl && (
              <a
                href={problem.alternateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-indigo-400 underline ml-1"
              >
                Alt link
              </a>
            )}

            {progress?.customTags?.map((tag) => (
              <span
                key={tag}
                className="px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-600 dark:text-teal-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Status chip & quick actions */}
      <div className="flex items-center justify-end gap-1.5 shrink-0 pl-8 sm:pl-0">
        <button
          type="button"
          onClick={cycleStatus}
          title="Click to cycle status"
          className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition ${STATUS_STYLES[effectiveStatus].cls}`}
        >
          {STATUS_STYLES[effectiveStatus].label}
        </button>

        <button
          type="button"
          onClick={() =>
            updateProblemProgress(problem.id, (prev) => ({
              ...prev,
              bookmarked: !prev.bookmarked,
            }))
          }
          aria-label="Toggle bookmark"
          title="Bookmark"
          className={`p-1.5 rounded-lg transition ${
            progress?.bookmarked
              ? 'text-amber-400 bg-amber-500/10'
              : 'text-slate-400 hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${progress?.bookmarked ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() =>
            updateProblemProgress(problem.id, (prev) => ({
              ...prev,
              needsRevision: !prev.needsRevision,
            }))
          }
          aria-label="Flag for revision"
          title="Flag for spaced repetition"
          className={`p-1.5 rounded-lg transition ${
            progress?.needsRevision
              ? 'text-rose-400 bg-rose-500/10'
              : 'text-slate-400 hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Flag className={`w-3.5 h-3.5 ${progress?.needsRevision ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => openDrawer(problem.id)}
          aria-label="Open notes drawer"
          title={notesExist ? 'View/edit notes' : 'Add notes'}
          className={`p-1.5 rounded-lg transition ${
            notesExist
              ? 'text-indigo-500 dark:text-indigo-400 bg-indigo-500/15'
              : 'text-slate-400 hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <FileText className={`w-3.5 h-3.5 ${notesExist ? 'fill-indigo-500/20' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => startTimerForProblem(problem.id, problem.title)}
          aria-label="Start timer"
          title="Start problem timer"
          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition"
        >
          <Play className="w-3.5 h-3.5" />
        </button>

        {problem.isCustom && (
          <button
            type="button"
            onClick={() => void deleteCustomProblem(problem.id)}
            aria-label="Delete custom problem"
            title="Delete custom problem"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
