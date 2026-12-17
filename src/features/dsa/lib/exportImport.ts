import { ExportBundle, Problem, ProblemProgress, TimerSession, UserSettings } from '../types';
import { createDefaultProgress, createDefaultSettings, hasAnyNotes } from './progressUtils';

export function buildExportBundle(
  settings: UserSettings,
  progress: Record<string, ProblemProgress>,
  sessions: TimerSession[],
  customProblems: Problem[]
): ExportBundle {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    progress,
    sessions,
    customProblems,
  };
}

export function validateImportBundle(raw: unknown): {
  valid: boolean;
  error?: string;
  bundle?: ExportBundle;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Invalid JSON structure: expected an object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.version !== 'number') {
    return { valid: false, error: 'Missing numeric "version" field.' };
  }
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { valid: false, error: 'Missing "settings" object.' };
  }
  if (!obj.progress || typeof obj.progress !== 'object') {
    return { valid: false, error: 'Missing "progress" map.' };
  }
  if (!Array.isArray(obj.sessions)) {
    return { valid: false, error: 'Missing "sessions" array.' };
  }

  const defaults = createDefaultSettings();
  const rawSettings = obj.settings as Partial<UserSettings>;
  const settings: UserSettings = {
    ...defaults,
    ...rawSettings,
    planStartDate:
      typeof rawSettings.planStartDate === 'string'
        ? rawSettings.planStartDate
        : defaults.planStartDate,
    dailyGoal:
      typeof rawSettings.dailyGoal === 'number' && rawSettings.dailyGoal > 0
        ? rawSettings.dailyGoal
        : defaults.dailyGoal,
    dailyGoalType:
      rawSettings.dailyGoalType === 'minutes' ? 'minutes' : 'questions',
    theme: rawSettings.theme === 'light' ? 'light' : 'dark',
    patternNotes:
      rawSettings.patternNotes && typeof rawSettings.patternNotes === 'object'
        ? rawSettings.patternNotes
        : {},
    weeklyPlans:
      rawSettings.weeklyPlans && typeof rawSettings.weeklyPlans === 'object'
        ? rawSettings.weeklyPlans
        : {},
  };

  const progress: Record<string, ProblemProgress> = {};
  const baseProg = createDefaultProgress();
  for (const [id, val] of Object.entries(obj.progress as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const item = val as Partial<ProblemProgress>;
    progress[id] = {
      ...baseProg,
      ...item,
      hints: { ...baseProg.hints, ...(item.hints || {}) },
      attempts: Array.isArray(item.attempts) ? item.attempts : [],
      mistakeTags: Array.isArray(item.mistakeTags) ? item.mistakeTags : [],
      customTags: Array.isArray(item.customTags) ? item.customTags : [],
      revisionsDone: Array.isArray(item.revisionsDone) ? item.revisionsDone : [],
    };
  }

  const sessions: TimerSession[] = obj.sessions.filter(
    (s): s is TimerSession =>
      Boolean(
        s &&
          typeof s === 'object' &&
          typeof (s as TimerSession).id === 'string' &&
          typeof (s as TimerSession).problemId === 'string' &&
          typeof (s as TimerSession).minutes === 'number'
      )
  );

  const customProblems: Problem[] = Array.isArray(obj.customProblems)
    ? obj.customProblems.filter(
        (p): p is Problem =>
          Boolean(
            p &&
              typeof p === 'object' &&
              typeof (p as Problem).id === 'string' &&
              typeof (p as Problem).title === 'string'
          )
      )
    : [];

  return {
    valid: true,
    bundle: {
      version: obj.version,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      settings,
      progress,
      sessions,
      customProblems,
    },
  };
}

export function exportNotesAsMarkdown(
  problems: Problem[],
  progressMap: Record<string, ProblemProgress>
): string {
  const lines: string[] = [
    "# Striver's 180 DSA Prep — Notes Export",
    `Exported on ${new Date().toLocaleString()}`,
    '',
  ];

  const withNotes = problems.filter((p) => hasAnyNotes(progressMap[p.id]));
  if (withNotes.length === 0) {
    lines.push('_No notes recorded yet._');
    return lines.join('\n');
  }

  for (const p of withNotes) {
    const prog = progressMap[p.id];
    if (!prog) continue;
    lines.push(`## ${p.title}`);
    lines.push(
      `- **Topic:** ${p.topic} | **Pattern:** ${p.pattern} | **Status:** ${prog.status} | **Link:** ${
        prog.customUrl || p.url
      }`
    );
    if (prog.timeComplexity || prog.spaceComplexity || prog.complexity) {
      lines.push(
        `- **Complexity:** ${[prog.timeComplexity, prog.spaceComplexity, prog.complexity]
          .filter(Boolean)
          .join(' | ')}`
      );
    }
    if (prog.mistakeTags.length > 0) {
      lines.push(`- **Mistake Tags:** ${prog.mistakeTags.join(', ')}`);
    }
    lines.push('');

    if (prog.approach.trim()) {
      lines.push('### Approach', prog.approach.trim(), '');
    }
    if (prog.bruteApproach.trim()) {
      lines.push('### Brute Force', prog.bruteApproach.trim(), '');
    }
    if (prog.betterApproach.trim()) {
      lines.push('### Better Approach', prog.betterApproach.trim(), '');
    }
    if (prog.optimalApproach.trim()) {
      lines.push('### Optimal Approach', prog.optimalApproach.trim(), '');
    }
    if (prog.learnings.trim()) {
      lines.push('### What I Learned', prog.learnings.trim(), '');
    }
    if (prog.mistakes.trim()) {
      lines.push('### Mistakes', prog.mistakes.trim(), '');
    }
    if (prog.code.trim()) {
      lines.push(`### Code (${prog.language})`, `\`\`\`${prog.language}`, prog.code.trim(), '```', '');
    }
    lines.push('---', '');
  }

  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
