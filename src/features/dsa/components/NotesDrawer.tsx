import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  HelpCircle,
  History,
  Link2,
  Play,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AttemptResult,
  CodeLanguage,
  MISTAKE_TAGS,
  MistakeTag,
  ProblemProgress,
} from '../types';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import {
  createDefaultProgress,
  formatAttemptLabel,
  getProblemUrl,
} from '../lib/progressUtils';
import { CodeHighlighter, MarkdownView } from '../../../components/MarkdownView';
import { computeInitialRevisionSchedule } from '../lib/sm2';
import { toDateKey } from '../lib/date';

type DrawerTab = 'notes' | 'code' | 'hints' | 'meta';

export function NotesDrawer() {
  const problemId = useAppStore((s) => s.activeDrawerProblemId);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const progressMap = useAppStore((s) => s.progress);
  const updateProblemProgress = useAppStore((s) => s.updateProblemProgress);
  const setProblemStatus = useAppStore((s) => s.setProblemStatus);
  const recordAttempt = useAppStore((s) => s.recordAttempt);
  const startTimerForProblem = useAppStore((s) => s.startTimerForProblem);
  const noteSaveStatus = useAppStore((s) => s.noteSaveStatus);
  const allProblems = useAllProblems();

  const [tab, setTab] = useState<DrawerTab>('notes');
  const [previewMd, setPreviewMd] = useState(false);
  const [previewCode, setPreviewCode] = useState(false);
  const [revealedHints, setRevealedHints] = useState<{
    hint1: boolean;
    hint2: boolean;
    hint3: boolean;
  }>({ hint1: false, hint2: false, hint3: false });
  const [editingHints, setEditingHints] = useState(false);

  const [tagInput, setTagInput] = useState('');
  const [attDate, setAttDate] = useState(() => toDateKey());
  const [attResult, setAttResult] = useState<AttemptResult>('solved_alone');
  const [attMin, setAttMin] = useState(20);
  const [attNote, setAttNote] = useState('');

  useEffect(() => {
    setRevealedHints({ hint1: false, hint2: false, hint3: false });
    setEditingHints(false);
    setPreviewMd(false);
    setPreviewCode(false);
    setAttDate(toDateKey());
  }, [problemId]);

  if (!problemId) return null;
  const problem = allProblems.find((p) => p.id === problemId);
  if (!problem) return null;

  const prog: ProblemProgress = progressMap[problem.id] ?? createDefaultProgress();
  const url = getProblemUrl(problem, prog);

  const updateDebounced = (updater: (prev: ProblemProgress) => ProblemProgress) => {
    updateProblemProgress(problem.id, updater, { debounced: true });
  };

  const updateImmediate = (updater: (prev: ProblemProgress) => ProblemProgress) => {
    updateProblemProgress(problem.id, updater, { debounced: false });
  };

  const toggleMistakeTag = (tag: MistakeTag) => {
    updateImmediate((prev) => {
      const exists = prev.mistakeTags.includes(tag);
      return {
        ...prev,
        mistakeTags: exists
          ? prev.mistakeTags.filter((t) => t !== tag)
          : [...prev.mistakeTags, tag],
      };
    });
  };

  const handleAddCustomTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (!cleaned) return;
    updateImmediate((prev) => ({
      ...prev,
      customTags: prev.customTags.includes(cleaned)
        ? prev.customTags
        : [...prev.customTags, cleaned],
    }));
    setTagInput('');
  };

  const handleConfidenceOrRevisionChange = (
    nextConf: number,
    nextNeedsRev: boolean
  ) => {
    updateImmediate((prev) => {
      const doneDate = prev.doneDate || (prev.status === 'done' ? toDateKey() : null);
      const revSchedule =
        prev.status === 'done' && doneDate
          ? computeInitialRevisionSchedule(doneDate, nextConf, nextNeedsRev)
          : {
              nextRevisionDate: prev.nextRevisionDate,
              revisionIntervalDays: prev.revisionIntervalDays,
              revisionEase: prev.revisionEase,
            };

      return {
        ...prev,
        confidence: nextConf,
        needsRevision: nextNeedsRev,
        ...revSchedule,
      };
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Notes for ${problem.title}`}
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px] dsa-themed"
      onClick={() => openDrawer(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl h-full bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {problem.title}
                </h2>
                {noteSaveStatus === 'saving' && (
                  <span className="text-[11px] text-amber-500 font-medium">Saving...</span>
                )}
                {noteSaveStatus === 'saved' && (
                  <span className="text-[11px] text-emerald-500 font-medium inline-flex items-center gap-0.5">
                    <Check className="w-3 h-3" /> Saved
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {problem.topic} • {problem.pattern} • {problem.platform} • Est. {problem.estMin}m
              </p>
            </div>
            <button
              type="button"
              onClick={() => openDrawer(null)}
              aria-label="Close notes drawer"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!problem.urlVerified && !prog.customUrl.trim() && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Default URL is unverified for this judge. You can override it in the Meta & Link
                tab.
              </span>
              <button
                type="button"
                onClick={() => setTab('meta')}
                className="underline font-medium shrink-0"
              >
                Edit URL
              </button>
            </div>
          )}

          {/* Quick action bar */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Problem
            </a>
            {problem.alternateUrl && (
              <a
                href={problem.alternateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Alt Link
              </a>
            )}
            <button
              type="button"
              onClick={() =>
                setProblemStatus(problem.id, prog.status === 'done' ? 'todo' : 'done')
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                prog.status === 'done'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-emerald-500/10'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {prog.status === 'done' ? 'Done' : 'Mark Done'}
            </button>
            <button
              type="button"
              onClick={() =>
                setProblemStatus(problem.id, prog.status === 'backlog' ? 'todo' : 'backlog')
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                prog.status === 'backlog'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-rose-500/10'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {prog.status === 'backlog' ? 'In Backlog' : 'Mark Backlog'}
            </button>
            <button
              type="button"
              onClick={() => startTimerForProblem(problem.id, problem.title)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Play className="w-3.5 h-3.5" />
              Timer
            </button>
          </div>

          {/* Tabs */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'notes', label: 'Notes & Mistakes' },
                  { id: 'code', label: 'Code', icon: Code2 },
                  { id: 'hints', label: 'Hints & Attempts', icon: HelpCircle },
                  { id: 'meta', label: 'Meta & Link', icon: Link2 },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                    tab === t.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'notes' && (
              <button
                type="button"
                onClick={() => setPreviewMd((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                {previewMd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{previewMd ? 'Edit' : 'Preview'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {tab === 'notes' && (
            <>
              {/* Approach summary */}
              <section className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Core Approach / Key Intuition (Markdown)
                </label>
                {previewMd ? (
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                    <MarkdownView content={prog.approach} />
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={prog.approach}
                    onChange={(e) =>
                      updateDebounced((p) => ({ ...p, approach: e.target.value }))
                    }
                    placeholder="Key invariant, why this pattern works, edge cases..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                )}
              </section>

              {/* Brute -> Better -> Optimal */}
              <div className="grid grid-cols-1 gap-3">
                {(
                  [
                    { key: 'bruteApproach', label: 'Brute Force Approach' },
                    { key: 'betterApproach', label: 'Better Approach' },
                    { key: 'optimalApproach', label: 'Optimal Approach' },
                  ] as const
                ).map(({ key, label }) => (
                  <section key={key} className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {label}
                    </label>
                    {previewMd ? (
                      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                        <MarkdownView content={prog[key]} />
                      </div>
                    ) : (
                      <textarea
                        rows={2}
                        value={prog[key]}
                        onChange={(e) =>
                          updateDebounced((p) => ({ ...p, [key]: e.target.value }))
                        }
                        placeholder={`Describe ${label.toLowerCase()}...`}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    )}
                  </section>
                ))}
              </div>

              {/* Complexity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Time Complexity
                  </label>
                  <input
                    value={prog.timeComplexity}
                    onChange={(e) =>
                      updateDebounced((p) => ({ ...p, timeComplexity: e.target.value }))
                    }
                    placeholder="e.g. O(N log N)"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Space Complexity
                  </label>
                  <input
                    value={prog.spaceComplexity}
                    onChange={(e) =>
                      updateDebounced((p) => ({ ...p, spaceComplexity: e.target.value }))
                    }
                    placeholder="e.g. O(1) auxiliary"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* What I learned */}
              <section className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  What I Learned
                </label>
                {previewMd ? (
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                    <MarkdownView content={prog.learnings} />
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={prog.learnings}
                    onChange={(e) =>
                      updateDebounced((p) => ({ ...p, learnings: e.target.value }))
                    }
                    placeholder="Takeaways, reusable tricks, similar problems..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                )}
              </section>

              {/* Mistakes & Tags */}
              <section className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Mistakes & Pitfalls
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {MISTAKE_TAGS.map((tag) => {
                    const active = prog.mistakeTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleMistakeTag(tag)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                          active
                            ? 'bg-rose-500/20 border-rose-500/50 text-rose-600 dark:text-rose-300'
                            : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-rose-400'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                {previewMd ? (
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                    <MarkdownView content={prog.mistakes} />
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={prog.mistakes}
                    onChange={(e) =>
                      updateDebounced((p) => ({ ...p, mistakes: e.target.value }))
                    }
                    placeholder="Where did you get stuck or fail test cases?"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                )}
              </section>
            </>
          )}

          {tab === 'code' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <select
                  value={prog.language}
                  onChange={(e) =>
                    updateImmediate((p) => ({
                      ...p,
                      language: e.target.value as CodeLanguage,
                    }))
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
                >
                  <option value="cpp">C++</option>
                  <option value="java">Java</option>
                  <option value="python">Python</option>
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="go">Go</option>
                </select>
                <button
                  type="button"
                  onClick={() => setPreviewCode((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {previewCode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {previewCode ? 'Edit Code' : 'Syntax Highlight View'}
                </button>
              </div>

              {previewCode ? (
                <CodeHighlighter code={prog.code} language={prog.language} />
              ) : (
                <textarea
                  rows={18}
                  spellCheck={false}
                  value={prog.code}
                  onChange={(e) => updateDebounced((p) => ({ ...p, code: e.target.value }))}
                  placeholder="// Paste or write your clean optimal solution here..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-950 text-slate-100 font-mono text-xs p-3.5 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              )}
            </div>
          )}

          {tab === 'hints' && (
            <div className="space-y-6">
              {/* Hint Ladder */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-indigo-400" />
                      3-Level Hint Ladder
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Self-written hints stay hidden until clicked so you can practice recall.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingHints((v) => !v)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {editingHints ? 'Done Editing' : 'Edit Hints'}
                  </button>
                </div>

                {(
                  [
                    { key: 'hint1', label: 'Hint 1 — Core Idea' },
                    { key: 'hint2', label: 'Hint 2 — Data Structure / Trick' },
                    { key: 'hint3', label: 'Hint 3 — Full Approach Outline' },
                  ] as const
                ).map(({ key, label }) => (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {label}
                      </span>
                      {!editingHints && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedHints((r) => ({ ...r, [key]: !r[key] }))
                          }
                          className="text-xs text-indigo-500 hover:text-indigo-400 font-medium inline-flex items-center gap-1"
                        >
                          {revealedHints[key] ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Hide
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Reveal
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {editingHints ? (
                      <textarea
                        rows={2}
                        value={prog.hints[key]}
                        onChange={(e) =>
                          updateDebounced((p) => ({
                            ...p,
                            hints: { ...p.hints, [key]: e.target.value },
                          }))
                        }
                        placeholder={`Write ${label.toLowerCase()}...`}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      />
                    ) : revealedHints[key] ? (
                      <MarkdownView content={prog.hints[key]} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRevealedHints((r) => ({ ...r, [key]: true }))}
                        className="w-full py-2 text-xs text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg hover:border-indigo-500 transition"
                      >
                        {prog.hints[key].trim()
                          ? 'Hidden for recall — click to reveal'
                          : 'No hint written yet — click "Edit Hints" to add'}
                      </button>
                    )}
                  </div>
                ))}
              </section>

              {/* Attempt Log */}
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-emerald-400" />
                  Attempt Log ({prog.attempts.length})
                </h3>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="date"
                      value={attDate}
                      onChange={(e) => setAttDate(e.target.value)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <select
                      value={attResult}
                      onChange={(e) => setAttResult(e.target.value as AttemptResult)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="solved_alone">Solved alone</option>
                      <option value="needed_hint">Needed hint</option>
                      <option value="saw_solution">Saw solution</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={attMin}
                      onChange={(e) => setAttMin(Math.max(1, Number(e.target.value) || 1))}
                      placeholder="Minutes"
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={attNote}
                      onChange={(e) => setAttNote(e.target.value)}
                      placeholder="Optional note (e.g. missed empty array case)"
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        recordAttempt(problem.id, {
                          date: attDate,
                          result: attResult,
                          minutes: attMin,
                          note: attNote.trim() || undefined,
                        });
                        setAttNote('');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Log
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {prog.attempts.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No attempts recorded yet.</p>
                  ) : (
                    prog.attempts.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        <div>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {formatAttemptLabel(a.result)}
                          </span>
                          <span className="text-slate-400 mx-1.5">•</span>
                          <span className="text-slate-500">{a.date}</span>
                          {a.note && <p className="text-slate-400 mt-0.5">{a.note}</p>}
                        </div>
                        <span className="font-mono text-slate-500">{a.minutes}m</span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {tab === 'meta' && (
            <div className="space-y-5">
              {/* Difficulty & Confidence */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Difficulty Felt (1 = Easy, 5 = Hard)
                  </div>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          updateImmediate((p) => ({
                            ...p,
                            difficultyFelt: p.difficultyFelt === n ? 0 : n,
                          }))
                        }
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          prog.difficultyFelt === n
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Confidence (1 = Shaky, 5 = Solid)
                  </div>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          handleConfidenceOrRevisionChange(
                            prog.confidence === n ? 0 : n,
                            prog.needsRevision
                          )
                        }
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          prog.confidence === n
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Actual Time & Flags */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Actual Minutes
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={prog.actualMin}
                    onChange={(e) =>
                      updateDebounced((p) => ({
                        ...p,
                        actualMin: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleConfidenceOrRevisionChange(prog.confidence, !prog.needsRevision)
                  }
                  className={`rounded-xl border p-3 flex items-center justify-center gap-2 text-xs font-semibold transition ${
                    prog.needsRevision
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Flag className="w-4 h-4" />
                  {prog.needsRevision ? 'Needs Revision: ON' : 'Needs Revision: OFF'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateImmediate((p) => ({ ...p, bookmarked: !p.bookmarked }))
                  }
                  className={`rounded-xl border p-3 flex items-center justify-center gap-2 text-xs font-semibold transition ${
                    prog.bookmarked
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Bookmark className="w-4 h-4" />
                  {prog.bookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>
              </div>

              {prog.nextRevisionDate && (
                <div className="text-xs text-indigo-500 dark:text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 rounded-xl px-3.5 py-2.5">
                  Next scheduled spaced-repetition review: <strong>{prog.nextRevisionDate}</strong>{' '}
                  (interval {prog.revisionIntervalDays}d, ease {prog.revisionEase})
                </div>
              )}

              {/* Custom Tags */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Custom Tags (e.g. Amazon, favourite, tricky)
                </label>
                <div className="flex gap-2">
                  <input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomTag();
                      }
                    }}
                    placeholder="Add tag and press Enter..."
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomTag}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {prog.customTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-teal-500/15 text-teal-600 dark:text-teal-300"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() =>
                          updateImmediate((p) => ({
                            ...p,
                            customTags: p.customTags.filter((t) => t !== tag),
                          }))
                        }
                        aria-label={`Remove tag ${tag}`}
                        className="hover:text-rose-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Custom URL Override */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Custom Problem URL Override
                </label>
                <input
                  type="url"
                  value={prog.customUrl}
                  onChange={(e) =>
                    updateDebounced((p) => ({ ...p, customUrl: e.target.value }))
                  }
                  placeholder={problem.url}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
                <p className="text-[11px] text-slate-400">
                  Default URL: <span className="font-mono break-all">{problem.url}</span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
