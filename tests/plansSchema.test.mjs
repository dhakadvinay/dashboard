import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlanJsonSchema,
  EXAMPLE_PLAN_JSON,
  PLAN_CATEGORIES,
  PLAN_LIMITS,
  PROMPT_VERSION,
  TASK_DIFFICULTIES,
  TASK_TYPES,
} from '../src/features/plans/schema.ts';
import {
  generateFixWithAiPrompt,
  generatePlanPrompt,
  generateSchemaOnlyText,
} from '../src/features/plans/prompt.ts';
import { parseAndValidatePlanJson } from '../src/features/plans/parser.ts';

describe('Plans schema & example', () => {
  it('accepts the built-in EXAMPLE_PLAN_JSON cleanly', () => {
    const res = parseAndValidatePlanJson(JSON.stringify(EXAMPLE_PLAN_JSON));
    assert.equal(res.ok, true, `Expected example to pass, got: ${res.errors.join('; ')}`);
    assert.equal(res.errors.length, 0);
    assert.equal(res.data?.title, EXAMPLE_PLAN_JSON.title);
    assert.equal(res.data?.days.length, 2);
    // Example has 1 resource with url: null and searchQuery set
    assert.ok(res.warnings.some((w) => w.includes('search link')));
  });

  it('builds JSON Schema containing all enums and limits from constants', () => {
    const jsSchema = buildPlanJsonSchema();
    const json = JSON.stringify(jsSchema);
    for (const c of PLAN_CATEGORIES) assert.ok(json.includes(c), `Missing category ${c}`);
    for (const t of TASK_TYPES) assert.ok(json.includes(t), `Missing task type ${t}`);
    for (const d of TASK_DIFFICULTIES) assert.ok(json.includes(d), `Missing difficulty ${d}`);
    assert.ok(json.includes(String(PLAN_LIMITS.maxDays)));
    assert.ok(json.includes(String(PLAN_LIMITS.maxTasksPerDay)));
  });
});

describe('JSON repair & parser edge cases', () => {
  it('repairs markdown code fences, prose wrapper, smart quotes, and trailing commas', () => {
    const wrapped = [
      'Sure! Here is your plan:',
      '```json',
      '{',
      '  “schemaVersion”: 1,',
      '  “title”: “Smart Quotes & Trailing Commas”,',
      '  “category”: “skill”,',
      '  “tags”: [“react”,],',
      '  “days”: [',
      '    {',
      '      “day”: 1,',
      '      “title”: “Day One”,',
      '      “estMinutes”: 30,',
      '      “tasks”: [',
      '        { “title”: “Read docs, step 1”, “type”: “read”, “estMinutes”: 30, },',
      '      ],',
      '    },',
      '  ],',
      '}',
      '```',
      'Hope that helps!',
    ].join('\n');

    const res = parseAndValidatePlanJson(wrapped);
    assert.equal(res.ok, true, res.errors.join('; '));
    assert.equal(res.data?.title, 'Smart Quotes & Trailing Commas');
    assert.equal(res.data?.days[0].tasks[0].title, 'Read docs, step 1');
  });

  it('rejects broken JSON cleanly without throwing', () => {
    const res = parseAndValidatePlanJson('{ "schemaVersion": 1, "title": ');
    assert.equal(res.ok, false);
    assert.ok(res.errors[0].startsWith('Could not parse JSON:'));
  });

  it('rejects input exceeding 1 MB', () => {
    const huge = 'x'.repeat(PLAN_LIMITS.maxInputBytes + 50);
    const res = parseAndValidatePlanJson(huge);
    assert.equal(res.ok, false);
    assert.ok(res.errors[0].includes('1 MB'));
  });

  it('reports readable path for wrong enum values', () => {
    const bad = structuredClone(EXAMPLE_PLAN_JSON);
    // @ts-ignore test invalid enum
    bad.days[1].tasks[0].type = 'coding';
    const res = parseAndValidatePlanJson(JSON.stringify(bad));
    assert.equal(res.ok, false);
    assert.ok(
      res.errors.some((e) => e.includes('days[1].tasks[0].type must be one of')),
      `Unexpected errors: ${res.errors.join(' | ')}`
    );
  });

  it('rejects missing required fields, too many days, and over-limit sizes', () => {
    const missingTitle = { schemaVersion: 1, category: 'course', days: [] };
    const r1 = parseAndValidatePlanJson(JSON.stringify(missingTitle));
    assert.equal(r1.ok, false);
    assert.ok(r1.errors.some((e) => e.startsWith('title:')));
    assert.ok(r1.errors.some((e) => e.startsWith('days:')));

    const tooManyDays = {
      schemaVersion: 1,
      title: 'Huge',
      category: 'course',
      days: Array.from({ length: PLAN_LIMITS.maxDays + 1 }, (_, i) => ({
        day: i + 1,
        title: `Day ${i + 1}`,
        tasks: [{ title: 'Task', type: 'learn', estMinutes: 30 }],
      })),
    };
    const r2 = parseAndValidatePlanJson(JSON.stringify(tooManyDays));
    assert.equal(r2.ok, false);
    assert.ok(r2.errors.some((e) => e.startsWith('days:')));

    const overLimitNotes = structuredClone(EXAMPLE_PLAN_JSON);
    overLimitNotes.days[0].tasks[0].notes = 'n'.repeat(PLAN_LIMITS.maxNotesLength + 1);
    const r3 = parseAndValidatePlanJson(JSON.stringify(overLimitNotes));
    assert.equal(r3.ok, false);
    assert.ok(r3.errors.some((e) => e.startsWith('days[0].tasks[0].notes:')));
  });

  it('rejects plans exceeding 2000 total tasks', () => {
    // 40 days * 51 tasks = 2040 > 2000
    const tooManyTasks = {
      schemaVersion: 1,
      title: 'Over 2000 tasks',
      category: 'exam',
      days: Array.from({ length: 40 }, (_, d) => ({
        day: d + 1,
        title: `Day ${d + 1}`,
        tasks: Array.from({ length: 51 }, (__, t) => ({
          title: `Task ${t + 1}`,
          type: 'practice',
          estMinutes: 10,
        })),
      })),
    };
    const res = parseAndValidatePlanJson(JSON.stringify(tooManyTasks));
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('2000')));
  });
});

describe('Auto-fix & preview warnings', () => {
  it('auto-fixes missing estMinutes, mismatched estMinutes, out-of-order days, unknown fields, and unsafe URLs', () => {
    const messy = {
      schemaVersion: 1,
      title: 'Messy AI Output',
      category: 'course',
      extraPlanField: 'should drop',
      days: [
        {
          day: 5,
          title: 'Second originally',
          estMinutes: 999, // mismatch: task is 45
          extraDayField: true,
          tasks: [
            {
              title: 'Task B',
              type: 'learn',
              estMinutes: 45,
              bogusTaskField: 123,
              resources: [
                {
                  label: 'Bad JS URL',
                  url: 'javascript:alert(1)',
                  searchQuery: 'safe fallback search',
                  unknownResProp: 'x',
                },
              ],
            },
          ],
        },
        {
          day: 2,
          title: 'First originally',
          // missing estMinutes, tasks sum to 75
          tasks: [
            { title: 'Task A1', type: 'read', estMinutes: 30 },
            { title: 'Task A2', type: 'practice', estMinutes: 45 },
          ],
        },
      ],
    };

    const res = parseAndValidatePlanJson(JSON.stringify(messy));
    assert.equal(res.ok, true, res.errors.join('; '));
    assert.equal(res.data?.days[0].day, 1);
    assert.equal(res.data?.days[0].title, 'First originally');
    assert.equal(res.data?.days[0].estMinutes, 75);
    assert.equal(res.data?.days[1].day, 2);
    assert.equal(res.data?.days[1].estMinutes, 45);
    assert.equal(res.data?.days[1].tasks[0].resources[0].url, null);

    assert.ok(res.notices.some((n) => n.includes('Renumbered day numbers')));
    assert.ok(res.notices.some((n) => n.includes('missing estMinutes')));
    assert.ok(res.notices.some((n) => n.includes('Recomputed estMinutes')));
    assert.ok(res.notices.some((n) => n.includes('unknown optional field')));
    assert.ok(res.notices.some((n) => n.includes('non-http(s) resource URL')));
  });

  it('produces warnings for heavy days (>8h), missing task estimates, duplicates, and search links', () => {
    const heavy = {
      schemaVersion: 1,
      title: 'Heavy Plan',
      category: 'exam',
      days: [
        {
          day: 1,
          title: 'Marathon',
          estMinutes: 540,
          tasks: [
            { title: 'Repeat me', type: 'learn', estMinutes: 540 },
            {
              title: 'Repeat me',
              type: 'practice',
              resources: [{ label: 'Search', url: null, searchQuery: 'topic guide' }],
            },
          ],
        },
      ],
    };
    const res = parseAndValidatePlanJson(JSON.stringify(heavy));
    assert.equal(res.ok, true, res.errors.join('; '));
    assert.ok(res.warnings.some((w) => w.includes('8 hours')));
    assert.ok(res.warnings.some((w) => w.includes('no time estimate')));
    assert.ok(res.warnings.some((w) => w.includes('Duplicate task title')));
    assert.ok(res.warnings.some((w) => w.includes('search link')));
  });
});

describe('Prompt generation', () => {
  it('includes PROMPT_VERSION, every enum value, and every limit from constants', () => {
    const schemaText = generateSchemaOnlyText();
    assert.ok(schemaText.includes(PROMPT_VERSION));

    for (const c of PLAN_CATEGORIES) assert.ok(schemaText.includes(c), `Missing category ${c}`);
    for (const t of TASK_TYPES) assert.ok(schemaText.includes(t), `Missing task type ${t}`);
    for (const d of TASK_DIFFICULTIES) assert.ok(schemaText.includes(d), `Missing difficulty ${d}`);

    const limitsToCheck = [
      PLAN_LIMITS.maxTitleLength,
      PLAN_LIMITS.maxDescriptionLength,
      PLAN_LIMITS.maxTagsCount,
      PLAN_LIMITS.maxTagLength,
      PLAN_LIMITS.maxDays,
      PLAN_LIMITS.maxDayTitleLength,
      PLAN_LIMITS.maxGoalLength,
      PLAN_LIMITS.maxDayEstMinutes,
      PLAN_LIMITS.maxCheckpointLength,
      PLAN_LIMITS.maxTasksPerDay,
      PLAN_LIMITS.maxTasksPerPlan,
      PLAN_LIMITS.maxTaskTitleLength,
      PLAN_LIMITS.maxTopicLength,
      PLAN_LIMITS.maxTaskEstMinutes,
      PLAN_LIMITS.maxSourceLength,
      PLAN_LIMITS.maxResourcesPerTask,
      PLAN_LIMITS.maxResourceLabelLength,
      PLAN_LIMITS.maxResourceUrlLength,
      PLAN_LIMITS.maxSearchQueryLength,
      PLAN_LIMITS.maxNotesLength,
    ];
    for (const lim of limitsToCheck) {
      assert.ok(schemaText.includes(String(lim)), `Missing limit ${lim}`);
    }
  });

  it('generates convert, create, continue, and fix-with-AI prompts cleanly', () => {
    const pConvert = generatePlanPrompt({
      mode: 'convert',
      category: 'course',
      targetHoursPerDay: 3,
      extraInstructions: 'Focus on numerical problems',
      language: 'English',
    });
    assert.ok(pConvert.includes('[PASTE YOUR PLAN HERE]'));
    assert.ok(pConvert.includes('Focus on numerical problems'));
    assert.ok(pConvert.includes(EXAMPLE_PLAN_JSON.title));

    const pCreate = generatePlanPrompt({
      mode: 'create',
      category: 'skill',
      targetHoursPerDay: 2,
      numDays: 21,
    });
    assert.ok(pCreate.includes('[DESCRIBE YOUR GOAL HERE]'));
    assert.ok(pCreate.includes('21 days'));

    const pContinue = generatePlanPrompt({
      mode: 'continue',
      continueContext: {
        planTitle: 'MDL Prep',
        nextDayNumber: 8,
        existingTopics: ['Probability', 'Clustering'],
      },
    });
    assert.ok(pContinue.includes('starting from day 8'));
    assert.ok(pContinue.includes('Probability, Clustering'));

    const pFix = generateFixWithAiPrompt('{ broken: true }', ['days: Required']);
    assert.ok(pFix.includes('1. days: Required'));
    assert.ok(pFix.includes('{ broken: true }'));
  });
});
