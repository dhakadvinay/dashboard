import {
  collection,
  deleteDoc,
  doc,
  DocumentReference,
  Firestore,
  getDocs,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { CourseBundleData } from '../types/workspace';

const DEFAULT_BATCH_SIZE = 450;

/**
 * Deletes child documents in batches before deleting the parent document so
 * Firestore batch limits (500 ops) are never exceeded and children are removed first.
 */
export async function deleteChildrenThenParent(
  db: Firestore,
  childRefs: DocumentReference[],
  parentRef: DocumentReference,
  batchSize = DEFAULT_BATCH_SIZE
): Promise<void> {
  const seen = new Set<string>([parentRef.path]);
  const uniqueChildren: DocumentReference[] = [];
  for (const ref of childRefs) {
    if (!seen.has(ref.path)) {
      seen.add(ref.path);
      uniqueChildren.push(ref);
    }
  }

  for (let i = 0; i < uniqueChildren.length; i += batchSize) {
    const batch = writeBatch(db);
    for (const ref of uniqueChildren.slice(i, i + batchSize)) {
      batch.delete(ref);
    }
    await batch.commit();
  }

  await deleteDoc(parentRef);
}

/**
 * Deletes a course's subcollections (assignments, resources, topics, grades)
 * in batches before deleting the course document itself.
 */
export async function deleteCourseFromFirestore(
  db: Firestore,
  uid: string,
  courseId: string
): Promise<void> {
  const [aSnap, rSnap, tSnap, gSnap] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'courses', courseId, 'assignments')),
    getDocs(collection(db, 'users', uid, 'courses', courseId, 'resources')),
    getDocs(collection(db, 'users', uid, 'courses', courseId, 'topics')),
    getDocs(collection(db, 'users', uid, 'courses', courseId, 'grades')),
  ]);

  const childRefs = [
    ...aSnap.docs.map((d) => d.ref),
    ...rSnap.docs.map((d) => d.ref),
    ...tSnap.docs.map((d) => d.ref),
    ...gSnap.docs.map((d) => d.ref),
  ];

  await deleteChildrenThenParent(db, childRefs, doc(db, 'users', uid, 'courses', courseId));
}

/**
 * Deletes all items inside a hobby category in batches before deleting the category.
 */
export async function deleteHobbyCategoryFromFirestore(
  db: Firestore,
  uid: string,
  categoryId: string
): Promise<void> {
  const snap = await getDocs(collection(db, 'users', uid, 'hobbies', categoryId, 'items'));
  await deleteChildrenThenParent(
    db,
    snap.docs.map((d) => d.ref),
    doc(db, 'users', uid, 'hobbies', categoryId)
  );
}

/**
 * Queries Firestore for all Web Dev items belonging to a folder (plus any extra
 * known in-memory IDs), deletes them in batches, and then deletes the folder.
 */
export async function deleteWebDevFolderFromFirestore(
  db: Firestore,
  uid: string,
  folderId: string,
  extraItemIds: string[] = []
): Promise<void> {
  const itemsCol = collection(db, 'users', uid, 'webdev', 'main', 'items');
  const snap = await getDocs(query(itemsCol, where('folderId', '==', folderId)));

  const childRefs: DocumentReference[] = [
    ...snap.docs.map((d) => d.ref),
    ...extraItemIds.map((id) => doc(db, 'users', uid, 'webdev', 'main', 'items', id)),
  ];

  await deleteChildrenThenParent(
    db,
    childRefs,
    doc(db, 'users', uid, 'webdev', 'main', 'folders', folderId)
  );
}

function plural(count: number, singular: string, pluralWord = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralWord}`;
}

/**
 * Formats the confirmation description for deleting a course, including exact sub-item counts.
 */
export function formatCourseDeleteDescription(details?: CourseBundleData): string {
  const assignments = details?.assignments.length ?? 0;
  const resources = details?.resources.length ?? 0;
  const topics = details?.topics.length ?? 0;
  const grades = details?.grades.length ?? 0;
  const total = assignments + resources + topics + grades;

  if (total === 0) {
    return 'This permanently deletes the course and 0 items inside it (along with any markdown notes).';
  }

  const parts: string[] = [];
  if (assignments > 0) parts.push(plural(assignments, 'assignment'));
  if (resources > 0) parts.push(plural(resources, 'resource'));
  if (topics > 0) parts.push(plural(topics, 'revision topic'));
  if (grades > 0) parts.push(plural(grades, 'grade'));

  return `This permanently deletes the course and ${plural(total, 'item')} inside it (${parts.join(', ')}), along with any markdown notes.`;
}

/**
 * Formats the confirmation description for deleting a hobby category with item count.
 */
export function formatHobbyCategoryDeleteDescription(itemCount: number): string {
  return `This permanently deletes the hobby category and ${plural(itemCount, 'item')} inside it (notes, links, lists, and goals).`;
}

/**
 * Formats the confirmation description for deleting a Web Dev folder with item count.
 */
export function formatWebDevFolderDeleteDescription(itemCount: number): string {
  return `This permanently deletes the folder and ${plural(itemCount, 'item')} inside it (notes, links, and tasks).`;
}

/**
 * Deletes a plan's subcollections (days, tasks) in batches before deleting the plan document.
 */
export async function deletePlanFromFirestore(
  db: Firestore,
  uid: string,
  planId: string
): Promise<void> {
  const [daysSnap, tasksSnap] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'plans', planId, 'days')),
    getDocs(collection(db, 'users', uid, 'plans', planId, 'tasks')),
  ]);

  const childRefs = [
    ...daysSnap.docs.map((d) => d.ref),
    ...tasksSnap.docs.map((d) => d.ref),
  ];

  await deleteChildrenThenParent(db, childRefs, doc(db, 'users', uid, 'plans', planId));
}

/**
 * Formats the confirmation description for deleting a plan, including days, tasks, and notes counts.
 */
export function formatPlanDeleteDescription(
  daysCount: number,
  tasksCount: number,
  notesCount: number
): string {
  return `This permanently deletes the plan along with ${plural(daysCount, 'day')}, ${plural(tasksCount, 'task')}, and ${plural(notesCount, 'task note')}.`;
}
