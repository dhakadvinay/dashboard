import { FormEvent, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  HelpCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Button, Tag } from '../../../components/ui';
import {
  PLAN_LIMITS,
  TASK_DIFFICULTIES,
  TASK_TYPES,
  type PlanTaskDifficulty,
  type PlanTaskType,
} from '../schema';
import type { PlanDayDoc, PlanTaskDoc } from '../types';
import { formatMinutesLabel } from '../lib/planUtils';
import { formatShortDate, getDayDate } from '../../dsa/lib/date';
import { usePlansStore } from '../store/usePlansStore';
import { PlanTaskRow } from './PlanTaskRow';

interface PlanDayCardProps {
  planId: string;
  planStartDate: string | null;
  dayDoc: PlanDayDoc;
  tasks: PlanTaskDoc[];
  isToday: boolean;
  isOpen: boolean;
  editMode: boolean;
  totalDays: number;
  onToggleOpen: () => void;
  onRequestDeleteDay: (dayDoc: PlanDayDoc, taskCount: number) => void;
}

export function PlanDayCard({
  planId,
  planStartDate,
  dayDoc,
  tasks,
  isToday,
  isOpen,
  editMode,
  totalDays,
  onToggleOpen,
  onRequestDeleteDay,
}: PlanDayCardProps) {
  const updateDay = usePlansStore((s) => s.updateDay);
  const moveDayOrder = usePlansStore((s) => s.moveDayOrder);
  const addTask = usePlansStore((s) => s.addTask);

  const [editingMeta, setEditingMeta] = useState(false);
  const [draftTitle, setDraftTitle] = useState(dayDoc.title);
  const [draftGoal, setDraftGoal] = useState(dayDoc.goal ?? '');
  const [draftCheckpoint, setDraftCheckpoint] = useState(dayDoc.checkpoint ?? '');

  const [addingTask, setAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskType, setNewTaskType] = useState<PlanTaskType>('learn');
  const [newTaskTopic, setNewTaskTopic] = useState('');
  const [newTaskMin, setNewTaskMin] = useState<string>('30');
  const [newTaskDiff, setNewTaskDiff] = useState<PlanTaskDifficulty | ''>('');

  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const estTotal = tasks.reduce((sum, t) => sum + (t.estMinutes ?? 0), 0) || dayDoc.estMinutes || 0;
  const pct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
  const calendarDate = planStartDate ? getDayDate(planStartDate, dayDoc.day) : null;

  const handleSaveMeta = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) return;
    await updateDay(planId, dayDoc.id, {
      title: draftTitle.trim().slice(0, PLAN_LIMITS.maxDayTitleLength),
      goal: draftGoal.trim() ? draftGoal.trim().slice(0, PLAN_LIMITS.maxGoalLength) : null,
      checkpoint: draftCheckpoint.trim()
        ? draftCheckpoint.trim().slice(0, PLAN_LIMITS.maxCheckpointLength)
        : null,
    });
    setEditingMeta(false);
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const minNum = Number(newTaskMin);
    await addTask(planId, dayDoc.day, {
      title: newTaskTitle.trim(),
      type: newTaskType,
      topic: newTaskTopic.trim() || null,
      estMinutes:
        newTaskMin.trim() && Number.isFinite(minNum) && minNum >= 1
          ? Math.min(PLAN_LIMITS.maxTaskEstMinutes, Math.round(minNum))
          : null,
      difficulty: newTaskDiff || null,
    });
    setNewTaskTitle('');
    setNewTaskTopic('');
    setAddingTask(false);
  };

  return (
    <section
      className={`rounded-2xl border overflow-hidden transition ${
        isToday
          ? 'border-[var(--btn-primary)] bg-[var(--banner-green-bg)]/25 shadow-sm'
          : 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
      }`}
    >
      {/* Header button */}
      <div className="flex items-center justify-between gap-2 px-4 py-3.5 hover:bg-[var(--bg-subtle)]/50 transition">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left min-w-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {isOpen ? (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                  Day {dayDoc.day}: {dayDoc.title}
                </span>
                {isToday && <Tag tone="green">Today</Tag>}
              </div>
              <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-3 mt-0.5">
                {calendarDate && <span>{formatShortDate(calendarDate)}</span>}
                {estTotal > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatMinutesLabel(estTotal)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pl-6 sm:pl-0 shrink-0">
            <div className="w-24 sm:w-32 h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--tag-green-text)] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs font-mono font-semibold text-[var(--text-secondary)] min-w-[44px] text-right">
              {doneCount}/{tasks.length}
            </span>
          </div>
        </button>

        {editMode && (
          <div className="flex items-center gap-1 shrink-0 pl-2 border-l border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                setDraftTitle(dayDoc.title);
                setDraftGoal(dayDoc.goal ?? '');
                setDraftCheckpoint(dayDoc.checkpoint ?? '');
                setEditingMeta((v) => !v);
              }}
              aria-label={`Edit Day ${dayDoc.day} details`}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={dayDoc.day <= 1}
              onClick={() => void moveDayOrder(planId, dayDoc.id, 'up')}
              aria-label={`Move Day ${dayDoc.day} earlier`}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={dayDoc.day >= totalDays}
              onClick={() => void moveDayOrder(planId, dayDoc.id, 'down')}
              aria-label={`Move Day ${dayDoc.day} later`}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onRequestDeleteDay(dayDoc, tasks.length)}
              aria-label={`Delete Day ${dayDoc.day}`}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Inline day editor */}
      {editingMeta && (
        <form
          onSubmit={(e) => void handleSaveMeta(e)}
          className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">Day title</span>
              <input
                type="text"
                required
                maxLength={PLAN_LIMITS.maxDayTitleLength}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">Goal (optional)</span>
              <input
                type="text"
                maxLength={PLAN_LIMITS.maxGoalLength}
                value={draftGoal}
                onChange={(e) => setDraftGoal(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
              />
            </label>
          </div>
          <label className="space-y-1 text-xs block">
            <span className="font-semibold text-[var(--text-secondary)]">
              Checkpoint self-test question (optional)
            </span>
            <input
              type="text"
              maxLength={PLAN_LIMITS.maxCheckpointLength}
              value={draftCheckpoint}
              onChange={(e) => setDraftCheckpoint(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditingMeta(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save day
            </Button>
          </div>
        </form>
      )}

      {/* Expanded body */}
      {isOpen && (
        <div className="px-3.5 sm:px-4 pb-4 pt-2 space-y-3 border-t border-[var(--border-subtle)]/70">
          {dayDoc.goal && (
            <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-subtle)]/60 rounded-xl px-3 py-2">
              <strong className="text-[var(--text-primary)]">Goal:</strong> {dayDoc.goal}
            </p>
          )}

          {tasks.length === 0 ? (
            <div className="py-5 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl">
              No tasks scheduled for Day {dayDoc.day} yet.
            </div>
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <PlanTaskRow
                  key={t.id}
                  planId={planId}
                  planStartDate={planStartDate}
                  task={t}
                  editMode={editMode}
                  totalDays={totalDays}
                />
              ))}
            </div>
          )}

          {/* Add task inline form */}
          {addingTask ? (
            <form
              onSubmit={(e) => void handleAddTask(e)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3 space-y-2.5"
            >
              <input
                type="text"
                required
                maxLength={PLAN_LIMITS.maxTaskTitleLength}
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Task title (e.g. Solve 10 conditional probability exercises)"
                autoFocus
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs sm:text-sm"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  aria-label="Task type"
                  value={newTaskType}
                  onChange={(e) => setNewTaskType(e.target.value as PlanTaskType)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                >
                  {TASK_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {tp}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={PLAN_LIMITS.maxTopicLength}
                  value={newTaskTopic}
                  onChange={(e) => setNewTaskTopic(e.target.value)}
                  placeholder="Topic (optional)"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={PLAN_LIMITS.maxTaskEstMinutes}
                  value={newTaskMin}
                  onChange={(e) => setNewTaskMin(e.target.value)}
                  placeholder="Est. min"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                />
                <select
                  aria-label="Difficulty"
                  value={newTaskDiff}
                  onChange={(e) => setNewTaskDiff(e.target.value as PlanTaskDifficulty | '')}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                >
                  <option value="">Difficulty (opt.)</option>
                  {TASK_DIFFICULTIES.map((df) => (
                    <option key={df} value={df}>
                      {df}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setAddingTask(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Add task
                </Button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingTask(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tag-green-text)] hover:underline px-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add task</span>
            </button>
          )}

          {/* Checkpoint self-test question */}
          {dayDoc.checkpoint && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--tag-lavender-bg)]/45 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 text-xs text-[var(--text-primary)]">
                <HelpCircle className="w-4 h-4 text-[var(--tag-lavender-text)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold uppercase tracking-[0.06em] text-[10px] text-[var(--tag-lavender-text)] block">
                    Day {dayDoc.day} Checkpoint
                  </span>
                  <span>{dayDoc.checkpoint}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void updateDay(planId, dayDoc.id, {
                      checkpointStatus:
                        dayDoc.checkpointStatus === 'got_it' ? null : 'got_it',
                    })
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                    dayDoc.checkpointStatus === 'got_it'
                      ? 'bg-[var(--btn-primary)] border-[var(--btn-primary)] text-[var(--btn-primary-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Got it</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void updateDay(planId, dayDoc.id, {
                      checkpointStatus:
                        dayDoc.checkpointStatus === 'need_review' ? null : 'need_review',
                    })
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                    dayDoc.checkpointStatus === 'need_review'
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-800 dark:text-amber-200'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Need review</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
