export { ProgressRing, HorizontalBarList } from '../../dsa/components/SvgCharts';

export function PlanDonePerDayChart({
  days,
}: {
  days: Array<{ label: string; done: number; total: number }>;
}) {
  const maxTotal = Math.max(1, ...days.map((d) => d.total));
  const chartHeight = 130;
  const colWidth = 34;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${Math.max(days.length * colWidth, 240)} ${chartHeight + 28}`}
        className="w-full min-w-[320px] h-40"
        role="img"
        aria-label="Plan tasks completed per day bar chart"
      >
        {days.map((d, i) => {
          const x = i * colWidth + 6;
          const totalH = (d.total / maxTotal) * chartHeight;
          const doneH = (d.done / maxTotal) * chartHeight;
          return (
            <g key={d.label}>
              <rect
                x={x}
                y={chartHeight - totalH}
                width={20}
                height={totalH}
                rx={4}
                style={{ fill: 'var(--bg-subtle)' }}
              />
              <rect
                x={x}
                y={chartHeight - doneH}
                width={20}
                height={doneH}
                rx={4}
                style={{ fill: 'var(--tag-green-text)' }}
              />
              <text
                x={x + 10}
                y={chartHeight + 16}
                textAnchor="middle"
                style={{ fill: 'var(--text-muted)', fontSize: '10px' }}
              >
                {d.label}
              </text>
              {d.done > 0 && (
                <text
                  x={x + 10}
                  y={Math.max(10, chartHeight - doneH - 4)}
                  textAnchor="middle"
                  style={{ fill: 'var(--tag-green-text)', fontSize: '9px', fontWeight: 600 }}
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
