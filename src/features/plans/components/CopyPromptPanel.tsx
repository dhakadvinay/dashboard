import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Info,
  Sparkles,
} from 'lucide-react';
import { Button, Tag } from '../../../components/ui';
import {
  buildPlanJsonSchema,
  EXAMPLE_PLAN_JSON,
  PLAN_CATEGORIES,
  PLAN_CATEGORY_LABELS,
  PLAN_LIMITS,
  PROMPT_VERSION,
  type PlanCategory,
} from '../schema';
import {
  generatePlanPrompt,
  generateSchemaOnlyText,
  type PromptMode,
} from '../prompt';
import { downloadTextFile } from '../../dsa/lib/exportImport';
import { useAppStore } from '../../dsa/store/useAppStore';

interface CopyPromptPanelProps {
  initialMode?: PromptMode;
  allowModeSwitch?: boolean;
  continueContext?: {
    planTitle: string;
    nextDayNumber: number;
    existingTopics?: string[];
  };
  onLoadExample?: (exampleJsonText: string) => void;
}

const LANGUAGES = ['English', 'Hindi', 'Spanish', 'French', 'German', 'Japanese'] as const;

export async function copyTextWithFallback(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea execCommand fallback
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function CopyPromptPanel({
  initialMode = 'convert',
  allowModeSwitch = true,
  continueContext,
  onLoadExample,
}: CopyPromptPanelProps) {
  const addToast = useAppStore((s) => s.addToast);
  const previewRef = useRef<HTMLTextAreaElement>(null);

  const [mode, setMode] = useState<PromptMode>(initialMode);
  const [category, setCategory] = useState<PlanCategory>('course');
  const [targetHoursPerDay, setTargetHoursPerDay] = useState<number>(4);
  const [numDaysInput, setNumDaysInput] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [extraInstructions, setExtraInstructions] = useState<string>('');
  const [language, setLanguage] = useState<string>('English');

  const [copiedState, setCopiedState] = useState<'idle' | 'prompt' | 'schema'>('idle');
  const [copyBlocked, setCopyBlocked] = useState(false);

  const parsedNumDays = useMemo(() => {
    const n = Number(numDaysInput);
    if (!numDaysInput.trim() || !Number.isFinite(n) || n < 1) return null;
    return Math.min(PLAN_LIMITS.maxDays, Math.floor(n));
  }, [numDaysInput]);

  const promptText = useMemo(
    () =>
      generatePlanPrompt({
        mode,
        category,
        targetHoursPerDay,
        numDays: parsedNumDays,
        startDate: startDate || null,
        extraInstructions,
        language,
        continueContext,
      }),
    [
      mode,
      category,
      targetHoursPerDay,
      parsedNumDays,
      startDate,
      extraInstructions,
      language,
      continueContext,
    ]
  );

  const handleCopyPrompt = async () => {
    const ok = await copyTextWithFallback(promptText);
    if (ok) {
      setCopyBlocked(false);
      setCopiedState('prompt');
      addToast('Copied!', 'success');
      setTimeout(() => setCopiedState((prev) => (prev === 'prompt' ? 'idle' : prev)), 2200);
    } else {
      setCopyBlocked(true);
      previewRef.current?.focus();
      previewRef.current?.select();
      addToast('Clipboard blocked — press Ctrl/Cmd+C in the highlighted box.', 'warning');
    }
  };

  const handleCopySchemaOnly = async () => {
    const ok = await copyTextWithFallback(generateSchemaOnlyText());
    if (ok) {
      setCopyBlocked(false);
      setCopiedState('schema');
      addToast('Schema copied!', 'success');
      setTimeout(() => setCopiedState((prev) => (prev === 'schema' ? 'idle' : prev)), 2200);
    } else {
      setCopyBlocked(true);
      addToast('Clipboard blocked — download schema (.json) instead.', 'warning');
    }
  };

  const handleDownloadSchema = () => {
    downloadTextFile(
      'studyspace-plan-schema-v1.json',
      JSON.stringify(buildPlanJsonSchema(), null, 2),
      'application/json'
    );
    addToast('Downloaded JSON Schema', 'success');
  };

  const handleDownloadExample = () => {
    downloadTextFile(
      'studyspace-example-plan.json',
      JSON.stringify(EXAMPLE_PLAN_JSON, null, 2),
      'application/json'
    );
    addToast('Downloaded example plan JSON', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Live aria-live announcement for screen readers */}
      <div aria-live="polite" className="sr-only">
        {copiedState === 'prompt'
          ? 'Prompt and schema copied to clipboard.'
          : copiedState === 'schema'
          ? 'Schema copied to clipboard.'
          : ''}
      </div>

      {/* How to use strip */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--tag-green-text)]">
            <Info className="w-4 h-4 shrink-0" />
            <span>How to use</span>
          </div>
          <Tag tone="neutral">PROMPT v{PROMPT_VERSION}</Tag>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs text-[var(--text-secondary)]">
          <li className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3 py-2">
            <strong className="text-[var(--text-primary)]">1. Copy the prompt</strong> — tweak
            options below if needed.
          </li>
          <li className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3 py-2">
            <strong className="text-[var(--text-primary)]">2. Paste in any AI chat</strong> —
            ChatGPT, Claude, or Gemini, then add your plan or goal.
          </li>
          <li className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3 py-2">
            <strong className="text-[var(--text-primary)]">3. Paste the JSON back</strong> —
            into Step 2 to validate and preview.
          </li>
        </ol>
        <p className="text-[11px] text-[var(--text-muted)]">
          Tip: If the AI stops halfway, reply &quot;continue&quot; and join the parts, or ask for the
          remaining days as a second JSON and use <strong>Add more days with AI</strong> inside
          the plan.
        </p>
      </div>

      {/* Options panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-4">
        {allowModeSwitch && (
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text-secondary)] block">Mode</span>
            <div
              role="group"
              aria-label="Prompt generation mode"
              className="inline-flex flex-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 gap-1"
            >
              <button
                type="button"
                onClick={() => setMode('convert')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'convert'
                    ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Convert my existing plan
              </button>
              <button
                type="button"
                onClick={() => setMode('create')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'create'
                    ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Create a plan from a goal
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <label className="space-y-1 text-xs block">
            <span className="font-semibold text-[var(--text-secondary)]">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PlanCategory)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
            >
              {PLAN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {PLAN_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs block">
            <span className="font-semibold text-[var(--text-secondary)]">
              Target hours / day
            </span>
            <input
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={targetHoursPerDay}
              onChange={(e) =>
                setTargetHoursPerDay(Math.max(0.5, Math.min(16, Number(e.target.value) || 4)))
              }
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs block">
            <span className="font-semibold text-[var(--text-secondary)]">
              Number of days (opt.)
            </span>
            <input
              type="number"
              min={1}
              max={PLAN_LIMITS.maxDays}
              value={numDaysInput}
              onChange={(e) => setNumDaysInput(e.target.value)}
              placeholder="Auto"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs block">
            <span className="font-semibold text-[var(--text-secondary)]">Start date (opt.)</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs block">
            <span className="font-semibold text-[var(--text-secondary)]">Title language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="space-y-1 text-xs block">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--text-secondary)]">
              Extra instructions (optional)
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              {extraInstructions.length}/{PLAN_LIMITS.maxExtraInstructionsLength}
            </span>
          </div>
          <input
            type="text"
            maxLength={PLAN_LIMITS.maxExtraInstructionsLength}
            value={extraInstructions}
            onChange={(e) => setExtraInstructions(e.target.value)}
            placeholder='e.g. "focus on numerical problems" or "I know Python already"'
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
          />
        </label>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="md" onClick={() => void handleCopyPrompt()}>
          {copiedState === 'prompt' ? (
            <>
              <Check className="w-4 h-4" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>Copy prompt</span>
            </>
          )}
        </Button>

        <Button variant="secondary" size="sm" onClick={() => void handleCopySchemaOnly()}>
          {copiedState === 'schema' ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Schema copied!</span>
            </>
          ) : (
            <>
              <FileCode2 className="w-3.5 h-3.5" />
              <span>Copy schema only</span>
            </>
          )}
        </Button>

        <Button variant="secondary" size="sm" onClick={handleDownloadSchema}>
          <Download className="w-3.5 h-3.5" />
          <span>Download schema (.json)</span>
        </Button>

        <Button variant="secondary" size="sm" onClick={handleDownloadExample}>
          <Download className="w-3.5 h-3.5" />
          <span>Download example (.json)</span>
        </Button>

        {onLoadExample && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onLoadExample(JSON.stringify(EXAMPLE_PLAN_JSON, null, 2))}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Load example into Step 2</span>
          </Button>
        )}
      </div>

      {copyBlocked && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          <span>
            Automatic clipboard access was blocked. Use Select All below and press Ctrl/Cmd + C.
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              previewRef.current?.focus();
              previewRef.current?.select();
            }}
          >
            Select all
          </Button>
        </div>
      )}

      {/* Prompt Preview */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--text-secondary)]">
            Live generated prompt preview
          </span>
          <button
            type="button"
            onClick={() => {
              previewRef.current?.focus();
              previewRef.current?.select();
            }}
            className="text-[11px] font-semibold text-[var(--tag-green-text)] hover:underline"
          >
            Select all
          </button>
        </div>
        <textarea
          ref={previewRef}
          readOnly
          aria-label="Generated AI prompt and schema preview"
          rows={12}
          value={promptText}
          className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] focus:outline-none"
        />
      </div>
    </div>
  );
}
