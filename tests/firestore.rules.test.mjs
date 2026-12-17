import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
} from 'firebase/firestore';

const PROJECT_ID = 'dsa180-c8b51';
const RULES_PATH = resolve(process.cwd(), 'firestore.rules');
const USER_A = 'user-alice-123';
const USER_B = 'user-bob-456';

function parseEmulatorHost() {
  const raw = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  const [host, portStr] = raw.split(':');
  return { host, port: Number(portStr) || 8080 };
}

/** Valid baseline documents matching the app's stores */
function validProfileDoc() {
  return {
    name: 'Alice',
    university: 'IIIT Hyderabad',
    headline: 'Building calm tools for study.',
    bio: 'CS undergrad focusing on systems and full-stack web dev.',
    interests: ['Systems', 'Web Dev', 'DSA'],
    photoUrl: 'https://example.com/avatar.png',
    links: {
      github: 'https://github.com/alice',
      linkedin: 'https://linkedin.com/in/alice',
      portfolio: 'https://alice.dev',
      leetcode: 'https://leetcode.com/u/alice',
    },
    updatedAt: serverTimestamp(),
  };
}

function validPreferencesDoc() {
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
    updatedAt: serverTimestamp(),
  };
}

function validPriorityDoc() {
  return {
    id: 'pri-1',
    text: 'Finish OS lab report',
    area: 'Coursework',
    note: 'Include benchmark plots',
    tag: 'STUDY',
    done: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validEventDoc() {
  return {
    id: 'evt-1',
    title: 'Algorithms Lecture',
    type: 'class',
    start: '2026-12-18T10:00',
    end: '2026-12-18T11:30',
    allDay: false,
    courseId: 'crs-1',
    notes: 'Dynamic programming module',
    source: 'manual',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validCourseDoc() {
  return {
    id: 'crs-1',
    name: 'Distributed Systems',
    code: 'CS401',
    semester: 'Spring 2026',
    color: '#2F6B48',
    description: 'Consensus, replication, and fault tolerance.',
    notes: '# Raft notes\nLeader election and log replication.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validAssignmentDoc() {
  return {
    id: 'asg-1',
    courseId: 'crs-1',
    title: 'Implement Raft Leader Election',
    dueDate: '2026-12-24',
    status: 'inprogress',
    notes: 'Handle split vote timeouts',
    updatedAt: serverTimestamp(),
  };
}

function validResourceDoc() {
  return {
    id: 'res-1',
    courseId: 'crs-1',
    title: 'Raft Paper',
    url: 'https://raft.github.io/raft.pdf',
    type: 'pdf',
    tags: ['consensus', 'paper'],
    notes: 'Sections 5.1-5.4',
    updatedAt: serverTimestamp(),
  };
}

function validTopicDoc() {
  return {
    id: 'top-1',
    courseId: 'crs-1',
    title: 'Paxos & Raft',
    done: false,
    updatedAt: serverTimestamp(),
  };
}

function validGradeDoc() {
  return {
    id: 'grd-1',
    courseId: 'crs-1',
    label: 'Midterm Exam',
    score: 88,
    maxScore: 100,
    weight: 30,
    updatedAt: serverTimestamp(),
  };
}

function validWebDevProjectDoc() {
  return {
    id: 'proj-1',
    name: 'StudySpace',
    description: 'Personal student workspace and DSA tracker.',
    status: 'in_progress',
    repoUrl: 'https://github.com/alice/studyspace',
    liveUrl: 'https://studyspace.example.com',
    techStack: ['React', 'TypeScript', 'Firebase'],
    notes: 'Testing Firestore security rules.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validWebDevFolderDoc() {
  return {
    id: 'fld-1',
    name: 'Backend Notes',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validWebDevItemDoc() {
  return {
    id: 'wdi-1',
    kind: 'task',
    title: 'Write Firestore rules tests',
    body: 'Cover auth, ownership, validation, and DSA compatibility.',
    url: 'https://firebase.google.com/docs/rules/unit-tests',
    done: false,
    folderId: 'fld-1',
    order: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validHobbyCategoryDoc() {
  return {
    id: 'cat-1',
    name: 'Photography',
    emoji: '📷',
    color: '#B45309',
    description: 'Street and landscape shots.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validHobbyItemDoc() {
  return {
    id: 'hbi-1',
    categoryId: 'cat-1',
    kind: 'goal',
    title: 'Shoot 36 exposures on film',
    body: 'Try Kodak Gold 200.',
    url: 'https://example.com/film-guide',
    done: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validPlanDoc() {
  return {
    id: 'plan-1',
    title: 'Machine and Data Learning - 7-Day Prep',
    description: 'Foundation for the semester.',
    category: 'course',
    startDate: '2026-12-17',
    tags: ['MDL', 'ML'],
    totalTasks: 4,
    doneTasks: 1,
    totalDays: 2,
    status: 'active',
    schemaVersion: 1,
    promptVersion: '1.0.0',
    dailyMinutesGoal: 120,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastOpenedAt: serverTimestamp(),
  };
}

function validPlanDayDoc() {
  return {
    id: 'day-001',
    day: 1,
    title: 'Foundations',
    goal: 'Understand the language and basic structure.',
    estMinutes: 100,
    checkpoint: 'Can I explain AI vs ML without notes?',
    checkpointStatus: null,
    rescheduledDate: null,
  };
}

function validPlanTaskDoc() {
  return {
    id: 'task-1',
    day: 1,
    order: 1,
    title: 'AI vs ML and rational agents',
    type: 'learn',
    topic: 'AI and Logic',
    estMinutes: 40,
    difficulty: 'easy',
    source: 'lec1.pdf',
    resources: [
      {
        label: 'Rational agents intro',
        url: null,
        searchQuery: 'rational agents AI introduction lecture',
      },
    ],
    planNotes: null,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

/** Exact documents written by current DSA code (useAppStore.ts / progressUtils.ts) */
function exactDsaDefaultSettingsDoc() {
  return {
    planStartDate: '2026-12-17',
    dailyGoalType: 'questions',
    dailyGoal: 12,
    theme: 'dark',
    reminderTime: '20:00',
    notificationsEnabled: false,
    patternNotes: {},
    weeklyPlans: {},
    updatedAt: new Date().toISOString(),
  };
}

function exactDsaDefaultProgressDoc() {
  return {
    status: 'todo',
    doneDate: null,
    attempts: [],
    actualMin: 0,
    difficultyFelt: 0,
    confidence: 0,
    needsRevision: false,
    approach: '',
    bruteApproach: '',
    betterApproach: '',
    optimalApproach: '',
    learnings: '',
    mistakes: '',
    mistakeTags: [],
    complexity: '',
    timeComplexity: '',
    spaceComplexity: '',
    code: '',
    language: 'cpp',
    customUrl: '',
    rescheduledTo: null,
    revisionsDone: [],
    nextRevisionDate: null,
    revisionIntervalDays: 0,
    revisionEase: 2.5,
    bookmarked: false,
    customTags: [],
    hints: { hint1: '', hint2: '', hint3: '' },
    updatedAt: new Date().toISOString(),
  };
}

function exactDsaSessionDoc() {
  return {
    id: 'sess-1765944600000-ab12',
    problemId: 'arr-1',
    problemTitle: 'Majority Element-I',
    start: '2026-12-17T04:00:00.000Z',
    end: '2026-12-17T04:25:00.000Z',
    minutes: 25,
    mode: 'stopwatch',
  };
}

function exactDsaCustomProblemDoc() {
  return {
    id: 'custom-1765944600000-cd34',
    title: '3Sum Closest',
    url: 'https://leetcode.com/problems/3sum-closest/',
    topic: 'Arrays',
    pattern: 'Two Pointers',
    platform: 'LeetCode',
    day: 1,
    estMin: 25,
    urlVerified: true,
    premium: false,
    sprint: 1,
    order: 15,
    isCustom: true,
  };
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

async function seedAllUserData(uid) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await Promise.all([
      setDoc(doc(db, 'users', uid, 'profile', 'main'), validProfileDoc()),
      setDoc(doc(db, 'users', uid, 'profile', 'preferences'), validPreferencesDoc()),
      setDoc(doc(db, 'users', uid, 'priorities', 'pri-1'), validPriorityDoc()),
      setDoc(doc(db, 'users', uid, 'events', 'evt-1'), validEventDoc()),
      setDoc(doc(db, 'users', uid, 'courses', 'crs-1'), validCourseDoc()),
      setDoc(doc(db, 'users', uid, 'courses', 'crs-1', 'assignments', 'asg-1'), validAssignmentDoc()),
      setDoc(doc(db, 'users', uid, 'courses', 'crs-1', 'resources', 'res-1'), validResourceDoc()),
      setDoc(doc(db, 'users', uid, 'courses', 'crs-1', 'topics', 'top-1'), validTopicDoc()),
      setDoc(doc(db, 'users', uid, 'courses', 'crs-1', 'grades', 'grd-1'), validGradeDoc()),
      setDoc(doc(db, 'users', uid, 'webdev', 'main', 'projects', 'proj-1'), validWebDevProjectDoc()),
      setDoc(doc(db, 'users', uid, 'webdev', 'main', 'folders', 'fld-1'), validWebDevFolderDoc()),
      setDoc(doc(db, 'users', uid, 'webdev', 'main', 'items', 'wdi-1'), validWebDevItemDoc()),
      setDoc(doc(db, 'users', uid, 'hobbies', 'cat-1'), validHobbyCategoryDoc()),
      setDoc(doc(db, 'users', uid, 'hobbies', 'cat-1', 'items', 'hbi-1'), validHobbyItemDoc()),
      setDoc(doc(db, 'users', uid, 'plans', 'plan-1'), validPlanDoc()),
      setDoc(doc(db, 'users', uid, 'plans', 'plan-1', 'days', 'day-001'), validPlanDayDoc()),
      setDoc(doc(db, 'users', uid, 'plans', 'plan-1', 'tasks', 'task-1'), validPlanTaskDoc()),
      setDoc(doc(db, 'users', uid, 'settings', 'main'), exactDsaDefaultSettingsDoc()),
      setDoc(doc(db, 'users', uid, 'progress', 'arr-1'), exactDsaDefaultProgressDoc()),
      setDoc(doc(db, 'users', uid, 'sessions', 'sess-1'), exactDsaSessionDoc()),
      setDoc(doc(db, 'users', uid, 'customProblems', 'custom-1'), exactDsaCustomProblemDoc()),
    ]);
  });
}

describe('1. Unauthenticated access denied', () => {
  it('denies unauthenticated reads and writes across all workspace, DSA, and arbitrary paths', async () => {
    await seedAllUserData(USER_A);
    const db = testEnv.unauthenticatedContext().firestore();

    const targets = [
      { ref: doc(db, 'users', USER_A, 'profile', 'main'), payload: validProfileDoc() },
      { ref: doc(db, 'users', USER_A, 'profile', 'preferences'), payload: validPreferencesDoc() },
      { ref: doc(db, 'users', USER_A, 'priorities', 'pri-1'), payload: validPriorityDoc() },
      { ref: doc(db, 'users', USER_A, 'events', 'evt-1'), payload: validEventDoc() },
      { ref: doc(db, 'users', USER_A, 'courses', 'crs-1'), payload: validCourseDoc() },
      {
        ref: doc(db, 'users', USER_A, 'courses', 'crs-1', 'assignments', 'asg-1'),
        payload: validAssignmentDoc(),
      },
      {
        ref: doc(db, 'users', USER_A, 'courses', 'crs-1', 'resources', 'res-1'),
        payload: validResourceDoc(),
      },
      {
        ref: doc(db, 'users', USER_A, 'courses', 'crs-1', 'topics', 'top-1'),
        payload: validTopicDoc(),
      },
      {
        ref: doc(db, 'users', USER_A, 'courses', 'crs-1', 'grades', 'grd-1'),
        payload: validGradeDoc(),
      },
      {
        ref: doc(db, 'users', USER_A, 'webdev', 'main', 'projects', 'proj-1'),
        payload: validWebDevProjectDoc(),
      },
      {
        ref: doc(db, 'users', USER_A, 'webdev', 'main', 'folders', 'fld-1'),
        payload: validWebDevFolderDoc(),
      },
      {
        ref: doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'wdi-1'),
        payload: validWebDevItemDoc(),
      },
      { ref: doc(db, 'users', USER_A, 'hobbies', 'cat-1'), payload: validHobbyCategoryDoc() },
      {
        ref: doc(db, 'users', USER_A, 'hobbies', 'cat-1', 'items', 'hbi-1'),
        payload: validHobbyItemDoc(),
      },
      { ref: doc(db, 'users', USER_A, 'plans', 'plan-1'), payload: validPlanDoc() },
      {
        ref: doc(db, 'users', USER_A, 'plans', 'plan-1', 'days', 'day-001'),
        payload: validPlanDayDoc(),
      },
      {
        ref: doc(db, 'users', USER_A, 'plans', 'plan-1', 'tasks', 'task-1'),
        payload: validPlanTaskDoc(),
      },
      { ref: doc(db, 'users', USER_A, 'settings', 'main'), payload: exactDsaDefaultSettingsDoc() },
      { ref: doc(db, 'users', USER_A, 'progress', 'arr-1'), payload: exactDsaDefaultProgressDoc() },
      { ref: doc(db, 'users', USER_A, 'sessions', 'sess-1'), payload: exactDsaSessionDoc() },
      {
        ref: doc(db, 'users', USER_A, 'customProblems', 'custom-1'),
        payload: exactDsaCustomProblemDoc(),
      },
      { ref: doc(db, 'public', 'doc-1'), payload: { hello: 'world' } },
      { ref: doc(db, 'users', USER_A, 'unknown', 'doc-1'), payload: { hello: 'world' } },
    ];

    for (const { ref, payload } of targets) {
      await assertFails(getDoc(ref));
      await assertFails(setDoc(ref, payload));
      await assertFails(updateDoc(ref, { updatedAt: 'tampered' }));
      await assertFails(deleteDoc(ref));
    }

    await assertFails(getDocs(collection(db, 'users', USER_A, 'courses')));
    await assertFails(getDocs(collection(db, 'users', USER_A, 'progress')));
    await assertFails(getDocs(collection(db, 'users', USER_A, 'priorities')));
  });
});

describe('2. Cross-user isolation (User A cannot read or write User B data)', () => {
  beforeEach(async () => {
    await seedAllUserData(USER_B);
  });

  const paths = [
    {
      label: 'profile/main',
      docPath: ['users', USER_B, 'profile', 'main'],
      colPath: ['users', USER_B, 'profile'],
      newDocPath: ['users', USER_B, 'profile', 'other'],
      payload: validProfileDoc,
    },
    {
      label: 'profile/preferences',
      docPath: ['users', USER_B, 'profile', 'preferences'],
      colPath: ['users', USER_B, 'profile'],
      newDocPath: ['users', USER_B, 'profile', 'prefs2'],
      payload: validPreferencesDoc,
    },
    {
      label: 'priorities',
      docPath: ['users', USER_B, 'priorities', 'pri-1'],
      colPath: ['users', USER_B, 'priorities'],
      newDocPath: ['users', USER_B, 'priorities', 'pri-2'],
      payload: validPriorityDoc,
    },
    {
      label: 'events',
      docPath: ['users', USER_B, 'events', 'evt-1'],
      colPath: ['users', USER_B, 'events'],
      newDocPath: ['users', USER_B, 'events', 'evt-2'],
      payload: validEventDoc,
    },
    {
      label: 'courses',
      docPath: ['users', USER_B, 'courses', 'crs-1'],
      colPath: ['users', USER_B, 'courses'],
      newDocPath: ['users', USER_B, 'courses', 'crs-2'],
      payload: validCourseDoc,
    },
    {
      label: 'courses/assignments',
      docPath: ['users', USER_B, 'courses', 'crs-1', 'assignments', 'asg-1'],
      colPath: ['users', USER_B, 'courses', 'crs-1', 'assignments'],
      newDocPath: ['users', USER_B, 'courses', 'crs-1', 'assignments', 'asg-2'],
      payload: validAssignmentDoc,
    },
    {
      label: 'courses/resources',
      docPath: ['users', USER_B, 'courses', 'crs-1', 'resources', 'res-1'],
      colPath: ['users', USER_B, 'courses', 'crs-1', 'resources'],
      newDocPath: ['users', USER_B, 'courses', 'crs-1', 'resources', 'res-2'],
      payload: validResourceDoc,
    },
    {
      label: 'courses/topics',
      docPath: ['users', USER_B, 'courses', 'crs-1', 'topics', 'top-1'],
      colPath: ['users', USER_B, 'courses', 'crs-1', 'topics'],
      newDocPath: ['users', USER_B, 'courses', 'crs-1', 'topics', 'top-2'],
      payload: validTopicDoc,
    },
    {
      label: 'courses/grades',
      docPath: ['users', USER_B, 'courses', 'crs-1', 'grades', 'grd-1'],
      colPath: ['users', USER_B, 'courses', 'crs-1', 'grades'],
      newDocPath: ['users', USER_B, 'courses', 'crs-1', 'grades', 'grd-2'],
      payload: validGradeDoc,
    },
    {
      label: 'webdev/main/projects',
      docPath: ['users', USER_B, 'webdev', 'main', 'projects', 'proj-1'],
      colPath: ['users', USER_B, 'webdev', 'main', 'projects'],
      newDocPath: ['users', USER_B, 'webdev', 'main', 'projects', 'proj-2'],
      payload: validWebDevProjectDoc,
    },
    {
      label: 'webdev/main/folders',
      docPath: ['users', USER_B, 'webdev', 'main', 'folders', 'fld-1'],
      colPath: ['users', USER_B, 'webdev', 'main', 'folders'],
      newDocPath: ['users', USER_B, 'webdev', 'main', 'folders', 'fld-2'],
      payload: validWebDevFolderDoc,
    },
    {
      label: 'webdev/main/items',
      docPath: ['users', USER_B, 'webdev', 'main', 'items', 'wdi-1'],
      colPath: ['users', USER_B, 'webdev', 'main', 'items'],
      newDocPath: ['users', USER_B, 'webdev', 'main', 'items', 'wdi-2'],
      payload: validWebDevItemDoc,
    },
    {
      label: 'hobbies',
      docPath: ['users', USER_B, 'hobbies', 'cat-1'],
      colPath: ['users', USER_B, 'hobbies'],
      newDocPath: ['users', USER_B, 'hobbies', 'cat-2'],
      payload: validHobbyCategoryDoc,
    },
    {
      label: 'hobbies/items',
      docPath: ['users', USER_B, 'hobbies', 'cat-1', 'items', 'hbi-1'],
      colPath: ['users', USER_B, 'hobbies', 'cat-1', 'items'],
      newDocPath: ['users', USER_B, 'hobbies', 'cat-1', 'items', 'hbi-2'],
      payload: validHobbyItemDoc,
    },
    {
      label: 'plans',
      docPath: ['users', USER_B, 'plans', 'plan-1'],
      colPath: ['users', USER_B, 'plans'],
      newDocPath: ['users', USER_B, 'plans', 'plan-2'],
      payload: validPlanDoc,
    },
    {
      label: 'plans/days',
      docPath: ['users', USER_B, 'plans', 'plan-1', 'days', 'day-001'],
      colPath: ['users', USER_B, 'plans', 'plan-1', 'days'],
      newDocPath: ['users', USER_B, 'plans', 'plan-1', 'days', 'day-002'],
      payload: validPlanDayDoc,
    },
    {
      label: 'plans/tasks',
      docPath: ['users', USER_B, 'plans', 'plan-1', 'tasks', 'task-1'],
      colPath: ['users', USER_B, 'plans', 'plan-1', 'tasks'],
      newDocPath: ['users', USER_B, 'plans', 'plan-1', 'tasks', 'task-2'],
      payload: validPlanTaskDoc,
    },
    {
      label: 'DSA progress',
      docPath: ['users', USER_B, 'progress', 'arr-1'],
      colPath: ['users', USER_B, 'progress'],
      newDocPath: ['users', USER_B, 'progress', 'arr-2'],
      payload: exactDsaDefaultProgressDoc,
    },
    {
      label: 'DSA settings',
      docPath: ['users', USER_B, 'settings', 'main'],
      colPath: ['users', USER_B, 'settings'],
      newDocPath: ['users', USER_B, 'settings', 'other'],
      payload: exactDsaDefaultSettingsDoc,
    },
    {
      label: 'DSA sessions',
      docPath: ['users', USER_B, 'sessions', 'sess-1'],
      colPath: ['users', USER_B, 'sessions'],
      newDocPath: ['users', USER_B, 'sessions', 'sess-2'],
      payload: exactDsaSessionDoc,
    },
    {
      label: 'DSA customProblems',
      docPath: ['users', USER_B, 'customProblems', 'custom-1'],
      colPath: ['users', USER_B, 'customProblems'],
      newDocPath: ['users', USER_B, 'customProblems', 'custom-2'],
      payload: exactDsaCustomProblemDoc,
    },
  ];

  for (const entry of paths) {
    it(`denies User A read/create/update/delete on User B ${entry.label}`, async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      const targetDoc = doc(dbA, ...entry.docPath);
      const targetCol = collection(dbA, ...entry.colPath);
      const newDoc = doc(dbA, ...entry.newDocPath);

      await assertFails(getDoc(targetDoc));
      await assertFails(getDocs(targetCol));
      await assertFails(setDoc(newDoc, entry.payload()));
      await assertFails(setDoc(targetDoc, entry.payload()));
      await assertFails(updateDoc(targetDoc, { updatedAt: 'hijack' }));
      await assertFails(deleteDoc(targetDoc));
    });
  }
});

describe('3. Valid documents accepted for each new collection', () => {
  const validCollections = [
    {
      label: 'profile/main',
      path: ['users', USER_A, 'profile', 'main'],
      create: validProfileDoc,
      update: { headline: 'Updated headline', updatedAt: serverTimestamp() },
    },
    {
      label: 'profile/preferences',
      path: ['users', USER_A, 'profile', 'preferences'],
      create: validPreferencesDoc,
      update: { appearance: 'dark', defaultLanding: '/dsa', updatedAt: serverTimestamp() },
    },
    {
      label: 'priorities',
      path: ['users', USER_A, 'priorities', 'pri-1'],
      create: validPriorityDoc,
      update: { done: true, tag: 'BUILD', updatedAt: serverTimestamp() },
    },
    {
      label: 'events',
      path: ['users', USER_A, 'events', 'evt-1'],
      create: validEventDoc,
      update: { type: 'exam', allDay: true, courseId: null, updatedAt: serverTimestamp() },
    },
    {
      label: 'courses',
      path: ['users', USER_A, 'courses', 'crs-1'],
      create: validCourseDoc,
      update: { notes: 'Updated markdown notes', updatedAt: serverTimestamp() },
    },
    {
      label: 'courses/assignments',
      path: ['users', USER_A, 'courses', 'crs-1', 'assignments', 'asg-1'],
      create: validAssignmentDoc,
      update: { status: 'submitted', updatedAt: serverTimestamp() },
    },
    {
      label: 'courses/resources',
      path: ['users', USER_A, 'courses', 'crs-1', 'resources', 'res-1'],
      create: validResourceDoc,
      update: { type: 'video', tags: ['lecture'], updatedAt: serverTimestamp() },
    },
    {
      label: 'courses/topics',
      path: ['users', USER_A, 'courses', 'crs-1', 'topics', 'top-1'],
      create: validTopicDoc,
      update: { done: true, updatedAt: serverTimestamp() },
    },
    {
      label: 'courses/grades',
      path: ['users', USER_A, 'courses', 'crs-1', 'grades', 'grd-1'],
      create: validGradeDoc,
      update: { score: 95, weight: null, updatedAt: serverTimestamp() },
    },
    {
      label: 'webdev/main/projects',
      path: ['users', USER_A, 'webdev', 'main', 'projects', 'proj-1'],
      create: validWebDevProjectDoc,
      update: { status: 'live', techStack: ['React', 'Vite'], updatedAt: serverTimestamp() },
    },
    {
      label: 'webdev/main/folders',
      path: ['users', USER_A, 'webdev', 'main', 'folders', 'fld-1'],
      create: validWebDevFolderDoc,
      update: { name: 'Frontend Notes', updatedAt: serverTimestamp() },
    },
    {
      label: 'webdev/main/items',
      path: ['users', USER_A, 'webdev', 'main', 'items', 'wdi-1'],
      create: validWebDevItemDoc,
      update: { done: true, folderId: null, updatedAt: serverTimestamp() },
    },
    {
      label: 'hobbies',
      path: ['users', USER_A, 'hobbies', 'cat-1'],
      create: validHobbyCategoryDoc,
      update: { emoji: '🎞️', updatedAt: serverTimestamp() },
    },
    {
      label: 'hobbies/items',
      path: ['users', USER_A, 'hobbies', 'cat-1', 'items', 'hbi-1'],
      create: validHobbyItemDoc,
      update: { done: true, kind: 'list', updatedAt: serverTimestamp() },
    },
    {
      label: 'plans',
      path: ['users', USER_A, 'plans', 'plan-1'],
      create: validPlanDoc,
      update: { doneTasks: 2, status: 'completed', updatedAt: serverTimestamp() },
    },
    {
      label: 'plans/days',
      path: ['users', USER_A, 'plans', 'plan-1', 'days', 'day-001'],
      create: validPlanDayDoc,
      update: { checkpointStatus: 'got_it' },
    },
    {
      label: 'plans/tasks',
      path: ['users', USER_A, 'plans', 'plan-1', 'tasks', 'task-1'],
      create: validPlanTaskDoc,
      update: { status: 'done', doneDate: '2026-12-17', confidence: 4, updatedAt: serverTimestamp() },
    },
  ];

  for (const item of validCollections) {
    it(`accepts create, read, update, and delete for ${item.label}`, async () => {
      const db = testEnv.authenticatedContext(USER_A).firestore();
      const ref = doc(db, ...item.path);

      await assertSucceeds(setDoc(ref, item.create()));
      const snap = await assertSucceeds(getDoc(ref));
      assert.equal(snap.exists(), true);
      await assertSucceeds(setDoc(ref, item.update, { merge: true }));
      await assertSucceeds(deleteDoc(ref));
    });
  }
});

describe('4. Invalid documents rejected', () => {
  it('rejects wrong enum values across all collections', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();

    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'profile', 'preferences'), {
        ...validPreferencesDoc(),
        appearance: 'neon',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'profile', 'preferences'), {
        ...validPreferencesDoc(),
        weekStartsOn: 'friday',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'profile', 'preferences'), {
        ...validPreferencesDoc(),
        defaultLanding: '/unknown',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'priorities', 'p1'), {
        ...validPriorityDoc(),
        tag: 'WORK',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'events', 'e1'), {
        ...validEventDoc(),
        type: 'holiday',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'events', 'e2'), {
        ...validEventDoc(),
        source: 'google',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'assignments', 'a1'), {
        ...validAssignmentDoc(),
        status: 'archived',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'resources', 'r1'), {
        ...validResourceDoc(),
        type: 'ebook',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'projects', 'p1'), {
        ...validWebDevProjectDoc(),
        status: 'completed',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'i1'), {
        ...validWebDevItemDoc(),
        kind: 'snippet',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat1', 'items', 'h1'), {
        ...validHobbyItemDoc(),
        kind: 'video',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1'), {
        ...validPlanDoc(),
        category: 'bootcamp',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1'), {
        ...validPlanDoc(),
        status: 'paused',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1'), {
        ...validPlanDoc(),
        schemaVersion: 2,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'days', 'd1'), {
        ...validPlanDayDoc(),
        checkpointStatus: 'skipped',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'tasks', 't1'), {
        ...validPlanTaskDoc(),
        type: 'coding',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'tasks', 't1'), {
        ...validPlanTaskDoc(),
        difficulty: 'extreme',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'tasks', 't1'), {
        ...validPlanTaskDoc(),
        status: 'pending',
      })
    );
  });

  it('rejects empty required titles/names/labels/starts/urls', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();

    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'priorities', 'p1'), { ...validPriorityDoc(), text: '' })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'events', 'e1'), { ...validEventDoc(), title: '' })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'events', 'e2'), { ...validEventDoc(), start: '' })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1'), { ...validCourseDoc(), name: '' })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'assignments', 'a1'), {
        ...validAssignmentDoc(),
        title: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'resources', 'r1'), {
        ...validResourceDoc(),
        title: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'resources', 'r2'), {
        ...validResourceDoc(),
        url: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'topics', 't1'), {
        ...validTopicDoc(),
        title: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'grades', 'g1'), {
        ...validGradeDoc(),
        label: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'projects', 'p1'), {
        ...validWebDevProjectDoc(),
        name: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'folders', 'f1'), {
        ...validWebDevFolderDoc(),
        name: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'i1'), {
        ...validWebDevItemDoc(),
        title: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat1'), { ...validHobbyCategoryDoc(), name: '' })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat1', 'items', 'h1'), {
        ...validHobbyItemDoc(),
        title: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1'), { ...validPlanDoc(), title: '' })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'days', 'd1'), {
        ...validPlanDayDoc(),
        title: '',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'tasks', 't1'), {
        ...validPlanTaskDoc(),
        title: '',
      })
    );
  });

  it('rejects oversized text, oversized lists, and out-of-range numbers', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();

    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'profile', 'main'), {
        ...validProfileDoc(),
        bio: 'x'.repeat(501),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'profile', 'main'), {
        ...validProfileDoc(),
        name: 'x'.repeat(101),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'profile', 'main'), {
        ...validProfileDoc(),
        interests: Array.from({ length: 21 }, (_, i) => `int-${i}`),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'priorities', 'p1'), {
        ...validPriorityDoc(),
        text: 'x'.repeat(201),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'events', 'e1'), {
        ...validEventDoc(),
        notes: 'x'.repeat(1001),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1'), {
        ...validCourseDoc(),
        notes: 'x'.repeat(50001),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'assignments', 'a1'), {
        ...validAssignmentDoc(),
        title: 'x'.repeat(201),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'resources', 'r1'), {
        ...validResourceDoc(),
        tags: Array.from({ length: 16 }, (_, i) => `tag-${i}`),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'grades', 'g1'), {
        ...validGradeDoc(),
        maxScore: 0,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'grades', 'g2'), {
        ...validGradeDoc(),
        score: -1,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'grades', 'g3'), {
        ...validGradeDoc(),
        weight: 101,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'projects', 'p1'), {
        ...validWebDevProjectDoc(),
        notes: 'x'.repeat(30001),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'i1'), {
        ...validWebDevItemDoc(),
        body: 'x'.repeat(5001),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat1'), {
        ...validHobbyCategoryDoc(),
        description: 'x'.repeat(251),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat1', 'items', 'h1'), {
        ...validHobbyItemDoc(),
        body: 'x'.repeat(5001),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1'), {
        ...validPlanDoc(),
        title: 'x'.repeat(121),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1'), {
        ...validPlanDoc(),
        tags: Array.from({ length: 11 }, (_, i) => `tag-${i}`),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1'), {
        ...validPlanDoc(),
        totalDays: 91,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'days', 'd1'), {
        ...validPlanDayDoc(),
        day: 91,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'tasks', 't1'), {
        ...validPlanTaskDoc(),
        resources: Array.from({ length: 11 }, (_, i) => ({
          label: `R${i}`,
          url: null,
          searchQuery: 'q',
        })),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'tasks', 't1'), {
        ...validPlanTaskDoc(),
        estMinutes: 601,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'plans', 'p1', 'tasks', 't1'), {
        ...validPlanTaskDoc(),
        confidence: 6,
      })
    );
  });

  it('rejects wrong field types', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();

    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'profile', 'main'), {
        ...validProfileDoc(),
        interests: 'Systems',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'profile', 'main'), {
        ...validProfileDoc(),
        links: ['https://github.com/alice'],
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'priorities', 'p1'), {
        ...validPriorityDoc(),
        done: 'false',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'events', 'e1'), {
        ...validEventDoc(),
        allDay: 'true',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'topics', 't1'), {
        ...validTopicDoc(),
        done: 1,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'courses', 'c1', 'grades', 'g1'), {
        ...validGradeDoc(),
        score: '88',
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'webdev', 'main', 'items', 'i1'), {
        ...validWebDevItemDoc(),
        done: 0,
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', USER_A, 'hobbies', 'cat1', 'items', 'h1'), {
        ...validHobbyItemDoc(),
        done: null,
      })
    );
  });
});

describe('5. Existing DSA paths accept exact documents written by current DSA code', () => {
  it('accepts settings/main created & merged by writeSettingsDoc / updateSettings', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();
    const ref = doc(db, 'users', USER_A, 'settings', 'main');

    await assertSucceeds(setDoc(ref, exactDsaDefaultSettingsDoc(), { merge: true }));
    await assertSucceeds(
      setDoc(
        ref,
        {
          dailyGoalType: 'minutes',
          dailyGoal: 90,
          theme: 'light',
          patternNotes: { 'Boyer-Moore Voting': 'Track count and candidate' },
          weeklyPlans: { '2026-12-14': 'Finish Arrays & Binary Search' },
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      )
    );
  });

  it('accepts progress/{problemId} created & updated by writeProgressDoc / setProblemStatus / recordAttempt / reviewRevision', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();
    const ref = doc(db, 'users', USER_A, 'progress', 'arr-1');

    await assertSucceeds(setDoc(ref, exactDsaDefaultProgressDoc(), { merge: true }));
    await assertSucceeds(
      setDoc(
        ref,
        {
          ...exactDsaDefaultProgressDoc(),
          status: 'done',
          doneDate: '2026-12-17',
          actualMin: 18,
          difficultyFelt: 2,
          confidence: 4,
          needsRevision: true,
          attempts: [
            {
              id: 'att-1765944600000-xy12',
              date: '2026-12-17',
              result: 'solved_alone',
              minutes: 18,
              note: 'Clean O(n) pass',
            },
          ],
          revisionsDone: [{ date: '2026-12-17', rating: 'easy', intervalDays: 3 }],
          rescheduledTo: 5,
          bookmarked: true,
          mistakeTags: ['Edge case missed'],
          customTags: ['interview'],
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      )
    );
    await assertSucceeds(deleteDoc(ref));
  });

  it('accepts sessions/{sessionId} written by stopAndSaveTimer', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();
    const ref = doc(db, 'users', USER_A, 'sessions', 'sess-1765944600000-ab12');

    await assertSucceeds(setDoc(ref, exactDsaSessionDoc()));
    const snap = await assertSucceeds(getDoc(ref));
    assert.equal(snap.exists(), true);
    await assertSucceeds(deleteDoc(ref));
  });

  it('accepts customProblems/{problemId} written by addCustomProblem', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();
    const ref = doc(db, 'users', USER_A, 'customProblems', 'custom-1765944600000-cd34');

    await assertSucceeds(setDoc(ref, exactDsaCustomProblemDoc()));
    const snap = await assertSucceeds(getDoc(ref));
    assert.equal(snap.exists(), true);
    await assertSucceeds(deleteDoc(ref));
  });
});

describe('6. Profile saving with cleared optional fields', () => {
  it('allows creating default profile with empty optional fields (name, bio, photoUrl, links, interests)', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();
    const ref = doc(db, 'users', USER_A, 'profile', 'main');

    await assertSucceeds(
      setDoc(
        ref,
        {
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
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
  });

  it('allows updating an existing profile while clearing optional fields (empty bio, name, photoUrl, links)', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();
    const ref = doc(db, 'users', USER_A, 'profile', 'main');

    // First save populated profile
    await assertSucceeds(setDoc(ref, validProfileDoc(), { merge: true }));

    // Clear all optional fields matching ProfileIntroModal / WorkspaceSettingsPage
    await assertSucceeds(
      setDoc(
        ref,
        {
          name: '',
          university: '',
          headline: '',
          bio: '',
          interests: [],
          photoUrl: '',
          links: {
            github: '',
            linkedin: '',
            portfolio: '',
            leetcode: '',
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
  });

  it('allows saving profile/preferences with cleared optional branding strings', async () => {
    const db = testEnv.authenticatedContext(USER_A).firestore();
    const ref = doc(db, 'users', USER_A, 'profile', 'preferences');

    await assertSucceeds(setDoc(ref, validPreferencesDoc(), { merge: true }));
    await assertSucceeds(
      setDoc(
        ref,
        {
          brandLetter: '',
          brandName: '',
          brandTagline: '',
          pageHeading: '',
          pageSubtitle: '',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
  });
});
