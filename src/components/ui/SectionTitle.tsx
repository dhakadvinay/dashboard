import { ReactNode } from 'react';

interface SectionTitleProps {
  title: string;
  caption?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function SectionTitle({ title, caption, action, className = '' }: SectionTitleProps) {
  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-2 ${className}`}>
      <h2 className="text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)]">
        {title}
      </h2>
      {(caption || action) && (
        <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
          {caption && <span>{caption}</span>}
          {action}
        </div>
      )}
    </div>
  );
}
