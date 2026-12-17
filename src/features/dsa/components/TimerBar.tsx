import { Pause, Play, Square, Trash2, Timer } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useTimerDisplay } from '../hooks/useTimer';
import { formatDuration } from '../lib/date';

export function TimerBar() {
  const activeTimer = useAppStore((s) => s.activeTimer);
  const pauseResumeTimer = useAppStore((s) => s.pauseResumeTimer);
  const switchTimerMode = useAppStore((s) => s.switchTimerMode);
  const stopAndSaveTimer = useAppStore((s) => s.stopAndSaveTimer);
  const discardTimer = useAppStore((s) => s.discardTimer);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const { displaySeconds } = useTimerDisplay();

  if (!activeTimer) return null;

  return (
    <div className="bg-[var(--tag-green-bg)]/60 border-b border-[var(--border-subtle)] px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <Timer className="w-4 h-4 text-[var(--tag-green-text)] shrink-0" />
        <button
          type="button"
          onClick={() => openDrawer(activeTimer.problemId)}
          className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate hover:underline text-left"
        >
          {activeTimer.problemTitle}
        </button>
        <span className="font-mono text-sm font-bold px-2 py-0.5 rounded bg-[var(--bg-card)] text-[var(--tag-green-text)]">
          {formatDuration(displaySeconds)}
        </span>
        {activeTimer.mode === 'pomodoro' && (
          <span className="text-[11px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
            {activeTimer.phase === 'work' ? 'Focus 25m' : 'Break 5m'}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            switchTimerMode(activeTimer.mode === 'stopwatch' ? 'pomodoro' : 'stopwatch')
          }
          className="px-2.5 py-1 rounded-full text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition"
        >
          {activeTimer.mode === 'stopwatch' ? 'Switch Pomodoro' : 'Switch Stopwatch'}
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
          title="Save elapsed minutes to problem and log session"
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white transition"
        >
          <Square className="w-3 h-3 fill-current" />
          <span>Save</span>
        </button>
        <button
          type="button"
          onClick={discardTimer}
          title="Discard timer"
          aria-label="Discard timer"
          className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
