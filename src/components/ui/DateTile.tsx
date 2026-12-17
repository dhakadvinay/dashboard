interface DateTileProps {
  day: string | number;
  month: string;
  tone?: 'green' | 'lavender' | 'peach' | 'neutral' | 'demo' | 'warning';
}

const TONE_MAP = {
  green: 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]',
  lavender: 'bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)]',
  peach: 'bg-[var(--tag-peach-bg)] text-[var(--tag-peach-text)]',
  neutral: 'bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)]',
  demo: 'bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)]',
  warning: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
};

export function DateTile({ day, month, tone = 'green' }: DateTileProps) {
  return (
    <div
      className={`w-11 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 leading-none ${TONE_MAP[tone]}`}
    >
      <span className="text-sm font-bold">{day}</span>
      <span className="text-[10px] font-semibold uppercase tracking-wider mt-0.5">{month}</span>
    </div>
  );
}
