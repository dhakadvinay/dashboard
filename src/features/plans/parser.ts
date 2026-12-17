import type { ZodError } from 'zod';
import {
  PLAN_LIMITS,
  PlanImportSchema,
  type PlanImportData,
} from './schema.ts';

export interface ParsePlanResult {
  ok: boolean;
  data?: PlanImportData;
  errors: string[];
  notices: string[];
  warnings: string[];
  rawRepaired?: string;
}

const PLAN_KNOWN_KEYS = new Set([
  'schemaVersion',
  'title',
  'description',
  'category',
  'startDate',
  'tags',
  'days',
]);

const DAY_KNOWN_KEYS = new Set([
  'day',
  'title',
  'goal',
  'estMinutes',
  'checkpoint',
  'tasks',
]);

const TASK_KNOWN_KEYS = new Set([
  'title',
  'type',
  'topic',
  'estMinutes',
  'difficulty',
  'source',
  'resources',
  'notes',
]);

const RESOURCE_KNOWN_KEYS = new Set(['label', 'url', 'searchQuery']);

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Normalizes smart quotes and extracts the outermost JSON object from text/fences,
 * then strips trailing commas outside of string literals.
 */
export function repairRawJsonText(raw: string): string {
  let text = raw.trim();

  // Strip surrounding markdown code fences if present
  const fenceMatch = text.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fenceMatch && fenceMatch[1] && fenceMatch[1].includes('{')) {
    text = fenceMatch[1].trim();
  }

  // Extract from first '{' to last '}'
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    text = text.slice(firstBrace, lastBrace + 1);
  }

  // Normalize curly/smart quotes outside and inside carefully:
  // Replace curly double quotes with straight double quotes only when not preceded by backslash;
  // replace curly single quotes with straight single quotes.
  text = text
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'");

  // Remove trailing commas before '}' or ']' outside string literals
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === ',') {
      // Look ahead past whitespace for '}' or ']'
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) {
        j += 1;
      }
      if (j < text.length && (text[j] === '}' || text[j] === ']')) {
        // Drop trailing comma
        continue;
      }
    }

    out += ch;
  }

  return out;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function dropUnknownKeys(
  obj: Record<string, unknown>,
  allowed: Set<string>,
  prefix: string,
  dropped: string[]
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (allowed.has(k)) {
      next[k] = v;
    } else {
      dropped.push(`${prefix}${k}`);
    }
  }
  return next;
}

function autoFixParsedObject(rawObj: Record<string, unknown>): {
  fixed: Record<string, unknown>;
  notices: string[];
} {
  const notices: string[] = [];
  const droppedFields: string[] = [];

  const plan = dropUnknownKeys(rawObj, PLAN_KNOWN_KEYS, '', droppedFields);

  if (Array.isArray(plan.days)) {
    const rawDays = plan.days.map((d) =>
      d && typeof d === 'object' && !Array.isArray(d)
        ? dropUnknownKeys(d as Record<string, unknown>, DAY_KNOWN_KEYS, 'days[].', droppedFields)
        : d
    );

    // Check if days are out of order or non-sequential
    const dayNums = rawDays.map((d) =>
      d && typeof d === 'object' && typeof (d as Record<string, unknown>).day === 'number'
        ? ((d as Record<string, unknown>).day as number)
        : null
    );
    const allNumeric = dayNums.every((n): n is number => n !== null);
    const isAlreadySequential =
      allNumeric && dayNums.every((n, idx) => n === idx + 1);

    if (rawDays.length > 0 && !isAlreadySequential) {
      if (allNumeric) {
        rawDays.sort(
          (a, b) =>
            ((a as Record<string, unknown>).day as number) -
            ((b as Record<string, unknown>).day as number)
        );
      }
      rawDays.forEach((d, idx) => {
        if (d && typeof d === 'object') {
          (d as Record<string, unknown>).day = idx + 1;
        }
      });
      notices.push('Renumbered day numbers sequentially (1 to ' + rawDays.length + ').');
    }

    let missingEstDays = 0;
    let mismatchEstDays = 0;
    let unsafeUrlsCleared = 0;

    for (const d of rawDays) {
      if (!d || typeof d !== 'object') continue;
      const dayObj = d as Record<string, unknown>;

      if (Array.isArray(dayObj.tasks)) {
        let taskSum = 0;
        let anyTaskHasEst = false;

        dayObj.tasks = dayObj.tasks.map((t) => {
          if (!t || typeof t !== 'object' || Array.isArray(t)) return t;
          const taskObj = dropUnknownKeys(
            t as Record<string, unknown>,
            TASK_KNOWN_KEYS,
            'tasks[].',
            droppedFields
          );

          if (typeof taskObj.estMinutes === 'number' && Number.isFinite(taskObj.estMinutes)) {
            taskSum += Math.round(taskObj.estMinutes);
            anyTaskHasEst = true;
          }

          if (Array.isArray(taskObj.resources)) {
            taskObj.resources = taskObj.resources.map((r) => {
              if (!r || typeof r !== 'object' || Array.isArray(r)) return r;
              const resObj = dropUnknownKeys(
                r as Record<string, unknown>,
                RESOURCE_KNOWN_KEYS,
                'resources[].',
                droppedFields
              );
              if (typeof resObj.url === 'string' && resObj.url.trim().length > 0) {
                if (!isSafeHttpUrl(resObj.url)) {
                  resObj.url = null;
                  unsafeUrlsCleared += 1;
                }
              }
              return resObj;
            });
          }

          return taskObj;
        });

        if (anyTaskHasEst && taskSum >= 1) {
          const clampedSum = Math.min(PLAN_LIMITS.maxDayEstMinutes, Math.max(1, taskSum));
          if (dayObj.estMinutes === undefined || dayObj.estMinutes === null) {
            dayObj.estMinutes = clampedSum;
            missingEstDays += 1;
          } else if (
            typeof dayObj.estMinutes === 'number' &&
            Math.round(dayObj.estMinutes) !== clampedSum
          ) {
            dayObj.estMinutes = clampedSum;
            mismatchEstDays += 1;
          }
        }
      }
    }

    if (missingEstDays > 0) {
      notices.push(
        `Computed missing estMinutes for ${missingEstDays} day(s) from their tasks.`
      );
    }
    if (mismatchEstDays > 0) {
      notices.push(
        `Recomputed estMinutes for ${mismatchEstDays} day(s) to match the sum of their tasks.`
      );
    }
    if (unsafeUrlsCleared > 0) {
      notices.push(
        `Cleared ${unsafeUrlsCleared} invalid or non-http(s) resource URL(s).`
      );
    }

    plan.days = rawDays;
  }

  if (droppedFields.length > 0) {
    const unique = Array.from(new Set(droppedFields));
    const shown = unique.slice(0, 6).join(', ');
    const extra = unique.length > 6 ? ` (+${unique.length - 6} more)` : '';
    notices.push(`Removed unknown optional field(s): ${shown}${extra}.`);
  }

  return { fixed: plan, notices };
}

function formatZodPath(path: (string | number)[]): string {
  if (path.length === 0) return 'plan';
  let out = '';
  for (const seg of path) {
    if (typeof seg === 'number') {
      out += `[${seg}]`;
    } else {
      out += out ? `.${seg}` : seg;
    }
  }
  return out;
}

export function formatZodErrors(err: ZodError): string[] {
  return err.issues.map((issue) => {
    const pathStr = formatZodPath(issue.path as (string | number)[]);
    const raw = issue as unknown as {
      code?: string;
      options?: unknown[];
      values?: unknown[];
      expected?: unknown;
    };
    if (raw.code === 'invalid_enum_value' && Array.isArray(raw.options)) {
      return `${pathStr} must be one of ${raw.options.join(', ')}`;
    }
    if (raw.code === 'invalid_value' && Array.isArray(raw.values)) {
      if (raw.values.length === 1) {
        return `${pathStr} must equal ${JSON.stringify(raw.values[0])}`;
      }
      return `${pathStr} must be one of ${raw.values.join(', ')}`;
    }
    if (raw.code === 'invalid_literal') {
      return `${pathStr} must equal ${JSON.stringify(raw.expected)}`;
    }
    return `${pathStr}: ${issue.message}`;
  });
}

export function computePlanPreviewWarnings(plan: PlanImportData): string[] {
  const warnings: string[] = [];
  const seenTitles = new Map<string, number>();
  let missingEstCount = 0;
  let searchLinkCount = 0;
  const heavyDays: number[] = [];

  for (const day of plan.days) {
    const computedMin =
      day.estMinutes ??
      day.tasks.reduce((sum, t) => sum + (t.estMinutes ?? 0), 0);
    if (computedMin > 480) {
      heavyDays.push(day.day);
    }
    for (const task of day.tasks) {
      if (task.estMinutes === null || task.estMinutes === undefined) {
        missingEstCount += 1;
      }
      const norm = task.title.trim().toLowerCase();
      seenTitles.set(norm, (seenTitles.get(norm) ?? 0) + 1);
      for (const res of task.resources) {
        if (!res.url && res.searchQuery) {
          searchLinkCount += 1;
        }
      }
    }
  }

  if (heavyDays.length > 0) {
    warnings.push(
      `Day(s) ${heavyDays.join(', ')} exceed 8 hours (480 minutes) of estimated work.`
    );
  }
  if (missingEstCount > 0) {
    warnings.push(
      `${missingEstCount} task(s) have no time estimate (estMinutes).`
    );
  }
  const duplicates = Array.from(seenTitles.entries())
    .filter(([, count]) => count > 1)
    .map(([title]) => title);
  if (duplicates.length > 0) {
    warnings.push(
      `Duplicate task title(s) detected: ${duplicates.slice(0, 3).join(', ')}${
        duplicates.length > 3 ? ` (+${duplicates.length - 3} more)` : ''
      }.`
    );
  }
  if (searchLinkCount > 0) {
    warnings.push(
      `${searchLinkCount} resource(s) use generated Google search links (marked with a "search link" badge).`
    );
  }

  return warnings;
}

export function parseAndValidatePlanJson(rawInput: string): ParsePlanResult {
  if (!rawInput || !rawInput.trim()) {
    return {
      ok: false,
      errors: ['Paste a plan JSON object first.'],
      notices: [],
      warnings: [],
    };
  }

  const bytes = utf8ByteLength(rawInput);
  if (bytes > PLAN_LIMITS.maxInputBytes) {
    return {
      ok: false,
      errors: [
        `Pasted input is ${(bytes / (1024 * 1024)).toFixed(2)} MB, exceeding the 1 MB (${PLAN_LIMITS.maxInputBytes} bytes) limit.`,
      ],
      notices: [],
      warnings: [],
    };
  }

  const repaired = repairRawJsonText(rawInput);
  let parsed: unknown;
  try {
    parsed = JSON.parse(repaired);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return {
      ok: false,
      errors: [`Could not parse JSON: ${msg}`],
      notices: [],
      warnings: [],
      rawRepaired: repaired,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errors: ['Root value must be a JSON object ({ ... }).'],
      notices: [],
      warnings: [],
      rawRepaired: repaired,
    };
  }

  const { fixed, notices } = autoFixParsedObject(parsed as Record<string, unknown>);
  const validation = PlanImportSchema.safeParse(fixed);

  if (!validation.success) {
    return {
      ok: false,
      errors: formatZodErrors(validation.error),
      notices,
      warnings: [],
      rawRepaired: repaired,
    };
  }

  const warnings = computePlanPreviewWarnings(validation.data);

  return {
    ok: true,
    data: validation.data,
    errors: [],
    notices,
    warnings,
    rawRepaired: repaired,
  };
}
