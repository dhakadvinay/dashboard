import { useMemo, useState } from 'react';
import { Check, Eye, RotateCcw, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { hasAnyNotes } from '../lib/progressUtils';
import { MarkdownView } from '../../../components/MarkdownView';

export function FlashcardsPage() {
  const progress = useAppStore((s) => s.progress);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const allProblems = useAllProblems();

  const [topicFilter, setTopicFilter] = useState('all');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownIds, setKnownIds] = useState<string[]>([]);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [retryOnlyMissed, setRetryOnlyMissed] = useState(false);

  const allNoteCards = useMemo(() => {
    return allProblems.filter((p) => {
      const prog = progress[p.id];
      if (!hasAnyNotes(prog)) return false;
      if (topicFilter !== 'all' && p.topic !== topicFilter) return false;
      return true;
    });
  }, [allProblems, progress, topicFilter]);

  const deck = useMemo(() => {
    if (retryOnlyMissed && missedIds.length > 0) {
      const set = new Set(missedIds);
      return allNoteCards.filter((p) => set.has(p.id));
    }
    return allNoteCards;
  }, [allNoteCards, retryOnlyMissed, missedIds]);

  const topics = useMemo(
    () => Array.from(new Set(allProblems.map((p) => p.topic))),
    [allProblems]
  );

  const current = deck[index];
  const finished = deck.length > 0 && index >= deck.length;

  const handleGrade = (known: boolean) => {
    if (!current) return;
    if (known) setKnownIds((k) => [...k, current.id]);
    else setMissedIds((m) => [...m, current.id]);
    setFlipped(false);
    setIndex((i) => i + 1);
  };

  const resetDeck = (onlyMissed = false) => {
    setRetryOnlyMissed(onlyMissed);
    setIndex(0);
    setFlipped(false);
    setKnownIds([]);
    if (!onlyMissed) setMissedIds([]);
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-indigo-500" />
            Flashcards Mode
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Active recall from your saved approach, complexity, and learnings notes.
          </p>
        </div>

        <select
          value={topicFilter}
          onChange={(e) => {
            setTopicFilter(e.target.value);
            resetDeck(false);
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
        >
          <option value="all">All Topics ({allNoteCards.length} cards)</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {allNoteCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center space-y-2">
          <div className="text-base font-semibold">No Flashcards Ready Yet</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Write your approach, optimal intuition, or learnings inside any problem&apos;s Notes
            drawer — flashcards are generated automatically from your notes.
          </p>
        </div>
      ) : finished ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-8 text-center space-y-4">
          <h2 className="text-lg font-bold">Session Complete!</h2>
          <div className="flex items-center justify-center gap-6 text-sm">
            <span className="text-emerald-500 font-semibold">Known: {knownIds.length}</span>
            <span className="text-rose-500 font-semibold">Needs Review: {missedIds.length}</span>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            {missedIds.length > 0 && (
              <button
                type="button"
                onClick={() => resetDeck(true)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
              >
                Practice Missed ({missedIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => resetDeck(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restart Full Deck
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Card {index + 1} of {deck.length}
            </span>
            <span>
              Known: {knownIds.length} • Missed: {missedIds.length}
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 min-h-[280px] flex flex-col justify-between shadow-lg">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-indigo-500">
                  {current.topic} • {current.pattern}
                </span>
                <button
                  type="button"
                  onClick={() => openDrawer(current.id)}
                  className="text-xs text-slate-400 hover:text-indigo-400 underline"
                >
                  Edit Notes
                </button>
              </div>
              <h2 className="text-xl font-bold">{current.title}</h2>
            </div>

            {!flipped ? (
              <div className="py-10 text-center">
                <p className="text-xs text-slate-400 mb-4">
                  Try recalling the data structure, key invariant, and time/space complexity.
                </p>
                <button
                  type="button"
                  onClick={() => setFlipped(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition"
                >
                  <Eye className="w-4 h-4" /> Reveal Answer
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                {progress[current.id]?.approach && (
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Approach</div>
                    <MarkdownView content={progress[current.id].approach} />
                  </div>
                )}
                {progress[current.id]?.optimalApproach && (
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Optimal</div>
                    <MarkdownView content={progress[current.id].optimalApproach} />
                  </div>
                )}
                {progress[current.id]?.learnings && (
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Learnings</div>
                    <MarkdownView content={progress[current.id].learnings} />
                  </div>
                )}
                {(progress[current.id]?.timeComplexity ||
                  progress[current.id]?.spaceComplexity) && (
                  <div className="text-xs font-mono text-emerald-500">
                    Complexity:{' '}
                    {[
                      progress[current.id].timeComplexity,
                      progress[current.id].spaceComplexity,
                    ]
                      .filter(Boolean)
                      .join(' | ')}
                  </div>
                )}
              </div>
            )}

            {flipped && (
              <div className="grid grid-cols-2 gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => handleGrade(false)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 text-rose-500 border border-rose-500/30 text-sm font-semibold"
                >
                  <X className="w-4 h-4" /> Don&apos;t know
                </button>
                <button
                  type="button"
                  onClick={() => handleGrade(true)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
                >
                  <Check className="w-4 h-4" /> Know it
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
