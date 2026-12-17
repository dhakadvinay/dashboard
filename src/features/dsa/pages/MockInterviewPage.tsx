import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, EyeOff, Play, Square, Swords, Timer } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { AttemptResult, Problem } from '../types';
import { formatDuration, toDateKey } from '../lib/date';
import { getProblemUrl } from '../lib/progressUtils';

type MockPhase = 'setup' | 'running' | 'summary';

export function MockInterviewPage() {
  const progress = useAppStore((s) => s.progress);
  const recordAttempt = useAppStore((s) => s.recordAttempt);
  const setProblemStatus = useAppStore((s) => s.setProblemStatus);
  const addToast = useAppStore((s) => s.addToast);
  const allProblems = useAllProblems();

  const [phase, setPhase] = useState<MockPhase>('setup');
  const [questionCount, setQuestionCount] = useState(2);
  const [durationMin, setDurationMin] = useState(45);
  const [topicFilter, setTopicFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'quick' | 'medium' | 'hard'>(
    'all'
  );
  const [preferUnsolved, setPreferUnsolved] = useState(true);

  const [picked, setPicked] = useState<Problem[]>([]);
  const [results, setResults] = useState<Record<string, AttemptResult>>({});
  const [endTimeMs, setEndTimeMs] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const topics = useMemo(
    () => Array.from(new Set(allProblems.map((p) => p.topic))),
    [allProblems]
  );

  useEffect(() => {
    if (phase !== 'running') return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((endTimeMs - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0) {
        setPhase('summary');
        addToast('Mock interview time is up! Review your summary.', 'info');
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [phase, endTimeMs, addToast]);

  const startMock = () => {
    let pool = allProblems.filter((p) => {
      if (topicFilter !== 'all' && p.topic !== topicFilter) return false;
      if (difficultyFilter === 'quick' && p.estMin > 20) return false;
      if (difficultyFilter === 'medium' && (p.estMin <= 20 || p.estMin > 30)) return false;
      if (difficultyFilter === 'hard' && p.estMin < 30) return false;
      return true;
    });

    if (preferUnsolved) {
      const unsolved = pool.filter((p) => progress[p.id]?.status !== 'done');
      if (unsolved.length >= questionCount) pool = unsolved;
    }

    if (pool.length === 0) {
      addToast('No problems match those filters. Broaden your selection.', 'warning');
      return;
    }

    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, questionCount);
    const initResults: Record<string, AttemptResult> = {};
    for (const p of shuffled) initResults[p.id] = 'solved_alone';

    setPicked(shuffled);
    setResults(initResults);
    setEndTimeMs(Date.now() + durationMin * 60 * 1000);
    setSecondsLeft(durationMin * 60);
    setPhase('running');
  };

  const finishMock = () => {
    setPhase('summary');
  };

  const saveSummary = () => {
    const today = toDateKey();
    const perQuestionMin = Math.max(
      1,
      Math.round((durationMin - Math.floor(secondsLeft / 60)) / Math.max(1, picked.length))
    );
    for (const p of picked) {
      const res = results[p.id] || 'solved_alone';
      recordAttempt(p.id, {
        date: today,
        result: res,
        minutes: perQuestionMin,
        note: 'Mock interview session',
      });
      if (res === 'solved_alone') {
        setProblemStatus(p.id, 'done');
      }
    }
    addToast('Mock interview results saved to your attempt logs!', 'success');
    setPhase('setup');
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
          <Swords className="w-6 h-6 text-indigo-500" />
          Mock Interview Mode
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Simulate real interview pressure with random questions, countdown timer, and hidden notes.
        </p>
      </div>

      {phase === 'setup' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Number of Questions
              </label>
              <input
                type="number"
                min={1}
                max={6}
                value={questionCount}
                onChange={(e) =>
                  setQuestionCount(Math.max(1, Math.min(6, Number(e.target.value) || 2)))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Countdown (minutes)
              </label>
              <input
                type="number"
                min={10}
                max={180}
                value={durationMin}
                onChange={(e) =>
                  setDurationMin(Math.max(10, Math.min(180, Number(e.target.value) || 45)))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Topic Filter
              </label>
              <select
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="all">Any Topic (Mixed)</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Difficulty Bucket (by Est. Time)
              </label>
              <select
                value={difficultyFilter}
                onChange={(e) =>
                  setDifficultyFilter(e.target.value as typeof difficultyFilter)
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="all">All Levels</option>
                <option value="quick">Warmup / Easy (≤ 20m)</option>
                <option value="medium">Standard Medium (21–30m)</option>
                <option value="hard">Hard / Tricky (≥ 30m)</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={preferUnsolved}
              onChange={(e) => setPreferUnsolved(e.target.checked)}
              className="rounded border-slate-400"
            />
            Prefer problems I haven&apos;t marked Done yet
          </label>

          <button
            type="button"
            onClick={startMock}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition"
          >
            <Play className="w-4 h-4" />
            Start Mock Interview ({questionCount} Qs • {durationMin}m)
          </button>
        </div>
      )}

      {phase === 'running' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/10 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Timer className="w-6 h-6 text-indigo-400" />
              <div>
                <div className="text-xs text-indigo-400 font-semibold uppercase">
                  Time Remaining
                </div>
                <div className="text-2xl font-mono font-bold">
                  {formatDuration(secondsLeft)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400 mr-2">
                <EyeOff className="w-3.5 h-3.5" /> Notes hidden during session
              </span>
              <button
                type="button"
                onClick={finishMock}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Finish Session
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {picked.map((p, idx) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-slate-400">
                    Question {idx + 1} • {p.topic} • {p.platform} • Est. {p.estMin}m
                  </div>
                  <a
                    href={getProblemUrl(p, progress[p.id])}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base font-semibold hover:text-indigo-500 inline-flex items-center gap-1.5 mt-0.5"
                  >
                    {p.title}
                    <ExternalLink className="w-4 h-4 opacity-60" />
                  </a>
                </div>

                <select
                  value={results[p.id]}
                  onChange={(e) =>
                    setResults((r) => ({ ...r, [p.id]: e.target.value as AttemptResult }))
                  }
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
                >
                  <option value="solved_alone">Solved alone</option>
                  <option value="needed_hint">Needed hint</option>
                  <option value="saw_solution">Saw solution</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
          <div className="flex items-center gap-2 text-emerald-500 font-bold text-lg">
            <CheckCircle2 className="w-6 h-6" />
            Mock Interview Summary
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Verify how each problem went and save the attempts to your progress log.
          </p>

          <div className="space-y-2">
            {picked.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-sm"
              >
                <div>
                  <div className="font-medium">{p.title}</div>
                  <div className="text-xs text-slate-400">
                    {p.topic} • {p.pattern}
                  </div>
                </div>
                <select
                  value={results[p.id]}
                  onChange={(e) =>
                    setResults((r) => ({ ...r, [p.id]: e.target.value as AttemptResult }))
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs"
                >
                  <option value="solved_alone">Solved alone</option>
                  <option value="needed_hint">Needed hint</option>
                  <option value="saw_solution">Saw solution</option>
                </select>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={saveSummary}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              Save Attempts &amp; Mark Solved
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
