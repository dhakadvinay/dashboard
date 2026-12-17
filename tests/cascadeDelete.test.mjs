import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  setLogLevel,
} from 'firebase/firestore';
import {
  deleteChildrenThenParent,
  deleteCourseFromFirestore,
  deleteHobbyCategoryFromFirestore,
  deletePlanFromFirestore,
  deleteWebDevFolderFromFirestore,
  formatCourseDeleteDescription,
  formatHobbyCategoryDeleteDescription,
  formatPlanDeleteDescription,
  formatWebDevFolderDeleteDescription,
} from '../src/lib/cascadeDelete.ts';

const PROJECT_ID = 'dsa180-c8b51';
const RULES_PATH = resolve(process.cwd(), 'firestore.rules');
const USER_A = 'user-cascade-test';

function parseEmulatorHost() {
  const raw = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  const [host, portStr] = raw.split(':');
  return { host, port: Number(portStr) || 8080 };
}

let testEnv;

before(async () => {
  setLogLevel('error');
  const { host, port } = parseEmulatorHost();
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host,
      port,
      rules: readFileSync(RULES_PATH, 'utf8'),
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

describe('Cascade deletion in Firestore', () => {
  it('deletes a course and all 4 subcollections (assignments, resources, topics, grades) without affecting other courses', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();

    await setDoc(doc(db, 'users', USER_A, 'courses', 'crs-1'), {
      id: 'crs-1',
      name: 'Operating Systems',
      code: 'CS301',
      semester: 'Fall 2026',
      color: '#2F6B48',
      description: 'Processes and memory',
      notes: '# Notes',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'courses', 'crs-1', 'assignments', 'asg-1'), {
      id: 'asg-1',
      courseId: 'crs-1',
      title: 'Lab 1',
      dueDate: '2026-12-20',
      status: 'todo',
      notes: '',
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'courses', 'crs-1', 'assignments', 'asg-2'), {
      id: 'asg-2',
      courseId: 'crs-1',
      title: 'Lab 2',
      dueDate: '2026-12-25',
      status: 'inprogress',
      notes: '',
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'courses', 'crs-1', 'resources', 'res-1'), {
      id: 'res-1',
      courseId: 'crs-1',
      title: 'OSTEP',
      url: 'https://ostep.org',
      type: 'pdf',
      tags: ['book'],
      notes: '',
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'courses', 'crs-1', 'topics', 'top-1'), {
      id: 'top-1',
      courseId: 'crs-1',
      title: 'Paging',
      done: true,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'courses', 'crs-1', 'grades', 'grd-1'), {
      id: 'grd-1',
      courseId: 'crs-1',
      label: 'Quiz 1',
      score: 18,
      maxScore: 20,
      weight: 10,
      updatedAt: serverTimestamp(),
    });

    // Unrelated course that must remain intact
    await setDoc(doc(db, 'users', USER_A, 'courses', 'crs-2'), {
      id: 'crs-2',
      name: 'Networks',
      code: 'CS302',
      semester: 'Fall 2026',
      color: '#5C4B99',
      description: '',
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'courses', 'crs-2', 'assignments', 'asg-keep'), {
      id: 'asg-keep',
      courseId: 'crs-2',
      title: 'Socket lab',
      dueDate: '2026-12-28',
      status: 'todo',
      notes: '',
      updatedAt: serverTimestamp(),
    });

    await deleteCourseFromFirestore(db, USER_A, 'crs-1');

    assert.equal((await getDoc(doc(db, 'users', USER_A, 'courses', 'crs-1'))).exists(), false);
    assert.equal(
      (await getDocs(collection(db, 'users', USER_A, 'courses', 'crs-1', 'assignments'))).size,
      0
    );
    assert.equal(
      (await getDocs(collection(db, 'users', USER_A, 'courses', 'crs-1', 'resources'))).size,
      0
    );
    assert.equal(
      (await getDocs(collection(db, 'users', USER_A, 'courses', 'crs-1', 'topics'))).size,
      0
    );
    assert.equal(
      (await getDocs(collection(db, 'users', USER_A, 'courses', 'crs-1', 'grades'))).size,
      0
    );

    assert.equal((await getDoc(doc(db, 'users', USER_A, 'courses', 'crs-2'))).exists(), true);
    assert.equal(
      (await getDoc(doc(db, 'users', USER_A, 'courses', 'crs-2', 'assignments', 'asg-keep'))).exists(),
      true
    );
  });

  it('deletes a hobby category and all items in its subcollection without affecting other categories', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();

    await setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat-1'), {
      id: 'cat-1',
      name: 'Photography',
      emoji: '📷',
      color: '#C97B57',
      description: 'Film and street',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const id of ['hbi-1', 'hbi-2', 'hbi-3']) {
      await setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat-1', 'items', id), {
        id,
        categoryId: 'cat-1',
        kind: 'note',
        title: `Item ${id}`,
        body: 'details',
        url: '',
        done: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat-2'), {
      id: 'cat-2',
      name: 'Music',
      emoji: '🎧',
      color: '#7A68B8',
      description: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat-2', 'items', 'hbi-keep'), {
      id: 'hbi-keep',
      categoryId: 'cat-2',
      kind: 'goal',
      title: 'Practice scales',
      body: '',
      url: '',
      done: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await deleteHobbyCategoryFromFirestore(db, USER_A, 'cat-1');

    assert.equal((await getDoc(doc(db, 'users', USER_A, 'hobbies', 'cat-1'))).exists(), false);
    assert.equal(
      (await getDocs(collection(db, 'users', USER_A, 'hobbies', 'cat-1', 'items'))).size,
      0
    );

    assert.equal((await getDoc(doc(db, 'users', USER_A, 'hobbies', 'cat-2'))).exists(), true);
    assert.equal(
      (await getDoc(doc(db, 'users', USER_A, 'hobbies', 'cat-2', 'items', 'hbi-keep'))).exists(),
      true
    );
  });

  it('deletes a Web Dev folder and all Firestore items inside it without affecting other folders or root items', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();

    await setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'folders', 'fld-1'), {
      id: 'fld-1',
      name: 'Frontend',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'folders', 'fld-2'), {
      id: 'fld-2',
      name: 'Backend',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const id of ['wdi-1', 'wdi-2']) {
      await setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', id), {
        id,
        kind: 'task',
        title: `Task ${id}`,
        body: '',
        url: '',
        done: false,
        folderId: 'fld-1',
        order: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'wdi-other-folder'), {
      id: 'wdi-other-folder',
      kind: 'note',
      title: 'Backend note',
      body: '',
      url: '',
      done: false,
      folderId: 'fld-2',
      order: 2,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'wdi-root'), {
      id: 'wdi-root',
      kind: 'resource',
      title: 'Root bookmark',
      body: '',
      url: 'https://web.dev',
      done: false,
      folderId: null,
      order: 3,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Call without extraItemIds to verify Firestore query catches all folder items
    await deleteWebDevFolderFromFirestore(db, USER_A, 'fld-1');

    assert.equal(
      (await getDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'folders', 'fld-1'))).exists(),
      false
    );
    assert.equal(
      (await getDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'wdi-1'))).exists(),
      false
    );
    assert.equal(
      (await getDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'wdi-2'))).exists(),
      false
    );

    assert.equal(
      (await getDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'folders', 'fld-2'))).exists(),
      true
    );
    assert.equal(
      (
        await getDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'wdi-other-folder'))
      ).exists(),
      true
    );
    assert.equal(
      (await getDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'wdi-root'))).exists(),
      true
    );
  });

  it('chunks child deletions across multiple batches before deleting the parent', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();
    const catRef = doc(db, 'users', USER_A, 'hobbies', 'cat-batch');
    await setDoc(catRef, {
      id: 'cat-batch',
      name: 'Batch Test',
      emoji: '🧪',
      color: '#528A65',
      description: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const childRefs = [];
    for (let i = 1; i <= 5; i += 1) {
      const ref = doc(db, 'users', USER_A, 'hobbies', 'cat-batch', 'items', `item-${i}`);
      childRefs.push(ref);
      await setDoc(ref, {
        id: `item-${i}`,
        categoryId: 'cat-batch',
        kind: 'note',
        title: `Batch item ${i}`,
        body: '',
        url: '',
        done: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Force 3 child batches (2 + 2 + 1) plus duplicate/parent refs to exercise deduplication & ordering
    await deleteChildrenThenParent(db, [...childRefs, childRefs[0], catRef], catRef, 2);

    assert.equal((await getDoc(catRef)).exists(), false);
    assert.equal(
      (await getDocs(collection(db, 'users', USER_A, 'hobbies', 'cat-batch', 'items'))).size,
      0
    );
  });

  it('deletes a plan and its days and tasks subcollections without affecting other plans', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();

    await setDoc(doc(db, 'users', USER_A, 'plans', 'plan-1'), {
      id: 'plan-1',
      title: 'Delete me',
      description: null,
      category: 'course',
      startDate: null,
      tags: [],
      totalTasks: 1,
      doneTasks: 0,
      totalDays: 1,
      status: 'active',
      schemaVersion: 1,
      promptVersion: '1.0.0',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastOpenedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', USER_A, 'plans', 'plan-1', 'days', 'day-001'), {
      id: 'day-001',
      day: 1,
      title: 'Day 1',
      goal: null,
      estMinutes: 30,
      checkpoint: null,
      checkpointStatus: null,
    });
    await setDoc(doc(db, 'users', USER_A, 'plans', 'plan-1', 'tasks', 'task-1'), {
      id: 'task-1',
      day: 1,
      order: 1,
      title: 'Task 1',
      type: 'learn',
      status: 'todo',
      actualMin: 0,
      confidence: 0,
      needsRevision: false,
      resources: [],
      userLinks: [],
      revisionsDone: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', USER_A, 'plans', 'plan-keep'), {
      id: 'plan-keep',
      title: 'Keep me',
      description: null,
      category: 'skill',
      startDate: null,
      tags: [],
      totalTasks: 0,
      doneTasks: 0,
      totalDays: 1,
      status: 'active',
      schemaVersion: 1,
      promptVersion: '1.0.0',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastOpenedAt: serverTimestamp(),
    });

    await deletePlanFromFirestore(db, USER_A, 'plan-1');

    assert.equal((await getDoc(doc(db, 'users', USER_A, 'plans', 'plan-1'))).exists(), false);
    assert.equal(
      (await getDocs(collection(db, 'users', USER_A, 'plans', 'plan-1', 'days'))).size,
      0
    );
    assert.equal(
      (await getDocs(collection(db, 'users', USER_A, 'plans', 'plan-1', 'tasks'))).size,
      0
    );
    assert.equal((await getDoc(doc(db, 'users', USER_A, 'plans', 'plan-keep'))).exists(), true);
  });
});

describe('Confirmation modal descriptions include removed item counts', () => {
  it('formats course deletion counts with breakdown and zero-item case', () => {
    assert.equal(
      formatCourseDeleteDescription(undefined),
      'This permanently deletes the course and 0 items inside it (along with any markdown notes).'
    );
    assert.equal(
      formatCourseDeleteDescription({
        assignments: [{}, {}],
        resources: [{}],
        topics: [{}, {}, {}],
        grades: [{}],
      }),
      'This permanently deletes the course and 7 items inside it (2 assignments, 1 resource, 3 revision topics, 1 grade), along with any markdown notes.'
    );
    assert.equal(
      formatCourseDeleteDescription({
        assignments: [{}],
        resources: [],
        topics: [],
        grades: [],
      }),
      'This permanently deletes the course and 1 item inside it (1 assignment), along with any markdown notes.'
    );
  });

  it('formats hobby category deletion counts with singular/plural', () => {
    assert.equal(
      formatHobbyCategoryDeleteDescription(0),
      'This permanently deletes the hobby category and 0 items inside it (notes, links, lists, and goals).'
    );
    assert.equal(
      formatHobbyCategoryDeleteDescription(1),
      'This permanently deletes the hobby category and 1 item inside it (notes, links, lists, and goals).'
    );
    assert.equal(
      formatHobbyCategoryDeleteDescription(4),
      'This permanently deletes the hobby category and 4 items inside it (notes, links, lists, and goals).'
    );
  });

  it('formats Web Dev folder deletion counts with singular/plural', () => {
    assert.equal(
      formatWebDevFolderDeleteDescription(0),
      'This permanently deletes the folder and 0 items inside it (notes, links, and tasks).'
    );
    assert.equal(
      formatWebDevFolderDeleteDescription(1),
      'This permanently deletes the folder and 1 item inside it (notes, links, and tasks).'
    );
    assert.equal(
      formatWebDevFolderDeleteDescription(5),
      'This permanently deletes the folder and 5 items inside it (notes, links, and tasks).'
    );
  });

  it('formats plan deletion counts with days, tasks, and notes', () => {
    assert.equal(
      formatPlanDeleteDescription(3, 12, 1),
      'This permanently deletes the plan along with 3 days, 12 tasks, and 1 task note.'
    );
  });
});
