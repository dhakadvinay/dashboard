import { useState } from 'react';
import { Eye, Columns2, PenLine } from 'lucide-react';
import { MarkdownView } from './MarkdownView';

interface CourseMarkdownEditorProps {
  value: string;
  onChange: (val: string) => void;
  saveStatus: 'idle' | 'saving' | 'saved';
}

export function CourseMarkdownEditor({
  value,
  onChange,
  saveStatus,
}: CourseMarkdownEditorProps) {
  const [mode, setMode] = useState<'split' | 'write' | 'preview'>('split');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
          {[
            { id: 'write' as const, label: 'Write', icon: PenLine },
            { id: 'split' as const, label: 'Split', icon: Columns2 },
            { id: 'preview' as const, label: 'Preview', icon: Eye },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  mode === tab.id
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[var(--text-muted)]">
          {saveStatus === 'saving'
            ? 'Saving...'
            : saveStatus === 'saved'
            ? 'Saved'
            : 'Autosaves as you type'}
        </span>
      </div>

      <div
        className={`grid gap-4 ${
          mode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {(mode === 'write' || mode === 'split') && (
          <textarea
            rows={14}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Write course notes in Markdown (# Lecture 1, formulas, key ideas, code snippets)..."
            aria-label="Course markdown notes"
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4 text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none resize-y min-h-[280px]"
          />
        )}

        {(mode === 'preview' || mode === 'split') && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 min-h-[280px] overflow-y-auto">
            <MarkdownView content={value} />
          </div>
        )}
      </div>
    </div>
  );
}
