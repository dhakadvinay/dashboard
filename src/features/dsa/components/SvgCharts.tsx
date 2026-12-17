import { addDays, toDateKey } from '../lib/date';

export function ProgressRing({
  done,
  total,
  size = 112,
  strokeWidth = 10,
  label = 'Solved',
}: {
  done: number;
  total: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(1, done / total) : 0;
  const offset = circumference * (1 - pct);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
        <defs>
          <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#224a2c" />
            <stop offset="100%" stopColor="#77c365" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {Math.round(pct * 100)}%
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {done}/{total} {label}
        </span>
      </div>
    </div>
  );
}

export function ActivityHeatmap({
  activityByDate,
  weeks = 16,
}: {
  activityByDate: Record<string, number>;
  weeks?: number;
}) {
  const today = toDateKey();
  const totalDays = weeks * 7;
  const startDate = addDays(today, -(totalDays - 1));

  const cells: { date: string; count: number }[] = [];
  for (let i = 0; i < totalDays; i++) {
    const d = addDays(startDate, i);
    cells.push({ date: d, count: activityByDate[d] || 0 });
  }

  const columns: { date: string; count: number }[][] = [];
  for (let w = 0; w < weeks; w++) {
    columns.push(cells.slice(w * 7, (w + 1) * 7));
  }

  const getCellColor = (count: number) => {
    if (count === 0) return 'bg-slate-200 dark:bg-slate-800/80';
    if (count <= 2) return 'bg-emerald-300 dark:bg-emerald-900';
    if (count <= 5) return 'bg-emerald-400 dark:bg-emerald-700';
    if (count <= 9) return 'bg-emerald-500 dark:bg-emerald-500';
    return 'bg-emerald-600 dark:bg-emerald-400';
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-1 overflow-x-auto pb-1">
        {columns.map((col, wi) => (
          <div key={wi} className="flex flex-col gap-1 shrink-0">
            {col.map((cell) => (
              <div
                key={cell.date}
                title={`${cell.date}: ${cell.count} problem${cell.count === 1 ? '' : 's'} solved/revised`}
                className={`w-3.5 h-3.5 rounded-[3px] transition ${getCellColor(cell.count)}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Last {weeks} weeks</span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          <span className="w-2.5 h-2.5 rounded-[2px] bg-slate-200 dark:bg-slate-800" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-300 dark:bg-emerald-900" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-400 dark:bg-emerald-700" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-600 dark:bg-emerald-400" />
          <span>More</span>
        </div>
      </div>
    </div>
  );
}

export function DonePerDayChart({
  days,
}: {
  days: Array<{ label: string; done: number; total: number }>;
}) {
  const maxTotal = Math.max(1, ...days.map((d) => d.total));
  const chartHeight = 130;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${days.length * 38} ${chartHeight + 28}`}
        className="w-full min-w-[380px] h-40"
        role="img"
        aria-label="12-day done per day bar chart"
      >
        {days.map((d, i) => {
          const x = i * 38 + 8;
          const totalH = (d.total / maxTotal) * chartHeight;
          const doneH = (d.done / maxTotal) * chartHeight;
          return (
            <g key={d.label}>
              <rect
                x={x}
                y={chartHeight - totalH}
                width={22}
                height={totalH}
                rx={4}
                className="fill-slate-200 dark:fill-slate-800"
              />
              <rect
                x={x}
                y={chartHeight - doneH}
                width={22}
                height={doneH}
                rx={4}
                className="fill-indigo-500"
              />
              <text
                x={x + 11}
                y={chartHeight + 16}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px]"
              >
                {d.label}
              </text>
              {d.done > 0 && (
                <text
                  x={x + 11}
                  y={Math.max(10, chartHeight - doneH - 4)}
                  textAnchor="middle"
                  className="fill-emerald-500 text-[9px] font-semibold"
                >
                  {d.done}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function HorizontalBarList({
  items,
  barClass = 'bg-indigo-500',
}: {
  items: Array<{ label: string; value: number; max: number; rightLabel: string }>;
  barClass?: string;
}) {
  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const pct = item.max > 0 ? Math.min(100, Math.round((item.value / item.max) * 100)) : 0;
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-2">
                {item.label}
              </span>
              <span className="text-slate-500 dark:text-slate-400 shrink-0 font-mono text-[11px]">
                {item.rightLabel}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
