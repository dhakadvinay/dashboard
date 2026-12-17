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
import {
  AssignmentStatus,
  Course,
  CourseAssignment,
  CourseBundleData,
  CourseGrade,
  CourseResource,
  CourseTopic,
  ResourceType,
} from '../types/workspace';

const COURSES_CACHE_KEY = 'studyspace_courses_v1';
const LAST_COURSE_KEY = 'studyspace_last_course_v1';

export const COURSE_COLOR_PRESETS = [
  { label: 'Forest Green', value: '#2F6B48' },
  { label: 'Lavender', value: '#5C4B99' },
  { label: 'Warm Peach', value: '#B95E32' },
  { label: 'Ocean Teal', value: '#256B7A' },
  { label: 'Slate Blue', value: '#3D5A80' },
  { label: 'Plum', value: '#7B3E6B' },
] as const;

export function emptyCourseBundle(): CourseBundleData {
  return {
    assignments: [],
    resources: [],
    topics: [],
    grades: [],
  };
}

interface LocalCoursesCache {
  courses: Course[];
  courseDetails: Record<string, CourseBundleData>;
}

function loadLocalCourses(suffix = 'demo'): LocalCoursesCache | null {
  try {
    const raw = localStorage.getItem(`${COURSES_CACHE_KEY}_${suffix}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalCoursesCache;
  } catch {
    return null;
  }
}

function saveLocalCourses(cache: LocalCoursesCache, suffix = 'demo'): void {
  try {
    localStorage.setItem(`${COURSES_CACHE_KEY}_${suffix}`, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

function loadLastCourseId(): string | null {
  try {
    return localStorage.getItem(LAST_COURSE_KEY);
  } catch {
    return null;
  }
}

const courseNotesDebounce: Record<string, ReturnType<typeof setTimeout>> = {};
const assignmentNotesDebounce: Record<string, ReturnType<typeof setTimeout>> = {};

function handleCoursesFirestoreError(err: unknown): void {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'permission-denied') {
    useWorkspaceStore.getState().setRulesNotDeployedLocally(true);
    return;
  }
  console.error('Coursework Firestore error:', err);
  useAppStore.getState().addToast('Could not sync coursework changes. Saved locally.', 'warning');
}

interface CourseworkState {
  courses: Course[];
  courseDetails: Record<string, CourseBundleData>;
  fetchedCourseIds: Record<string, boolean>;
  lastOpenedCourseId: string | null;
  notesSaveStatus: 'idle' | 'saving' | 'saved';

  setLastOpenedCourseId: (courseId: string | null) => void;
  hydrateCourses: (courses: Course[]) => void;
  hydrateCourseSubcollection: <K extends keyof CourseBundleData>(
    courseId: string,
    key: K,
    items: CourseBundleData[K]
  ) => void;
  fetchAllSubcollectionsOnce: (uid: string, courseIds: string[]) => Promise<void>;
  loadCoursesFromLocalFallback: (suffix?: string) => void;
  resetCourseworkState: () => void;

  addCourse: (input: {
    name: string;
    code: string;
    semester: string;
    color: string;
    description: string;
  }) => Promise<Course>;
  updateCourse: (
    courseId: string,
    partial: Partial<Pick<Course, 'name' | 'code' | 'semester' | 'color' | 'description' | 'notes'>>,
    debounced?: boolean
  ) => Promise<void>;
  deleteCourse: (courseId: string) => Promise<void>;

  addAssignment: (
    courseId: string,
    input: { title: string; dueDate: string; status: AssignmentStatus; notes: string }
  ) => Promise<void>;
  updateAssignment: (
    courseId: string,
    assignmentId: string,
    partial: Partial<Pick<CourseAssignment, 'title' | 'dueDate' | 'status' | 'notes'>>,
    debounced?: boolean
  ) => Promise<void>;
  deleteAssignment: (courseId: string, assignmentId: string) => Promise<void>;

  addResource: (
    courseId: string,
    input: { title: string; url: string; type: ResourceType; tags: string[]; notes: string }
  ) => Promise<void>;
  updateResource: (
    courseId: string,
    resourceId: string,
    partial: Partial<Pick<CourseResource, 'title' | 'url' | 'type' | 'tags' | 'notes'>>
  ) => Promise<void>;
  deleteResource: (courseId: string, resourceId: string) => Promise<void>;

  addTopic: (courseId: string, title: string) => Promise<void>;
  toggleTopic: (courseId: string, topicId: string) => Promise<void>;
  updateTopic: (courseId: string, topicId: string, title: string) => Promise<void>;
  deleteTopic: (courseId: string, topicId: string) => Promise<void>;

  addGrade: (
    courseId: string,
    input: { label: string; score: number; maxScore: number; weight?: number | null }
  ) => Promise<void>;
  updateGrade: (
    courseId: string,
    gradeId: string,
    partial: Partial<Pick<CourseGrade, 'label' | 'score' | 'maxScore' | 'weight'>>
  ) => Promise<void>;
  deleteGrade: (courseId: string, gradeId: string) => Promise<void>;

  importCoursesData: (courses: Course[], courseDetails: Record<string, CourseBundleData>) => Promise<void>;
  deleteAllCoursesData: () => Promise<void>;
}

export const useCourseworkStore = create<CourseworkState>((set, get) => {
  const persistLocal = () => {
    const uid = useAppStore.getState().user?.uid;
    saveLocalCourses(
      { courses: get().courses, courseDetails: get().courseDetails },
      uid || 'demo'
    );
  };

  const ensureBundle = (courseId: string): CourseBundleData =>
    get().courseDetails[courseId] ?? emptyCourseBundle();

  return {
    courses: [],
    courseDetails: {},
    fetchedCourseIds: {},
    lastOpenedCourseId: loadLastCourseId(),
    notesSaveStatus: 'idle',

    setLastOpenedCourseId: (courseId) => {
      set({ lastOpenedCourseId: courseId });
      try {
        if (courseId) localStorage.setItem(LAST_COURSE_KEY, courseId);
        else localStorage.removeItem(LAST_COURSE_KEY);
      } catch {
        // ignore
      }
    },

    hydrateCourses: (courses) => {
      set({ courses });
      persistLocal();
    },

    hydrateCourseSubcollection: (courseId, key, items) => {
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: {
            ...(s.courseDetails[courseId] ?? emptyCourseBundle()),
            [key]: items,
          },
        },
        fetchedCourseIds: { ...s.fetchedCourseIds, [courseId]: true },
      }));
      persistLocal();
    },

    fetchAllSubcollectionsOnce: async (uid, courseIds) => {
      if (!db || courseIds.length === 0) return;
      const already = get().fetchedCourseIds;
      const missing = courseIds.filter((id) => !already[id]);
      if (missing.length === 0) return;

      for (const courseId of missing) {
        try {
          const [assignSnap, resSnap, topicSnap, gradeSnap] = await Promise.all([
            getDocs(collection(db, 'users', uid, 'courses', courseId, 'assignments')),
            getDocs(collection(db, 'users', uid, 'courses', courseId, 'resources')),
            getDocs(collection(db, 'users', uid, 'courses', courseId, 'topics')),
            getDocs(collection(db, 'users', uid, 'courses', courseId, 'grades')),
          ]);

          const assignments: CourseAssignment[] = assignSnap.docs.map((d) => ({
            ...(d.data() as Omit<CourseAssignment, 'id' | 'courseId'>),
            id: d.id,
            courseId,
          }));
          const resources: CourseResource[] = resSnap.docs.map((d) => ({
            ...(d.data() as Omit<CourseResource, 'id' | 'courseId'>),
            id: d.id,
            courseId,
          }));
          const topics: CourseTopic[] = topicSnap.docs.map((d) => ({
            ...(d.data() as Omit<CourseTopic, 'id' | 'courseId'>),
            id: d.id,
            courseId,
          }));
          const grades: CourseGrade[] = gradeSnap.docs.map((d) => ({
            ...(d.data() as Omit<CourseGrade, 'id' | 'courseId'>),
            id: d.id,
            courseId,
          }));

          set((s) => ({
            courseDetails: {
              ...s.courseDetails,
              [courseId]: { assignments, resources, topics, grades },
            },
            fetchedCourseIds: { ...s.fetchedCourseIds, [courseId]: true },
          }));
        } catch (err) {
          handleCoursesFirestoreError(err);
          break;
        }
      }
      persistLocal();
    },

    loadCoursesFromLocalFallback: (suffix = 'demo') => {
      const cached = loadLocalCourses(suffix);
      if (cached) {
        set({
          courses: Array.isArray(cached.courses) ? cached.courses : [],
          courseDetails: cached.courseDetails ?? {},
        });
      } else {
        set({ courses: [], courseDetails: {} });
      }
    },

    resetCourseworkState: () =>
      set({
        courses: [],
        courseDetails: {},
        fetchedCourseIds: {},
        notesSaveStatus: 'idle',
      }),

    addCourse: async (input) => {
      const id = `crs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const course: Course = {
        id,
        name: input.name.trim(),
        code: input.code.trim().toUpperCase(),
        semester: input.semester.trim(),
        color: input.color || COURSE_COLOR_PRESETS[0].value,
        description: input.description.trim(),
        notes: '',
        createdAt: now,
        updatedAt: now,
      };

      set((s) => ({
        courses: [course, ...s.courses],
        courseDetails: { ...s.courseDetails, [id]: emptyCourseBundle() },
        fetchedCourseIds: { ...s.fetchedCourseIds, [id]: true },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'courses', id), {
            ...course,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
      return course;
    },

    updateCourse: async (courseId, partial, debounced = false) => {
      const now = new Date().toISOString();
      set((s) => ({
        courses: s.courses.map((c) =>
          c.id === courseId ? { ...c, ...partial, updatedAt: now } : c
        ),
        ...(debounced ? { notesSaveStatus: 'saving' } : {}),
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      const writeCourse = async () => {
        const latest = get().courses.find((c) => c.id === courseId);
        if (!latest) return;
        if (uid && db) {
          try {
            await setDoc(
              doc(db, 'users', uid, 'courses', courseId),
              { ...latest, updatedAt: serverTimestamp() },
              { merge: true }
            );
          } catch (err) {
            handleCoursesFirestoreError(err);
          }
        }
        if (debounced) set({ notesSaveStatus: 'saved' });
      };

      if (debounced) {
        if (courseNotesDebounce[courseId]) clearTimeout(courseNotesDebounce[courseId]);
        courseNotesDebounce[courseId] = setTimeout(() => {
          void writeCourse();
        }, 600);
      } else {
        if (courseNotesDebounce[courseId]) clearTimeout(courseNotesDebounce[courseId]);
        await writeCourse();
      }
    },

    deleteCourse: async (courseId) => {
      set((s) => {
        const nextDetails = { ...s.courseDetails };
        delete nextDetails[courseId];
        return {
          courses: s.courses.filter((c) => c.id !== courseId),
          courseDetails: nextDetails,
          lastOpenedCourseId: s.lastOpenedCourseId === courseId ? null : s.lastOpenedCourseId,
        };
      });
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          const [aSnap, rSnap, tSnap, gSnap] = await Promise.all([
            getDocs(collection(db, 'users', uid, 'courses', courseId, 'assignments')),
            getDocs(collection(db, 'users', uid, 'courses', courseId, 'resources')),
            getDocs(collection(db, 'users', uid, 'courses', courseId, 'topics')),
            getDocs(collection(db, 'users', uid, 'courses', courseId, 'grades')),
          ]);
          const refs = [
            ...aSnap.docs.map((d) => d.ref),
            ...rSnap.docs.map((d) => d.ref),
            ...tSnap.docs.map((d) => d.ref),
            ...gSnap.docs.map((d) => d.ref),
            doc(db, 'users', uid, 'courses', courseId),
          ];
          for (let i = 0; i < refs.length; i += 450) {
            const batch = writeBatch(db);
            for (const ref of refs.slice(i, i + 450)) batch.delete(ref);
            await batch.commit();
          }
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    addAssignment: async (courseId, input) => {
      const id = `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: CourseAssignment = {
        id,
        courseId,
        title: input.title.trim(),
        dueDate: input.dueDate,
        status: input.status,
        notes: input.notes.trim(),
        updatedAt: new Date().toISOString(),
      };
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: { ...bundle, assignments: [...bundle.assignments, item] },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'courses', courseId, 'assignments', id), {
            ...item,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    updateAssignment: async (courseId, assignmentId, partial, debounced = false) => {
      const bundle = ensureBundle(courseId);
      const now = new Date().toISOString();
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: {
            ...bundle,
            assignments: bundle.assignments.map((a) =>
              a.id === assignmentId ? { ...a, ...partial, updatedAt: now } : a
            ),
          },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      const writeItem = async () => {
        const latest = get().courseDetails[courseId]?.assignments.find((a) => a.id === assignmentId);
        if (!latest || !db) return;
        try {
          await setDoc(
            doc(db, 'users', uid, 'courses', courseId, 'assignments', assignmentId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      };

      if (debounced) {
        const key = `${courseId}:${assignmentId}`;
        if (assignmentNotesDebounce[key]) clearTimeout(assignmentNotesDebounce[key]);
        assignmentNotesDebounce[key] = setTimeout(() => {
          void writeItem();
        }, 600);
      } else {
        await writeItem();
      }
    },

    deleteAssignment: async (courseId, assignmentId) => {
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: {
            ...bundle,
            assignments: bundle.assignments.filter((a) => a.id !== assignmentId),
          },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'courses', courseId, 'assignments', assignmentId));
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    addResource: async (courseId, input) => {
      const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: CourseResource = {
        id,
        courseId,
        title: input.title.trim(),
        url: input.url.trim(),
        type: input.type,
        tags: input.tags,
        notes: input.notes.trim(),
        updatedAt: new Date().toISOString(),
      };
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: { ...bundle, resources: [item, ...bundle.resources] },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'courses', courseId, 'resources', id), {
            ...item,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    updateResource: async (courseId, resourceId, partial) => {
      const bundle = ensureBundle(courseId);
      const now = new Date().toISOString();
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: {
            ...bundle,
            resources: bundle.resources.map((r) =>
              r.id === resourceId ? { ...r, ...partial, updatedAt: now } : r
            ),
          },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      const latest = get().courseDetails[courseId]?.resources.find((r) => r.id === resourceId);
      if (uid && db && latest) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'courses', courseId, 'resources', resourceId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    deleteResource: async (courseId, resourceId) => {
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: {
            ...bundle,
            resources: bundle.resources.filter((r) => r.id !== resourceId),
          },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'courses', courseId, 'resources', resourceId));
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    addTopic: async (courseId, title) => {
      const clean = title.trim();
      if (!clean) return;
      const id = `top-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: CourseTopic = {
        id,
        courseId,
        title: clean,
        done: false,
        updatedAt: new Date().toISOString(),
      };
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: { ...bundle, topics: [...bundle.topics, item] },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'courses', courseId, 'topics', id), {
            ...item,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    toggleTopic: async (courseId, topicId) => {
      const bundle = ensureBundle(courseId);
      const target = bundle.topics.find((t) => t.id === topicId);
      if (!target) return;
      const nextDone = !target.done;
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: {
            ...bundle,
            topics: bundle.topics.map((t) =>
              t.id === topicId ? { ...t, done: nextDone, updatedAt: new Date().toISOString() } : t
            ),
          },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'courses', courseId, 'topics', topicId),
            { ...target, done: nextDone, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    updateTopic: async (courseId, topicId, title) => {
      const clean = title.trim();
      if (!clean) return;
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: {
            ...bundle,
            topics: bundle.topics.map((t) =>
              t.id === topicId ? { ...t, title: clean, updatedAt: new Date().toISOString() } : t
            ),
          },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      const latest = get().courseDetails[courseId]?.topics.find((t) => t.id === topicId);
      if (uid && db && latest) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'courses', courseId, 'topics', topicId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    deleteTopic: async (courseId, topicId) => {
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: { ...bundle, topics: bundle.topics.filter((t) => t.id !== topicId) },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'courses', courseId, 'topics', topicId));
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    addGrade: async (courseId, input) => {
      const id = `grd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: CourseGrade = {
        id,
        courseId,
        label: input.label.trim(),
        score: input.score,
        maxScore: input.maxScore,
        weight: input.weight ?? null,
        updatedAt: new Date().toISOString(),
      };
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: { ...bundle, grades: [...bundle.grades, item] },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await setDoc(doc(db, 'users', uid, 'courses', courseId, 'grades', id), {
            ...item,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    updateGrade: async (courseId, gradeId, partial) => {
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: {
            ...bundle,
            grades: bundle.grades.map((g) =>
              g.id === gradeId ? { ...g, ...partial, updatedAt: new Date().toISOString() } : g
            ),
          },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      const latest = get().courseDetails[courseId]?.grades.find((g) => g.id === gradeId);
      if (uid && db && latest) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'courses', courseId, 'grades', gradeId),
            { ...latest, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    deleteGrade: async (courseId, gradeId) => {
      const bundle = ensureBundle(courseId);
      set((s) => ({
        courseDetails: {
          ...s.courseDetails,
          [courseId]: { ...bundle, grades: bundle.grades.filter((g) => g.id !== gradeId) },
        },
      }));
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'courses', courseId, 'grades', gradeId));
        } catch (err) {
          handleCoursesFirestoreError(err);
        }
      }
    },

    importCoursesData: async (courses, courseDetails) => {
      set({ courses, courseDetails });
      persistLocal();

      const uid = useAppStore.getState().user?.uid;
      if (!uid || !db) return;

      try {
        const ops: Array<{ ref: ReturnType<typeof doc>; data: unknown }> = [];
        for (const c of courses) {
          ops.push({
            ref: doc(db, 'users', uid, 'courses', c.id),
            data: { ...c, updatedAt: serverTimestamp() },
          });
          const det = courseDetails[c.id];
          if (!det) continue;
          for (const a of det.assignments || []) {
            ops.push({
              ref: doc(db, 'users', uid, 'courses', c.id, 'assignments', a.id),
              data: { ...a, updatedAt: serverTimestamp() },
            });
          }
          for (const r of det.resources || []) {
            ops.push({
              ref: doc(db, 'users', uid, 'courses', c.id, 'resources', r.id),
              data: { ...r, updatedAt: serverTimestamp() },
            });
          }
          for (const t of det.topics || []) {
            ops.push({
              ref: doc(db, 'users', uid, 'courses', c.id, 'topics', t.id),
              data: { ...t, updatedAt: serverTimestamp() },
            });
          }
          for (const g of det.grades || []) {
            ops.push({
              ref: doc(db, 'users', uid, 'courses', c.id, 'grades', g.id),
              data: { ...g, updatedAt: serverTimestamp() },
            });
          }
        }
        for (let i = 0; i < ops.length; i += 450) {
          const batch = writeBatch(db);
          for (const op of ops.slice(i, i + 450)) batch.set(op.ref, op.data);
          await batch.commit();
        }
      } catch (err) {
        handleCoursesFirestoreError(err);
      }
    },

    deleteAllCoursesData: async () => {
      const uid = useAppStore.getState().user?.uid;
      if (uid && db) {
        const currentCourses = get().courses;
        for (const c of currentCourses) {
          await get().deleteCourse(c.id);
        }
      }
      localStorage.removeItem(`${COURSES_CACHE_KEY}_${uid || 'demo'}`);
      localStorage.removeItem(LAST_COURSE_KEY);
      set({
        courses: [],
        courseDetails: {},
        fetchedCourseIds: {},
        lastOpenedCourseId: null,
      });
    },
  };
});
