import { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  RefreshCw,
  Target,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { addDays, formatShortDate, getWeekStart, toDateKey } from '../lib/date';
import { MarkdownView } from '../../../components/MarkdownView';

export function WeeklyReviewPage() {
  const settings = useAppStore((s) => s.settings);
  const progress = useAppStore((s) => s.progress);
  const sessions = useAppStore((s) => s.sessions);
  const noteSaveStatus = useAppStore((s) => s.noteSaveStatus);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const allProblems = useAllProblems();

  const [weekStart, setWeekStart] = useState(() => getWeekStart(toDateKey()));
  const [previewPlan, setPreviewPlan] = useState(false);

  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart]);
  const currentWeekStart = useMemo(() => getWeekStart(toDateKey()), []);

  const stats = useMemo(() => {
    const solvedProblems = allProblems.filter((p) => {
      const prog = progress[p.id];
      return (
        prog?.status === 'done' &&
        prog.doneDate &&
        prog.doneDate >= weekStart &&
        prog.doneDate <= weekEnd
      );
    });

    const revisedProblems: Array<{ title: string; id: string; count: number }> = [];
    let revisionsCount = 0;
    let totalAttempts = 0;
    let solvedAlone = 0;
    const mistakeCounts: Record<string, number> = {};
    const topicCounts: Record<string, number> = {};

    for (const p of allProblems) {
      const prog = progress[p.id];
      if (!prog) continue;

      const weekRevs = (prog.revisionsDone || []).filter(
        (r) => r.date >= weekStart && r.date <= weekEnd
      );
      if (weekRevs.length > 0) {
        revisionsCount += weekRevs.length;
        revisedProblems.push({ id: p.id, title: p.title, count: weekRevs.length });
      }

      for (const att of prog.attempts || []) {
        const d = att.date.slice(0, 10);
        if (d >= weekStart && d <= weekEnd) {
          totalAttempts += 1;
          if (att.result === 'solved_alone') solvedAlone += 1;
        }
      }

      if (
        prog.status === 'done' &&
        prog.doneDate &&
        prog.doneDate >= weekStart &&
        prog.doneDate <= weekEnd
      ) {
        topicCounts[p.topic] = (topicCounts[p.topic] || 0) + 1;
        for (const tag of prog.mistakeTags || []) {
          mistakeCounts[tag] = (mistakeCounts[tag] || 0) + 1;
        }
      }
    }

    const weekSessions = sessions.filter((s) => {
      const d = s.end.slice(0, 10);
      return d >= weekStart && d <= weekEnd;
    });
    const sessionMinutes = weekSessions.reduce((acc, s) => acc + (s.minutes || 0), 0);
    const solvedEstOrActualMin = solvedProblems.reduce(
      (acc, p) => acc + (progress[p.id]?.actualMin || p.estMin),
      0
    );
    const studyMinutes = sessionMinutes > 0 ? sessionMinutes : solvedEstOrActualMin;

    const dayBuckets = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(weekStart, i);
      const solved = solvedProblems.filter((p) => progress[p.id]?.doneDate === date).length;
      return { date, label: formatShortDate(date).split(',')[0], solved };
    });

    const topTopics = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topMistakes = Object.entries(mistakeCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const independentRate =
      totalAttempts > 0 ? Math.round((solvedAlone / totalAttempts) * 100) : 0;

    return {
      solvedProblems,
      revisedProblems,
      revisionsCount,
      studyMinutes,
      totalAttempts,
      solvedAlone,
      independentRate,
      dayBuckets,
      topTopics,
      topMistakes,
    };
  }, [allProblems, progress, sessions, weekStart, weekEnd]);

  const weeklyPlanText = settings.weeklyPlans[weekStart] || '';

  const handlePlanChange = (value: string) => {
    updateSettings(
      {
        weeklyPlans: {
          ...settings.weeklyPlans,
          [weekStart]: value,
        },
      },
      true
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Week Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
            <CalendarCheck2 className="w-6 h-6 text-indigo-500" />
            Weekly Review
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Reflect on your weekly execution, spot recurring gaps, and plan next week&apos;s focus.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setWeekStart((w) => addDays(w, -7))}
            aria-label="Previous week"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium">
            {formatShortDate(weekStart)} – {formatShortDate(weekEnd)}
          </div>
          <button
            type="button"
            onClick={() => setWeekStart((w) => addDays(w, 7))}
            aria-label="Next week"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {weekStart !== currentWeekStart && (
            <button
              type="button"
              onClick={() => setWeekStart(currentWeekStart)}
              className="px-2.5 py-1.5 rounded-xl bg-indigo-600/15 text-indigo-500 text-xs font-medium hover:bg-indigo-600/25 transition"
            >
              This Week
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Solved This Week
          </div>
          <div className="mt-1.5 text-2xl font-bold">{stats.solvedProblems.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">problems completed</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <RefreshCw className="w-4 h-4 text-indigo-500" />
            Revisions Done
          </div>
          <div className="mt-1.5 text-2xl font-bold">{stats.revisionsCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            across {stats.revisedProblems.length} problems
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="w-4 h-4 text-amber-500" />
            Study Time
          </div>
          <div className="mt-1.5 text-2xl font-bold">{stats.studyMinutes}m</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {(stats.studyMinutes / 60).toFixed(1)} hrs logged
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Target className="w-4 h-4 text-sky-500" />
            Independent Solve Rate
          </div>
          <div className="mt-1.5 text-2xl font-bold">
            {stats.totalAttempts > 0 ? `${stats.independentRate}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {stats.solvedAlone}/{stats.totalAttempts} logged attempts
          </div>
        </div>
      </div>

      {/* Daily Breakdown + Topics/Mistakes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
          <h2 className="text-sm font-semibold">Daily Output</h2>
          <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
            {stats.dayBuckets.map((b) => {
              const max = Math.max(1, ...stats.dayBuckets.map((x) => x.solved));
              const pct = Math.round((b.solved / max) * 100);
              return (
                <div key={b.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {b.solved}
                  </span>
                  <div className="w-full max-w-[34px] bg-slate-100 dark:bg-slate-800 rounded-lg h-20 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-indigo-500 rounded-lg transition-all"
                      style={{ height: `${b.solved > 0 ? Math.max(12, pct) : 0}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500">{b.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-4">
          <div>
            <h2 className="text-sm font-semibold mb-2">Topics Covered</h2>
            {stats.topTopics.length === 0 ? (
              <p className="text-xs text-slate-400">No problems solved in this week yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {stats.topTopics.map(([topic, count]) => (
                  <span
                    key={topic}
                    className="px-2.5 py-1 rounded-full text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20"
                  >
                    {topic} · {count}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold mb-2">Top Mistake Tags</h2>
            {stats.topMistakes.length === 0 ? (
              <p className="text-xs text-slate-400">No mistake tags recorded for solved problems this week.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {stats.topMistakes.map(([tag, count]) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full text-xs bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/20"
                  >
                    {tag} · {count}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Weekly Reflection & Next Week Plan */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Reflection & Next Week Plan</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Supports Markdown. Auto-saves to your synced settings.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {noteSaveStatus === 'saving' && (
              <span className="text-[11px] text-amber-500">Saving...</span>
            )}
            {noteSaveStatus === 'saved' && (
              <span className="text-[11px] text-emerald-500">Saved</span>
            )}
            <button
              type="button"
              onClick={() => setPreviewPlan((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {previewPlan ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {previewPlan ? 'Edit' : 'Preview'}
            </button>
          </div>
        </div>

        {previewPlan ? (
          <div className="min-h-[160px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            {weeklyPlanText.trim() ? (
              <MarkdownView content={weeklyPlanText} />
            ) : (
              <p className="text-xs text-slate-400 italic">No weekly reflection written yet.</p>
            )}
          </div>
        ) : (
          <textarea
            value={weeklyPlanText}
            onChange={(e) => handlePlanChange(e.target.value)}
            rows={7}
            placeholder={`### Wins this week\n- ...\n\n### Patterns that need revision\n- ...\n\n### Next week target\n- ...`}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        )}
      </div>

      {/* Solved & Revised Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2.5">
          <h2 className="text-sm font-semibold">
            Problems Solved ({stats.solvedProblems.length})
          </h2>
          {stats.solvedProblems.length === 0 ? (
            <p className="text-xs text-slate-400">No problems marked done during this week.</p>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {stats.solvedProblems.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openDrawer(p.id)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-500/40 text-left text-xs transition"
                >
                  <span className="font-medium truncate">{p.title}</span>
                  <span className="text-[11px] text-slate-400 shrink-0 ml-2">
                    {progress[p.id]?.doneDate}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2.5">
          <h2 className="text-sm font-semibold">
            Revisions Completed ({stats.revisedProblems.length})
          </h2>
          {stats.revisedProblems.length === 0 ? (
            <p className="text-xs text-slate-400">No spaced revisions completed during this week.</p>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {stats.revisedProblems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openDrawer(item.id)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-500/40 text-left text-xs transition"
                >
                  <span className="font-medium truncate">{item.title}</span>
                  <span className="text-[11px] text-indigo-500 shrink-0 ml-2">
                    {item.count}x revised
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
