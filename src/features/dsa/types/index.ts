export type ProblemStatus = 'todo' | 'inprogress' | 'done' | 'backlog' | 'skipped';

export type AttemptResult = 'solved_alone' | 'needed_hint' | 'saw_solution';

export type CodeLanguage =
  | 'cpp'
  | 'java'
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'go';

export const MISTAKE_TAGS = [
  'Off-by-one',
  'Edge case missed',
  'Wrong data structure',
  'TLE/Complexity',
  'Overflow',
  'Misread problem',
  'Implementation bug',
  "Didn't recognize pattern",
  'Other',
] as const;

export type MistakeTag = (typeof MISTAKE_TAGS)[number];

export interface Problem {
  id: string;
  sprint: 1 | 2;
  day: number;
  order: number;
  title: string;
  topic: string;
  pattern: string;
  estMin: number;
  platform: string;
  url: string;
  urlVerified: boolean;
  premium: boolean;
  striverVideoUrl?: string;
  alternateUrl?: string;
  linkLabel?: string;
  isCustom?: boolean;
}

export interface AttemptRecord {
  id: string;
  date: string; // YYYY-MM-DD or ISO
  result: AttemptResult;
  minutes: number;
  note?: string;
}

export interface RevisionRecord {
  date: string; // YYYY-MM-DD
  rating: 'easy' | 'medium' | 'hard';
  intervalDays: number;
}

export interface HintLadder {
  hint1: string;
  hint2: string;
  hint3: string;
}

export interface ProblemProgress {
  status: ProblemStatus;
  doneDate: string | null; // YYYY-MM-DD
  attempts: AttemptRecord[];
  actualMin: number;
  difficultyFelt: number; // 0 (unset) or 1..5
  confidence: number; // 0 (unset) or 1..5
  needsRevision: boolean;
  approach: string;
  bruteApproach: string;
  betterApproach: string;
  optimalApproach: string;
  learnings: string;
  mistakes: string;
  mistakeTags: MistakeTag[];
  complexity: string;
  timeComplexity: string;
  spaceComplexity: string;
  code: string;
  language: CodeLanguage;
  customUrl: string;
  rescheduledTo: number | null; // plan day number 1..30
  revisionsDone: RevisionRecord[];
  nextRevisionDate: string | null; // YYYY-MM-DD
  revisionIntervalDays: number;
  revisionEase: number;
  bookmarked: boolean;
  customTags: string[];
  hints: HintLadder;
  updatedAt: string; // ISO
}

export interface UserSettings {
  planStartDate: string; // YYYY-MM-DD
  dailyGoalType: 'questions' | 'minutes';
  dailyGoal: number;
  theme: 'dark' | 'light';
  reminderTime: string; // HH:mm
  notificationsEnabled: boolean;
  patternNotes: Record<string, string>;
  weeklyPlans: Record<string, string>; // key: weekStart YYYY-MM-DD
  updatedAt: string;
}

export interface TimerSession {
  id: string;
  problemId: string;
  problemTitle: string;
  start: string; // ISO
  end: string; // ISO
  minutes: number;
  mode: 'stopwatch' | 'pomodoro';
}

export type SyncState = 'synced' | 'syncing' | 'offline';

export interface ActiveTimerState {
  problemId: string;
  problemTitle: string;
  mode: 'stopwatch' | 'pomodoro';
  phase: 'work' | 'break';
  running: boolean;
  startedAt: number | null;
  accumulatedMs: number;
  pomodoroMinutes: number;
  breakMinutes: number;
}

export interface PatternMeta {
  name: string;
  whenToUse: string;
  typicalComplexity: string;
  keySignals: string;
  templateIdea: string;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface ExportBundle {
  version: number;
  exportedAt: string;
  settings: UserSettings;
  progress: Record<string, ProblemProgress>;
  sessions: TimerSession[];
  customProblems: Problem[];
}
