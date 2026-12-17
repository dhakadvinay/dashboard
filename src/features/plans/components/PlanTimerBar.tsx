import { useEffect, useState } from 'react';
import { Pause, Play, Square, Timer, Trash2 } from 'lucide-react';
import { formatDuration } from '../../dsa/lib/date';
import { useAppStore } from '../../dsa/store/useAppStore';
import { usePlansStore } from '../store/usePlansStore';

export function PlanTimerBar() {
  const activeTimer = usePlansStore((s) => s.activeTimer);
  const pauseResumeTimer = usePlansStore((s) => s.pauseResumeTimer);
  const switchTimerMode = usePlansStore((s) => s.switchTimerMode);
  const switchPomodoroPhase = usePlansStore((s) => s.switchPomodoroPhase);
  const stopAndSaveTimer = usePlansStore((s) => s.stopAndSaveTimer);
  const discardTimer = usePlansStore((s) => s.discardTimer);
  const openTaskDrawer = usePlansStore((s) => s.openTaskDrawer);
  const addToast = useAppStore((s) => s.addToast);

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!activeTimer?.running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [activeTimer?.running, activeTimer?.startedAt]);

  if (!activeTimer) return null;

  const elapsedMs =
    activeTimer.accumulatedMs +
    (activeTimer.running && activeTimer.startedAt
      ? Math.max(0, now - activeTimer.startedAt)
      : 0);

  let displaySeconds = Math.floor(elapsedMs / 1000);
  if (activeTimer.mode === 'pomodoro') {
    const targetMin =
      activeTimer.phase === 'work' ? activeTimer.pomodoroMinutes : activeTimer.breakMinutes;
    const remainingMs = targetMin * 60 * 1000 - elapsedMs;
    if (remainingMs <= 0 && activeTimer.running) {
      const nextPhase = activeTimer.phase === 'work' ? 'break' : 'work';
      addToast(
        activeTimer.phase === 'work'
          ? 'Pomodoro focus block complete! Starting 5m break.'
          : 'Break complete! Back to focus.',
        'info'
      );
      switchPomodoroPhase(nextPhase);
    }
    displaySeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  }

  return (
    <div className="rounded-2xl bg-[var(--tag-green-bg)]/70 border border-[var(--border-strong)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <Timer className="w-4 h-4 text-[var(--tag-green-text)] shrink-0" />
        <button
          type="button"
          onClick={() =>
            openTaskDrawer({ planId: activeTimer.planId, taskId: activeTimer.taskId })
          }
          className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate hover:underline text-left"
        >
          {activeTimer.taskTitle}
        </button>
        <span className="font-mono text-sm font-bold px-2 py-0.5 rounded-lg bg-[var(--bg-card)] text-[var(--tag-green-text)]">
          {formatDuration(displaySeconds)}
        </span>
        {activeTimer.mode === 'pomodoro' && (
          <span className="text-[11px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
            {activeTimer.phase === 'work' ? 'Focus 25m' : 'Break 5m'}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() =>
            switchTimerMode(activeTimer.mode === 'stopwatch' ? 'pomodoro' : 'stopwatch')
          }
          className="px-2.5 py-1 rounded-full text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition"
        >
          {activeTimer.mode === 'stopwatch' ? 'Pomodoro' : 'Stopwatch'}
        </button>
        <button
          type="button"
          onClick={pauseResumeTimer}
          aria-label={activeTimer.running ? 'Pause timer' : 'Resume timer'}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--btn-primary)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] transition"
        >
          {activeTimer.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{activeTimer.running ? 'Pause' : 'Resume'}</span>
        </button>
        <button
          type="button"
          onClick={() => void stopAndSaveTimer()}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--tag-green-text)] text-white hover:opacity-90 transition"
        >
          <Square className="w-3 h-3 fill-current" />
          <span>Save</span>
        </button>
        <button
          type="button"
          onClick={discardTimer}
          aria-label="Discard timer"
          className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
