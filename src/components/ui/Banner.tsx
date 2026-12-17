import { ReactNode } from 'react';

export type BannerTone = 'green' | 'lavender' | 'peach';

const BANNER_TONES: Record<BannerTone, string> = {
  green: 'bg-[var(--banner-green-bg)] text-[var(--banner-green-text)]',
  lavender: 'bg-[var(--banner-lavender-bg)] text-[var(--banner-lavender-text)]',
  peach: 'bg-[var(--banner-peach-bg)] text-[var(--banner-peach-text)]',
};

interface BannerProps {
  tone?: BannerTone;
  eyebrow: string;
  headline: string;
  description?: string;
  media?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function Banner({
  tone = 'green',
  eyebrow,
  headline,
  description,
  media,
  action,
  className = '',
}: BannerProps) {
  return (
    <section
      className={`rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ${BANNER_TONES[tone]} ${className}`}
    >
      <div className="flex items-start sm:items-center gap-4 min-w-0">
        {media && <div className="shrink-0">{media}</div>}
        <div className="space-y-1 min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-80">
            {eyebrow}
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight leading-snug">{headline}</h2>
          {description && (
            <p className="text-xs sm:text-sm opacity-85 leading-relaxed max-w-2xl">{description}</p>
          )}
        </div>
      </div>

      {action && <div className="shrink-0 flex items-center gap-2.5">{action}</div>}
    </section>
  );
}
