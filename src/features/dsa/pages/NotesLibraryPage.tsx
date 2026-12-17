import { useMemo, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { hasAnyNotes } from '../lib/progressUtils';
import { MarkdownView } from '../../../components/MarkdownView';

export function NotesLibraryPage() {
  const progress = useAppStore((s) => s.progress);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const allProblems = useAllProblems();

  const [query, setQuery] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allProblems.filter((p) => {
      const prog = progress[p.id];
      if (!hasAnyNotes(prog)) return false;
      if (topicFilter !== 'all' && p.topic !== topicFilter) return false;
      if (!q) return true;
      const hay = [
        p.title,
        p.topic,
        p.pattern,
        prog?.approach,
        prog?.bruteApproach,
        prog?.betterApproach,
        prog?.optimalApproach,
        prog?.learnings,
        prog?.mistakes,
        prog?.code,
        ...(prog?.mistakeTags || []),
        ...(prog?.customTags || []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allProblems, progress, query, topicFilter]);

  const topics = useMemo(
    () => Array.from(new Set(allProblems.map((p) => p.topic))),
    [allProblems]
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
          <FileText className="w-6 h-6 text-indigo-500" />
          Notes Library ({items.length})
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Search across all problems where you recorded approaches, mistakes, learnings, or code.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            data-global-search="true"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search inside all notes, code, mistakes, tags..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
        >
          <option value="all">All Topics</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center text-sm text-slate-400">
          No notes found yet. Click the notes icon on any problem to jot down your approach,
          mistakes, or code!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((p) => {
            const prog = progress[p.id];
            const previewText =
              prog.approach ||
              prog.optimalApproach ||
              prog.learnings ||
              prog.mistakes ||
              'Code / hints saved';
            return (
              <div
                key={p.id}
                onClick={() => openDrawer(p.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') openDrawer(p.id);
                }}
                className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2.5 hover:border-indigo-500/60 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {p.title}
                    </h2>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {p.topic} • {p.pattern}
                      {(prog.timeComplexity || prog.spaceComplexity) &&
                        ` • ${[prog.timeComplexity, prog.spaceComplexity]
                          .filter(Boolean)
                          .join(' / ')}`}
                    </div>
                  </div>
                  <span className="text-[11px] text-indigo-500 font-medium shrink-0">Edit →</span>
                </div>

                <div className="max-h-32 overflow-hidden rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3 border border-slate-200/70 dark:border-slate-800/70">
                  <MarkdownView content={previewText} />
                </div>

                {(prog.mistakeTags.length > 0 || prog.customTags.length > 0) && (
                  <div className="flex flex-wrap gap-1">
                    {prog.mistakeTags.map((m) => (
                      <span
                        key={m}
                        className="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/15 text-rose-500"
                      >
                        {m}
                      </span>
                    ))}
                    {prog.customTags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-full text-[10px] bg-teal-500/15 text-teal-500"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
