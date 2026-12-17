import { create } from 'zustand';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  writeBatch,
  getDocs,
} from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import {
  ActiveTimerState,
  AttemptRecord,
  ExportBundle,
  Problem,
  ProblemProgress,
  ProblemStatus,
  SyncState,
  TimerSession,
  ToastItem,
  UserSettings,
} from '../types';
import { PROBLEMS } from '../data/problems';
import {
  createDefaultProgress,
  createDefaultSettings,
  isEffectiveBacklog,
} from '../lib/progressUtils';
import { computeInitialRevisionSchedule, computeNextRevision } from '../lib/sm2';
import { getTodayPlanDay, toDateKey } from '../lib/date';

const DEMO_STORAGE_KEY = 'dsa180_demo_bundle_v1';
const TIMER_STORAGE_KEY = 'dsa180_active_timer_v1';

export interface AuthUserInfo {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

function loadSavedTimer(): ActiveTimerState | null {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveTimerState;
  } catch {
    return null;
  }
}

function persistTimer(timer: ActiveTimerState | null): void {
  try {
    if (!timer) localStorage.removeItem(TIMER_STORAGE_KEY);
    else localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timer));
  } catch {
    // ignore storage quota errors
  }
}

function saveDemoBundle(state: {
  settings: UserSettings;
  progress: Record<string, ProblemProgress>;
  sessions: TimerSession[];
  customProblems: Problem[];
}): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function loadDemoBundle(): {
  settings: UserSettings;
  progress: Record<string, ProblemProgress>;
  sessions: TimerSession[];
  customProblems: Problem[];
} | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Per-problem debounce timers to stay comfortably within Firebase Spark free quota
const progressDebounceTimers: Record<string, ReturnType<typeof setTimeout>> = {};
let settingsDebounceTimer: ReturnType<typeof setTimeout> | null = null;

interface AppState {
  user: AuthUserInfo | null;
  authReady: boolean;
  demoMode: boolean;
  syncState: SyncState;
  dataLoading: boolean;

  settings: UserSettings;
  progress: Record<string, ProblemProgress>;
  sessions: TimerSession[];
  customProblems: Problem[];

  activeDrawerProblemId: string | null;
  focusedProblemId: string | null;
  commandPaletteOpen: boolean;
  addProblemModalOpen: boolean;
  noteSaveStatus: 'idle' | 'saving' | 'saved';
  toasts: ToastItem[];
  activeTimer: ActiveTimerState | null;

  // Auth & hydration
  setUser: (user: AuthUserInfo | null) => void;
  setAuthReady: (ready: boolean) => void;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  setSyncState: (syncState: SyncState) => void;
  setDataLoading: (loading: boolean) => void;
  hydrateSettings: (settings: UserSettings) => void;
  hydrateProgress: (progress: Record<string, ProblemProgress>) => void;
  hydrateSessions: (sessions: TimerSession[]) => void;
  hydrateCustomProblems: (problems: Problem[]) => void;

  // UI
  openDrawer: (problemId: string | null) => void;
  setFocusedProblemId: (problemId: string | null) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAddProblemModalOpen: (open: boolean) => void;
  addToast: (message: string, type?: ToastItem['type']) => void;
  removeToast: (id: string) => void;

  // Mutations
  updateSettings: (partial: Partial<UserSettings>, debounced?: boolean) => void;
  updateProblemProgress: (
    problemId: string,
    updater: (prev: ProblemProgress) => ProblemProgress,
    options?: { debounced?: boolean }
  ) => void;
  toggleProblemDone: (problemId: string) => void;
  setProblemStatus: (problemId: string, status: ProblemStatus) => void;
  recordAttempt: (problemId: string, attempt: Omit<AttemptRecord, 'id'>) => void;
  reviewRevision: (problemId: string, rating: 'easy' | 'medium' | 'hard') => void;
  rescheduleProblem: (problemId: string, day: number | null) => void;
  moveAllBacklogToToday: () => Promise<void>;
  spreadBacklogOverDays: (numDays: number) => Promise<void>;
  addCustomProblem: (problem: Omit<Problem, 'id' | 'order' | 'sprint' | 'isCustom'>) => Promise<void>;
  deleteCustomProblem: (problemId: string) => Promise<void>;

  // Timer
  startTimerForProblem: (
    problemId: string,
    problemTitle: string,
    mode?: 'stopwatch' | 'pomodoro'
  ) => void;
  pauseResumeTimer: () => void;
  switchTimerMode: (mode: 'stopwatch' | 'pomodoro') => void;
  switchPomodoroPhase: (phase: 'work' | 'break') => void;
  stopAndSaveTimer: () => Promise<void>;
  discardTimer: () => void;

  // Data safety
  importBundle: (bundle: ExportBundle) => Promise<void>;
  resetAllProgress: () => Promise<void>;
  deleteAllUserData: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => {
  const persistIfDemo = () => {
    const s = get();
    if (s.demoMode) {
      saveDemoBundle({
        settings: s.settings,
        progress: s.progress,
        sessions: s.sessions,
        customProblems: s.customProblems,
      });
    }
  };

  const writeProgressDoc = async (uid: string, problemId: string, data: ProblemProgress) => {
    if (!db) return;
    set({ noteSaveStatus: 'saving', syncState: navigator.onLine ? 'syncing' : 'offline' });
    try {
      await setDoc(doc(db, 'users', uid, 'progress', problemId), data, { merge: true });
      set({
        noteSaveStatus: 'saved',
        syncState: navigator.onLine ? 'synced' : 'offline',
      });
    } catch (err) {
      console.error('Failed to save progress:', err);
      set({ noteSaveStatus: 'idle' });
      get().addToast('Could not sync changes. Saved locally if offline.', 'warning');
    }
  };

  const writeSettingsDoc = async (uid: string, data: UserSettings) => {
    if (!db) return;
    set({ syncState: navigator.onLine ? 'syncing' : 'offline' });
    try {
      await setDoc(doc(db, 'users', uid, 'settings', 'main'), data, { merge: true });
      set({ syncState: navigator.onLine ? 'synced' : 'offline' });
    } catch (err) {
      console.error('Failed to save settings:', err);
      get().addToast('Failed to save settings.', 'error');
    }
  };

  return {
    user: null,
    authReady: false,
    demoMode: false,
    syncState: navigator.onLine ? 'synced' : 'offline',
    dataLoading: false,

    settings: createDefaultSettings(),
    progress: {},
    sessions: [],
    customProblems: [],

    activeDrawerProblemId: null,
    focusedProblemId: null,
    commandPaletteOpen: false,
    addProblemModalOpen: false,
    noteSaveStatus: 'idle',
    toasts: [],
    activeTimer: loadSavedTimer(),

    setUser: (user) =>
      set({
        user,
        ...(user ? { demoMode: false } : {}),
        ...(!user
          ? {
              progress: {},
              sessions: [],
              customProblems: [],
              settings: createDefaultSettings(),
            }
          : {}),
      }),
    setAuthReady: (authReady) => set({ authReady }),
    enterDemoMode: () => {
      const saved = loadDemoBundle();
      set({
        demoMode: true,
        authReady: true,
        syncState: 'offline',
        settings: saved?.settings ?? createDefaultSettings(),
        progress: saved?.progress ?? {},
        sessions: saved?.sessions ?? [],
        customProblems: saved?.customProblems ?? [],
      });
    },
    exitDemoMode: () =>
      set({
        demoMode: false,
        progress: {},
        sessions: [],
        customProblems: [],
        settings: createDefaultSettings(),
      }),
    setSyncState: (syncState) => set({ syncState }),
    setDataLoading: (dataLoading) => set({ dataLoading }),
    hydrateSettings: (settings) => set({ settings }),
    hydrateProgress: (progress) => set({ progress }),
    hydrateSessions: (sessions) => set({ sessions }),
    hydrateCustomProblems: (customProblems) => set({ customProblems }),

    openDrawer: (problemId) =>
      set({
        activeDrawerProblemId: problemId,
        focusedProblemId: problemId ?? get().focusedProblemId,
        noteSaveStatus: 'idle',
      }),
    setFocusedProblemId: (focusedProblemId) => set({ focusedProblemId }),
    setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
    setAddProblemModalOpen: (addProblemModalOpen) => set({ addProblemModalOpen }),

    addToast: (message, type = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      set((s) => ({ toasts: [...s.toasts, { id, type, message }] }));
      setTimeout(() => {
        get().removeToast(id);
      }, 3600);
    },
    removeToast: (id) =>
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    updateSettings: (partial, debounced = false) => {
      const next: UserSettings = {
        ...get().settings,
        ...partial,
        updatedAt: new Date().toISOString(),
      };
      set({ settings: next });
      persistIfDemo();

      const uid = get().user?.uid;
      if (!uid || !db) return;

      if (debounced) {
        set({ noteSaveStatus: 'saving' });
        if (settingsDebounceTimer) clearTimeout(settingsDebounceTimer);
        settingsDebounceTimer = setTimeout(() => {
          void writeSettingsDoc(uid, get().settings);
          set({ noteSaveStatus: 'saved' });
        }, 600);
      } else {
        void writeSettingsDoc(uid, next);
      }
    },

    updateProblemProgress: (problemId, updater, options) => {
      const prev = get().progress[problemId] ?? createDefaultProgress();
      const updated: ProblemProgress = {
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      };
      set((s) => ({
        progress: { ...s.progress, [problemId]: updated },
      }));
      persistIfDemo();

      const uid = get().user?.uid;
      if (!uid || !db) {
        if (options?.debounced) set({ noteSaveStatus: 'saved' });
        return;
      }

      if (options?.debounced) {
        set({ noteSaveStatus: 'saving' });
        if (progressDebounceTimers[problemId]) {
          clearTimeout(progressDebounceTimers[problemId]);
        }
        progressDebounceTimers[problemId] = setTimeout(() => {
          const latest = get().progress[problemId];
          if (latest) {
            void writeProgressDoc(uid, problemId, latest);
          }
        }, 600);
      } else {
        if (progressDebounceTimers[problemId]) {
          clearTimeout(progressDebounceTimers[problemId]);
        }
        void writeProgressDoc(uid, problemId, updated);
      }
    },

    toggleProblemDone: (problemId) => {
      const prev = get().progress[problemId] ?? createDefaultProgress();
      const nextStatus: ProblemStatus = prev.status === 'done' ? 'todo' : 'done';
      get().setProblemStatus(problemId, nextStatus);
    },

    setProblemStatus: (problemId, status) => {
      const today = toDateKey();
      get().updateProblemProgress(problemId, (prev) => {
        if (status === 'done') {
          const doneDate = prev.doneDate || today;
          const schedule = prev.nextRevisionDate
            ? {
                nextRevisionDate: prev.nextRevisionDate,
                revisionIntervalDays: prev.revisionIntervalDays,
                revisionEase: prev.revisionEase,
              }
            : computeInitialRevisionSchedule(doneDate, prev.confidence, prev.needsRevision);

          return {
            ...prev,
            status: 'done',
            doneDate,
            ...schedule,
          };
        }
        return {
          ...prev,
          status,
          doneDate: status === 'todo' ? null : prev.doneDate,
        };
      });
    },

    recordAttempt: (problemId, attempt) => {
      const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      get().updateProblemProgress(problemId, (prev) => ({
        ...prev,
        attempts: [{ ...attempt, id }, ...(prev.attempts || [])],
        actualMin: (prev.actualMin || 0) + (attempt.minutes || 0),
        status: prev.status === 'todo' ? 'inprogress' : prev.status,
      }));
      get().addToast('Attempt logged', 'success');
    },

    reviewRevision: (problemId, rating) => {
      const today = toDateKey();
      get().updateProblemProgress(problemId, (prev) => {
        const next = computeNextRevision(prev, rating, today);
        return {
          ...prev,
          ...next,
        };
      });
      get().addToast(`Revision marked ${rating}`, 'success');
    },

    rescheduleProblem: (problemId, day) => {
      get().updateProblemProgress(problemId, (prev) => ({
        ...prev,
        rescheduledTo: day,
        status: prev.status === 'backlog' ? 'todo' : prev.status,
      }));
    },

    moveAllBacklogToToday: async () => {
      const { settings, progress, customProblems, user } = get();
      const today = toDateKey();
      const todayDay = Math.max(1, getTodayPlanDay(settings.planStartDate, today));
      const allProblems = [...PROBLEMS, ...customProblems];
      const backlogProblems = allProblems.filter((p) =>
        isEffectiveBacklog(p, progress[p.id], settings.planStartDate, today)
      );

      if (backlogProblems.length === 0) {
        get().addToast('No backlog items to move.', 'info');
        return;
      }

      const now = new Date().toISOString();
      const nextProgress = { ...progress };
      for (const p of backlogProblems) {
        const prev = nextProgress[p.id] ?? createDefaultProgress();
        nextProgress[p.id] = {
          ...prev,
          rescheduledTo: todayDay,
          status: prev.status === 'backlog' ? 'todo' : prev.status,
          updatedAt: now,
        };
      }
      set({ progress: nextProgress });
      persistIfDemo();

      if (user?.uid && db) {
        const chunks: Problem[][] = [];
        for (let i = 0; i < backlogProblems.length; i += 450) {
          chunks.push(backlogProblems.slice(i, i + 450));
        }
        for (const chunk of chunks) {
          const batch = writeBatch(db);
          for (const p of chunk) {
            batch.set(doc(db, 'users', user.uid, 'progress', p.id), nextProgress[p.id], {
              merge: true,
            });
          }
          await batch.commit();
        }
      }
      get().addToast(`Moved ${backlogProblems.length} backlog items to Day ${todayDay}`, 'success');
    },

    spreadBacklogOverDays: async (numDays) => {
      const n = Math.max(1, Math.min(14, numDays));
      const { settings, progress, customProblems, user } = get();
      const today = toDateKey();
      const startDay = Math.max(1, getTodayPlanDay(settings.planStartDate, today));
      const allProblems = [...PROBLEMS, ...customProblems];
      const backlogProblems = allProblems.filter((p) =>
        isEffectiveBacklog(p, progress[p.id], settings.planStartDate, today)
      );

      if (backlogProblems.length === 0) {
        get().addToast('No backlog items to rebalance.', 'info');
        return;
      }

      // Smart greedy bin-balancing by daily minute goal
      const dailyBudget =
        settings.dailyGoalType === 'minutes'
          ? Math.max(30, settings.dailyGoal)
          : Math.max(45, settings.dailyGoal * 22);

      const dayBuckets: { day: number; minutes: number }[] = Array.from({ length: n }, (_, i) => ({
        day: startDay + i,
        minutes: 0,
      }));

      // Include already scheduled non-done load on those target days
      const backlogIds = new Set(backlogProblems.map((p) => p.id));
      for (const p of allProblems) {
        if (backlogIds.has(p.id)) continue;
        const prog = progress[p.id];
        if (prog?.status === 'done' || prog?.status === 'skipped') continue;
        const effDay = prog?.rescheduledTo ?? p.day;
        const bucket = dayBuckets.find((b) => b.day === effDay);
        if (bucket) bucket.minutes += p.estMin;
      }

      const now = new Date().toISOString();
      const nextProgress = { ...progress };
      const sorted = [...backlogProblems].sort((a, b) => b.estMin - a.estMin);

      for (const p of sorted) {
        // Pick bucket with lowest minutes (preferring buckets under dailyBudget)
        dayBuckets.sort((a, b) => {
          const aOver = a.minutes > dailyBudget ? 1 : 0;
          const bOver = b.minutes > dailyBudget ? 1 : 0;
          if (aOver !== bOver) return aOver - bOver;
          return a.minutes - b.minutes || a.day - b.day;
        });
        const target = dayBuckets[0];
        target.minutes += p.estMin;

        const prev = nextProgress[p.id] ?? createDefaultProgress();
        nextProgress[p.id] = {
          ...prev,
          rescheduledTo: target.day,
          status: prev.status === 'backlog' ? 'todo' : prev.status,
          updatedAt: now,
        };
      }

      set({ progress: nextProgress });
      persistIfDemo();

      if (user?.uid && db) {
        const chunks: Problem[][] = [];
        for (let i = 0; i < backlogProblems.length; i += 450) {
          chunks.push(backlogProblems.slice(i, i + 450));
        }
        for (const chunk of chunks) {
          const batch = writeBatch(db);
          for (const p of chunk) {
            batch.set(doc(db, 'users', user.uid, 'progress', p.id), nextProgress[p.id], {
              merge: true,
            });
          }
          await batch.commit();
        }
      }
      get().addToast(
        `Rebalanced ${backlogProblems.length} items across the next ${n} day(s).`,
        'success'
      );
    },

    addCustomProblem: async (input) => {
      const existing = [...PROBLEMS, ...get().customProblems].filter((p) => p.day === input.day);
      const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const problem: Problem = {
        ...input,
        id,
        sprint: input.day <= 7 ? 1 : 2,
        order: existing.length + 1,
        isCustom: true,
      };
      set((s) => ({ customProblems: [...s.customProblems, problem] }));
      persistIfDemo();

      const uid = get().user?.uid;
      if (uid && db) {
        await setDoc(doc(db, 'users', uid, 'customProblems', id), problem);
      }
      get().addToast(`Added "${problem.title}" to Day ${problem.day}`, 'success');
    },

    deleteCustomProblem: async (problemId) => {
      set((s) => ({
        customProblems: s.customProblems.filter((p) => p.id !== problemId),
      }));
      persistIfDemo();
      const uid = get().user?.uid;
      if (uid && db) {
        await deleteDoc(doc(db, 'users', uid, 'customProblems', problemId));
      }
      get().addToast('Custom problem removed', 'info');
    },

    startTimerForProblem: (problemId, problemTitle, mode = 'stopwatch') => {
      const timer: ActiveTimerState = {
        problemId,
        problemTitle,
        mode,
        phase: 'work',
        running: true,
        startedAt: Date.now(),
        accumulatedMs: 0,
        pomodoroMinutes: 25,
        breakMinutes: 5,
      };
      persistTimer(timer);
      set({ activeTimer: timer });
    },

    pauseResumeTimer: () => {
      const cur = get().activeTimer;
      if (!cur) return;
      const now = Date.now();
      const next: ActiveTimerState = cur.running
        ? {
            ...cur,
            running: false,
            accumulatedMs: cur.accumulatedMs + (cur.startedAt ? now - cur.startedAt : 0),
            startedAt: null,
          }
        : {
            ...cur,
            running: true,
            startedAt: now,
          };
      persistTimer(next);
      set({ activeTimer: next });
    },

    switchTimerMode: (mode) => {
      const cur = get().activeTimer;
      if (!cur) return;
      const next: ActiveTimerState = {
        ...cur,
        mode,
        phase: 'work',
        running: false,
        startedAt: null,
        accumulatedMs: 0,
      };
      persistTimer(next);
      set({ activeTimer: next });
    },

    switchPomodoroPhase: (phase) => {
      const cur = get().activeTimer;
      if (!cur) return;
      const next: ActiveTimerState = {
        ...cur,
        phase,
        running: true,
        startedAt: Date.now(),
        accumulatedMs: 0,
      };
      persistTimer(next);
      set({ activeTimer: next });
    },

    stopAndSaveTimer: async () => {
      const cur = get().activeTimer;
      if (!cur) return;
      const now = Date.now();
      const totalMs = cur.accumulatedMs + (cur.running && cur.startedAt ? now - cur.startedAt : 0);
      const minutes = Math.max(1, Math.round(totalMs / 60000));

      const endIso = new Date(now).toISOString();
      const startIso = new Date(now - totalMs).toISOString();
      const session: TimerSession = {
        id: `sess-${now}-${Math.random().toString(36).slice(2, 6)}`,
        problemId: cur.problemId,
        problemTitle: cur.problemTitle,
        start: startIso,
        end: endIso,
        minutes,
        mode: cur.mode,
      };

      persistTimer(null);
      set((s) => ({
        activeTimer: null,
        sessions: [session, ...s.sessions],
      }));

      // Add minutes to problem's actualMin
      get().updateProblemProgress(cur.problemId, (prev) => ({
        ...prev,
        actualMin: (prev.actualMin || 0) + minutes,
        status: prev.status === 'todo' ? 'inprogress' : prev.status,
      }));

      persistIfDemo();

      const uid = get().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'sessions', session.id), session);
        } catch (err) {
          console.error('Failed to save session:', err);
        }
      }
      get().addToast(`Logged ${minutes} min for ${cur.problemTitle}`, 'success');
    },

    discardTimer: () => {
      persistTimer(null);
      set({ activeTimer: null });
    },

    importBundle: async (bundle) => {
      set({
        settings: bundle.settings,
        progress: bundle.progress,
        sessions: bundle.sessions,
        customProblems: bundle.customProblems,
      });
      persistIfDemo();

      const uid = get().user?.uid;
      if (uid && db) {
        const ops: Array<{ ref: ReturnType<typeof doc>; data: unknown }> = [
          { ref: doc(db, 'users', uid, 'settings', 'main'), data: bundle.settings },
        ];
        for (const [pid, prog] of Object.entries(bundle.progress)) {
          ops.push({ ref: doc(db, 'users', uid, 'progress', pid), data: prog });
        }
        for (const sess of bundle.sessions) {
          ops.push({ ref: doc(db, 'users', uid, 'sessions', sess.id), data: sess });
        }
        for (const cp of bundle.customProblems) {
          ops.push({ ref: doc(db, 'users', uid, 'customProblems', cp.id), data: cp });
        }

        for (let i = 0; i < ops.length; i += 450) {
          const batch = writeBatch(db);
          for (const op of ops.slice(i, i + 450)) {
            batch.set(op.ref, op.data);
          }
          await batch.commit();
        }
      }
      get().addToast('Backup imported successfully', 'success');
    },

    resetAllProgress: async () => {
      const uid = get().user?.uid;
      set({ progress: {}, sessions: [] });
      persistIfDemo();

      if (uid && db) {
        const [progSnap, sessSnap] = await Promise.all([
          getDocs(collection(db, 'users', uid, 'progress')),
          getDocs(collection(db, 'users', uid, 'sessions')),
        ]);
        const refs = [...progSnap.docs.map((d) => d.ref), ...sessSnap.docs.map((d) => d.ref)];
        for (let i = 0; i < refs.length; i += 450) {
          const batch = writeBatch(db);
          for (const ref of refs.slice(i, i + 450)) batch.delete(ref);
          await batch.commit();
        }
      }
      get().addToast('All progress & sessions reset', 'info');
    },

    deleteAllUserData: async () => {
      const uid = get().user?.uid;
      if (uid && db) {
        const [progSnap, sessSnap, customSnap, settingsSnap] = await Promise.all([
          getDocs(collection(db, 'users', uid, 'progress')),
          getDocs(collection(db, 'users', uid, 'sessions')),
          getDocs(collection(db, 'users', uid, 'customProblems')),
          getDocs(collection(db, 'users', uid, 'settings')),
        ]);
        const refs = [
          ...progSnap.docs.map((d) => d.ref),
          ...sessSnap.docs.map((d) => d.ref),
          ...customSnap.docs.map((d) => d.ref),
          ...settingsSnap.docs.map((d) => d.ref),
        ];
        for (let i = 0; i < refs.length; i += 450) {
          const batch = writeBatch(db);
          for (const ref of refs.slice(i, i + 450)) batch.delete(ref);
          await batch.commit();
        }
      }
      localStorage.removeItem(DEMO_STORAGE_KEY);
      localStorage.removeItem(TIMER_STORAGE_KEY);
      set({
        progress: {},
        sessions: [],
        customProblems: [],
        settings: createDefaultSettings(),
        activeTimer: null,
      });
    },
  };
});
