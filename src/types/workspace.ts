export type PriorityTag = 'STUDY' | 'BUILD' | 'LIFE';

export type LandingRoute =
  | '/'
  | '/calendar'
  | '/coursework'
  | '/webdev'
  | '/hobbies'
  | '/dsa';

export interface ProfileLinks {
  github: string;
  linkedin: string;
  portfolio: string;
  leetcode: string;
}

export interface UserProfile {
  name: string;
  university: string;
  headline: string;
  bio: string;
  interests: string[];
  photoUrl: string;
  links: ProfileLinks;
  updatedAt?: string;
}

export interface WorkspacePreferences {
  appearance: 'light' | 'dark' | 'system';
  weekStartsOn: 'monday' | 'sunday';
  defaultLanding: LandingRoute;
  hideSampleContent: boolean;
  brandLetter: string;
  brandName: string;
  brandTagline: string;
  pageHeading: string;
  pageSubtitle: string;
  dashboardEyebrow: string;
  dashboardSubtext: string;
  sidebarCardEyebrow: string;
  sidebarCardTitle: string;
  sidebarCardBody: string;
  updatedAt?: string;
}

export interface PriorityItem {
  id: string;
  text: string;
  area: string;
  note: string;
  tag: PriorityTag;
  done: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type AssignmentStatus = 'todo' | 'inprogress' | 'submitted' | 'graded';
export type ResourceType = 'lecture' | 'pdf' | 'repo' | 'reference' | 'video';

export interface Course {
  id: string;
  name: string;
  code: string;
  semester: string;
  color: string;
  description: string;
  notes: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CourseAssignment {
  id: string;
  courseId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  status: AssignmentStatus;
  notes: string;
  updatedAt?: string;
}

export interface CourseResource {
  id: string;
  courseId: string;
  title: string;
  url: string;
  type: ResourceType;
  tags: string[];
  notes: string;
  updatedAt?: string;
}

export interface CourseTopic {
  id: string;
  courseId: string;
  title: string;
  done: boolean;
  updatedAt?: string;
}

export interface CourseGrade {
  id: string;
  courseId: string;
  label: string;
  score: number;
  maxScore: number;
  weight?: number | null;
  updatedAt?: string;
}

export interface CourseBundleData {
  assignments: CourseAssignment[];
  resources: CourseResource[];
  topics: CourseTopic[];
  grades: CourseGrade[];
}

export type EventType = 'class' | 'assignment' | 'exam' | 'project' | 'personal';

export interface WorkspaceEvent {
  id: string;
  title: string;
  type: EventType;
  start: string; // YYYY-MM-DD or YYYY-MM-DDTHH:mm
  end: string; // YYYY-MM-DD or YYYY-MM-DDTHH:mm
  allDay: boolean;
  courseId?: string | null;
  notes: string;
  source: 'manual';
  createdAt?: string;
  updatedAt?: string;
}

export interface ExternalCalendarEvent {
  id: string;
  calendarId: string;
  calendarName: string;
  title: string;
  start: string; // ISO or YYYY-MM-DD
  end: string;
  allDay: boolean;
  description?: string;
  location?: string;
  htmlLink?: string;
  source: 'google' | 'ical';
}

export interface GoogleCalendarSummary {
  id: string;
  summary: string;
  backgroundColor?: string;
  primary?: boolean;
}

export type WebDevProjectStatus = 'idea' | 'in_progress' | 'exploring' | 'live' | 'paused';
export type WebDevItemKind = 'note' | 'resource' | 'task';

export interface WebDevProject {
  id: string;
  name: string;
  description: string;
  status: WebDevProjectStatus;
  repoUrl: string;
  liveUrl: string;
  techStack: string[];
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WebDevFolder {
  id: string;
  name: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WebDevItem {
  id: string;
  kind: WebDevItemKind;
  title: string;
  body: string;
  url: string;
  done: boolean;
  folderId?: string | null;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type HobbyItemKind = 'note' | 'link' | 'list' | 'goal';

export interface HobbyCategory {
  id: string;
  name: string;
  emoji: string;
  color: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HobbyItem {
  id: string;
  categoryId: string;
  kind: HobbyItemKind;
  title: string;
  body: string;
  url: string;
  done: boolean;
  createdAt?: string;
  updatedAt?: string;
}

import type { PlanBundle, PlanDoc } from '../features/plans/types';

export interface WorkspaceExportV2 {
  version: 2;
  exportedAt: string;
  dsa: {
    settings: unknown;
    progress: unknown;
    sessions: unknown[];
    customProblems: unknown[];
  };
  workspace: {
    profile: UserProfile;
    preferences: WorkspacePreferences;
    priorities: PriorityItem[];
    courses?: Course[];
    courseDetails?: Record<string, CourseBundleData>;
    events?: WorkspaceEvent[];
    webdev?: {
      projects: WebDevProject[];
      folders: WebDevFolder[];
      items: WebDevItem[];
    };
    hobbies?: {
      categories: HobbyCategory[];
      itemsByCategory: Record<string, HobbyItem[]>;
    };
    plans?: PlanDoc[];
    planBundles?: Record<string, PlanBundle>;
  };
}
