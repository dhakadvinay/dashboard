import { useEffect } from 'react';
import { collection, doc, onSnapshot, orderBy, query, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAppStore } from '../features/dsa/store/useAppStore';
import {
  createDefaultPreferences,
  createDefaultProfile,
  useWorkspaceStore,
} from '../store/useWorkspaceStore';
import { useCourseworkStore } from '../store/useCourseworkStore';
import { useEventsStore } from '../store/useEventsStore';
import { useWebDevStore } from '../store/useWebDevStore';
import { useHobbiesStore } from '../store/useHobbiesStore';
import {
  Course,
  HobbyCategory,
  PriorityItem,
  UserProfile,
  WebDevFolder,
  WebDevItem,
  WebDevProject,
  WorkspaceEvent,
  WorkspacePreferences,
} from '../types/workspace';

function toIsoString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function useWorkspaceSync(): void {
  const uid = useAppStore((s) => s.user?.uid);
  const demoMode = useAppStore((s) => s.demoMode);

  const hydrateProfile = useWorkspaceStore((s) => s.hydrateProfile);
  const hydratePreferences = useWorkspaceStore((s) => s.hydratePreferences);
  const hydratePriorities = useWorkspaceStore((s) => s.hydratePriorities);
  const loadFromLocalFallback = useWorkspaceStore((s) => s.loadFromLocalFallback);
  const resetWorkspaceState = useWorkspaceStore((s) => s.resetWorkspaceState);
  const setRulesNotDeployedLocally = useWorkspaceStore((s) => s.setRulesNotDeployedLocally);

  const hydrateCourses = useCourseworkStore((s) => s.hydrateCourses);
  const fetchAllSubcollectionsOnce = useCourseworkStore((s) => s.fetchAllSubcollectionsOnce);
  const loadCoursesFromLocalFallback = useCourseworkStore((s) => s.loadCoursesFromLocalFallback);
  const resetCourseworkState = useCourseworkStore((s) => s.resetCourseworkState);

  const hydrateEvents = useEventsStore((s) => s.hydrateEvents);
  const loadEventsFromLocalFallback = useEventsStore((s) => s.loadEventsFromLocalFallback);
  const resetEventsState = useEventsStore((s) => s.resetEventsState);

  const hydrateWebDevProjects = useWebDevStore((s) => s.hydrateProjects);
  const hydrateWebDevFolders = useWebDevStore((s) => s.hydrateFolders);
  const hydrateWebDevItems = useWebDevStore((s) => s.hydrateItems);
  const loadWebDevFromLocalFallback = useWebDevStore((s) => s.loadWebDevFromLocalFallback);
  const resetWebDevState = useWebDevStore((s) => s.resetWebDevState);

  const hydrateHobbyCategories = useHobbiesStore((s) => s.hydrateCategories);
  const fetchHobbyItemsOnce = useHobbiesStore((s) => s.fetchCategoryItemsOnce);
  const loadHobbiesFromLocalFallback = useHobbiesStore((s) => s.loadHobbiesFromLocalFallback);
  const resetHobbiesState = useHobbiesStore((s) => s.resetHobbiesState);

  useEffect(() => {
    if (demoMode) {
      loadFromLocalFallback('demo');
      loadCoursesFromLocalFallback('demo');
      loadEventsFromLocalFallback('demo');
      loadWebDevFromLocalFallback('demo');
      loadHobbiesFromLocalFallback('demo');
      return;
    }
    if (!uid || !db) {
      resetWorkspaceState();
      resetCourseworkState();
      resetEventsState();
      resetWebDevState();
      resetHobbiesState();
      return;
    }

    // Hydrate from local cache immediately so UI feels instant & survives permission-denied if rules aren't deployed yet
    loadFromLocalFallback(uid);
    loadCoursesFromLocalFallback(uid);
    loadEventsFromLocalFallback(uid);
    loadWebDevFromLocalFallback(uid);
    loadHobbiesFromLocalFallback(uid);

    const defProfile = createDefaultProfile();
    const defPrefs = createDefaultPreferences();

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid, 'profile', 'main'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<UserProfile>;
          hydrateProfile({
            ...defProfile,
            ...data,
            interests: Array.isArray(data.interests) ? data.interests : [],
            links: { ...defProfile.links, ...(data.links || {}) },
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          });
        }
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('Workspace profile listener error:', err);
        }
      }
    );

    const unsubPrefs = onSnapshot(
      doc(db, 'users', uid, 'profile', 'preferences'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<WorkspacePreferences>;
          hydratePreferences({
            ...defPrefs,
            ...data,
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          });
        }
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('Workspace preferences listener error:', err);
        }
      }
    );

    const unsubPriorities = onSnapshot(
      query(collection(db, 'users', uid, 'priorities'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list: PriorityItem[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Partial<PriorityItem>;
          list.push({
            id: docSnap.id,
            text: data.text ?? '',
            area: data.area ?? 'General',
            note: data.note ?? '',
            tag: data.tag === 'BUILD' || data.tag === 'LIFE' ? data.tag : 'STUDY',
            done: Boolean(data.done),
            createdAt: toIsoString(data.createdAt),
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          });
        });
        hydratePriorities(list);
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('Workspace priorities listener error:', err);
        }
      }
    );

    const unsubCourses = onSnapshot(
      query(collection(db, 'users', uid, 'courses'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list: Course[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Partial<Course>;
          list.push({
            id: docSnap.id,
            name: data.name ?? '',
            code: data.code ?? '',
            semester: data.semester ?? '',
            color: data.color ?? '#2F6B48',
            description: data.description ?? '',
            notes: data.notes ?? '',
            createdAt: toIsoString(data.createdAt),
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          });
        });
        hydrateCourses(list);
        void fetchAllSubcollectionsOnce(
          uid,
          list.map((c) => c.id)
        );
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('Courses listener error:', err);
        }
      }
    );

    const unsubEvents = onSnapshot(
      collection(db, 'users', uid, 'events'),
      (snap) => {
        const list: WorkspaceEvent[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Partial<WorkspaceEvent>;
          list.push({
            id: docSnap.id,
            title: data.title ?? '',
            type:
              data.type === 'class' ||
              data.type === 'assignment' ||
              data.type === 'exam' ||
              data.type === 'project'
                ? data.type
                : 'personal',
            start: data.start ?? '',
            end: data.end ?? data.start ?? '',
            allDay: data.allDay !== false,
            courseId: data.courseId ?? null,
            notes: data.notes ?? '',
            source: 'manual',
            createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          });
        });
        hydrateEvents(list);
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('Events listener error:', err);
        }
      }
    );

    const unsubWebDevProjects = onSnapshot(
      collection(db, 'users', uid, 'webdev', 'main', 'projects'),
      (snap) => {
        const list: WebDevProject[] = snap.docs.map((d) => {
          const data = d.data() as Partial<WebDevProject>;
          return {
            id: d.id,
            name: data.name ?? '',
            description: data.description ?? '',
            status: data.status ?? 'idea',
            repoUrl: data.repoUrl ?? '',
            liveUrl: data.liveUrl ?? '',
            techStack: Array.isArray(data.techStack) ? data.techStack : [],
            notes: data.notes ?? '',
            createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          };
        });
        hydrateWebDevProjects(list);
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('WebDev projects listener error:', err);
        }
      }
    );

    const unsubWebDevFolders = onSnapshot(
      collection(db, 'users', uid, 'webdev', 'main', 'folders'),
      (snap) => {
        const list: WebDevFolder[] = snap.docs.map((d) => {
          const data = d.data() as Partial<WebDevFolder>;
          return {
            id: d.id,
            name: data.name ?? '',
            createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          };
        });
        hydrateWebDevFolders(list);
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('WebDev folders listener error:', err);
        }
      }
    );

    const unsubWebDevItems = onSnapshot(
      collection(db, 'users', uid, 'webdev', 'main', 'items'),
      (snap) => {
        const list: WebDevItem[] = snap.docs.map((d) => {
          const data = d.data() as Partial<WebDevItem>;
          return {
            id: d.id,
            kind: data.kind === 'note' || data.kind === 'resource' ? data.kind : 'task',
            title: data.title ?? '',
            body: data.body ?? '',
            url: data.url ?? '',
            done: Boolean(data.done),
            folderId: data.folderId ?? null,
            order: typeof data.order === 'number' ? data.order : 0,
            createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          };
        });
        hydrateWebDevItems(list);
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('WebDev items listener error:', err);
        }
      }
    );

    const unsubHobbies = onSnapshot(
      collection(db, 'users', uid, 'hobbies'),
      (snap) => {
        const list: HobbyCategory[] = snap.docs.map((d) => {
          const data = d.data() as Partial<HobbyCategory>;
          return {
            id: d.id,
            name: data.name ?? '',
            emoji: data.emoji ?? '✨',
            color: data.color ?? '#C97B57',
            description: data.description ?? '',
            createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
            updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          };
        });
        hydrateHobbyCategories(list);
        void fetchHobbyItemsOnce(
          uid,
          list.map((c) => c.id)
        );
      },
      (err) => {
        if ((err as { code?: string })?.code === 'permission-denied') {
          setRulesNotDeployedLocally(true);
        } else {
          console.error('Hobbies listener error:', err);
        }
      }
    );

    return () => {
      unsubProfile();
      unsubPrefs();
      unsubPriorities();
      unsubCourses();
      unsubEvents();
      unsubWebDevProjects();
      unsubWebDevFolders();
      unsubWebDevItems();
      unsubHobbies();
    };
  }, [
    uid,
    demoMode,
    hydrateProfile,
    hydratePreferences,
    hydratePriorities,
    loadFromLocalFallback,
    resetWorkspaceState,
    setRulesNotDeployedLocally,
    hydrateCourses,
    fetchAllSubcollectionsOnce,
    loadCoursesFromLocalFallback,
    resetCourseworkState,
    hydrateEvents,
    loadEventsFromLocalFallback,
    resetEventsState,
    hydrateWebDevProjects,
    hydrateWebDevFolders,
    hydrateWebDevItems,
    loadWebDevFromLocalFallback,
    resetWebDevState,
    hydrateHobbyCategories,
    fetchHobbyItemsOnce,
    loadHobbiesFromLocalFallback,
    resetHobbiesState,
  ]);
}
