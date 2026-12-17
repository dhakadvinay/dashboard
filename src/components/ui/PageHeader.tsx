import { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ButtonLink } from './Button';
import { Tag } from './Tag';

interface PageHeaderProps {
  section: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
  rightMeta?: ReactNode;
  showDemoPill?: boolean;
  showEditProfile?: boolean;
}

export function PageHeader({
  section,
  title,
  subtitle,
  action,
  rightMeta,
  showDemoPill = false,
  showEditProfile = true,
}: PageHeaderProps) {
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-[var(--text-muted)]">
          <span>Workspace</span>
          <span className="mx-1.5 opacity-60">/</span>
          <span className="text-[var(--text-primary)] font-semibold">{section}</span>
        </div>

        <div className="flex items-center gap-2">
          {showDemoPill && <Tag tone="demo">DEMO VIEW</Tag>}
          {showEditProfile && (
            <ButtonLink to="/settings" variant="secondary" size="sm">
              <span>Edit profile</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </ButtonLink>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[34px] sm:leading-[1.15] font-bold tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{subtitle}</p>
        </div>

        {(action || rightMeta) && (
          <div className="shrink-0 flex items-center gap-3">
            {rightMeta}
            {action}
          </div>
        )}
      </div>
    </header>
  );
}
