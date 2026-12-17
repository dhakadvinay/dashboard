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
import {
  PriorityItem,
  PriorityTag,
  UserProfile,
  WorkspacePreferences,
} from '../types/workspace';
import { useAppStore } from '../features/dsa/store/useAppStore';
import { useWorkspaceUiStore } from './useWorkspaceUiStore';

const WORKSPACE_CACHE_KEY = 'studyspace_workspace_v1';

export function createDefaultProfile(): UserProfile {
  return {
    name: '',
    university: 'IIIT Hyderabad',
    headline: 'Welcome to your corner of the web.',
    bio: '',
    interests: [],
    photoUrl: '',
    links: {
      github: '',
      linkedin: '',
      portfolio: '',
      leetcode: '',
    },
  };
}

export function createDefaultPreferences(): WorkspacePreferences {
  return {
    appearance: 'light',
    weekStartsOn: 'monday',
    defaultLanding: '/',
    hideSampleContent: false,
    brandLetter: 'S',
    brandName: 'STUDYSPACE',
    brandTagline: 'personal workspace',
    pageHeading: 'Your space to make progress.',
    pageSubtitle: "A little structure for everything you're working on.",
    dashboardEyebrow: 'YOUR DASHBOARD',
    dashboardSubtext: 'Plan · Learn · Create',
    sidebarCardEyebrow: 'YOUR SPACE',
    sidebarCardTitle: 'Made for your journey.',
    sidebarCardBody: 'A calm home for study, projects, and life.',
  };
}

interface LocalWorkspaceBundle {
  profile: UserProfile;
  preferences: WorkspacePreferences;
  priorities: PriorityItem[];
}

function loadLocalWorkspace(keySuffix = 'local'): LocalWorkspaceBundle | null {
  try {
    const raw = localStorage.getItem(`${WORKSPACE_CACHE_KEY}_${keySuffix}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalWorkspaceBundle;
  } catch {
    return null;
  }
}

function saveLocalWorkspace(bundle: LocalWorkspaceBundle, keySuffix = 'local'): void {
  try {
    localStorage.setItem(`${WORKSPACE_CACHE_KEY}_${keySuffix}`, JSON.stringify(bundle));
  } catch {
    // ignore storage quota errors
  }
}

let profileDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let prefsDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const priorityDebounceTimers: Record<string, ReturnType<typeof setTimeout>> = {};
let warnedRulesOnce = false;

function handleFirestoreWriteError(err: unknown, setBlocked: () => void): void {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'permission-denied') {
    setBlocked();
    if (!warnedRulesOnce) {
      warnedRulesOnce = true;
      useAppStore
        .getState()
        .addToast(
          'Saved locally. Deploy updated firestore.rules (Stage 7) to sync new workspace tabs to cloud.',
          'info'
        );
    }
    return;
  }
  console.error('Workspace Firestore write error:', err);
  useAppStore.getState().addToast('Could not sync workspace changes. Saved locally.', 'warning');
}

interface WorkspaceState {
  profile: UserProfile;
  preferences: WorkspacePreferences;
  priorities: PriorityItem[];
  workspaceLoading: boolean;
  rulesNotDeployedLocally: boolean;

  hydrateProfile: (profile: UserProfile) => void;
  hydratePreferences: (prefs: WorkspacePreferences) => void;
  hydratePriorities: (items: PriorityItem[]) => void;
  setWorkspaceLoading: (loading: boolean) => void;
  setRulesNotDeployedLocally: (flag: boolean) => void;
  loadFromLocalFallback: (keySuffix?: string) => void;
  resetWorkspaceState: () => void;

  updateProfile: (partial: Partial<UserProfile>, debounced?: boolean) => Promise<void>;
  updatePreferences: (partial: Partial<WorkspacePreferences>, debounced?: boolean) => Promise<void>;

  addPriority: (input: { text: string; area?: string; note?: string; tag?: PriorityTag }) => Promise<void>;
  togglePriority: (id: string) => Promise<void>;
  updatePriority: (
    id: string,
    partial: Partial<Pick<PriorityItem, 'text' | 'area' | 'note' | 'tag' | 'done'>>,
    debounced?: boolean
  ) => Promise<void>;
  deletePriority: (id: string) => Promise<void>;

  importWorkspaceData: (bundle: LocalWorkspaceBundle) => Promise<void>;
  deleteAllWorkspaceData: () => Promise<void>;
}

function syncUiStoreFromPrefs(prefs: WorkspacePreferences): void {
  const ui = useWorkspaceUiStore.getState();
  ui.setAppearance(prefs.appearance);
  ui.updateShellMeta({
    brandLetter: prefs.brandLetter,
    brandName: prefs.brandName,
    brandTagline: prefs.brandTagline,
    sidebarCardEyebrow: prefs.sidebarCardEyebrow,
    sidebarCardTitle: prefs.sidebarCardTitle,
    sidebarCardBody: prefs.sidebarCardBody,
  });
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => {
  const persistLocal = () => {
    const uid = useAppStore.getState().user?.uid;
    const keySuffix = uid || 'demo';
    saveLocalWorkspace(
      {
        profile: get().profile,
        preferences: get().preferences,
        priorities: get().priorities,
      },
      keySuffix
    );
  };

  const writeProfileDoc = async (uid: string, profile: UserProfile) => {
    if (!db) return;
    try {
      await setDoc(
        doc(db, 'users', uid, 'profile', 'main'),
        { ...profile, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreWriteError(err, () => set({ rulesNotDeployedLocally: true }));
    }
  };

  const writePrefsDoc = async (uid: string, prefs: WorkspacePreferences) => {
    if (!db) return;
    try {
      await setDoc(
        doc(db, 'users', uid, 'profile', 'preferences'),
        { ...prefs, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreWriteError(err, () => set({ rulesNotDeployedLocally: true }));
    }
  };

  return {
    profile: createDefaultProfile(),
    preferences: createDefaultPreferences(),
    priorities: [],
    workspaceLoading: false,
    rulesNotDeployedLocally: false,

    hydrateProfile: (profile) => {
      set({ profile });
      persistLocal();
    },
    hydratePreferences: (preferences) => {
      set({ preferences });
      syncUiStoreFromPrefs(preferences);
      persistLocal();
    },
    hydratePriorities: (priorities) => {
      set({ priorities });
      persistLocal();
    },
    setWorkspaceLoading: (workspaceLoading) => set({ workspaceLoading }),
    setRulesNotDeployedLocally: (rulesNotDeployedLocally) => set({ rulesNotDeployedLocally }),

    loadFromLocalFallback: (keySuffix = 'demo') => {
      const cached = loadLocalWorkspace(keySuffix);
      if (cached) {
        const mergedProfile = {
          ...createDefaultProfile(),
          ...cached.profile,
          links: { ...createDefaultProfile().links, ...(cached.profile?.links || {}) },
        };
        const mergedPrefs = { ...createDefaultPreferences(), ...(cached.preferences || {}) };
        set({
          profile: mergedProfile,
          preferences: mergedPrefs,
          priorities: Array.isArray(cached.priorities) ? cached.priorities : [],
        });
        syncUiStoreFromPrefs(mergedPrefs);
      } else {
        const defPrefs = createDefaultPreferences();
        set({
          profile: createDefaultProfile(),
          preferences: defPrefs,
          priorities: [],
        });
        syncUiStoreFromPrefs(defPrefs);
      }
    },

    resetWorkspaceState: () => {
      warnedRulesOnce = false;
      set({
        profile: createDefaultProfile(),
        preferences: createDefaultPreferences(),
        priorities: [],
        rulesNotDeployedLocally: false,
      });
    },

    updateProfile: async (partial, debounced = false) => {
      const cur = get().profile;
      const next: UserProfile = {
        ...cur,
        ...partial,
        links: { ...cur.links, ...(partial.links || {}) },
        updatedAt: new Date().toISOString(),
      };
      set({ profile: next });
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      if (debounced) {
        if (profileDebounceTimer) clearTimeout(profileDebounceTimer);
        profileDebounceTimer = setTimeout(() => {
          void writeProfileDoc(uid, get().profile);
        }, 600);
      } else {
        if (profileDebounceTimer) clearTimeout(profileDebounceTimer);
        await writeProfileDoc(uid, next);
      }
    },

    updatePreferences: async (partial, debounced = false) => {
      const next: WorkspacePreferences = {
        ...get().preferences,
        ...partial,
        updatedAt: new Date().toISOString(),
      };
      set({ preferences: next });
      syncUiStoreFromPrefs(next);
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      if (debounced) {
        if (prefsDebounceTimer) clearTimeout(prefsDebounceTimer);
        prefsDebounceTimer = setTimeout(() => {
          void writePrefsDoc(uid, get().preferences);
        }, 600);
      } else {
        if (prefsDebounceTimer) clearTimeout(prefsDebounceTimer);
        await writePrefsDoc(uid, next);
      }
    },

    addPriority: async (input) => {
      const text = input.text.trim();
      if (!text) return;
      const id = `pri-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const item: PriorityItem = {
        id,
        text,
        area: (input.area ?? 'General').trim(),
        note: (input.note ?? '').trim(),
        tag: input.tag ?? 'STUDY',
        done: false,
        createdAt: now,
        updatedAt: now,
      };

      set((s) => ({ priorities: [item, ...s.priorities] }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;
      try {
        await setDoc(doc(db, 'users', uid, 'priorities', id), {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreWriteError(err, () => set({ rulesNotDeployedLocally: true }));
      }
    },

    togglePriority: async (id) => {
      const target = get().priorities.find((p) => p.id === id);
      if (!target) return;
      await get().updatePriority(id, { done: !target.done });
    },

    updatePriority: async (id, partial, debounced = false) => {
      const now = new Date().toISOString();
      set((s) => ({
        priorities: s.priorities.map((p) =>
          p.id === id ? { ...p, ...partial, updatedAt: now } : p
        ),
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      const writeItem = async () => {
        const latest = get().priorities.find((p) => p.id === id);
        if (!latest || !db) return;
        try {
          await setDoc(
            doc(db, 'users', uid, 'priorities', id),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleFirestoreWriteError(err, () => set({ rulesNotDeployedLocally: true }));
        }
      };

      if (debounced) {
        if (priorityDebounceTimers[id]) clearTimeout(priorityDebounceTimers[id]);
        priorityDebounceTimers[id] = setTimeout(() => {
          void writeItem();
        }, 600);
      } else {
        if (priorityDebounceTimers[id]) clearTimeout(priorityDebounceTimers[id]);
        await writeItem();
      }
    },

    deletePriority: async (id) => {
      set((s) => ({ priorities: s.priorities.filter((p) => p.id !== id) }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'priorities', id));
      } catch (err) {
        handleFirestoreWriteError(err, () => set({ rulesNotDeployedLocally: true }));
      }
    },

    importWorkspaceData: async (bundle) => {
      const defProfile = createDefaultProfile();
      const defPrefs = createDefaultPreferences();
      const nextProfile: UserProfile = {
        ...defProfile,
        ...bundle.profile,
        links: { ...defProfile.links, ...(bundle.profile?.links || {}) },
      };
      const nextPrefs: WorkspacePreferences = { ...defPrefs, ...bundle.preferences };
      const nextPriorities = Array.isArray(bundle.priorities) ? bundle.priorities : [];

      set({
        profile: nextProfile,
        preferences: nextPrefs,
        priorities: nextPriorities,
      });
      syncUiStoreFromPrefs(nextPrefs);
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'profile', 'main'), {
          ...nextProfile,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', uid, 'profile', 'preferences'), {
          ...nextPrefs,
          updatedAt: serverTimestamp(),
        });
        for (const pri of nextPriorities) {
          batch.set(doc(db, 'users', uid, 'priorities', pri.id), {
            ...pri,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreWriteError(err, () => set({ rulesNotDeployedLocally: true }));
      }
    },

    deleteAllWorkspaceData: async () => {
      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          const [profSnap, priSnap] = await Promise.all([
            getDocs(collection(db, 'users', uid, 'profile')),
            getDocs(collection(db, 'users', uid, 'priorities')),
          ]);
          const refs = [...profSnap.docs.map((d) => d.ref), ...priSnap.docs.map((d) => d.ref)];
          for (let i = 0; i < refs.length; i += 450) {
            const batch = writeBatch(db);
            for (const ref of refs.slice(i, i + 450)) batch.delete(ref);
            await batch.commit();
          }
        } catch (err) {
          handleFirestoreWriteError(err, () => set({ rulesNotDeployedLocally: true }));
        }
      }

      const keySuffix = uid || 'demo';
      localStorage.removeItem(`${WORKSPACE_CACHE_KEY}_${keySuffix}`);
      const defPrefs = createDefaultPreferences();
      set({
        profile: createDefaultProfile(),
        preferences: defPrefs,
        priorities: [],
      });
      syncUiStoreFromPrefs(defPrefs);
    },
  };
});
