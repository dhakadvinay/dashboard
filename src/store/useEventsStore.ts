import { create } from 'zustand';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAppStore } from '../features/dsa/store/useAppStore';
import { useWorkspaceStore } from './useWorkspaceStore';
import { EventType, ExternalCalendarEvent, WorkspaceEvent } from '../types/workspace';

const EVENTS_CACHE_KEY = 'studyspace_events_v1';

function loadLocalEvents(suffix = 'demo'): WorkspaceEvent[] {
  try {
    const raw = localStorage.getItem(`${EVENTS_CACHE_KEY}_${suffix}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkspaceEvent[]) : [];
  } catch {
    return [];
  }
}

function saveLocalEvents(events: WorkspaceEvent[], suffix = 'demo'): void {
  try {
    localStorage.setItem(`${EVENTS_CACHE_KEY}_${suffix}`, JSON.stringify(events));
  } catch {
    // ignore
  }
}

function handleEventsFirestoreError(err: unknown): void {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'permission-denied') {
    useWorkspaceStore.getState().setRulesNotDeployedLocally(true);
    return;
  }
  console.error('Events Firestore error:', err);
  useAppStore.getState().addToast('Could not sync event changes. Saved locally.', 'warning');
}

interface EventsState {
  events: WorkspaceEvent[];
  icalEvents: ExternalCalendarEvent[];

  hydrateEvents: (events: WorkspaceEvent[]) => void;
  loadEventsFromLocalFallback: (suffix?: string) => void;
  resetEventsState: () => void;

  addEvent: (input: {
    title: string;
    type: EventType;
    start: string;
    end: string;
    allDay: boolean;
    courseId?: string | null;
    notes: string;
  }) => Promise<WorkspaceEvent>;
  updateEvent: (
    eventId: string,
    partial: Partial<Omit<WorkspaceEvent, 'id' | 'source'>>
  ) => Promise<void>;
  deleteEvent: (eventId: string) => Promise<void>;

  setIcalEvents: (events: ExternalCalendarEvent[]) => void;
  clearIcalEvents: () => void;

  importEventsData: (events: WorkspaceEvent[]) => Promise<void>;
  deleteAllEventsData: () => Promise<void>;
}

export const useEventsStore = create<EventsState>((set, get) => {
  const persistLocal = () => {
    const uid = useAppStore.getState().user?.uid;
    saveLocalEvents(get().events, uid || 'demo');
  };

  return {
    events: [],
    icalEvents: [],

    hydrateEvents: (events) => {
      set({ events });
      persistLocal();
    },

    loadEventsFromLocalFallback: (suffix = 'demo') => {
      set({ events: loadLocalEvents(suffix) });
    },

    resetEventsState: () => set({ events: [], icalEvents: [] }),

    addEvent: async (input) => {
      const id = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const ev: WorkspaceEvent = {
        id,
        title: input.title.trim(),
        type: input.type,
        start: input.start,
        end: input.end || input.start,
        allDay: input.allDay,
        courseId: input.courseId || null,
        notes: input.notes.trim(),
        source: 'manual',
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({ events: [...s.events, ev] }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'events', id), {
            ...ev,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleEventsFirestoreError(err);
        }
      }
      return ev;
    },

    updateEvent: async (eventId, partial) => {
      const now = new Date().toISOString();
      set((s) => ({
        events: s.events.map((e) => (e.id === eventId ? { ...e, ...partial, updatedAt: now } : e)),
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      const latest = get().events.find((e) => e.id === eventId);
      if (uid && db && latest) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'events', eventId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleEventsFirestoreError(err);
        }
      }
    },

    deleteEvent: async (eventId) => {
      set((s) => ({ events: s.events.filter((e) => e.id !== eventId) }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'events', eventId));
        } catch (err) {
          handleEventsFirestoreError(err);
        }
      }
    },

    setIcalEvents: (icalEvents) => set({ icalEvents }),
    clearIcalEvents: () => set({ icalEvents: [] }),

    importEventsData: async (events) => {
      set({ events });
      persistLocal();
      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;
      try {
        for (let i = 0; i < events.length; i += 450) {
          const batch = writeBatch(db);
          for (const ev of events.slice(i, i + 450)) {
            batch.set(doc(db, 'users', uid, 'events', ev.id), {
              ...ev,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      } catch (err) {
        handleEventsFirestoreError(err);
      }
    },

    deleteAllEventsData: async () => {
      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          const snap = await getDocs(collection(db, 'users', uid, 'events'));
          const refs = snap.docs.map((d) => d.ref);
          for (let i = 0; i < refs.length; i += 450) {
            const batch = writeBatch(db);
            for (const ref of refs.slice(i, i + 450)) batch.delete(ref);
            await batch.commit();
          }
        } catch (err) {
          handleEventsFirestoreError(err);
        }
      }
      localStorage.removeItem(`${EVENTS_CACHE_KEY}_${uid || 'demo'}`);
      set({ events: [], icalEvents: [] });
    },
  };
});
