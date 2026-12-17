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
import { HobbyCategory, HobbyItem, HobbyItemKind } from '../types/workspace';

const HOBBIES_CACHE_KEY = 'studyspace_hobbies_v1';

export const HOBBY_COLOR_PRESETS = [
  { label: 'Warm Peach', value: '#C97B57' },
  { label: 'Soft Lavender', value: '#7A68B8' },
  { label: 'Sage Green', value: '#528A65' },
  { label: 'Terracotta', value: '#B55B4A' },
  { label: 'Seafoam', value: '#3D7D7B' },
  { label: 'Amber', value: '#B07D32' },
] as const;

interface LocalHobbiesCache {
  categories: HobbyCategory[];
  itemsByCategory: Record<string, HobbyItem[]>;
}

function loadLocalHobbies(suffix = 'demo'): LocalHobbiesCache | null {
  try {
    const raw = localStorage.getItem(`${HOBBIES_CACHE_KEY}_${suffix}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalHobbiesCache;
  } catch {
    return null;
  }
}

function saveLocalHobbies(cache: LocalHobbiesCache, suffix = 'demo'): void {
  try {
    localStorage.setItem(`${HOBBIES_CACHE_KEY}_${suffix}`, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

function handleHobbiesFirestoreError(err: unknown): void {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'permission-denied') {
    useWorkspaceStore.getState().setRulesNotDeployedLocally(true);
    return;
  }
  console.error('Hobbies Firestore error:', err);
  useAppStore.getState().addToast('Could not sync Hobbies changes. Saved locally.', 'warning');
}

interface HobbiesState {
  categories: HobbyCategory[];
  itemsByCategory: Record<string, HobbyItem[]>;
  fetchedCategoryIds: Record<string, boolean>;

  hydrateCategories: (categories: HobbyCategory[]) => void;
  hydrateCategoryItems: (categoryId: string, items: HobbyItem[]) => void;
  fetchCategoryItemsOnce: (uid: string, categoryIds: string[]) => Promise<void>;
  loadHobbiesFromLocalFallback: (suffix?: string) => void;
  resetHobbiesState: () => void;

  addCategory: (input: {
    name: string;
    emoji: string;
    color: string;
    description?: string;
  }) => Promise<HobbyCategory>;
  updateCategory: (
    categoryId: string,
    partial: Partial<Pick<HobbyCategory, 'name' | 'emoji' | 'color' | 'description'>>
  ) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;

  addItem: (
    categoryId: string,
    input: { kind: HobbyItemKind; title: string; body?: string; url?: string }
  ) => Promise<HobbyItem>;
  toggleItemDone: (categoryId: string, itemId: string) => Promise<void>;
  updateItem: (
    categoryId: string,
    itemId: string,
    partial: Partial<Pick<HobbyItem, 'title' | 'body' | 'url' | 'done'>>
  ) => Promise<void>;
  deleteItem: (categoryId: string, itemId: string) => Promise<void>;

  importHobbiesData: (data: LocalHobbiesCache) => Promise<void>;
  deleteAllHobbiesData: () => Promise<void>;
}

export const useHobbiesStore = create<HobbiesState>((set, get) => {
  const persistLocal = () => {
    const uid = useAppStore.getState().user?.uid;
    saveLocalHobbies(
      { categories: get().categories, itemsByCategory: get().itemsByCategory },
      uid || 'demo'
    );
  };

  return {
    categories: [],
    itemsByCategory: {},
    fetchedCategoryIds: {},

    hydrateCategories: (categories) => {
      set({ categories });
      persistLocal();
    },

    hydrateCategoryItems: (categoryId, items) => {
      set((s) => ({
        itemsByCategory: { ...s.itemsByCategory, [categoryId]: items },
        fetchedCategoryIds: { ...s.fetchedCategoryIds, [categoryId]: true },
      }));
      persistLocal();
    },

    fetchCategoryItemsOnce: async (uid, categoryIds) => {
      if (!db || categoryIds.length === 0) return;
      const already = get().fetchedCategoryIds;
      const missing = categoryIds.filter((id) => !already[id]);
      if (missing.length === 0) return;

      for (const categoryId of missing) {
        try {
          const snap = await getDocs(collection(db, 'users', uid, 'hobbies', categoryId, 'items'));
          const items: HobbyItem[] = snap.docs.map((d) => ({
            ...(d.data() as Omit<HobbyItem, 'id' | 'categoryId'>),
            id: d.id,
            categoryId,
          }));
          set((s) => ({
            itemsByCategory: { ...s.itemsByCategory, [categoryId]: items },
            fetchedCategoryIds: { ...s.fetchedCategoryIds, [categoryId]: true },
          }));
        } catch (err) {
          handleHobbiesFirestoreError(err);
          break;
        }
      }
      persistLocal();
    },

    loadHobbiesFromLocalFallback: (suffix = 'demo') => {
      const cached = loadLocalHobbies(suffix);
      if (cached) {
        set({
          categories: Array.isArray(cached.categories) ? cached.categories : [],
          itemsByCategory: cached.itemsByCategory ?? {},
        });
      } else {
        set({ categories: [], itemsByCategory: {} });
      }
    },

    resetHobbiesState: () =>
      set({ categories: [], itemsByCategory: {}, fetchedCategoryIds: {} }),

    addCategory: async (input) => {
      const id = `hob-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const cat: HobbyCategory = {
        id,
        name: input.name.trim(),
        emoji: input.emoji.trim() || '✨',
        color: input.color || HOBBY_COLOR_PRESETS[0].value,
        description: (input.description ?? '').trim(),
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({
        categories: [...s.categories, cat],
        itemsByCategory: { ...s.itemsByCategory, [id]: [] },
        fetchedCategoryIds: { ...s.fetchedCategoryIds, [id]: true },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'hobbies', id), {
            ...cat,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleHobbiesFirestoreError(err);
        }
      }
      return cat;
    },

    updateCategory: async (categoryId, partial) => {
      const now = new Date().toISOString();
      set((s) => ({
        categories: s.categories.map((c) =>
          c.id === categoryId ? { ...c, ...partial, updatedAt: now } : c
        ),
      }));
      persistLocal();
      const uid = useAppStore.getState().user?.uid;
      const latest = get().categories.find((c) => c.id === categoryId);
      if (uid && db && latest) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'hobbies', categoryId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleHobbiesFirestoreError(err);
        }
      }
    },

    deleteCategory: async (categoryId) => {
      set((s) => {
        const nextMap = { ...s.itemsByCategory };
        delete nextMap[categoryId];
        return {
          categories: s.categories.filter((c) => c.id !== categoryId),
          itemsByCategory: nextMap,
        };
      });
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          const snap = await getDocs(collection(db, 'users', uid, 'hobbies', categoryId, 'items'));
          const batch = writeBatch(db);
          for (const d of snap.docs) batch.delete(d.ref);
          batch.delete(doc(db, 'users', uid, 'hobbies', categoryId));
          await batch.commit();
        } catch (err) {
          handleHobbiesFirestoreError(err);
        }
      }
    },

    addItem: async (categoryId, input) => {
      const id = `hbi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const item: HobbyItem = {
        id,
        categoryId,
        kind: input.kind,
        title: input.title.trim(),
        body: (input.body ?? '').trim(),
        url: (input.url ?? '').trim(),
        done: false,
        createdAt: now,
        updatedAt: now,
      };
      const cur = get().itemsByCategory[categoryId] ?? [];
      set((s) => ({
        itemsByCategory: { ...s.itemsByCategory, [categoryId]: [item, ...cur] },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'hobbies', categoryId, 'items', id), {
            ...item,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleHobbiesFirestoreError(err);
        }
      }
      return item;
    },

    toggleItemDone: async (categoryId, itemId) => {
      const cur = get().itemsByCategory[categoryId] ?? [];
      const target = cur.find((it) => it.id === itemId);
      if (!target) return;
      await get().updateItem(categoryId, itemId, { done: !target.done });
    },

    updateItem: async (categoryId, itemId, partial) => {
      const cur = get().itemsByCategory[categoryId] ?? [];
      const now = new Date().toISOString();
      set((s) => ({
        itemsByCategory: {
          ...s.itemsByCategory,
          [categoryId]: cur.map((it) =>
            it.id === itemId ? { ...it, ...partial, updatedAt: now } : it
          ),
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      const latest = get().itemsByCategory[categoryId]?.find((it) => it.id === itemId);
      if (uid && db && latest) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'hobbies', categoryId, 'items', itemId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleHobbiesFirestoreError(err);
        }
      }
    },

    deleteItem: async (categoryId, itemId) => {
      const cur = get().itemsByCategory[categoryId] ?? [];
      set((s) => ({
        itemsByCategory: {
          ...s.itemsByCategory,
          [categoryId]: cur.filter((it) => it.id !== itemId),
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'hobbies', categoryId, 'items', itemId));
        } catch (err) {
          handleHobbiesFirestoreError(err);
        }
      }
    },

    importHobbiesData: async (data) => {
      const categories = Array.isArray(data.categories) ? data.categories : [];
      const itemsByCategory = data.itemsByCategory ?? {};
      set({ categories, itemsByCategory });
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      try {
        const ops: Array<{ ref: ReturnType<typeof doc>; data: unknown }> = [];
        for (const cat of categories) {
          ops.push({
            ref: doc(db, 'users', uid, 'hobbies', cat.id),
            data: { ...cat, updatedAt: serverTimestamp() },
          });
          for (const it of itemsByCategory[cat.id] ?? []) {
            ops.push({
              ref: doc(db, 'users', uid, 'hobbies', cat.id, 'items', it.id),
              data: { ...it, updatedAt: serverTimestamp() },
            });
          }
        }
        for (let i = 0; i < ops.length; i += 450) {
          const batch = writeBatch(db);
          for (const op of ops.slice(i, i + 450)) batch.set(op.ref, op.data);
          await batch.commit();
        }
      } catch (err) {
        handleHobbiesFirestoreError(err);
      }
    },

    deleteAllHobbiesData: async () => {
      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        for (const cat of get().categories) {
          await get().deleteCategory(cat.id);
        }
      }
      localStorage.removeItem(`${HOBBIES_CACHE_KEY}_${uid || 'demo'}`);
      set({ categories: [], itemsByCategory: {}, fetchedCategoryIds: {} });
    },
  };
});
