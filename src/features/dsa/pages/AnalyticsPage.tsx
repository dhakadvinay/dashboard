import { useMemo } from 'react';
import { BarChart3, Clock, ShieldAlert, TrendingDown } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import { HorizontalBarList } from '../components/SvgCharts';
import { computeIndependentRate } from '../lib/progressUtils';

export function AnalyticsPage() {
  const progress = useAppStore((s) => s.progress);
  const sessions = useAppStore((s) => s.sessions);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const allProblems = useAllProblems();

  const analytics = useMemo(() => {
    const mistakeCounts: Record<string, number> = {};
    const patternAgg: Record<
      string,
      { confSum: number; confCnt: number; estSum: number; actSum: number; count: number }
    > = {};
    const topicAgg: Record<
      string,
      { confSum: number; confCnt: number; estSum: number; actSum: number; count: number }
    > = {};

    for (const p of allProblems) {
      const prog = progress[p.id];
      if (!prog) continue;

      for (const tag of prog.mistakeTags || []) {
        mistakeCounts[tag] = (mistakeCounts[tag] || 0) + 1;
      }

      if (prog.confidence > 0 || prog.actualMin > 0) {
        if (!patternAgg[p.pattern]) {
          patternAgg[p.pattern] = { confSum: 0, confCnt: 0, estSum: 0, actSum: 0, count: 0 };
        }
        if (!topicAgg[p.topic]) {
          topicAgg[p.topic] = { confSum: 0, confCnt: 0, estSum: 0, actSum: 0, count: 0 };
        }

        if (prog.confidence > 0) {
          patternAgg[p.pattern].confSum += prog.confidence;
          patternAgg[p.pattern].confCnt += 1;
          topicAgg[p.topic].confSum += prog.confidence;
          topicAgg[p.topic].confCnt += 1;
        }
        if (prog.actualMin > 0) {
          patternAgg[p.pattern].estSum += p.estMin;
          patternAgg[p.pattern].actSum += prog.actualMin;
          patternAgg[p.pattern].count += 1;
          topicAgg[p.topic].estSum += p.estMin;
          topicAgg[p.topic].actSum += prog.actualMin;
          topicAgg[p.topic].count += 1;
        }
      }
    }

    const mistakeBars = Object.entries(mistakeCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([label, val]) => ({
        label,
        value: val,
        max: Math.max(1, ...Object.values(mistakeCounts)),
        rightLabel: `${val}x`,
      }));

    const weakPatterns = Object.entries(patternAgg)
      .filter(([, v]) => v.confCnt > 0)
      .map(([label, v]) => {
        const avgConf = v.confSum / v.confCnt;
        return {
          label,
          value: Number((5 - avgConf).toFixed(2)),
          max: 4,
          rightLabel: `${avgConf.toFixed(1)}/5 conf`,
        };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);

    const overrunTopics = Object.entries(topicAgg)
      .filter(([, v]) => v.estSum > 0 && v.actSum > 0)
      .map(([label, v]) => {
        const ratio = v.actSum / v.estSum;
        return {
          label,
          value: Math.min(2.5, ratio),
          max: 2.5,
          rightLabel: `${v.actSum}m / ${v.estSum}m (${Math.round(ratio * 100)}%)`,
        };
      })
      .sort((a, b) => b.value - a.value);

    const indep = computeIndependentRate(progress);

    return { mistakeBars, weakPatterns, overrunTopics, indep };
  }, [allProblems, progress]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-indigo-500" />
          Mistake &amp; Weakness Analytics
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Pinpoint recurring mistake categories, low-confidence patterns, and time overruns.
        </p>
      </div>

      {/* Summary KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
          <div className="text-xs text-slate-400 uppercase font-semibold">
            Solved Independently Rate
          </div>
          <div className="text-2xl font-bold text-emerald-500 mt-1">
            {analytics.indep.rate}%
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {analytics.indep.solvedAlone} of {analytics.indep.totalAttempts} logged attempts
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
          <div className="text-xs text-slate-400 uppercase font-semibold">
            Timer Sessions Logged
          </div>
          <div className="text-2xl font-bold text-indigo-500 mt-1">{sessions.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {sessions.reduce((a, s) => a + s.minutes, 0)} total tracked minutes
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
          <div className="text-xs text-slate-400 uppercase font-semibold">
            Top Mistake Tag
          </div>
          <div className="text-lg font-bold text-rose-500 mt-1 truncate">
            {analytics.mistakeBars[0]?.label || 'None logged yet'}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {analytics.mistakeBars[0] ? `${analytics.mistakeBars[0].value} occurrences` : 'Tag mistakes in Notes'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-500" />
            Most Frequent Mistake Tags
          </h2>
          {analytics.mistakeBars.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No mistake tags recorded yet. Tag your pitfalls inside any problem&apos;s Notes
              drawer.
            </p>
          ) : (
            <HorizontalBarList items={analytics.mistakeBars} barClass="bg-rose-500" />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-amber-500" />
            Weakest Patterns (by Lowest Confidence)
          </h2>
          {analytics.weakPatterns.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              Rate your confidence (1–5) in the Meta tab of problems to detect weak patterns.
            </p>
          ) : (
            <HorizontalBarList items={analytics.weakPatterns} barClass="bg-amber-500" />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            Time Overrun vs Estimate by Topic
          </h2>
          {analytics.overrunTopics.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              Use the problem timer or enter actual minutes to compare actual vs estimated time.
            </p>
          ) : (
            <HorizontalBarList items={analytics.overrunTopics} barClass="bg-indigo-500" />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-semibold">Recent Focus Sessions</h2>
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No timer sessions saved yet. Click the Play button on any problem row to start.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {sessions.slice(0, 15).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => openDrawer(s.problemId)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 text-left text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-medium truncate">{s.problemTitle}</div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(s.end).toLocaleString()} • {s.mode}
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-indigo-500 shrink-0">
                    {s.minutes}m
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
