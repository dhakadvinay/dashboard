import {
  EXAMPLE_PLAN_JSON,
  PLAN_CATEGORIES,
  PLAN_FIELD_DESCRIPTIONS,
  PLAN_LIMITS,
  PROMPT_VERSION,
  TASK_DIFFICULTIES,
  TASK_TYPES,
  type PlanCategory,
} from './schema.ts';

export type PromptMode = 'convert' | 'create' | 'continue';

export interface PromptGeneratorOptions {
  mode: PromptMode;
  category?: PlanCategory;
  targetHoursPerDay?: number;
  numDays?: number | null;
  startDate?: string | null;
  extraInstructions?: string;
  language?: string;
  continueContext?: {
    planTitle: string;
    nextDayNumber: number;
    existingTopics?: string[];
  };
}

export function generateSchemaOnlyText(): string {
  const L = PLAN_LIMITS;
  const D = PLAN_FIELD_DESCRIPTIONS;

  return [
    `STUDYSPACE PLAN SCHEMA (schemaVersion ${L.schemaVersion}, promptVersion ${PROMPT_VERSION})`,
    '',
    'LIMITS:',
    `- Max days per plan: ${L.minDays}-${L.maxDays}`,
    `- Max tasks per day: ${L.minTasksPerDay}-${L.maxTasksPerDay}`,
    `- Max total tasks per plan: ${L.maxTasksPerPlan}`,
    `- Max JSON size: ${Math.round(L.maxInputBytes / (1024 * 1024))} MB`,
    '',
    'ENUMS:',
    `- category: ${PLAN_CATEGORIES.join(' | ')}`,
    `- task.type: ${TASK_TYPES.join(' | ')}`,
    `- task.difficulty: ${TASK_DIFFICULTIES.join(' | ')} | null`,
    '',
    'ROOT PLAN OBJECT:',
    `- schemaVersion: ${D.plan.schemaVersion}`,
    `- title: ${D.plan.title}`,
    `- description: ${D.plan.description}`,
    `- category: ${D.plan.category}`,
    `- startDate: ${D.plan.startDate}`,
    `- tags: ${D.plan.tags}`,
    `- days: ${D.plan.days}`,
    '',
    'DAY OBJECT (inside days[]):',
    `- day: ${D.day.day}`,
    `- title: ${D.day.title}`,
    `- goal: ${D.day.goal}`,
    `- estMinutes: ${D.day.estMinutes}`,
    `- checkpoint: ${D.day.checkpoint}`,
    `- tasks: ${D.day.tasks}`,
    '',
    'TASK OBJECT (inside days[].tasks[]):',
    `- title: ${D.task.title}`,
    `- type: ${D.task.type}`,
    `- topic: ${D.task.topic}`,
    `- estMinutes: ${D.task.estMinutes}`,
    `- difficulty: ${D.task.difficulty}`,
    `- source: ${D.task.source}`,
    `- resources: ${D.task.resources}`,
    `  - label: ${D.resource.label}`,
    `  - url: ${D.resource.url}`,
    `  - searchQuery: ${D.resource.searchQuery}`,
    `- notes: ${D.task.notes}`,
  ].join('\n');
}

export function generatePlanPrompt(options: PromptGeneratorOptions): string {
  const mode = options.mode;
  const targetHours =
    typeof options.targetHoursPerDay === 'number' && options.targetHoursPerDay > 0
      ? options.targetHoursPerDay
      : 4;
  const numDays =
    typeof options.numDays === 'number' && options.numDays >= 1
      ? Math.min(PLAN_LIMITS.maxDays, Math.floor(options.numDays))
      : null;
  const categoryLine = options.category
    ? `Set "category" to "${options.category}".`
    : `Choose the most fitting "category" from: ${PLAN_CATEGORIES.join(', ')}.`;
  const startDateLine = options.startDate
    ? `Set "startDate" to "${options.startDate}".`
    : 'Set "startDate" to null unless the user input specifies an explicit start date.';
  const language = options.language?.trim() || 'English';
  const extra = options.extraInstructions?.trim().slice(0, PLAN_LIMITS.maxExtraInstructionsLength);

  const introLine =
    mode === 'create'
      ? 'You are designing a structured study/project plan and outputting JSON for a tracker app.'
      : mode === 'continue'
      ? `You are continuing an existing plan ("${options.continueContext?.planTitle || 'Existing Plan'}") starting from day ${options.continueContext?.nextDayNumber ?? 1} and outputting JSON for a tracker app.`
      : 'You are converting a plan into JSON for a tracker app.';

  const modeRules: string[] = [];
  if (mode === 'convert') {
    modeRules.push(
      `- Keep my days and order if my plan already has days. Otherwise split into days of about ${targetHours} hours (${Math.round(targetHours * 60)} minutes) each.${
        numDays ? ` Target approximately ${numDays} total days.` : ''
      }`
    );
  } else if (mode === 'create') {
    modeRules.push(
      `- Design a realistic plan for the goal within about ${targetHours} hours/day${
        numDays ? ` over ${numDays} days` : ' across a sensible number of days'
      }.`,
      '- Mix "learn", "practice", "revise", and "test" tasks, and include a test or review day near the end.'
    );
  } else {
    const startDay = options.continueContext?.nextDayNumber ?? 1;
    modeRules.push(
      `- Continue the plan starting with day ${startDay}, ${startDay + 1}, ... using the same schema.`,
      `- Plan about ${targetHours} hours (${Math.round(targetHours * 60)} minutes) per day${
        numDays ? ` for ${numDays} new day(s)` : ''
      }.`,
      options.continueContext?.existingTopics?.length
        ? `- Existing topics already covered: ${options.continueContext.existingTopics.slice(0, 20).join(', ')}. Avoid repeating them unless scheduling targeted revision.`
        : '- Build cleanly onto the existing days without duplicating earlier days.'
    );
  }

  const rules = [
    introLine,
    'Return ONLY one valid JSON object. No markdown fences (no ```), no explanations, no comments, no trailing commas.',
    'The output MUST parse cleanly with JSON.parse.',
    '',
    'PLANNING & CONTENT RULES:',
    ...modeRules,
    '- Break every topic into specific, checkable tasks of 15-90 minutes with action-style titles.',
    `- Write all titles in ${language}.`,
    `- ${categoryLine}`,
    `- ${startDateLine}`,
    "- Make each day's estMinutes equal the exact sum of its tasks' estMinutes.",
    '- NEVER invent URLs. If you are not 100% sure a link exists, set "url" to null and fill "searchQuery". Never make up sources, dates or file names. Use null when information is missing.',
    '- Set "source" ONLY when my text explicitly names a file or lecture.',
    '- Add one short "checkpoint" self-test question per day.',
    ...(extra ? [`- Extra instructions from the user: ${extra}`] : []),
    '',
    generateSchemaOnlyText(),
    '',
    'EXAMPLE JSON (follow this exact structure and types):',
    JSON.stringify(EXAMPLE_PLAN_JSON, null, 2),
    '',
    mode === 'create'
      ? 'USER GOAL:\n[DESCRIBE YOUR GOAL HERE]'
      : mode === 'continue'
      ? 'WHAT TO COVER IN THE NEXT DAYS:\n[DESCRIBE WHAT TO COVER IN THE NEXT DAYS HERE]'
      : 'USER PLAN TO CONVERT:\n[PASTE YOUR PLAN HERE]',
  ];

  return rules.join('\n');
}

export function generateFixWithAiPrompt(rawInput: string, errors: string[]): string {
  const snippetLimit = 8000;
  const trimmed = rawInput.trim();
  const truncated =
    trimmed.length > snippetLimit
      ? `${trimmed.slice(0, snippetLimit)}\n... [TRUNCATED: original input was ${trimmed.length} chars]`
      : trimmed;

  return [
    'The JSON you returned for my StudySpace plan failed validation.',
    'Please fix ALL errors listed below and return ONLY the corrected full JSON object.',
    'No markdown fences, no commentary, no trailing commas. Must parse with JSON.parse.',
    '',
    'VALIDATION ERRORS:',
    ...errors.map((e, i) => `${i + 1}. ${e}`),
    '',
    generateSchemaOnlyText(),
    '',
    'JSON TO FIX:',
    truncated,
  ].join('\n');
}
