import { useMemo, useState } from 'react';
import { Eye, EyeOff, Layers, Search } from 'lucide-react';
import { PATTERN_MAP, PATTERN_META } from '../data/patterns';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { ProblemRow } from '../components/ProblemRow';
import { MarkdownView } from '../../../components/MarkdownView';

export function PatternsPage() {
  const settings = useAppStore((s) => s.settings);
  const progress = useAppStore((s) => s.progress);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const allProblems = useAllProblems();

  const [selectedPattern, setSelectedPattern] = useState(PATTERN_META[0].name);
  const [patternSearch, setPatternSearch] = useState('');
  const [previewNotes, setPreviewNotes] = useState(false);

  const patternStats = useMemo(() => {
    const map: Record<string, { total: number; done: number }> = {};
    for (const p of allProblems) {
      if (!map[p.pattern]) map[p.pattern] = { total: 0, done: 0 };
      map[p.pattern].total += 1;
      if (progress[p.id]?.status === 'done') map[p.pattern].done += 1;
    }
    return map;
  }, [allProblems, progress]);

  const patternList = useMemo(() => {
    const q = patternSearch.trim().toLowerCase();
    const allNames = Array.from(
      new Set([
        ...PATTERN_META.map((m) => m.name),
        ...allProblems.map((p) => p.pattern),
      ])
    );
    return allNames.filter((name) => !q || name.toLowerCase().includes(q));
  }, [patternSearch, allProblems]);

  const meta = PATTERN_MAP[selectedPattern] ?? {
    name: selectedPattern,
    whenToUse: 'Custom pattern notes.',
    typicalComplexity: 'Varies',
    keySignals: '',
    templateIdea: '',
  };

  const linkedProblems = useMemo(
    () => allProblems.filter((p) => p.pattern === selectedPattern),
    [allProblems, selectedPattern]
  );

  const userNote = settings.patternNotes[selectedPattern] || '';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
          <Layers className="w-6 h-6 text-indigo-500" />
          Pattern Cheat Sheet
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Master reusable templates, complexity rules, your own pattern notes, and all linked
          problems together.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Pattern Selector List */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 space-y-2.5 lg:max-h-[78vh] flex flex-col">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={patternSearch}
              onChange={(e) => setPatternSearch(e.target.value)}
              placeholder="Filter patterns..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-1 max-h-60 lg:max-h-none">
            {patternList.map((name) => {
              const st = patternStats[name] || { total: 0, done: 0 };
              const active = name === selectedPattern;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedPattern(name)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate pr-2">{name}</span>
                  <span
                    className={`font-mono text-[11px] shrink-0 ${
                      active ? 'text-indigo-100' : 'text-slate-400'
                    }`}
                  >
                    {st.done}/{st.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pattern Detail */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{meta.name}</h2>
              <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-indigo-500/15 text-indigo-500 dark:text-indigo-300">
                {meta.typicalComplexity}
              </span>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {meta.whenToUse}
            </p>

            {meta.keySignals && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <strong className="text-slate-700 dark:text-slate-200">Signals:</strong>{' '}
                {meta.keySignals}
              </div>
            )}

            {meta.templateIdea && (
              <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-emerald-300 overflow-x-auto">
                {meta.templateIdea}
              </pre>
            )}

            {/* User Editable Pattern Notes */}
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  My Pattern Notes (Markdown, autosaved)
                </label>
                <button
                  type="button"
                  onClick={() => setPreviewNotes((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                >
                  {previewNotes ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {previewNotes ? 'Edit' : 'Preview'}
                </button>
              </div>
              {previewNotes ? (
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <MarkdownView content={userNote} />
                </div>
              ) : (
                <textarea
                  rows={4}
                  value={userNote}
                  onChange={(e) =>
                    updateSettings(
                      {
                        patternNotes: {
                          ...settings.patternNotes,
                          [selectedPattern]: e.target.value,
                        },
                      },
                      true
                    )
                  }
                  placeholder={`Write your own gotchas, templates, or edge cases for ${selectedPattern}...`}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-bold">
              Linked Problems ({linkedProblems.length})
            </h3>
            <div className="space-y-2">
              {linkedProblems.map((p) => (
                <ProblemRow key={p.id} problem={p} progress={progress[p.id]} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
