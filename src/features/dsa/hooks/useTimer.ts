import { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';

export function useTimerDisplay(): {
  displaySeconds: number;
  isOvertime: boolean;
} {
  const activeTimer = useAppStore((s) => s.activeTimer);
  const switchPomodoroPhase = useAppStore((s) => s.switchPomodoroPhase);
  const addToast = useAppStore((s) => s.addToast);
  const notificationsEnabled = useAppStore((s) => s.settings.notificationsEnabled);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!activeTimer?.running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [activeTimer?.running, activeTimer?.startedAt]);

  if (!activeTimer) {
    return { displaySeconds: 0, isOvertime: false };
  }

  const elapsedMs =
    activeTimer.accumulatedMs +
    (activeTimer.running && activeTimer.startedAt ? Math.max(0, now - activeTimer.startedAt) : 0);

  if (activeTimer.mode === 'stopwatch') {
    return {
      displaySeconds: Math.floor(elapsedMs / 1000),
      isOvertime: false,
    };
  }

  const targetMinutes =
    activeTimer.phase === 'work' ? activeTimer.pomodoroMinutes : activeTimer.breakMinutes;
  const targetMs = targetMinutes * 60 * 1000;
  const remainingMs = targetMs - elapsedMs;

  if (remainingMs <= 0 && activeTimer.running) {
    const nextPhase = activeTimer.phase === 'work' ? 'break' : 'work';
    const msg =
      activeTimer.phase === 'work'
        ? 'Pomodoro focus block complete! Starting 5m break.'
        : 'Break complete! Back to focus.';
    addToast(msg, 'info');
    if (notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Striver 180 Timer', { body: msg });
      } catch {
        // Ignore mobile browsers that disallow direct Notification constructor
      }
    }
    switchPomodoroPhase(nextPhase);
  }

  return {
    displaySeconds: Math.max(0, Math.ceil(remainingMs / 1000)),
    isOvertime: remainingMs < 0,
  };
}
