import { z } from 'zod';

export const PROMPT_VERSION = '1.0.0';

export const PLAN_CATEGORIES = [
  'course',
  'interview-prep',
  'skill',
  'project',
  'exam',
  'other',
] as const;

export type PlanCategory = (typeof PLAN_CATEGORIES)[number];

export const PLAN_CATEGORY_LABELS: Record<PlanCategory, string> = {
  course: 'Course',
  'interview-prep': 'Interview Prep',
  skill: 'Skill',
  project: 'Project',
  exam: 'Exam',
  other: 'Other',
};

export const TASK_TYPES = [
  'learn',
  'practice',
  'revise',
  'watch',
  'read',
  'test',
  'project',
  'other',
] as const;

export type PlanTaskType = (typeof TASK_TYPES)[number];

export const TASK_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

export type PlanTaskDifficulty = (typeof TASK_DIFFICULTIES)[number];

export const PLAN_STATUSES = ['active', 'completed', 'archived', 'importing'] as const;

export type PlanStatus = (typeof PLAN_STATUSES)[number];

export const PLAN_TASK_STATUSES = ['todo', 'inprogress', 'done', 'backlog', 'skipped'] as const;

export type PlanTaskStatus = (typeof PLAN_TASK_STATUSES)[number];

export const PLAN_LIMITS = {
  schemaVersion: 1 as const,
  maxTitleLength: 120,
  maxDescriptionLength: 1000,
  maxTagsCount: 10,
  maxTagLength: 30,
  minDays: 1,
  maxDays: 90,
  maxDayTitleLength: 120,
  maxGoalLength: 300,
  minDayEstMinutes: 1,
  maxDayEstMinutes: 1440,
  maxCheckpointLength: 300,
  minTasksPerDay: 1,
  maxTasksPerDay: 60,
  maxTasksPerPlan: 2000,
  maxTaskTitleLength: 200,
  maxTopicLength: 80,
  minTaskEstMinutes: 1,
  maxTaskEstMinutes: 600,
  maxSourceLength: 120,
  maxResourcesPerTask: 10,
  maxResourceLabelLength: 120,
  maxResourceUrlLength: 500,
  maxSearchQueryLength: 200,
  maxNotesLength: 1000,
  maxInputBytes: 1_048_576, // 1 MB
  maxExtraInstructionsLength: 500,
} as const;

export const PLAN_FIELD_DESCRIPTIONS = {
  plan: {
    schemaVersion: `Must be literal integer ${PLAN_LIMITS.schemaVersion}.`,
    title: `Short plan title (1-${PLAN_LIMITS.maxTitleLength} chars).`,
    description: `Optional summary of the plan (up to ${PLAN_LIMITS.maxDescriptionLength} chars, or null).`,
    category: `One of: ${PLAN_CATEGORIES.join(' | ')}.`,
    startDate: 'Optional start date in "YYYY-MM-DD" format, or null.',
    tags: `Array of up to ${PLAN_LIMITS.maxTagsCount} short tags (each 1-${PLAN_LIMITS.maxTagLength} chars).`,
    days: `Non-empty array of ${PLAN_LIMITS.minDays}-${PLAN_LIMITS.maxDays} sequential day objects (max ${PLAN_LIMITS.maxTasksPerPlan} total tasks across the plan).`,
  },
  day: {
    day: 'Sequential positive integer starting at 1 (1, 2, 3, ...).',
    title: `Short day heading (1-${PLAN_LIMITS.maxDayTitleLength} chars).`,
    goal: `Optional 1-sentence goal for the day (up to ${PLAN_LIMITS.maxGoalLength} chars, or null).`,
    estMinutes: `Optional integer (${PLAN_LIMITS.minDayEstMinutes}-${PLAN_LIMITS.maxDayEstMinutes}) equal to the sum of its tasks' estMinutes.`,
    checkpoint: `Optional self-test question for the end of the day (up to ${PLAN_LIMITS.maxCheckpointLength} chars, or null).`,
    tasks: `Array of ${PLAN_LIMITS.minTasksPerDay}-${PLAN_LIMITS.maxTasksPerDay} concrete checkable tasks.`,
  },
  task: {
    title: `Action-style task title (1-${PLAN_LIMITS.maxTaskTitleLength} chars).`,
    type: `One of: ${TASK_TYPES.join(' | ')}.`,
    topic: `Optional topic or module label (up to ${PLAN_LIMITS.maxTopicLength} chars, or null).`,
    estMinutes: `Optional integer (${PLAN_LIMITS.minTaskEstMinutes}-${PLAN_LIMITS.maxTaskEstMinutes}), ideally 15-90 minutes.`,
    difficulty: `Optional difficulty: ${TASK_DIFFICULTIES.join(' | ')}, or null.`,
    source: `Optional file/lecture name ONLY if explicitly mentioned in the user text (up to ${PLAN_LIMITS.maxSourceLength} chars, or null).`,
    resources: `Optional array of up to ${PLAN_LIMITS.maxResourcesPerTask} { label, url, searchQuery } items.`,
    notes: `Optional short study notes or instructions (up to ${PLAN_LIMITS.maxNotesLength} chars, or null).`,
  },
  resource: {
    label: `Short resource label (1-${PLAN_LIMITS.maxResourceLabelLength} chars).`,
    url: `Exact verified http/https URL (up to ${PLAN_LIMITS.maxResourceUrlLength} chars), or null if unsure.`,
    searchQuery: `Google search query string (up to ${PLAN_LIMITS.maxSearchQueryLength} chars) when url is null, or null.`,
  },
} as const;

export function isValidYyyyMmDd(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const ResourceSchema = z.object({
  label: z.string().trim().min(1).max(PLAN_LIMITS.maxResourceLabelLength),
  url: z
    .string()
    .trim()
    .max(PLAN_LIMITS.maxResourceUrlLength)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  searchQuery: z
    .string()
    .trim()
    .max(PLAN_LIMITS.maxSearchQueryLength)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

const TaskSchema = z.object({
  title: z.string().trim().min(1).max(PLAN_LIMITS.maxTaskTitleLength),
  type: z.enum(TASK_TYPES),
  topic: z
    .string()
    .trim()
    .max(PLAN_LIMITS.maxTopicLength)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  estMinutes: z
    .number()
    .int()
    .min(PLAN_LIMITS.minTaskEstMinutes)
    .max(PLAN_LIMITS.maxTaskEstMinutes)
    .nullable()
    .optional()
    .transform((v) => (typeof v === 'number' ? v : null)),
  difficulty: z
    .enum(TASK_DIFFICULTIES)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  source: z
    .string()
    .trim()
    .max(PLAN_LIMITS.maxSourceLength)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  resources: z
    .array(ResourceSchema)
    .max(PLAN_LIMITS.maxResourcesPerTask)
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  notes: z
    .string()
    .trim()
    .max(PLAN_LIMITS.maxNotesLength)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

const DaySchema = z.object({
  day: z.number().int().min(1),
  title: z.string().trim().min(1).max(PLAN_LIMITS.maxDayTitleLength),
  goal: z
    .string()
    .trim()
    .max(PLAN_LIMITS.maxGoalLength)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  estMinutes: z
    .number()
    .int()
    .min(PLAN_LIMITS.minDayEstMinutes)
    .max(PLAN_LIMITS.maxDayEstMinutes)
    .nullable()
    .optional()
    .transform((v) => (typeof v === 'number' ? v : null)),
  checkpoint: z
    .string()
    .trim()
    .max(PLAN_LIMITS.maxCheckpointLength)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  tasks: z
    .array(TaskSchema)
    .min(PLAN_LIMITS.minTasksPerDay)
    .max(PLAN_LIMITS.maxTasksPerDay),
});

export const PlanImportSchema = z
  .object({
    schemaVersion: z.literal(PLAN_LIMITS.schemaVersion),
    title: z.string().trim().min(1).max(PLAN_LIMITS.maxTitleLength),
    description: z
      .string()
      .trim()
      .max(PLAN_LIMITS.maxDescriptionLength)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    category: z.enum(PLAN_CATEGORIES),
    startDate: z
      .string()
      .trim()
      .refine((v) => isValidYyyyMmDd(v), {
        message: 'startDate must be a valid YYYY-MM-DD date or null',
      })
      .nullable()
      .optional()
      .transform((v) => v ?? null),
    tags: z
      .array(z.string().trim().min(1).max(PLAN_LIMITS.maxTagLength))
      .max(PLAN_LIMITS.maxTagsCount)
      .nullable()
      .optional()
      .transform((v) => v ?? []),
    days: z
      .array(DaySchema)
      .min(PLAN_LIMITS.minDays)
      .max(PLAN_LIMITS.maxDays),
  })
  .superRefine((plan, ctx) => {
    let totalTasks = 0;
    for (let i = 0; i < plan.days.length; i += 1) {
      const d = plan.days[i];
      totalTasks += d.tasks.length;
      if (d.day !== i + 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['days', i, 'day'],
          message: `Day number must be sequential (expected ${i + 1}, got ${d.day})`,
        });
      }
    }
    if (totalTasks > PLAN_LIMITS.maxTasksPerPlan) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['days'],
        message: `Plan has ${totalTasks} total tasks, exceeding the maximum of ${PLAN_LIMITS.maxTasksPerPlan}`,
      });
    }
  });

export type PlanResourceInput = z.infer<typeof ResourceSchema>;
export type PlanTaskInput = z.infer<typeof TaskSchema>;
export type PlanDayInput = z.infer<typeof DaySchema>;
export type PlanImportData = z.infer<typeof PlanImportSchema>;

export const EXAMPLE_PLAN_JSON: PlanImportData = {
  schemaVersion: 1,
  title: 'Machine and Data Learning - 7-Day Prep',
  description: 'Foundation for the semester: AI, probability, ML, clustering, RL.',
  category: 'course',
  startDate: null,
  tags: ['MDL', 'ML'],
  days: [
    {
      day: 1,
      title: 'Foundations',
      goal: 'Understand the language and basic mathematical structure of the course.',
      estMinutes: 100,
      tasks: [
        {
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
          notes: null,
        },
        {
          title: 'Propositional logic: truth tables, tautology, satisfiability',
          type: 'practice',
          topic: 'AI and Logic',
          estMinutes: 60,
          difficulty: 'medium',
          source: 'lec2.pdf',
          resources: [],
          notes: 'Solve 10 truth-table questions by hand.',
        },
      ],
      checkpoint: 'Can I explain AI vs ML and fill a truth table without notes?',
    },
    {
      day: 2,
      title: 'Probability',
      goal: 'Solve probability questions without memorised formulas.',
      estMinutes: 90,
      tasks: [
        {
          title: 'Conditional, joint and marginal probability',
          type: 'learn',
          topic: 'Probability',
          estMinutes: 45,
          difficulty: 'medium',
          source: 'MDL_Probability.pdf',
          resources: [],
          notes: null,
        },
        {
          title: 'Independence practice set',
          type: 'practice',
          topic: 'Probability',
          estMinutes: 45,
          difficulty: 'medium',
          source: null,
          resources: [],
          notes: null,
        },
      ],
      checkpoint: 'Can I get a marginal from a joint table and test independence?',
    },
  ],
};

export function buildPlanJsonSchema(): Record<string, unknown> {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'StudySpacePlan',
    description: `StudySpace Plan Schema v${PLAN_LIMITS.schemaVersion} (prompt v${PROMPT_VERSION})`,
    type: 'object',
    additionalProperties: false,
    required: ['schemaVersion', 'title', 'category', 'days'],
    properties: {
      schemaVersion: {
        const: PLAN_LIMITS.schemaVersion,
        description: PLAN_FIELD_DESCRIPTIONS.plan.schemaVersion,
      },
      title: {
        type: 'string',
        minLength: 1,
        maxLength: PLAN_LIMITS.maxTitleLength,
        description: PLAN_FIELD_DESCRIPTIONS.plan.title,
      },
      description: {
        type: ['string', 'null'],
        maxLength: PLAN_LIMITS.maxDescriptionLength,
        description: PLAN_FIELD_DESCRIPTIONS.plan.description,
      },
      category: {
        type: 'string',
        enum: [...PLAN_CATEGORIES],
        description: PLAN_FIELD_DESCRIPTIONS.plan.category,
      },
      startDate: {
        type: ['string', 'null'],
        pattern: '^\\d{4}-\\d{2}-\\d{2}$',
        description: PLAN_FIELD_DESCRIPTIONS.plan.startDate,
      },
      tags: {
        type: 'array',
        maxItems: PLAN_LIMITS.maxTagsCount,
        items: {
          type: 'string',
          minLength: 1,
          maxLength: PLAN_LIMITS.maxTagLength,
        },
        description: PLAN_FIELD_DESCRIPTIONS.plan.tags,
      },
      days: {
        type: 'array',
        minItems: PLAN_LIMITS.minDays,
        maxItems: PLAN_LIMITS.maxDays,
        description: PLAN_FIELD_DESCRIPTIONS.plan.days,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['day', 'title', 'tasks'],
          properties: {
            day: {
              type: 'integer',
              minimum: 1,
              description: PLAN_FIELD_DESCRIPTIONS.day.day,
            },
            title: {
              type: 'string',
              minLength: 1,
              maxLength: PLAN_LIMITS.maxDayTitleLength,
              description: PLAN_FIELD_DESCRIPTIONS.day.title,
            },
            goal: {
              type: ['string', 'null'],
              maxLength: PLAN_LIMITS.maxGoalLength,
              description: PLAN_FIELD_DESCRIPTIONS.day.goal,
            },
            estMinutes: {
              type: ['integer', 'null'],
              minimum: PLAN_LIMITS.minDayEstMinutes,
              maximum: PLAN_LIMITS.maxDayEstMinutes,
              description: PLAN_FIELD_DESCRIPTIONS.day.estMinutes,
            },
            checkpoint: {
              type: ['string', 'null'],
              maxLength: PLAN_LIMITS.maxCheckpointLength,
              description: PLAN_FIELD_DESCRIPTIONS.day.checkpoint,
            },
            tasks: {
              type: 'array',
              minItems: PLAN_LIMITS.minTasksPerDay,
              maxItems: PLAN_LIMITS.maxTasksPerDay,
              description: PLAN_FIELD_DESCRIPTIONS.day.tasks,
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['title', 'type'],
                properties: {
                  title: {
                    type: 'string',
                    minLength: 1,
                    maxLength: PLAN_LIMITS.maxTaskTitleLength,
                    description: PLAN_FIELD_DESCRIPTIONS.task.title,
                  },
                  type: {
                    type: 'string',
                    enum: [...TASK_TYPES],
                    description: PLAN_FIELD_DESCRIPTIONS.task.type,
                  },
                  topic: {
                    type: ['string', 'null'],
                    maxLength: PLAN_LIMITS.maxTopicLength,
                    description: PLAN_FIELD_DESCRIPTIONS.task.topic,
                  },
                  estMinutes: {
                    type: ['integer', 'null'],
                    minimum: PLAN_LIMITS.minTaskEstMinutes,
                    maximum: PLAN_LIMITS.maxTaskEstMinutes,
                    description: PLAN_FIELD_DESCRIPTIONS.task.estMinutes,
                  },
                  difficulty: {
                    type: ['string', 'null'],
                    enum: [...TASK_DIFFICULTIES, null],
                    description: PLAN_FIELD_DESCRIPTIONS.task.difficulty,
                  },
                  source: {
                    type: ['string', 'null'],
                    maxLength: PLAN_LIMITS.maxSourceLength,
                    description: PLAN_FIELD_DESCRIPTIONS.task.source,
                  },
                  resources: {
                    type: 'array',
                    maxItems: PLAN_LIMITS.maxResourcesPerTask,
                    description: PLAN_FIELD_DESCRIPTIONS.task.resources,
                    items: {
                      type: 'object',
                      additionalProperties: false,
                      required: ['label'],
                      properties: {
                        label: {
                          type: 'string',
                          minLength: 1,
                          maxLength: PLAN_LIMITS.maxResourceLabelLength,
                          description: PLAN_FIELD_DESCRIPTIONS.resource.label,
                        },
                        url: {
                          type: ['string', 'null'],
                          maxLength: PLAN_LIMITS.maxResourceUrlLength,
                          description: PLAN_FIELD_DESCRIPTIONS.resource.url,
                        },
                        searchQuery: {
                          type: ['string', 'null'],
                          maxLength: PLAN_LIMITS.maxSearchQueryLength,
                          description: PLAN_FIELD_DESCRIPTIONS.resource.searchQuery,
                        },
                      },
                    },
                  },
                  notes: {
                    type: ['string', 'null'],
                    maxLength: PLAN_LIMITS.maxNotesLength,
                    description: PLAN_FIELD_DESCRIPTIONS.task.notes,
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}
