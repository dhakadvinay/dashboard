import { ExportBundle, Problem, ProblemProgress, TimerSession, UserSettings } from '../features/dsa/types';
import {
  exportNotesAsMarkdown as exportDsaNotesMarkdown,
  validateImportBundle as validateDsaImportBundle,
} from '../features/dsa/lib/exportImport';
import {
  createDefaultPreferences,
  createDefaultProfile,
} from '../store/useWorkspaceStore';
import {
  Course,
  CourseBundleData,
  HobbyCategory,
  HobbyItem,
  PriorityItem,
  UserProfile,
  WebDevFolder,
  WebDevItem,
  WebDevProject,
  WorkspaceEvent,
  WorkspaceExportV2,
  WorkspacePreferences,
} from '../types/workspace';
import type { PlanBundle, PlanDoc } from '../features/plans/types';
import { exportPlanNotesAsMarkdown } from '../features/plans/lib/planUtils';

export function buildUnifiedExport(params: {
  dsa: {
    settings: UserSettings;
    progress: Record<string, ProblemProgress>;
    sessions: TimerSession[];
    customProblems: Problem[];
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
}): WorkspaceExportV2 {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    dsa: params.dsa,
    workspace: params.workspace,
  };
}

export interface ValidatedUnifiedImport {
  valid: boolean;
  error?: string;
  dsaBundle?: ExportBundle;
  workspaceData?: {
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

export function validateUnifiedImport(raw: unknown): ValidatedUnifiedImport {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Invalid JSON file: expected an object.' };
  }
  const obj = raw as Record<string, unknown>;

  // Support both v1 (DSA-only backup) and v2 (full workspace + DSA backup)
  if (obj.version === 1) {
    const res = validateDsaImportBundle(raw);
    if (!res.valid || !res.bundle) {
      return { valid: false, error: res.error || 'Invalid v1 DSA backup.' };
    }
    return { valid: true, dsaBundle: res.bundle };
  }

  if (obj.version !== 2) {
    return { valid: false, error: 'Unsupported backup version (expected version 1 or 2).' };
  }

  let dsaBundle: ExportBundle | undefined;
  if (obj.dsa && typeof obj.dsa === 'object') {
    const dsaObj = { ...(obj.dsa as Record<string, unknown>), version: 1, exportedAt: obj.exportedAt };
    const dsaRes = validateDsaImportBundle(dsaObj);
    if (!dsaRes.valid || !dsaRes.bundle) {
      return { valid: false, error: dsaRes.error || 'Invalid DSA section inside backup.' };
    }
    dsaBundle = dsaRes.bundle;
  }

  if (!obj.workspace || typeof obj.workspace !== 'object') {
    return { valid: false, error: 'Missing "workspace" section in backup.' };
  }

  const ws = obj.workspace as Record<string, unknown>;
  const defProfile = createDefaultProfile();
  const defPrefs = createDefaultPreferences();

  const rawProfile = (ws.profile && typeof ws.profile === 'object' ? ws.profile : {}) as Partial<UserProfile>;
  const profile: UserProfile = {
    ...defProfile,
    ...rawProfile,
    interests: Array.isArray(rawProfile.interests)
      ? rawProfile.interests.filter((t): t is string => typeof t === 'string')
      : [],
    links: { ...defProfile.links, ...(rawProfile.links || {}) },
  };

  const rawPrefs = (ws.preferences && typeof ws.preferences === 'object' ? ws.preferences : {}) as Partial<WorkspacePreferences>;
  const preferences: WorkspacePreferences = {
    ...defPrefs,
    ...rawPrefs,
    appearance:
      rawPrefs.appearance === 'dark' || rawPrefs.appearance === 'system'
        ? rawPrefs.appearance
        : 'light',
    weekStartsOn: rawPrefs.weekStartsOn === 'sunday' ? 'sunday' : 'monday',
  };

  const priorities: PriorityItem[] = Array.isArray(ws.priorities)
    ? ws.priorities.filter(
        (p): p is PriorityItem =>
          Boolean(
            p &&
              typeof p === 'object' &&
              typeof (p as PriorityItem).id === 'string' &&
              typeof (p as PriorityItem).text === 'string'
          )
      )
    : [];

  const courses: Course[] = Array.isArray(ws.courses)
    ? ws.courses.filter(
        (c): c is Course =>
          Boolean(c && typeof c === 'object' && typeof (c as Course).id === 'string' && typeof (c as Course).name === 'string')
      )
    : [];

  const courseDetails: Record<string, CourseBundleData> =
    ws.courseDetails && typeof ws.courseDetails === 'object'
      ? (ws.courseDetails as Record<string, CourseBundleData>)
      : {};

  const events: WorkspaceEvent[] = Array.isArray(ws.events)
    ? ws.events.filter(
        (e): e is WorkspaceEvent =>
          Boolean(
            e &&
              typeof e === 'object' &&
              typeof (e as WorkspaceEvent).id === 'string' &&
              typeof (e as WorkspaceEvent).title === 'string'
          )
      )
    : [];

  const webdevObj =
    ws.webdev && typeof ws.webdev === 'object' ? (ws.webdev as Record<string, unknown>) : null;
  const webdev = webdevObj
    ? {
        projects: Array.isArray(webdevObj.projects) ? (webdevObj.projects as WebDevProject[]) : [],
        folders: Array.isArray(webdevObj.folders) ? (webdevObj.folders as WebDevFolder[]) : [],
        items: Array.isArray(webdevObj.items) ? (webdevObj.items as WebDevItem[]) : [],
      }
    : undefined;

  const hobbiesObj =
    ws.hobbies && typeof ws.hobbies === 'object' ? (ws.hobbies as Record<string, unknown>) : null;
  const hobbies = hobbiesObj
    ? {
        categories: Array.isArray(hobbiesObj.categories)
          ? (hobbiesObj.categories as HobbyCategory[])
          : [],
        itemsByCategory:
          hobbiesObj.itemsByCategory && typeof hobbiesObj.itemsByCategory === 'object'
            ? (hobbiesObj.itemsByCategory as Record<string, HobbyItem[]>)
            : {},
      }
    : undefined;

  const plans = Array.isArray(ws.plans)
    ? (ws.plans as PlanDoc[]).filter(
        (p) =>
          Boolean(
            p &&
              typeof p === 'object' &&
              typeof p.id === 'string' &&
              typeof p.title === 'string'
          )
      )
    : undefined;

  const planBundles =
    ws.planBundles && typeof ws.planBundles === 'object'
      ? (ws.planBundles as Record<string, PlanBundle>)
      : undefined;

  return {
    valid: true,
    dsaBundle,
    workspaceData: {
      profile,
      preferences,
      priorities,
      courses,
      courseDetails,
      events,
      webdev,
      hobbies,
      plans,
      planBundles,
    },
  };
}

export function exportAllNotesAsMarkdown(params: {
  profile: UserProfile;
  priorities: PriorityItem[];
  courses?: Course[];
  webdevProjects?: WebDevProject[];
  plans?: PlanDoc[];
  planBundles?: Record<string, PlanBundle>;
  problems: Problem[];
  progress: Record<string, ProblemProgress>;
}): string {
  const lines: string[] = [
    `# StudySpace — Notes Export`,
    `Exported on ${new Date().toLocaleString()}`,
    '',
    '## Profile',
    `- **Name:** ${params.profile.name || 'Not set'}`,
    `- **University:** ${params.profile.university || 'IIIT Hyderabad'}`,
    params.profile.bio ? `- **Bio:** ${params.profile.bio}` : '',
    '',
    '## Current Priorities',
  ].filter((l) => l !== '');

  if (params.priorities.length === 0) {
    lines.push('_No priorities recorded yet._');
  } else {
    for (const item of params.priorities) {
      lines.push(
        `- [${item.done ? 'x' : ' '}] **${item.text}** (${item.tag}${
          item.area ? ` · ${item.area}` : ''
        })${item.note ? ` — ${item.note}` : ''}`
      );
    }
  }

  if (params.courses && params.courses.length > 0) {
    lines.push('', '## Coursework Notes');
    for (const c of params.courses) {
      lines.push(`### ${c.code ? `${c.code} — ` : ''}${c.name}`);
      if (c.notes.trim()) {
        lines.push(c.notes.trim(), '');
      } else {
        lines.push('_No course notes yet._', '');
      }
    }
  }

  if (params.webdevProjects && params.webdevProjects.length > 0) {
    lines.push('', '## Web Development Projects');
    for (const p of params.webdevProjects) {
      lines.push(`### ${p.name} (${p.status})`);
      if (p.description) lines.push(p.description);
      if (p.notes.trim()) lines.push('', p.notes.trim());
      lines.push('');
    }
  }

  if (params.plans && params.plans.length > 0) {
    lines.push('', '## Plans');
    for (const pl of params.plans) {
      const b = params.planBundles?.[pl.id];
      lines.push('', exportPlanNotesAsMarkdown(pl, b?.days ?? [], b?.tasks ?? []));
    }
  }

  lines.push('', '---', '', exportDsaNotesMarkdown(params.problems, params.progress));
  return lines.join('\n');
}
