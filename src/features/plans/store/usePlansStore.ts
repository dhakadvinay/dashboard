import { create } from 'zustand';
import {
  collection,
  doc,
  DocumentReference,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { deletePlanFromFirestore } from '../../../lib/cascadeDelete';
import { useAppStore } from '../../dsa/store/useAppStore';
import { getTodayPlanDay, toDateKey } from '../../dsa/lib/date';
import { useWorkspaceStore } from '../../../store/useWorkspaceStore';
import {
  PLAN_LIMITS,
  PROMPT_VERSION,
  type PlanCategory,
  type PlanImportData,
  type PlanTaskDifficulty,
  type PlanTaskStatus,
  type PlanTaskType,
} from '../schema';
import type {
  PlanBundle,
  PlanDayDoc,
  PlanDoc,
  PlanTaskDoc,
  PlanTimerState,
} from '../types';
import {
  computePlanInitialRevision,
  computePlanNextRevision,
  getPlanTaskEffectiveDay,
  isPlanTaskEffectiveBacklog,
  rebalanceBacklogDistribution,
} from '../lib/planUtils';

const PLANS_CACHE_KEY = 'studyspace_plans_v1';
const PLAN_TIMER_KEY = 'studyspace_plans_timer_v1';
const BATCH_LIMIT = 450;

interface LocalPlansCache {
  plans: PlanDoc[];
  planBundles: Record<string, PlanBundle>;
}

function loadLocalPlans(suffix = 'demo'): LocalPlansCache | null {
  try {
    const raw = localStorage.getItem(`${PLANS_CACHE_KEY}_${suffix}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalPlansCache;
  } catch {
    return null;
  }
}

function saveLocalPlans(cache: LocalPlansCache, suffix = 'demo'): void {
  try {
    localStorage.setItem(`${PLANS_CACHE_KEY}_${suffix}`, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

function loadSavedPlanTimer(): PlanTimerState | null {
  try {
    const raw = localStorage.getItem(PLAN_TIMER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PlanTimerState;
  } catch {
    return null;
  }
}

function persistPlanTimer(timer: PlanTimerState | null): void {
  try {
    if (!timer) localStorage.removeItem(PLAN_TIMER_KEY);
    else localStorage.setItem(PLAN_TIMER_KEY, JSON.stringify(timer));
  } catch {
    // ignore
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function handlePlansFirestoreError(err: unknown): void {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'permission-denied') {
    useWorkspaceStore.getState().setRulesNotDeployedLocally(true);
    return;
  }
  console.error('Plans Firestore error:', err);
  useAppStore.getState().addToast('Could not sync plan changes. Saved locally.', 'warning');
}

async function commitBatchedWrites(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  onProgress?: (pct: number) => void
): Promise<void> {
  if (!db || ops.length === 0) {
    onProgress?.(100);
    return;
  }
  const total = ops.length;
  for (let i = 0; i < total; i += BATCH_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const apply of chunk) apply(batch);
    if (navigator.onLine) {
      await batch.commit();
    } else {
      // With persistentLocalCache, commit resolves once online; do not block UI offline
      void batch.commit().catch((err) => handlePlansFirestoreError(err));
    }
    const pct = Math.min(99, Math.round(((i + chunk.length) / total) * 100));
    onProgress?.(pct);
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

const taskNotesDebounce: Record<string, ReturnType<typeof setTimeout>> = {};

interface PlansState {
  plans: PlanDoc[];
  planBundles: Record<string, PlanBundle>;
  fetchedPlanIds: Record<string, boolean>;
  activePlanId: string | null;
  activeDrawerTask: { planId: string; taskId: string } | null;
  noteSaveStatus: 'idle' | 'saving' | 'saved';
  activeTimer: PlanTimerState | null;

  hydratePlans: (plans: PlanDoc[]) => void;
  hydratePlanBundle: (planId: string, bundle: PlanBundle) => void;
  setActivePlanId: (planId: string | null) => void;
  openTaskDrawer: (target: { planId: string; taskId: string } | null) => void;
  fetchActivePlanDetailsOnce: (uid: string, planIds: string[]) => Promise<void>;
  loadPlansFromLocalFallback: (suffix?: string) => void;
  resetPlansState: () => void;

  createPlanFromImport: (
    data: PlanImportData,
    options?: {
      title?: string;
      category?: PlanCategory;
      startDate?: string | null;
      onProgress?: (pct: number) => void;
    }
  ) => Promise<PlanDoc>;

  createBlankPlan: (input: {
    title: string;
    category: PlanCategory;
    startDate: string | null;
    description?: string | null;
  }) => Promise<PlanDoc>;

  appendDaysFromImport: (
    planId: string,
    data: PlanImportData,
    onProgress?: (pct: number) => void
  ) => Promise<number>;

  markPlanOpened: (planId: string) => void;
  updatePlanMeta: (
    planId: string,
    partial: Partial<
      Pick<
        PlanDoc,
        'title' | 'description' | 'category' | 'startDate' | 'tags' | 'status' | 'dailyMinutesGoal'
      >
    >
  ) => Promise<void>;
  duplicatePlan: (planId: string) => Promise<PlanDoc | null>;
  deletePlan: (planId: string) => Promise<void>;

  addDay: (
    planId: string,
    input: { title: string; goal?: string | null; checkpoint?: string | null }
  ) => Promise<void>;
  updateDay: (
    planId: string,
    dayId: string,
    partial: Partial<
      Pick<PlanDayDoc, 'title' | 'goal' | 'checkpoint' | 'checkpointStatus' | 'estMinutes' | 'rescheduledDate'>
    >
  ) => Promise<void>;
  deleteDay: (planId: string, dayId: string) => Promise<void>;
  moveDayOrder: (planId: string, dayId: string, direction: 'up' | 'down') => Promise<void>;

  addTask: (
    planId: string,
    day: number,
    input: {
      title: string;
      type: PlanTaskType;
      topic?: string | null;
      estMinutes?: number | null;
      difficulty?: PlanTaskDifficulty | null;
      source?: string | null;
      planNotes?: string | null;
    }
  ) => Promise<void>;
  updateTask: (
    planId: string,
    taskId: string,
    updater: (prev: PlanTaskDoc) => PlanTaskDoc,
    options?: { debounced?: boolean }
  ) => void;
  toggleTaskDone: (planId: string, taskId: string) => void;
  setTaskStatus: (planId: string, taskId: string, status: PlanTaskStatus) => void;
  deleteTask: (planId: string, taskId: string) => Promise<void>;
  moveTask: (
    planId: string,
    taskId: string,
    targetDay: number,
    direction?: 'up' | 'down'
  ) => Promise<void>;

  reviewTaskRevision: (
    planId: string,
    taskId: string,
    rating: 'easy' | 'medium' | 'hard'
  ) => void;
  rescheduleTask: (planId: string, taskId: string, targetDay: number | null) => void;
  moveAllPlanBacklogToToday: (planId: string) => Promise<void>;
  spreadPlanBacklogOverDays: (
    planId: string,
    numDays: number,
    dailyMinutesGoal: number
  ) => Promise<void>;

  // Timer
  startTimerForTask: (
    planId: string,
    taskId: string,
    taskTitle: string,
    mode?: 'stopwatch' | 'pomodoro'
  ) => void;
  pauseResumeTimer: () => void;
  switchTimerMode: (mode: 'stopwatch' | 'pomodoro') => void;
  switchPomodoroPhase: (phase: 'work' | 'break') => void;
  stopAndSaveTimer: () => Promise<void>;
  discardTimer: () => void;

  // Settings backup/delete integration
  importPlansData: (plans: PlanDoc[], bundles: Record<string, PlanBundle>) => Promise<void>;
  deleteAllPlansData: () => Promise<void>;
}

export const usePlansStore = create<PlansState>((set, get) => {
  const persistLocal = () => {
    const uid = useAppStore.getState().user?.uid;
    saveLocalPlans(
      { plans: get().plans, planBundles: get().planBundles },
      uid || 'demo'
    );
  };

  const getUid = () => useAppStore.getState().user?.uid;

  const ensureBundle = (planId: string): PlanBundle =>
    get().planBundles[planId] ?? { days: [], tasks: [] };

  return {
    plans: [],
    planBundles: {},
    fetchedPlanIds: {},
    activePlanId: null,
    activeDrawerTask: null,
    noteSaveStatus: 'idle',
    activeTimer: loadSavedPlanTimer(),

    hydratePlans: (plans) => {
      const visible = plans.filter((p) => p.status !== 'importing');
      set({ plans: visible });
      persistLocal();
    },

    hydratePlanBundle: (planId, bundle) => {
      set((s) => ({
        planBundles: { ...s.planBundles, [planId]: bundle },
        fetchedPlanIds: { ...s.fetchedPlanIds, [planId]: true },
      }));
      persistLocal();
    },

    setActivePlanId: (activePlanId) => set({ activePlanId }),

    openTaskDrawer: (activeDrawerTask) =>
      set({ activeDrawerTask, noteSaveStatus: 'idle' }),

    fetchActivePlanDetailsOnce: async (uid, planIds) => {
      if (!db || planIds.length === 0) return;
      const fetched = get().fetchedPlanIds;
      const missing = planIds.filter((id) => !fetched[id]);
      if (missing.length === 0) return;

      await Promise.all(
        missing.map(async (planId) => {
          try {
            const [daysSnap, tasksSnap] = await Promise.all([
              getDocs(collection(db!, 'users', uid, 'plans', planId, 'days')),
              getDocs(collection(db!, 'users', uid, 'plans', planId, 'tasks')),
            ]);
            const days: PlanDayDoc[] = daysSnap.docs.map((d) => {
              const x = d.data() as Partial<PlanDayDoc>;
              return {
                id: d.id,
                day: typeof x.day === 'number' ? x.day : 1,
                title: x.title ?? 'Day',
                goal: x.goal ?? null,
                estMinutes: typeof x.estMinutes === 'number' ? x.estMinutes : null,
                checkpoint: x.checkpoint ?? null,
                checkpointStatus:
                  x.checkpointStatus === 'got_it' || x.checkpointStatus === 'need_review'
                    ? x.checkpointStatus
                    : null,
                rescheduledDate: x.rescheduledDate ?? null,
              };
            });
            days.sort((a, b) => a.day - b.day);

            const tasks: PlanTaskDoc[] = tasksSnap.docs.map((t) => {
              const x = t.data() as Partial<PlanTaskDoc>;
              return {
                id: t.id,
                day: typeof x.day === 'number' ? x.day : 1,
                order: typeof x.order === 'number' ? x.order : 0,
                title: x.title ?? '',
                type: x.type ?? 'other',
                topic: x.topic ?? null,
                estMinutes: typeof x.estMinutes === 'number' ? x.estMinutes : null,
                difficulty: x.difficulty ?? null,
                source: x.source ?? null,
                resources: Array.isArray(x.resources) ? x.resources : [],
                planNotes: x.planNotes ?? null,
                status: x.status ?? 'todo',
                doneDate: x.doneDate ?? null,
                actualMin: typeof x.actualMin === 'number' ? x.actualMin : 0,
                confidence: typeof x.confidence === 'number' ? x.confidence : 0,
                needsRevision: Boolean(x.needsRevision),
                learnings: x.learnings ?? '',
                mistakes: x.mistakes ?? '',
                approach: x.approach ?? '',
                userLinks: Array.isArray(x.userLinks) ? x.userLinks : [],
                revisionsDone: Array.isArray(x.revisionsDone) ? x.revisionsDone : [],
                nextRevisionDate: x.nextRevisionDate ?? null,
                revisionIntervalDays:
                  typeof x.revisionIntervalDays === 'number' ? x.revisionIntervalDays : 0,
                revisionEase: typeof x.revisionEase === 'number' ? x.revisionEase : 2.5,
                rescheduledTo: typeof x.rescheduledTo === 'number' ? x.rescheduledTo : null,
                createdAt: typeof x.createdAt === 'string' ? x.createdAt : new Date().toISOString(),
                updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : new Date().toISOString(),
              };
            });
            tasks.sort((a, b) => a.day - b.day || a.order - b.order);

            set((s) => ({
              planBundles: { ...s.planBundles, [planId]: { days, tasks } },
              fetchedPlanIds: { ...s.fetchedPlanIds, [planId]: true },
            }));
          } catch (err) {
            handlePlansFirestoreError(err);
          }
        })
      );
      persistLocal();
    },

    loadPlansFromLocalFallback: (suffix = 'demo') => {
      const cached = loadLocalPlans(suffix);
      if (cached) {
        set({
          plans: (cached.plans || []).filter((p) => p.status !== 'importing'),
          planBundles: cached.planBundles || {},
        });
      }
    },

    resetPlansState: () =>
      set({
        plans: [],
        planBundles: {},
        fetchedPlanIds: {},
        activePlanId: null,
        activeDrawerTask: null,
        noteSaveStatus: 'idle',
      }),

    createPlanFromImport: async (data, options) => {
      const uid = getUid();
      const nowIso = new Date().toISOString();
      const planId = makeId('plan');
      const title = (options?.title?.trim() || data.title).slice(0, PLAN_LIMITS.maxTitleLength);
      const category = options?.category ?? data.category;
      const startDate =
        options?.startDate !== undefined ? options.startDate : data.startDate ?? null;

      const dayDocs: PlanDayDoc[] = [];
      const taskDocs: PlanTaskDoc[] = [];

      for (const d of data.days) {
        const dayId = `day-${String(d.day).padStart(3, '0')}`;
        const taskSum = d.tasks.reduce((sum, t) => sum + (t.estMinutes ?? 0), 0);
        dayDocs.push({
          id: dayId,
          day: d.day,
          title: d.title,
          goal: d.goal ?? null,
          estMinutes: d.estMinutes ?? (taskSum > 0 ? taskSum : null),
          checkpoint: d.checkpoint ?? null,
          checkpointStatus: null,
          rescheduledDate: null,
        });

        d.tasks.forEach((t, idx) => {
          taskDocs.push({
            id: makeId('task'),
            day: d.day,
            order: idx + 1,
            title: t.title,
            type: t.type,
            topic: t.topic ?? null,
            estMinutes: t.estMinutes ?? null,
            difficulty: t.difficulty ?? null,
            source: t.source ?? null,
            resources: (t.resources || []).map((r) => ({
              label: r.label,
              url: r.url ?? null,
              searchQuery: r.searchQuery ?? null,
            })),
            planNotes: t.notes ?? null,
            status: 'todo',
            doneDate: null,
            actualMin: 0,
            confidence: 0,
            needsRevision: false,
            learnings: '',
            mistakes: '',
            approach: '',
            userLinks: [],
            revisionsDone: [],
            nextRevisionDate: null,
            revisionIntervalDays: 0,
            revisionEase: 2.5,
            rescheduledTo: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        });
      }

      const planDoc: PlanDoc = {
        id: planId,
        title,
        description: data.description ?? null,
        category,
        startDate,
        tags: data.tags ?? [],
        totalTasks: taskDocs.length,
        doneTasks: 0,
        totalDays: dayDocs.length,
        status: 'active',
        schemaVersion: 1,
        promptVersion: PROMPT_VERSION,
        dailyMinutesGoal: 120,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastOpenedAt: nowIso,
      };

      // Write subcollections first, then plan document LAST so a failed import never leaves a half-created plan
      if (uid && db) {
        const createdRefs: DocumentReference[] = [];
        try {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

          for (const d of dayDocs) {
            const ref = doc(db, 'users', uid, 'plans', planId, 'days', d.id);
            createdRefs.push(ref);
            ops.push((b) => b.set(ref, stripUndefined({ ...d })));
          }
          for (const t of taskDocs) {
            const ref = doc(db, 'users', uid, 'plans', planId, 'tasks', t.id);
            createdRefs.push(ref);
            ops.push((b) =>
              b.set(
                ref,
                stripUndefined({
                  ...t,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
              )
            );
          }

          await commitBatchedWrites(ops, options?.onProgress);

          const planRef = doc(db, 'users', uid, 'plans', planId);
          const planWritePromise = setDoc(
            planRef,
            stripUndefined({
              ...planDoc,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              lastOpenedAt: serverTimestamp(),
            })
          );
          if (navigator.onLine) {
            await planWritePromise;
          } else {
            void planWritePromise.catch((err) => handlePlansFirestoreError(err));
          }
          options?.onProgress?.(100);
        } catch (err) {
          // Best-effort cleanup of orphaned subcollection docs if server write failed
          if (createdRefs.length > 0 && navigator.onLine) {
            for (let i = 0; i < createdRefs.length; i += BATCH_LIMIT) {
              const b = writeBatch(db);
              for (const r of createdRefs.slice(i, i + BATCH_LIMIT)) b.delete(r);
              await b.commit().catch(() => {});
            }
          }
          handlePlansFirestoreError(err);
          throw err;
        }
      } else {
        options?.onProgress?.(100);
      }

      set((s) => ({
        plans: [planDoc, ...s.plans],
        planBundles: {
          ...s.planBundles,
          [planId]: { days: dayDocs, tasks: taskDocs },
        },
        fetchedPlanIds: { ...s.fetchedPlanIds, [planId]: true },
      }));
      persistLocal();

      return planDoc;
    },

    createBlankPlan: async ({ title, category, startDate, description }) => {
      const uid = getUid();
      const nowIso = new Date().toISOString();
      const planId = makeId('plan');
      const dayDoc: PlanDayDoc = {
        id: 'day-001',
        day: 1,
        title: 'Day 1',
        goal: null,
        estMinutes: null,
        checkpoint: null,
        checkpointStatus: null,
        rescheduledDate: null,
      };
      const planDoc: PlanDoc = {
        id: planId,
        title: title.trim().slice(0, PLAN_LIMITS.maxTitleLength),
        description: description?.trim() || null,
        category,
        startDate,
        tags: [],
        totalTasks: 0,
        doneTasks: 0,
        totalDays: 1,
        status: 'active',
        schemaVersion: 1,
        promptVersion: PROMPT_VERSION,
        dailyMinutesGoal: 120,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastOpenedAt: nowIso,
      };

      set((s) => ({
        plans: [planDoc, ...s.plans],
        planBundles: { ...s.planBundles, [planId]: { days: [dayDoc], tasks: [] } },
        fetchedPlanIds: { ...s.fetchedPlanIds, [planId]: true },
      }));
      persistLocal();

      if (uid && db) {
        try {
          const b = writeBatch(db);
          b.set(
            doc(db, 'users', uid, 'plans', planId, 'days', dayDoc.id),
            stripUndefined({ ...dayDoc })
          );
          b.set(
            doc(db, 'users', uid, 'plans', planId),
            stripUndefined({
              ...planDoc,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              lastOpenedAt: serverTimestamp(),
            })
          );
          if (navigator.onLine) await b.commit();
          else void b.commit().catch(handlePlansFirestoreError);
        } catch (err) {
          handlePlansFirestoreError(err);
        }
      }

      return planDoc;
    },

    appendDaysFromImport: async (planId, data, onProgress) => {
      const plan = get().plans.find((p) => p.id === planId);
      if (!plan) throw new Error('Plan not found.');
      const bundle = ensureBundle(planId);
      const maxExistingDay = bundle.days.reduce((m, d) => Math.max(m, d.day), 0);

      if (maxExistingDay + data.days.length > PLAN_LIMITS.maxDays) {
        throw new Error(
          `Adding ${data.days.length} day(s) exceeds the ${PLAN_LIMITS.maxDays}-day limit per plan.`
        );
      }
      const incomingTaskCount = data.days.reduce((s, d) => s + d.tasks.length, 0);
      if (bundle.tasks.length + incomingTaskCount > PLAN_LIMITS.maxTasksPerPlan) {
        throw new Error(
          `Adding ${incomingTaskCount} task(s) exceeds the ${PLAN_LIMITS.maxTasksPerPlan}-task limit per plan.`
        );
      }

      const nowIso = new Date().toISOString();
      const newDays: PlanDayDoc[] = [];
      const newTasks: PlanTaskDoc[] = [];

      data.days.forEach((d, idx) => {
        const nextDayNum = maxExistingDay + idx + 1;
        const dayId = `day-${String(nextDayNum).padStart(3, '0')}-${Date.now().toString(36).slice(-3)}`;
        const taskSum = d.tasks.reduce((sum, t) => sum + (t.estMinutes ?? 0), 0);
        newDays.push({
          id: dayId,
          day: nextDayNum,
          title: d.title,
          goal: d.goal ?? null,
          estMinutes: d.estMinutes ?? (taskSum > 0 ? taskSum : null),
          checkpoint: d.checkpoint ?? null,
          checkpointStatus: null,
          rescheduledDate: null,
        });

        d.tasks.forEach((t, tIdx) => {
          newTasks.push({
            id: makeId('task'),
            day: nextDayNum,
            order: tIdx + 1,
            title: t.title,
            type: t.type,
            topic: t.topic ?? null,
            estMinutes: t.estMinutes ?? null,
            difficulty: t.difficulty ?? null,
            source: t.source ?? null,
            resources: (t.resources || []).map((r) => ({
              label: r.label,
              url: r.url ?? null,
              searchQuery: r.searchQuery ?? null,
            })),
            planNotes: t.notes ?? null,
            status: 'todo',
            doneDate: null,
            actualMin: 0,
            confidence: 0,
            needsRevision: false,
            learnings: '',
            mistakes: '',
            approach: '',
            userLinks: [],
            revisionsDone: [],
            nextRevisionDate: null,
            revisionIntervalDays: 0,
            revisionEase: 2.5,
            rescheduledTo: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        });
      });

      const nextTotalDays = bundle.days.length + newDays.length;
      const nextTotalTasks = bundle.tasks.length + newTasks.length;

      const uid = getUid();
      if (uid && db) {
        const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
        for (const d of newDays) {
          ops.push((b) =>
            b.set(
              doc(db!, 'users', uid, 'plans', planId, 'days', d.id),
              stripUndefined({ ...d })
            )
          );
        }
        for (const t of newTasks) {
          ops.push((b) =>
            b.set(
              doc(db!, 'users', uid, 'plans', planId, 'tasks', t.id),
              stripUndefined({
                ...t,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              })
            )
          );
        }
        ops.push((b) =>
          b.set(
            doc(db!, 'users', uid, 'plans', planId),
            {
              totalDays: nextTotalDays,
              totalTasks: nextTotalTasks,
              status: plan.status === 'completed' ? 'active' : plan.status,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
        await commitBatchedWrites(ops, onProgress);
      }

      set((s) => ({
        plans: s.plans.map((p) =>
          p.id === planId
            ? {
                ...p,
                totalDays: nextTotalDays,
                totalTasks: nextTotalTasks,
                status: p.status === 'completed' ? 'active' : p.status,
                updatedAt: nowIso,
              }
            : p
        ),
        planBundles: {
          ...s.planBundles,
          [planId]: {
            days: [...bundle.days, ...newDays].sort((a, b) => a.day - b.day),
            tasks: [...bundle.tasks, ...newTasks],
          },
        },
      }));
      persistLocal();
      onProgress?.(100);
      return newDays.length;
    },

    markPlanOpened: (planId) => {
      const nowIso = new Date().toISOString();
      set((s) => ({
        plans: s.plans.map((p) =>
          p.id === planId ? { ...p, lastOpenedAt: nowIso } : p
        ),
      }));
      persistLocal();
      const uid = getUid();
      if (uid && db) {
        void setDoc(
          doc(db, 'users', uid, 'plans', planId),
          { lastOpenedAt: serverTimestamp() },
          { merge: true }
        ).catch(() => {});
      }
    },

    updatePlanMeta: async (planId, partial) => {
      const nowIso = new Date().toISOString();
      set((s) => ({
        plans: s.plans.map((p) =>
          p.id === planId ? { ...p, ...partial, updatedAt: nowIso } : p
        ),
      }));
      persistLocal();
      const uid = getUid();
      if (uid && db) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'plans', planId),
            stripUndefined({ ...partial, updatedAt: serverTimestamp() }),
            { merge: true }
          );
        } catch (err) {
          handlePlansFirestoreError(err);
        }
      }
    },

    duplicatePlan: async (planId) => {
      const plan = get().plans.find((p) => p.id === planId);
      if (!plan) return null;
      const bundle = ensureBundle(planId);
      const importShape: PlanImportData = {
        schemaVersion: 1,
        title: `${plan.title} (Copy)`.slice(0, PLAN_LIMITS.maxTitleLength),
        description: plan.description,
        category: plan.category,
        startDate: plan.startDate,
        tags: plan.tags,
        days: [...bundle.days]
          .sort((a, b) => a.day - b.day)
          .map((d) => ({
            day: d.day,
            title: d.title,
            goal: d.goal,
            estMinutes: d.estMinutes,
            checkpoint: d.checkpoint,
            tasks: bundle.tasks
              .filter((t) => t.day === d.day)
              .sort((a, b) => a.order - b.order)
              .map((t) => ({
                title: t.title,
                type: t.type,
                topic: t.topic,
                estMinutes: t.estMinutes,
                difficulty: t.difficulty,
                source: t.source,
                resources: t.resources,
                notes: t.planNotes,
              })),
          })),
      };
      return get().createPlanFromImport(importShape);
    },

    deletePlan: async (planId) => {
      const uid = getUid();
      set((s) => {
        const nextBundles = { ...s.planBundles };
        delete nextBundles[planId];
        return {
          plans: s.plans.filter((p) => p.id !== planId),
          planBundles: nextBundles,
          activeDrawerTask:
            s.activeDrawerTask?.planId === planId ? null : s.activeDrawerTask,
        };
      });
      persistLocal();

      if (uid && db) {
        try {
          await deletePlanFromFirestore(db, uid, planId);
        } catch (err) {
          handlePlansFirestoreError(err);
        }
      }
    },

    addDay: async (planId, input) => {
      const bundle = ensureBundle(planId);
      if (bundle.days.length >= PLAN_LIMITS.maxDays) {
        useAppStore.getState().addToast(`Maximum ${PLAN_LIMITS.maxDays} days per plan.`, 'warning');
        return;
      }
      const nextDay = bundle.days.reduce((m, d) => Math.max(m, d.day), 0) + 1;
      const dayDoc: PlanDayDoc = {
        id: makeId('day'),
        day: nextDay,
        title: input.title.trim().slice(0, PLAN_LIMITS.maxDayTitleLength) || `Day ${nextDay}`,
        goal: input.goal?.trim() || null,
        estMinutes: null,
        checkpoint: input.checkpoint?.trim() || null,
        checkpointStatus: null,
        rescheduledDate: null,
      };
      const nextDays = [...bundle.days, dayDoc].sort((a, b) => a.day - b.day);
      const nowIso = new Date().toISOString();

      set((s) => ({
        plans: s.plans.map((p) =>
          p.id === planId ? { ...p, totalDays: nextDays.length, updatedAt: nowIso } : p
        ),
        planBundles: { ...s.planBundles, [planId]: { ...bundle, days: nextDays } },
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db) {
        try {
          const b = writeBatch(db);
          b.set(
            doc(db, 'users', uid, 'plans', planId, 'days', dayDoc.id),
            stripUndefined({ ...dayDoc })
          );
          b.set(
            doc(db, 'users', uid, 'plans', planId),
            { totalDays: nextDays.length, updatedAt: serverTimestamp() },
            { merge: true }
          );
          if (navigator.onLine) await b.commit();
          else void b.commit().catch(handlePlansFirestoreError);
        } catch (err) {
          handlePlansFirestoreError(err);
        }
      }
    },

    updateDay: async (planId, dayId, partial) => {
      const bundle = ensureBundle(planId);
      const nextDays = bundle.days.map((d) => (d.id === dayId ? { ...d, ...partial } : d));
      set((s) => ({
        planBundles: { ...s.planBundles, [planId]: { ...bundle, days: nextDays } },
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'plans', planId, 'days', dayId),
            stripUndefined({ ...partial }),
            { merge: true }
          );
        } catch (err) {
          handlePlansFirestoreError(err);
        }
      }
    },

    deleteDay: async (planId, dayId) => {
      const bundle = ensureBundle(planId);
      const targetDay = bundle.days.find((d) => d.id === dayId);
      if (!targetDay) return;

      const removedTasks = bundle.tasks.filter((t) => t.day === targetDay.day);
      const remainingDays = bundle.days
        .filter((d) => d.id !== dayId)
        .sort((a, b) => a.day - b.day);

      const dayRemap = new Map<number, number>();
      const renumberedDays = remainingDays.map((d, idx) => {
        const newNum = idx + 1;
        dayRemap.set(d.day, newNum);
        return { ...d, day: newNum };
      });

      const remainingTasks = bundle.tasks
        .filter((t) => t.day !== targetDay.day)
        .map((t) => ({
          ...t,
          day: dayRemap.get(t.day) ?? t.day,
          rescheduledTo:
            t.rescheduledTo && t.rescheduledTo === targetDay.day
              ? null
              : t.rescheduledTo
              ? dayRemap.get(t.rescheduledTo) ?? t.rescheduledTo
              : null,
        }));

      const doneTasks = remainingTasks.filter((t) => t.status === 'done').length;
      const nowIso = new Date().toISOString();

      set((s) => ({
        plans: s.plans.map((p) =>
          p.id === planId
            ? {
                ...p,
                totalDays: renumberedDays.length,
                totalTasks: remainingTasks.length,
                doneTasks,
                updatedAt: nowIso,
              }
            : p
        ),
        planBundles: {
          ...s.planBundles,
          [planId]: { days: renumberedDays, tasks: remainingTasks },
        },
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db) {
        const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
        ops.push((b) => b.delete(doc(db!, 'users', uid, 'plans', planId, 'days', dayId)));
        for (const t of removedTasks) {
          ops.push((b) => b.delete(doc(db!, 'users', uid, 'plans', planId, 'tasks', t.id)));
        }
        for (const d of renumberedDays) {
          ops.push((b) =>
            b.set(
              doc(db!, 'users', uid, 'plans', planId, 'days', d.id),
              { day: d.day },
              { merge: true }
            )
          );
        }
        for (const t of remainingTasks) {
          ops.push((b) =>
            b.set(
              doc(db!, 'users', uid, 'plans', planId, 'tasks', t.id),
              { day: t.day, rescheduledTo: t.rescheduledTo },
              { merge: true }
            )
          );
        }
        ops.push((b) =>
          b.set(
            doc(db!, 'users', uid, 'plans', planId),
            {
              totalDays: renumberedDays.length,
              totalTasks: remainingTasks.length,
              doneTasks,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        );
        await commitBatchedWrites(ops);
      }
    },

    moveDayOrder: async (planId, dayId, direction) => {
      const bundle = ensureBundle(planId);
      const sorted = [...bundle.days].sort((a, b) => a.day - b.day);
      const idx = sorted.findIndex((d) => d.id === dayId);
      if (idx === -1) return;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return;

      const dayA = sorted[idx];
      const dayB = sorted[swapIdx];
      const numA = dayA.day;
      const numB = dayB.day;

      const nextDays = sorted.map((d) =>
        d.id === dayA.id
          ? { ...d, day: numB }
          : d.id === dayB.id
          ? { ...d, day: numA }
          : d
      );
      nextDays.sort((a, b) => a.day - b.day);

      const changedTasks: PlanTaskDoc[] = [];
      const nextTasks = bundle.tasks.map((t) => {
        if (t.day === numA) {
          const u = { ...t, day: numB };
          changedTasks.push(u);
          return u;
        }
        if (t.day === numB) {
          const u = { ...t, day: numA };
          changedTasks.push(u);
          return u;
        }
        return t;
      });

      set((s) => ({
        planBundles: { ...s.planBundles, [planId]: { days: nextDays, tasks: nextTasks } },
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db) {
        const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [
          (b) =>
            b.set(
              doc(db!, 'users', uid, 'plans', planId, 'days', dayA.id),
              { day: numB },
              { merge: true }
            ),
          (b) =>
            b.set(
              doc(db!, 'users', uid, 'plans', planId, 'days', dayB.id),
              { day: numA },
              { merge: true }
            ),
          ...changedTasks.map(
            (t) => (b: ReturnType<typeof writeBatch>) =>
              b.set(
                doc(db!, 'users', uid, 'plans', planId, 'tasks', t.id),
                { day: t.day },
                { merge: true }
              )
          ),
        ];
        await commitBatchedWrites(ops);
      }
    },

    addTask: async (planId, day, input) => {
      const bundle = ensureBundle(planId);
      if (bundle.tasks.length >= PLAN_LIMITS.maxTasksPerPlan) {
        useAppStore
          .getState()
          .addToast(`Maximum ${PLAN_LIMITS.maxTasksPerPlan} tasks per plan.`, 'warning');
        return;
      }
      const dayTasks = bundle.tasks.filter((t) => t.day === day);
      if (dayTasks.length >= PLAN_LIMITS.maxTasksPerDay) {
        useAppStore
          .getState()
          .addToast(`Maximum ${PLAN_LIMITS.maxTasksPerDay} tasks per day.`, 'warning');
        return;
      }

      const nowIso = new Date().toISOString();
      const maxOrder = dayTasks.reduce((m, t) => Math.max(m, t.order), 0);
      const task: PlanTaskDoc = {
        id: makeId('task'),
        day,
        order: maxOrder + 1,
        title: input.title.trim().slice(0, PLAN_LIMITS.maxTaskTitleLength),
        type: input.type,
        topic: input.topic?.trim() || null,
        estMinutes: input.estMinutes ?? null,
        difficulty: input.difficulty ?? null,
        source: input.source?.trim() || null,
        resources: [],
        planNotes: input.planNotes?.trim() || null,
        status: 'todo',
        doneDate: null,
        actualMin: 0,
        confidence: 0,
        needsRevision: false,
        learnings: '',
        mistakes: '',
        approach: '',
        userLinks: [],
        revisionsDone: [],
        nextRevisionDate: null,
        revisionIntervalDays: 0,
        revisionEase: 2.5,
        rescheduledTo: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const nextTasks = [...bundle.tasks, task];
      const nextDone = nextTasks.filter((t) => t.status === 'done').length;

      set((s) => ({
        plans: s.plans.map((p) =>
          p.id === planId
            ? { ...p, totalTasks: nextTasks.length, doneTasks: nextDone, updatedAt: nowIso }
            : p
        ),
        planBundles: { ...s.planBundles, [planId]: { ...bundle, tasks: nextTasks } },
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db) {
        try {
          const b = writeBatch(db);
          b.set(
            doc(db, 'users', uid, 'plans', planId, 'tasks', task.id),
            stripUndefined({
              ...task,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          b.set(
            doc(db, 'users', uid, 'plans', planId),
            {
              totalTasks: nextTasks.length,
              doneTasks: nextDone,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          if (navigator.onLine) await b.commit();
          else void b.commit().catch(handlePlansFirestoreError);
        } catch (err) {
          handlePlansFirestoreError(err);
        }
      }
    },

    updateTask: (planId, taskId, updater, options) => {
      const bundle = ensureBundle(planId);
      const prev = bundle.tasks.find((t) => t.id === taskId);
      if (!prev) return;

      const nowIso = new Date().toISOString();
      const updated: PlanTaskDoc = { ...updater(prev), updatedAt: nowIso };
      const nextTasks = bundle.tasks.map((t) => (t.id === taskId ? updated : t));
      const nextDone = nextTasks.filter((t) => t.status === 'done').length;
      const doneChanged = prev.status !== updated.status;

      set((s) => ({
        plans: s.plans.map((p) =>
          p.id === planId
            ? {
                ...p,
                doneTasks: nextDone,
                status:
                  nextTasks.length > 0 && nextDone === nextTasks.length
                    ? 'completed'
                    : p.status === 'completed'
                    ? 'active'
                    : p.status,
                updatedAt: nowIso,
              }
            : p
        ),
        planBundles: { ...s.planBundles, [planId]: { ...bundle, tasks: nextTasks } },
      }));
      persistLocal();

      const uid = getUid();
      if (!uid || !db) {
        if (options?.debounced) set({ noteSaveStatus: 'saved' });
        return;
      }

      const writeTaskAndPlan = async (latestTask: PlanTaskDoc) => {
        if (!db) return;
        set({ noteSaveStatus: 'saving' });
        try {
          const b = writeBatch(db);
          b.set(
            doc(db, 'users', uid, 'plans', planId, 'tasks', taskId),
            stripUndefined({
              ...latestTask,
              createdAt: undefined,
              updatedAt: serverTimestamp(),
            }),
            { merge: true }
          );
          if (doneChanged) {
            const latestPlan = get().plans.find((p) => p.id === planId);
            const latestBundle = ensureBundle(planId);
            b.set(
              doc(db, 'users', uid, 'plans', planId),
              {
                doneTasks: latestBundle.tasks.filter((t) => t.status === 'done').length,
                totalTasks: latestBundle.tasks.length,
                status: latestPlan?.status ?? 'active',
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
          if (navigator.onLine) await b.commit();
          else void b.commit().catch(handlePlansFirestoreError);
          set({ noteSaveStatus: 'saved' });
        } catch (err) {
          set({ noteSaveStatus: 'idle' });
          handlePlansFirestoreError(err);
        }
      };

      const debounceKey = `${planId}:${taskId}`;
      if (options?.debounced) {
        set({ noteSaveStatus: 'saving' });
        if (taskNotesDebounce[debounceKey]) clearTimeout(taskNotesDebounce[debounceKey]);
        taskNotesDebounce[debounceKey] = setTimeout(() => {
          const latest = ensureBundle(planId).tasks.find((t) => t.id === taskId);
          if (latest) void writeTaskAndPlan(latest);
        }, 600);
      } else {
        if (taskNotesDebounce[debounceKey]) clearTimeout(taskNotesDebounce[debounceKey]);
        void writeTaskAndPlan(updated);
      }
    },

    toggleTaskDone: (planId, taskId) => {
      const task = ensureBundle(planId).tasks.find((t) => t.id === taskId);
      if (!task) return;
      get().setTaskStatus(planId, taskId, task.status === 'done' ? 'todo' : 'done');
    },

    setTaskStatus: (planId, taskId, status) => {
      const today = toDateKey();
      get().updateTask(planId, taskId, (prev) => {
        if (status === 'done') {
          const doneDate = prev.doneDate || today;
          const schedule = prev.nextRevisionDate
            ? {
                nextRevisionDate: prev.nextRevisionDate,
                revisionIntervalDays: prev.revisionIntervalDays,
                revisionEase: prev.revisionEase,
              }
            : computePlanInitialRevision(doneDate, prev.confidence, prev.needsRevision);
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

    deleteTask: async (planId, taskId) => {
      const bundle = ensureBundle(planId);
      const nextTasks = bundle.tasks.filter((t) => t.id !== taskId);
      const nextDone = nextTasks.filter((t) => t.status === 'done').length;
      const nowIso = new Date().toISOString();

      set((s) => ({
        plans: s.plans.map((p) =>
          p.id === planId
            ? { ...p, totalTasks: nextTasks.length, doneTasks: nextDone, updatedAt: nowIso }
            : p
        ),
        planBundles: { ...s.planBundles, [planId]: { ...bundle, tasks: nextTasks } },
        activeDrawerTask:
          s.activeDrawerTask?.taskId === taskId ? null : s.activeDrawerTask,
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db) {
        try {
          const b = writeBatch(db);
          b.delete(doc(db, 'users', uid, 'plans', planId, 'tasks', taskId));
          b.set(
            doc(db, 'users', uid, 'plans', planId),
            {
              totalTasks: nextTasks.length,
              doneTasks: nextDone,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          if (navigator.onLine) await b.commit();
          else void b.commit().catch(handlePlansFirestoreError);
        } catch (err) {
          handlePlansFirestoreError(err);
        }
      }
    },

    moveTask: async (planId, taskId, targetDay, direction) => {
      const bundle = ensureBundle(planId);
      const task = bundle.tasks.find((t) => t.id === taskId);
      if (!task) return;

      const updatedList = bundle.tasks.map((t) => ({ ...t }));
      const moved = updatedList.find((t) => t.id === taskId)!;
      const changed: PlanTaskDoc[] = [];

      if (direction && targetDay === task.day) {
        const sameDay = updatedList
          .filter((t) => t.day === targetDay)
          .sort((a, b) => a.order - b.order);
        const idx = sameDay.findIndex((t) => t.id === taskId);
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (idx === -1 || swapIdx < 0 || swapIdx >= sameDay.length) return;
        const other = sameDay[swapIdx];
        const tmpOrder = moved.order;
        moved.order = other.order;
        other.order = tmpOrder;
        changed.push(moved, other);
      } else {
        const maxOrder = updatedList
          .filter((t) => t.day === targetDay)
          .reduce((m, t) => Math.max(m, t.order), 0);
        moved.day = targetDay;
        moved.order = maxOrder + 1;
        moved.rescheduledTo = null;
        changed.push(moved);
      }

      set((s) => ({
        planBundles: { ...s.planBundles, [planId]: { ...bundle, tasks: updatedList } },
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db && changed.length > 0) {
        const ops = changed.map(
          (t) => (b: ReturnType<typeof writeBatch>) =>
            b.set(
              doc(db!, 'users', uid, 'plans', planId, 'tasks', t.id),
              { day: t.day, order: t.order, rescheduledTo: t.rescheduledTo },
              { merge: true }
            )
        );
        await commitBatchedWrites(ops);
      }
    },

    reviewTaskRevision: (planId, taskId, rating) => {
      const today = toDateKey();
      get().updateTask(planId, taskId, (prev) => {
        const next = computePlanNextRevision(prev, rating, today);
        return {
          ...prev,
          ...next,
        };
      });
      useAppStore.getState().addToast(`Revision marked ${rating}`, 'success');
    },

    rescheduleTask: (planId, taskId, targetDay) => {
      get().updateTask(planId, taskId, (prev) => ({
        ...prev,
        rescheduledTo: targetDay,
        status: prev.status === 'backlog' ? 'todo' : prev.status,
      }));
    },

    moveAllPlanBacklogToToday: async (planId) => {
      const plan = get().plans.find((p) => p.id === planId);
      const bundle = ensureBundle(planId);
      if (!plan) return;
      const today = toDateKey();
      const todayDay = plan.startDate
        ? Math.max(1, Math.min(plan.totalDays, getTodayPlanDay(plan.startDate, today)))
        : 1;

      const backlogTasks = bundle.tasks.filter((t) =>
        isPlanTaskEffectiveBacklog(t, plan.startDate, today)
      );
      if (backlogTasks.length === 0) {
        useAppStore.getState().addToast('No backlog tasks to move.', 'info');
        return;
      }

      const nowIso = new Date().toISOString();
      const backlogIds = new Set(backlogTasks.map((t) => t.id));
      const nextTasks = bundle.tasks.map((t) =>
        backlogIds.has(t.id)
          ? {
              ...t,
              rescheduledTo: todayDay,
              status: t.status === 'backlog' ? ('todo' as const) : t.status,
              updatedAt: nowIso,
            }
          : t
      );

      set((s) => ({
        planBundles: { ...s.planBundles, [planId]: { ...bundle, tasks: nextTasks } },
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db) {
        const ops = nextTasks
          .filter((t) => backlogIds.has(t.id))
          .map(
            (t) => (b: ReturnType<typeof writeBatch>) =>
              b.set(
                doc(db!, 'users', uid, 'plans', planId, 'tasks', t.id),
                {
                  rescheduledTo: t.rescheduledTo,
                  status: t.status,
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              )
          );
        await commitBatchedWrites(ops);
      }
      useAppStore
        .getState()
        .addToast(`Moved ${backlogTasks.length} backlog task(s) to Day ${todayDay}`, 'success');
    },

    spreadPlanBacklogOverDays: async (planId, numDays, dailyMinutesGoal) => {
      const plan = get().plans.find((p) => p.id === planId);
      const bundle = ensureBundle(planId);
      if (!plan) return;
      const today = toDateKey();
      const startDay = plan.startDate
        ? Math.max(1, getTodayPlanDay(plan.startDate, today))
        : 1;

      const backlogTasks = bundle.tasks.filter((t) =>
        isPlanTaskEffectiveBacklog(t, plan.startDate, today)
      );
      if (backlogTasks.length === 0) {
        useAppStore.getState().addToast('No backlog tasks to spread.', 'info');
        return;
      }

      const assignments = rebalanceBacklogDistribution(
        backlogTasks,
        bundle.tasks,
        startDay,
        numDays,
        dailyMinutesGoal
      );

      const nowIso = new Date().toISOString();
      const nextTasks = bundle.tasks.map((t) => {
        const target = assignments.get(t.id);
        if (target === undefined) return t;
        return {
          ...t,
          rescheduledTo: target,
          status: t.status === 'backlog' ? ('todo' as const) : t.status,
          updatedAt: nowIso,
        };
      });

      set((s) => ({
        planBundles: { ...s.planBundles, [planId]: { ...bundle, tasks: nextTasks } },
      }));
      persistLocal();

      const uid = getUid();
      if (uid && db) {
        const ops = nextTasks
          .filter((t) => assignments.has(t.id))
          .map(
            (t) => (b: ReturnType<typeof writeBatch>) =>
              b.set(
                doc(db!, 'users', uid, 'plans', planId, 'tasks', t.id),
                {
                  rescheduledTo: t.rescheduledTo,
                  status: t.status,
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              )
          );
        await commitBatchedWrites(ops);
      }
      useAppStore
        .getState()
        .addToast(`Spread ${backlogTasks.length} task(s) over ${numDays} day(s)`, 'success');
    },

    startTimerForTask: (planId, taskId, taskTitle, mode = 'stopwatch') => {
      const next: PlanTimerState = {
        planId,
        taskId,
        taskTitle,
        mode,
        phase: 'work',
        running: true,
        startedAt: Date.now(),
        accumulatedMs: 0,
        pomodoroMinutes: 25,
        breakMinutes: 5,
      };
      persistPlanTimer(next);
      set({ activeTimer: next });
      useAppStore.getState().addToast(`Timer started for ${taskTitle}`, 'info');
    },

    pauseResumeTimer: () => {
      const cur = get().activeTimer;
      if (!cur) return;
      const now = Date.now();
      const next: PlanTimerState = cur.running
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
      persistPlanTimer(next);
      set({ activeTimer: next });
    },

    switchTimerMode: (mode) => {
      const cur = get().activeTimer;
      if (!cur) return;
      const next: PlanTimerState = {
        ...cur,
        mode,
        phase: 'work',
        running: false,
        startedAt: null,
        accumulatedMs: 0,
      };
      persistPlanTimer(next);
      set({ activeTimer: next });
    },

    switchPomodoroPhase: (phase) => {
      const cur = get().activeTimer;
      if (!cur) return;
      const next: PlanTimerState = {
        ...cur,
        phase,
        running: true,
        startedAt: Date.now(),
        accumulatedMs: 0,
      };
      persistPlanTimer(next);
      set({ activeTimer: next });
    },

    stopAndSaveTimer: async () => {
      const cur = get().activeTimer;
      if (!cur) return;
      const now = Date.now();
      const elapsedMs =
        cur.accumulatedMs + (cur.running && cur.startedAt ? now - cur.startedAt : 0);
      const minutes = Math.max(1, Math.round(elapsedMs / 60000));

      get().updateTask(cur.planId, cur.taskId, (prev) => ({
        ...prev,
        actualMin: (prev.actualMin || 0) + minutes,
        status: prev.status === 'todo' ? 'inprogress' : prev.status,
      }));

      persistPlanTimer(null);
      set({ activeTimer: null });
      useAppStore
        .getState()
        .addToast(`Saved ${minutes}m to "${cur.taskTitle}"`, 'success');
    },

    discardTimer: () => {
      persistPlanTimer(null);
      set({ activeTimer: null });
      useAppStore.getState().addToast('Timer discarded', 'info');
    },

    importPlansData: async (plans, bundles) => {
      const uid = getUid();
      set({ plans, planBundles: bundles });
      persistLocal();

      if (uid && db) {
        const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
        for (const p of plans) {
          ops.push((b) =>
            b.set(
              doc(db!, 'users', uid, 'plans', p.id),
              stripUndefined({
                ...p,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                lastOpenedAt: serverTimestamp(),
              }),
              { merge: true }
            )
          );
          const bundle = bundles[p.id];
          if (bundle) {
            for (const d of bundle.days) {
              ops.push((b) =>
                b.set(
                  doc(db!, 'users', uid, 'plans', p.id, 'days', d.id),
                  stripUndefined({ ...d }),
                  { merge: true }
                )
              );
            }
            for (const t of bundle.tasks) {
              ops.push((b) =>
                b.set(
                  doc(db!, 'users', uid, 'plans', p.id, 'tasks', t.id),
                  stripUndefined({
                    ...t,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  }),
                  { merge: true }
                )
              );
            }
          }
        }
        await commitBatchedWrites(ops);
      }
    },

    deleteAllPlansData: async () => {
      const uid = getUid();
      const existingPlans = [...get().plans];
      set({
        plans: [],
        planBundles: {},
        fetchedPlanIds: {},
        activePlanId: null,
        activeDrawerTask: null,
      });
      persistLocal();

      if (uid && db) {
        const snap = await getDocs(collection(db, 'users', uid, 'plans'));
        const ids = new Set([
          ...existingPlans.map((p) => p.id),
          ...snap.docs.map((d) => d.id),
        ]);
        for (const planId of ids) {
          await deletePlanFromFirestore(db, uid, planId);
        }
      }
    },
  };
});

// Keep unused-export lint quiet if counter helper is referenced later
export type { PlanDoc, PlanDayDoc, PlanTaskDoc };
export { getPlanTaskEffectiveDay };
