import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  Link2,
  Play,
  Trash2,
} from 'lucide-react';
import { Tag, type TagTone } from '../../../components/ui';
import type { PlanTaskStatus, PlanTaskType } from '../schema';
import type { PlanTaskDoc } from '../types';
import {
  getFirstTaskLink,
  getPlanTaskEffectiveStatus,
  hasPlanTaskNotes,
} from '../lib/planUtils';
import { usePlansStore } from '../store/usePlansStore';

interface PlanTaskRowProps {
  planId: string;
  planStartDate: string | null;
  task: PlanTaskDoc;
  editMode?: boolean;
  totalDays: number;
}

const STATUS_BADGE: Record<PlanTaskStatus, { label: string; cls: string }> = {
  done: {
    label: 'Done',
    cls: 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)] border-[var(--border-strong)]',
  },
  inprogress: {
    label: 'In Progress',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  backlog: {
    label: 'Backlog',
    cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  skipped: {
    label: 'Skipped',
    cls: 'bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)] border-[var(--border-subtle)]',
  },
  todo: {
    label: 'Todo',
    cls: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  },
};

const TYPE_TONES: Record<PlanTaskType, TagTone> = {
  learn: 'green',
  practice: 'lavender',
  revise: 'peach',
  watch: 'neutral',
  read: 'neutral',
  test: 'warning',
  project: 'lavender',
  other: 'neutral',
};

export function PlanTaskRow({
  planId,
  planStartDate,
  task,
  editMode = false,
  totalDays,
}: PlanTaskRowProps) {
  const toggleTaskDone = usePlansStore((s) => s.toggleTaskDone);
  const setTaskStatus = usePlansStore((s) => s.setTaskStatus);
  const updateTask = usePlansStore((s) => s.updateTask);
  const openTaskDrawer = usePlansStore((s) => s.openTaskDrawer);
  const startTimerForTask = usePlansStore((s) => s.startTimerForTask);
  const deleteTask = usePlansStore((s) => s.deleteTask);
  const moveTask = usePlansStore((s) => s.moveTask);

  const effStatus = getPlanTaskEffectiveStatus(task, planStartDate);
  const isDone = effStatus === 'done';
  const notesExist = hasPlanTaskNotes(task);
  const primaryLink = getFirstTaskLink(task);
  const resourceCount = (task.resources?.length || 0) + (task.userLinks?.length || 0);
  const isRescheduled = task.rescheduledTo !== null && task.rescheduledTo !== task.day;

  const cycleStatus = () => {
    const order: PlanTaskStatus[] = ['todo', 'inprogress', 'done', 'backlog', 'skipped'];
    const cur = order.indexOf(task.status);
    const next = order[(cur + 1) % order.length];
    setTaskStatus(planId, task.id, next);
  };

  return (
    <div className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] transition">
      {/* Left */}
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          type="button"
          role="checkbox"
          aria-checked={isDone}
          aria-label={`Mark "${task.title}" as ${isDone ? 'not done' : 'done'}`}
          onClick={() => toggleTaskDone(planId, task.id)}
          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
            isDone
              ? 'bg-[var(--btn-primary)] border-[var(--btn-primary)] text-[var(--btn-primary-text)]'
              : 'border-[var(--border-strong)] hover:border-[var(--text-primary)] bg-transparent'
          }`}
        >
          {isDone && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {primaryLink.href ? (
              <a
                href={primaryLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-sm font-semibold inline-flex items-center gap-1 hover:underline ${
                  isDone
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                <span>{task.title}</span>
                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => openTaskDrawer({ planId, taskId: task.id })}
                className={`text-left text-sm font-semibold hover:underline ${
                  isDone
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {task.title}
              </button>
            )}

            {primaryLink.isSearchLink && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)]">
                search link
              </span>
            )}

            {isRescheduled && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)]">
                from Day {task.day}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <Tag tone={TYPE_TONES[task.type]}>{task.type}</Tag>

            {task.topic && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-medium">
                {task.topic}
              </span>
            )}

            {task.difficulty && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)] capitalize">
                {task.difficulty}
              </span>
            )}

            {task.source && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                {task.source}
              </span>
            )}

            {(task.estMinutes || task.actualMin > 0) && (
              <span className="inline-flex items-center gap-0.5 text-[var(--text-muted)] font-mono">
                <Clock className="w-3 h-3" />
                {task.estMinutes ? `${task.estMinutes}m` : '—'}
                {task.actualMin > 0 ? ` (${task.actualMin}m actual)` : ''}
              </span>
            )}

            {resourceCount > 0 && (
              <button
                type="button"
                onClick={() => openTaskDrawer({ planId, taskId: task.id })}
                title="View resources"
                className="inline-flex items-center gap-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <Link2 className="w-3 h-3" />
                <span>{resourceCount}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center justify-end gap-1.5 shrink-0 pl-8 sm:pl-0 flex-wrap">
        <button
          type="button"
          onClick={cycleStatus}
          title="Click to cycle status"
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition ${STATUS_BADGE[effStatus].cls}`}
        >
          {STATUS_BADGE[effStatus].label}
        </button>

        <button
          type="button"
          onClick={() =>
            updateTask(planId, task.id, (prev) => ({
              ...prev,
              needsRevision: !prev.needsRevision,
            }))
          }
          aria-label="Flag task for spaced revision"
          title="Flag for spaced revision"
          className={`p-1.5 rounded-lg transition ${
            task.needsRevision
              ? 'text-rose-500 bg-rose-500/10'
              : 'text-[var(--text-muted)] hover:text-rose-500 hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <Flag className={`w-3.5 h-3.5 ${task.needsRevision ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => openTaskDrawer({ planId, taskId: task.id })}
          aria-label={`Open notes for ${task.title}`}
          title={notesExist ? 'View or edit notes' : 'Add notes'}
          className={`p-1.5 rounded-lg transition ${
            notesExist
              ? 'text-[var(--tag-green-text)] bg-[var(--tag-green-bg)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <FileText className={`w-3.5 h-3.5 ${notesExist ? 'fill-current/20' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => startTimerForTask(planId, task.id, task.title)}
          aria-label={`Start timer for ${task.title}`}
          title="Start timer"
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--tag-green-text)] hover:bg-[var(--tag-green-bg)] transition"
        >
          <Play className="w-3.5 h-3.5" />
        </button>

        {editMode && (
          <div className="flex items-center gap-1 pl-1 border-l border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => void moveTask(planId, task.id, task.day, 'up')}
              aria-label={`Move ${task.title} up`}
              className="p-1 rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void moveTask(planId, task.id, task.day, 'down')}
              aria-label={`Move ${task.title} down`}
              className="p-1 rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <select
              aria-label={`Move ${task.title} to another day`}
              value={task.day}
              onChange={(e) => void moveTask(planId, task.id, Number(e.target.value))}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px]"
            >
              {Array.from({ length: Math.max(1, totalDays) }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  D{d}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void deleteTask(planId, task.id)}
              aria-label={`Delete ${task.title}`}
              className="p-1 rounded text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
