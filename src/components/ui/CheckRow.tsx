import { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Tag, TagTone } from './Tag';

interface CheckRowProps {
  checked: boolean;
  onToggle: () => void;
  title: string;
  meta?: string;
  tagLabel?: string;
  tagTone?: TagTone;
  trailing?: ReactNode;
}

export function CheckRow({
  checked,
  onToggle,
  title,
  meta,
  tagLabel,
  tagTone = 'green',
  trailing,
}: CheckRowProps) {
  return (
    <div className="flex items-center gap-3 py-2.5 px-3 rounded-xl hover:bg-[var(--bg-subtle)]/70 transition">
      <button
        type="button"
        onClick={onToggle}
        role="checkbox"
        aria-checked={checked}
        aria-label={`Mark "${title}" as ${checked ? 'incomplete' : 'complete'}`}
        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition ${
          checked
            ? 'bg-[var(--btn-primary)] border-[var(--btn-primary)] text-[var(--btn-primary-text)]'
            : 'border-[var(--border-strong)] bg-[var(--bg-card)] hover:border-[var(--text-primary)]'
        }`}
      >
        {checked && <Check className="w-3 h-3 stroke-[2.5]" />}
      </button>

      <div className="min-w-0 flex-1">
        <div
          className={`text-sm font-medium truncate ${
            checked
              ? 'line-through text-[var(--text-muted)]'
              : 'text-[var(--text-primary)]'
          }`}
        >
          {title}
        </div>
        {meta && <div className="text-xs text-[var(--text-muted)] truncate">{meta}</div>}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {tagLabel && <Tag tone={tagTone}>{tagLabel}</Tag>}
        {trailing}
      </div>
    </div>
  );
}
