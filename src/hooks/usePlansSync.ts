import { useEffect } from 'react';
import { collection, onSnapshot, orderBy, query, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAppStore } from '../features/dsa/store/useAppStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { usePlansStore } from '../features/plans/store/usePlansStore';
import type { PlanDayDoc, PlanDoc, PlanTaskDoc } from '../features/plans/types';
import { PLAN_CATEGORIES, PLAN_STATUSES, TASK_DIFFICULTIES, TASK_TYPES } from '../features/plans/schema';

function toIsoString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function usePlansSync(): void {
  const uid = useAppStore((s) => s.user?.uid);
  const demoMode = useAppStore((s) => s.demoMode);
  const activePlanId = usePlansStore((s) => s.activePlanId);

  const hydratePlans = usePlansStore((s) => s.hydratePlans);
  const hydratePlanBundle = usePlansStore((s) => s.hydratePlanBundle);
  const loadPlansFromLocalFallback = usePlansStore((s) => s.loadPlansFromLocalFallback);
  const resetPlansState = usePlansStore((s) => s.resetPlansState);
  const fetchActivePlanDetailsOnce = usePlansStore((s) => s.fetchActivePlanDetailsOnce);
  const setRulesNotDeployedLocally = useWorkspaceStore((s) => s.setRulesNotDeployedLocally);

  // Single listener for the plan list
  useEffect(() => {
    if (demoMode) {
      loadPlansFromLocalFallback('demo');
      return;
    }
    if (!uid || !db) {
      resetPlansState();
      return;
    }

    loadPlansFromLocalFallback(uid);

    const unsub = onSnapshot(
      query(collection(db, 'users', uid, 'plans'), orderBy('lastOpenedAt', 'desc')),
      (snap) => {
        const list: PlanDoc[] = [];
        snap.forEach((docSnap) => {
          const x = docSnap.data() as Partial<PlanDoc>;
          const category = PLAN_CATEGORIES.includes(x.category as PlanDoc['category'])
            ? (x.category as PlanDoc['category'])
            : 'other';
          const status = PLAN_STATUSES.includes(x.status as PlanDoc['status'])
            ? (x.status as PlanDoc['status'])
            : 'active';
          list.push({
            id: docSnap.id,
            title: x.title ?? 'Untitled Plan',
            description: x.description ?? null,
            category,
            startDate: x.startDate ?? null,
            tags: Array.isArray(x.tags) ? x.tags : [],
            totalTasks: typeof x.totalTasks === 'number' ? x.totalTasks : 0,
            doneTasks: typeof x.doneTasks === 'number' ? x.doneTasks : 0,
            totalDays: typeof x.totalDays === 'number' ? x.totalDays : 0,
            status,
            schemaVersion: 1,
            promptVersion: typeof x.promptVersion === 'string' ? x.promptVersion : '1.0.0',
            dailyMinutesGoal: typeof x.dailyMinutesGoal === 'number' ? x.dailyMinutesGoal : 120,
            createdAt: toIsoString(x.createdAt),
            updatedAt: toIsoString(x.updatedAt),
            lastOpenedAt: toIsoString(x.lastOpenedAt),
          });
        });
        hydratePlans(list);

        const activeIds = list.filter((p) => p.status === 'active').map((p) => p.id);
        if (activeIds.length > 0) {
          void fetchActivePlanDetailsOnce(uid, activeIds);
        }
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('Plans listener error:', err);
        }
      }
    );

    return () => unsub();
  }, [
    uid,
    demoMode,
    hydratePlans,
    loadPlansFromLocalFallback,
    resetPlansState,
    fetchActivePlanDetailsOnce,
    setRulesNotDeployedLocally,
  ]);

  // Listeners for days and tasks ONLY for the currently open plan
  useEffect(() => {
    if (demoMode || !uid || !db || !activePlanId) return;

    let latestDays: PlanDayDoc[] = usePlansStore.getState().planBundles[activePlanId]?.days ?? [];
    let latestTasks: PlanTaskDoc[] = usePlansStore.getState().planBundles[activePlanId]?.tasks ?? [];

    const unsubDays = onSnapshot(
      collection(db, 'users', uid, 'plans', activePlanId, 'days'),
      (snap) => {
        const days: PlanDayDoc[] = snap.docs.map((d) => {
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
        latestDays = days;
        hydratePlanBundle(activePlanId, { days: latestDays, tasks: latestTasks });
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        }
      }
    );

    const unsubTasks = onSnapshot(
      collection(db, 'users', uid, 'plans', activePlanId, 'tasks'),
      (snap) => {
        const tasks: PlanTaskDoc[] = snap.docs.map((t) => {
          const x = t.data() as Partial<PlanTaskDoc>;
          const type = TASK_TYPES.includes(x.type as PlanTaskDoc['type'])
            ? (x.type as PlanTaskDoc['type'])
            : 'other';
          const difficulty = TASK_DIFFICULTIES.includes(
            x.difficulty as NonNullable<PlanTaskDoc['difficulty']>
          )
            ? (x.difficulty as PlanTaskDoc['difficulty'])
            : null;
          return {
            id: t.id,
            day: typeof x.day === 'number' ? x.day : 1,
            order: typeof x.order === 'number' ? x.order : 0,
            title: x.title ?? '',
            type,
            topic: x.topic ?? null,
            estMinutes: typeof x.estMinutes === 'number' ? x.estMinutes : null,
            difficulty,
            source: x.source ?? null,
            resources: Array.isArray(x.resources) ? x.resources : [],
            planNotes: x.planNotes ?? null,
            status:
              x.status === 'inprogress' ||
              x.status === 'done' ||
              x.status === 'backlog' ||
              x.status === 'skipped'
                ? x.status
                : 'todo',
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
            createdAt: toIsoString(x.createdAt),
            updatedAt: toIsoString(x.updatedAt),
          };
        });
        tasks.sort((a, b) => a.day - b.day || a.order - b.order);
        latestTasks = tasks;
        hydratePlanBundle(activePlanId, { days: latestDays, tasks: latestTasks });
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        }
      }
    );

    return () => {
      unsubDays();
      unsubTasks();
    };
  }, [uid, demoMode, activePlanId, hydratePlanBundle, setRulesNotDeployedLocally]);
}
