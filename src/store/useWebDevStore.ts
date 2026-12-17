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
import { deleteWebDevFolderFromFirestore } from '../lib/cascadeDelete';
import { useAppStore } from '../features/dsa/store/useAppStore';
import { useWorkspaceStore } from './useWorkspaceStore';
import { WebDevFolder, WebDevItem, WebDevItemKind, WebDevProject, WebDevProjectStatus } from '../types/workspace';

const WEBDEV_CACHE_KEY = 'studyspace_webdev_v1';

interface LocalWebDevCache {
  projects: WebDevProject[];
  folders: WebDevFolder[];
  items: WebDevItem[];
}

function loadLocalWebDev(suffix = 'demo'): LocalWebDevCache | null {
  try {
    const raw = localStorage.getItem(`${WEBDEV_CACHE_KEY}_${suffix}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalWebDevCache;
  } catch {
    return null;
  }
}

function saveLocalWebDev(cache: LocalWebDevCache, suffix = 'demo'): void {
  try {
    localStorage.setItem(`${WEBDEV_CACHE_KEY}_${suffix}`, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

function handleWebDevFirestoreError(err: unknown): void {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'permission-denied') {
    useWorkspaceStore.getState().setRulesNotDeployedLocally(true);
    return;
  }
  console.error('WebDev Firestore error:', err);
  useAppStore.getState().addToast('Could not sync Web Dev changes. Saved locally.', 'warning');
}

const projectNotesDebounce: Record<string, ReturnType<typeof setTimeout>> = {};
const itemBodyDebounce: Record<string, ReturnType<typeof setTimeout>> = {};

interface WebDevState {
  projects: WebDevProject[];
  folders: WebDevFolder[];
  items: WebDevItem[];

  hydrateProjects: (projects: WebDevProject[]) => void;
  hydrateFolders: (folders: WebDevFolder[]) => void;
  hydrateItems: (items: WebDevItem[]) => void;
  loadWebDevFromLocalFallback: (suffix?: string) => void;
  resetWebDevState: () => void;

  addProject: (input: {
    name: string;
    description: string;
    status: WebDevProjectStatus;
    repoUrl: string;
    liveUrl: string;
    techStack: string[];
    notes?: string;
  }) => Promise<WebDevProject>;
  updateProject: (
    projectId: string,
    partial: Partial<Omit<WebDevProject, 'id'>>,
    debounced?: boolean
  ) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;

  addFolder: (name: string) => Promise<WebDevFolder>;
  renameFolder: (folderId: string, name: string) => Promise<void>;
  deleteFolder: (folderId: string) => Promise<void>;

  addItem: (input: {
    kind: WebDevItemKind;
    title: string;
    body?: string;
    url?: string;
    folderId?: string | null;
  }) => Promise<WebDevItem>;
  updateItem: (
    itemId: string,
    partial: Partial<Omit<WebDevItem, 'id'>>,
    debounced?: boolean
  ) => Promise<void>;
  toggleItemDone: (itemId: string) => Promise<void>;
  reorderItems: (orderedIds: string[]) => Promise<void>;
  deleteItem: (itemId: string) => Promise<void>;

  importWebDevData: (data: LocalWebDevCache) => Promise<void>;
  deleteAllWebDevData: () => Promise<void>;
}

export const useWebDevStore = create<WebDevState>((set, get) => {
  const persistLocal = () => {
    const uid = useAppStore.getState().user?.uid;
    saveLocalWebDev(
      { projects: get().projects, folders: get().folders, items: get().items },
      uid || 'demo'
    );
  };

  return {
    projects: [],
    folders: [],
    items: [],

    hydrateProjects: (projects) => {
      set({ projects });
      persistLocal();
    },
    hydrateFolders: (folders) => {
      set({ folders });
      persistLocal();
    },
    hydrateItems: (items) => {
      set({ items });
      persistLocal();
    },
    loadWebDevFromLocalFallback: (suffix = 'demo') => {
      const cached = loadLocalWebDev(suffix);
      if (cached) {
        set({
          projects: Array.isArray(cached.projects) ? cached.projects : [],
          folders: Array.isArray(cached.folders) ? cached.folders : [],
          items: Array.isArray(cached.items) ? cached.items : [],
        });
      } else {
        set({ projects: [], folders: [], items: [] });
      }
    },
    resetWebDevState: () => set({ projects: [], folders: [], items: [] }),

    addProject: async (input) => {
      const id = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const proj: WebDevProject = {
        id,
        name: input.name.trim(),
        description: input.description.trim(),
        status: input.status,
        repoUrl: input.repoUrl.trim(),
        liveUrl: input.liveUrl.trim(),
        techStack: input.techStack,
        notes: (input.notes ?? '').trim(),
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({ projects: [proj, ...s.projects] }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'webdev', 'main', 'projects', id), {
            ...proj,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
      return proj;
    },

    updateProject: async (projectId, partial, debounced = false) => {
      const now = new Date().toISOString();
      set((s) => ({
        projects: s.projects.map((p) =>
          p.id === projectId ? { ...p, ...partial, updatedAt: now } : p
        ),
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      const writeDoc = async () => {
        const latest = get().projects.find((p) => p.id === projectId);
        if (!latest || !db) return;
        try {
          await setDoc(
            doc(db, 'users', uid, 'webdev', 'main', 'projects', projectId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      };

      if (debounced) {
        if (projectNotesDebounce[projectId]) clearTimeout(projectNotesDebounce[projectId]);
        projectNotesDebounce[projectId] = setTimeout(() => void writeDoc(), 600);
      } else {
        await writeDoc();
      }
    },

    deleteProject: async (projectId) => {
      set((s) => ({ projects: s.projects.filter((p) => p.id !== projectId) }));
      persistLocal();
      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'webdev', 'main', 'projects', projectId));
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
    },

    addFolder: async (name) => {
      const id = `fld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const folder: WebDevFolder = {
        id,
        name: name.trim(),
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({ folders: [...s.folders, folder] }));
      persistLocal();
      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'webdev', 'main', 'folders', id), {
            ...folder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
      return folder;
    },

    renameFolder: async (folderId, name) => {
      const clean = name.trim();
      if (!clean) return;
      set((s) => ({
        folders: s.folders.map((f) =>
          f.id === folderId ? { ...f, name: clean, updatedAt: new Date().toISOString() } : f
        ),
      }));
      persistLocal();
      const uid = useAppStore.getState().user?.uid;
      const latest = get().folders.find((f) => f.id === folderId);
      if (uid && db && latest) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'webdev', 'main', 'folders', folderId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
    },

    deleteFolder: async (folderId) => {
      const folderItems = get().items.filter((i) => i.folderId === folderId);
      for (const it of folderItems) {
        if (itemBodyDebounce[it.id]) {
          clearTimeout(itemBodyDebounce[it.id]);
          delete itemBodyDebounce[it.id];
        }
      }
      set((s) => ({
        folders: s.folders.filter((f) => f.id !== folderId),
        items: s.items.filter((i) => i.folderId !== folderId),
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteWebDevFolderFromFirestore(
            db,
            uid,
            folderId,
            folderItems.map((i) => i.id)
          );
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
    },

    addItem: async (input) => {
      const id = `wdi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const maxOrder = get().items.reduce((acc, it) => Math.max(acc, it.order ?? 0), 0);
      const item: WebDevItem = {
        id,
        kind: input.kind,
        title: input.title.trim(),
        body: (input.body ?? '').trim(),
        url: (input.url ?? '').trim(),
        done: false,
        folderId: input.folderId ?? null,
        order: maxOrder + 1,
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({ items: [...s.items, item] }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'webdev', 'main', 'items', id), {
            ...item,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
      return item;
    },

    updateItem: async (itemId, partial, debounced = false) => {
      const now = new Date().toISOString();
      set((s) => ({
        items: s.items.map((it) => (it.id === itemId ? { ...it, ...partial, updatedAt: now } : it)),
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      const writeDoc = async () => {
        const latest = get().items.find((it) => it.id === itemId);
        if (!latest || !db) return;
        try {
          await setDoc(
            doc(db, 'users', uid, 'webdev', 'main', 'items', itemId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      };

      if (debounced) {
        if (itemBodyDebounce[itemId]) clearTimeout(itemBodyDebounce[itemId]);
        itemBodyDebounce[itemId] = setTimeout(() => void writeDoc(), 600);
      } else {
        await writeDoc();
      }
    },

    toggleItemDone: async (itemId) => {
      const target = get().items.find((it) => it.id === itemId);
      if (!target) return;
      await get().updateItem(itemId, { done: !target.done });
    },

    reorderItems: async (orderedIds) => {
      const orderMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => orderMap.set(id, idx));

      set((s) => ({
        items: s.items.map((it) =>
          orderMap.has(it.id) ? { ...it, order: orderMap.get(it.id)! } : it
        ),
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          const batch = writeBatch(db);
          for (const id of orderedIds) {
            const latest = get().items.find((it) => it.id === id);
            if (!latest) continue;
            batch.set(
              doc(db, 'users', uid, 'webdev', 'main', 'items', id),
              { ...latest, updatedAt: serverTimestamp() },
              { merge: true }
            );
          }
          await batch.commit();
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
    },

    deleteItem: async (itemId) => {
      set((s) => ({ items: s.items.filter((it) => it.id !== itemId) }));
      persistLocal();
      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'webdev', 'main', 'items', itemId));
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
    },

    importWebDevData: async (data) => {
      const projects = Array.isArray(data.projects) ? data.projects : [];
      const folders = Array.isArray(data.folders) ? data.folders : [];
      const items = Array.isArray(data.items) ? data.items : [];
      set({ projects, folders, items });
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      try {
        const ops: Array<{ ref: ReturnType<typeof doc>; data: unknown }> = [];
        for (const p of projects) {
          ops.push({
            ref: doc(db, 'users', uid, 'webdev', 'main', 'projects', p.id),
            data: { ...p, updatedAt: serverTimestamp() },
          });
        }
        for (const f of folders) {
          ops.push({
            ref: doc(db, 'users', uid, 'webdev', 'main', 'folders', f.id),
            data: { ...f, updatedAt: serverTimestamp() },
          });
        }
        for (const it of items) {
          ops.push({
            ref: doc(db, 'users', uid, 'webdev', 'main', 'items', it.id),
            data: { ...it, updatedAt: serverTimestamp() },
          });
        }
        for (let i = 0; i < ops.length; i += 450) {
          const batch = writeBatch(db);
          for (const op of ops.slice(i, i + 450)) batch.set(op.ref, op.data);
          await batch.commit();
        }
      } catch (err) {
        handleWebDevFirestoreError(err);
      }
    },

    deleteAllWebDevData: async () => {
      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          const [pSnap, fSnap, iSnap] = await Promise.all([
            getDocs(collection(db, 'users', uid, 'webdev', 'main', 'projects')),
            getDocs(collection(db, 'users', uid, 'webdev', 'main', 'folders')),
            getDocs(collection(db, 'users', uid, 'webdev', 'main', 'items')),
          ]);
          const refs = [
            ...pSnap.docs.map((d) => d.ref),
            ...fSnap.docs.map((d) => d.ref),
            ...iSnap.docs.map((d) => d.ref),
          ];
          for (let i = 0; i < refs.length; i += 450) {
            const batch = writeBatch(db);
            for (const ref of refs.slice(i, i + 450)) batch.delete(ref);
            await batch.commit();
          }
        } catch (err) {
          handleWebDevFirestoreError(err);
        }
      }
      localStorage.removeItem(`${WEBDEV_CACHE_KEY}_${uid || 'demo'}`);
      set({ projects: [], folders: [], items: [] });
    },
  };
});
