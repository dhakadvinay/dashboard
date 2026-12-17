import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  Button,
  ButtonLink,
  Card,
  PageHeader,
  Tag,
} from '../../../components/ui';
import {
  EXAMPLE_PLAN_JSON,
  PLAN_CATEGORIES,
  PLAN_CATEGORY_LABELS,
  PLAN_LIMITS,
  type PlanCategory,
} from '../schema';
import { generateFixWithAiPrompt } from '../prompt';
import { parseAndValidatePlanJson, type ParsePlanResult } from '../parser';
import {
  CopyPromptPanel,
  copyTextWithFallback,
} from '../components/CopyPromptPanel';
import { formatMinutesLabel, resolvePlanResourceUrl } from '../lib/planUtils';
import { usePlansStore } from '../store/usePlansStore';
import { useAppStore } from '../../dsa/store/useAppStore';
import { toDateKey } from '../../dsa/lib/date';

type WizardStep = 1 | 2 | 3;

export function PlanImportPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const createPlanFromImport = usePlansStore((s) => s.createPlanFromImport);
  const addToast = useAppStore((s) => s.addToast);

  const [step, setStep] = useState<WizardStep>(() =>
    searchParams.get('example') === '1' ? 2 : 1
  );
  const [rawJson, setRawJson] = useState<string>(() =>
    searchParams.get('example') === '1' ? JSON.stringify(EXAMPLE_PLAN_JSON, null, 2) : ''
  );
  const [isExampleLoaded, setIsExampleLoaded] = useState<boolean>(
    () => searchParams.get('example') === '1'
  );

  // Step 3 editable metadata
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<PlanCategory>('course');
  const [editStartDate, setEditStartDate] = useState(() => toDateKey());
  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>({ 1: true });
  const [creating, setCreating] = useState(false);
  const [writeProgress, setWriteProgress] = useState(0);
  const [copiedFix, setCopiedFix] = useState(false);

  const parseResult: ParsePlanResult | null = useMemo(() => {
    if (!rawJson.trim()) return null;
    return parseAndValidatePlanJson(rawJson);
  }, [rawJson]);

  const inputBytes = useMemo(() => new TextEncoder().encode(rawJson).length, [rawJson]);

  useEffect(() => {
    if (parseResult?.ok && parseResult.data) {
      setEditTitle(parseResult.data.title);
      setEditCategory(parseResult.data.category);
      setEditStartDate(parseResult.data.startDate || toDateKey());
    }
  }, [parseResult]);

  const fixWithAiPrompt = useMemo(() => {
    if (!parseResult || parseResult.ok || parseResult.errors.length === 0) return '';
    return generateFixWithAiPrompt(rawJson, parseResult.errors);
  }, [rawJson, parseResult]);

  const handlePasteFromClipboard = async () => {
    if (!navigator.clipboard?.readText) {
      addToast('Clipboard read is not available here — paste directly with Ctrl/Cmd+V.', 'info');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        addToast('Clipboard is empty.', 'info');
        return;
      }
      setRawJson(text);
      setIsExampleLoaded(false);
      addToast('Pasted from clipboard', 'success');
    } catch {
      addToast('Browser blocked clipboard read — paste directly in the box below.', 'warning');
    }
  };

  const handleLoadExample = (exampleText: string) => {
    setRawJson(exampleText);
    setIsExampleLoaded(true);
    setStep(2);
    addToast('Example plan loaded into Step 2', 'info');
  };

  const handleCreateTracker = async () => {
    if (!parseResult?.ok || !parseResult.data) return;
    setCreating(true);
    setWriteProgress(5);
    try {
      const created = await createPlanFromImport(parseResult.data, {
        title: editTitle.trim() || parseResult.data.title,
        category: editCategory,
        startDate: editStartDate || null,
        onProgress: setWriteProgress,
      });
      addToast(`Created tracker "${created.title}"`, 'success');
      navigate(`/plans/${created.id}`);
    } catch {
      setCreating(false);
      setWriteProgress(0);
    }
  };

  const previewSummary = useMemo(() => {
    if (!parseResult?.ok || !parseResult.data) return null;
    const days = parseResult.data.days;
    const totalTasks = days.reduce((s, d) => s + d.tasks.length, 0);
    const totalMinutes = days.reduce(
      (s, d) =>
        s +
        (d.estMinutes ??
          d.tasks.reduce((ts, t) => ts + (t.estMinutes ?? 0), 0)),
      0
    );
    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
    const avgHoursPerDay =
      days.length > 0 ? Math.round((totalMinutes / 60 / days.length) * 10) / 10 : 0;
    return {
      daysCount: days.length,
      totalTasks,
      totalHours,
      avgHoursPerDay,
    };
  }, [parseResult]);

  return (
    <div className="space-y-6">
      <PageHeader
        section="Plans / Import"
        title="Import a plan with AI"
        subtitle="Copy the prompt, run it in any AI chat, and paste the JSON back to generate a tracker."
        action={
          <ButtonLink to="/plans" variant="secondary" size="sm">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Plans</span>
          </ButtonLink>
        }
      />

      {/* Stepper */}
      <nav aria-label="Import wizard steps" className="grid grid-cols-3 gap-2 sm:gap-3">
        {(
          [
            { id: 1, title: '1. Get the prompt' },
            { id: 2, title: '2. Paste the JSON' },
            { id: 3, title: '3. Preview & create' },
          ] as const
        ).map((s) => {
          const active = step === s.id;
          const completed = step > s.id;
          const disabled = s.id === 3 && !parseResult?.ok;
          return (
            <button
              key={s.id}
              type="button"
              disabled={disabled}
              onClick={() => setStep(s.id)}
              className={`rounded-2xl border px-3 py-2.5 text-left text-xs sm:text-sm font-semibold transition flex items-center justify-between gap-2 disabled:opacity-45 ${
                active
                  ? 'border-[var(--btn-primary)] bg-[var(--banner-green-bg)] text-[var(--banner-green-text)]'
                  : completed
                  ? 'border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--tag-green-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              <span className="truncate">{s.title}</span>
              {completed && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            </button>
          );
        })}
      </nav>

      {/* STEP 1 */}
      {step === 1 && (
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Step 1 — Get the prompt
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Customize the options below — the prompt updates live.
              </p>
            </div>
            <Button size="sm" onClick={() => setStep(2)}>
              <span>I have the JSON → Step 2</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          <CopyPromptPanel initialMode="convert" onLoadExample={handleLoadExample} />

          <div className="flex justify-end pt-2 border-t border-[var(--border-subtle)]">
            <Button size="md" onClick={() => setStep(2)}>
              <span>Next: Paste the JSON</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Step 2 — Paste the JSON
              </h2>
              {isExampleLoaded && <Tag tone="demo">Example</Tag>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => void handlePasteFromClipboard()}>
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste from clipboard</span>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleLoadExample(JSON.stringify(EXAMPLE_PLAN_JSON, null, 2))}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load example</span>
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <textarea
              rows={12}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setIsExampleLoaded(false);
              }}
              aria-label="Paste plan JSON here"
              placeholder='{ "schemaVersion": 1, "title": "...", "category": "course", "days": [ ... ] }'
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span>
                Code fences (```json), smart quotes, and trailing commas are repaired automatically.
              </span>
              <span
                className={
                  inputBytes > PLAN_LIMITS.maxInputBytes ? 'text-rose-500 font-semibold' : ''
                }
              >
                {rawJson.length.toLocaleString()} chars ·{' '}
                {(inputBytes / 1024).toFixed(1)} KB / 1,024 KB limit
              </span>
            </div>
          </div>

          {/* Auto-fix notices */}
          {parseResult && parseResult.notices.length > 0 && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-1.5 text-xs text-amber-800 dark:text-amber-200">
              <div className="font-bold flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 shrink-0" />
                <span>Auto-fixed issues:</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {parseResult.notices.map((n, idx) => (
                  <li key={idx}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Validation errors + Fix with AI */}
          {parseResult && !parseResult.ok && (
            <div className="space-y-3">
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 space-y-2 text-xs text-rose-700 dark:text-rose-300">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Validation errors ({parseResult.errors.length})</span>
                </div>
                <ul className="list-disc pl-5 space-y-1 font-mono text-[11px]">
                  {parseResult.errors.slice(0, 15).map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                  {parseResult.errors.length > 15 && (
                    <li>...and {parseResult.errors.length - 15} more error(s).</li>
                  )}
                </ul>
              </div>

              {fixWithAiPrompt && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--text-primary)]">
                        Fix with AI
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Copy this prompt and send it back to your AI chat to get corrected JSON.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const ok = await copyTextWithFallback(fixWithAiPrompt);
                        if (ok) {
                          setCopiedFix(true);
                          addToast('Fix prompt copied!', 'success');
                          setTimeout(() => setCopiedFix(false), 2000);
                        } else {
                          addToast('Clipboard blocked — copy from the box below.', 'warning');
                        }
                      }}
                    >
                      {copiedFix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedFix ? 'Copied!' : 'Copy fix prompt'}</span>
                    </Button>
                  </div>
                  <textarea
                    readOnly
                    rows={5}
                    value={fixWithAiPrompt}
                    aria-label="Fix with AI prompt"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 font-mono text-[11px] text-[var(--text-secondary)]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Valid summary notice */}
          {parseResult?.ok && parseResult.data && (
            <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--tag-green-bg)]/70 p-3.5 flex items-center justify-between gap-3 text-xs text-[var(--tag-green-text)]">
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Valid plan JSON! {parseResult.data.days.length} day(s),{' '}
                {parseResult.data.days.reduce((s, d) => s + d.tasks.length, 0)} task(s).
              </span>
              <Button size="sm" onClick={() => setStep(3)}>
                <span>Preview →</span>
              </Button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
            <Button variant="secondary" size="sm" onClick={() => setStep(1)}>
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </Button>
            <Button
              size="md"
              disabled={!parseResult?.ok}
              onClick={() => setStep(3)}
            >
              <span>Preview and create</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3 */}
      {step === 3 && parseResult?.ok && parseResult.data && previewSummary && (
        <div className="space-y-4">
          <Card padding="lg" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  Step 3 — Preview and create
                </h2>
                {isExampleLoaded && <Tag tone="demo">Example</Tag>}
              </div>
              <Tag tone="green">{PLAN_CATEGORY_LABELS[editCategory]}</Tag>
            </div>

            {/* Editable Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs block sm:col-span-1">
                <span className="font-semibold text-[var(--text-secondary)]">Plan title</span>
                <input
                  type="text"
                  maxLength={PLAN_LIMITS.maxTitleLength}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm font-medium text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">Category</span>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as PlanCategory)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm font-medium text-[var(--text-primary)]"
                >
                  {PLAN_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {PLAN_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">Start date</span>
                <input
                  type="date"
                  value={editStartDate}
                  onChange={(e) => setEditStartDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm font-medium text-[var(--text-primary)]"
                />
              </label>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  Days
                </div>
                <div className="text-lg font-bold text-[var(--text-primary)]">
                  {previewSummary.daysCount}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  Tasks
                </div>
                <div className="text-lg font-bold text-[var(--text-primary)]">
                  {previewSummary.totalTasks}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  Total Est. Hours
                </div>
                <div className="text-lg font-bold text-[var(--text-primary)]">
                  {previewSummary.totalHours}h
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  Avg Hours / Day
                </div>
                <div className="text-lg font-bold text-[var(--text-primary)]">
                  {previewSummary.avgHoursPerDay}h
                </div>
              </div>
            </div>

            {/* Non-blocking warnings */}
            {parseResult.warnings.length > 0 && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-1 text-xs text-amber-800 dark:text-amber-200">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Heads-up (non-blocking):</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {parseResult.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Expandable day-by-day outline */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Day-by-day outline
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<number, boolean> = {};
                      for (const d of parseResult.data!.days) next[d.day] = true;
                      setExpandedDays(next);
                    }}
                    className="text-[var(--tag-green-text)] hover:underline font-medium"
                  >
                    Expand all
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedDays({})}
                    className="text-[var(--text-muted)] hover:underline font-medium"
                  >
                    Collapse
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {parseResult.data.days.map((d) => {
                  const open = Boolean(expandedDays[d.day]);
                  const dayMin =
                    d.estMinutes ??
                    d.tasks.reduce((s, t) => s + (t.estMinutes ?? 0), 0);
                  return (
                    <div
                      key={d.day}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/35 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedDays((prev) => ({ ...prev, [d.day]: !prev[d.day] }))
                        }
                        aria-expanded={open}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-subtle)]/70 transition"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {open ? (
                            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          )}
                          <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
                            Day {d.day}: {d.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-xs text-[var(--text-muted)]">
                          <span>{d.tasks.length} tasks</span>
                          {dayMin > 0 && <span>· {formatMinutesLabel(dayMin)}</span>}
                        </div>
                      </button>

                      {open && (
                        <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-[var(--border-subtle)]/70 bg-[var(--bg-card)]">
                          {d.goal && (
                            <p className="text-xs text-[var(--text-secondary)] italic">
                              Goal: {d.goal}
                            </p>
                          )}
                          <ul className="space-y-1.5">
                            {d.tasks.map((t, idx) => (
                              <li
                                key={idx}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)]/70 px-2.5 py-1.5 text-xs"
                              >
                                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                  <Tag tone="neutral">{t.type}</Tag>
                                  <span className="font-medium text-[var(--text-primary)]">
                                    {t.title}
                                  </span>
                                  {t.topic && (
                                    <span className="text-[11px] text-[var(--text-muted)]">
                                      · {t.topic}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {t.estMinutes && (
                                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                                      {t.estMinutes}m
                                    </span>
                                  )}
                                  {t.resources.map((r, rIdx) => {
                                    const link = resolvePlanResourceUrl(r);
                                    if (!link.href) return null;
                                    return (
                                      <a
                                        key={rIdx}
                                        href={link.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] text-[var(--tag-green-text)] hover:underline"
                                      >
                                        {link.isSearchLink ? (
                                          <>
                                            <Search className="w-3 h-3" />
                                            <span className="px-1 py-0.2 rounded bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)] text-[10px]">
                                              search link
                                            </span>
                                          </>
                                        ) : (
                                          <>
                                            <ExternalLink className="w-3 h-3" />
                                            <span>{r.label}</span>
                                          </>
                                        )}
                                      </a>
                                    );
                                  })}
                                </div>
                              </li>
                            ))}
                          </ul>
                          {d.checkpoint && (
                            <div className="text-[11px] text-[var(--tag-lavender-text)] bg-[var(--tag-lavender-bg)]/50 rounded-lg px-2.5 py-1.5">
                              <strong>Checkpoint:</strong> {d.checkpoint}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {creating && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)]">
                  <span>Saving plan in batches...</span>
                  <span>{writeProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--tag-green-text)] transition-all"
                    style={{ width: `${writeProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              <Button
                variant="secondary"
                size="sm"
                disabled={creating}
                onClick={() => setStep(2)}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </Button>
              <Button
                size="md"
                disabled={creating || !editTitle.trim()}
                onClick={() => void handleCreateTracker()}
              >
                {creating ? 'Creating tracker...' : 'Create tracker'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
