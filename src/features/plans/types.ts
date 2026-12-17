import type {
  PlanCategory,
  PlanStatus,
  PlanTaskDifficulty,
  PlanTaskStatus,
  PlanTaskType,
} from './schema';

export type {
  PlanCategory,
  PlanStatus,
  PlanTaskDifficulty,
  PlanTaskStatus,
  PlanTaskType,
};

export interface PlanResource {
  label: string;
  url: string | null;
  searchQuery: string | null;
}

export interface PlanUserLink {
  label: string;
  url: string;
}

export interface PlanRevisionRecord {
  date: string; // YYYY-MM-DD
  rating: 'easy' | 'medium' | 'hard';
  intervalDays: number;
}

export type CheckpointStatus = 'got_it' | 'need_review' | null;

export interface PlanDoc {
  id: string;
  title: string;
  description: string | null;
  category: PlanCategory;
  startDate: string | null; // YYYY-MM-DD
  tags: string[];
  totalTasks: number;
  doneTasks: number;
  totalDays: number;
  status: PlanStatus;
  schemaVersion: 1;
  promptVersion: string;
  dailyMinutesGoal?: number;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
}

export interface PlanDayDoc {
  id: string;
  day: number;
  title: string;
  goal: string | null;
  estMinutes: number | null;
  checkpoint: string | null;
  checkpointStatus: CheckpointStatus;
  rescheduledDate?: string | null;
}

export interface PlanTaskDoc {
  id: string;
  day: number;
  order: number;
  title: string;
  type: PlanTaskType;
  topic: string | null;
  estMinutes: number | null;
  difficulty: PlanTaskDifficulty | null;
  source: string | null;
  resources: PlanResource[];
  planNotes: string | null;
  status: PlanTaskStatus;
  doneDate: string | null;
  actualMin: number;
  confidence: number; // 0 (unset) or 1..5
  needsRevision: boolean;
  learnings: string;
  mistakes: string;
  approach: string;
  userLinks: PlanUserLink[];
  revisionsDone: PlanRevisionRecord[];
  nextRevisionDate: string | null;
  revisionIntervalDays: number;
  revisionEase: number;
  rescheduledTo: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlanBundle {
  days: PlanDayDoc[];
  tasks: PlanTaskDoc[];
}

export interface PlanTimerState {
  planId: string;
  taskId: string;
  taskTitle: string;
  mode: 'stopwatch' | 'pomodoro';
  phase: 'work' | 'break';
  running: boolean;
  startedAt: number | null;
  accumulatedMs: number;
  pomodoroMinutes: number;
  breakMinutes: number;
}
