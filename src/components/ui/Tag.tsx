import { ReactNode } from 'react';

export type TagTone = 'green' | 'lavender' | 'peach' | 'neutral' | 'demo' | 'warning';

const TONE_STYLE: Record<TagTone, string> = {
  green: 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]',
  lavender: 'bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)]',
  peach: 'bg-[var(--tag-peach-bg)] text-[var(--tag-peach-text)]',
  neutral: 'bg-[var(--tag-neutral-bg)] text-[var(--tag-neutral-text)]',
  demo: 'bg-[#ecefe4] text-[#45544a] dark:bg-[#22332a] dark:text-[#b6c9bc] border border-[var(--border-subtle)]',
  warning: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
};

interface TagProps {
  children: ReactNode;
  tone?: TagTone;
  className?: string;
}

export function Tag({ children, tone = 'neutral', className = '' }: TagProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap ${TONE_STYLE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
