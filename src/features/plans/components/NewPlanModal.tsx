import { FormEvent, useState } from 'react';
import { Sparkles, FilePlus2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Tag } from '../../../components/ui';
import {
  PLAN_CATEGORIES,
  PLAN_CATEGORY_LABELS,
  PLAN_LIMITS,
  type PlanCategory,
} from '../schema';
import { usePlansStore } from '../store/usePlansStore';
import { useAppStore } from '../../dsa/store/useAppStore';
import { toDateKey } from '../../dsa/lib/date';

interface NewPlanModalProps {
  open: boolean;
  onClose: () => void;
}

export function NewPlanModal({ open, onClose }: NewPlanModalProps) {
  const navigate = useNavigate();
  const createBlankPlan = usePlansStore((s) => s.createBlankPlan);
  const addToast = useAppStore((s) => s.addToast);

  const [mode, setMode] = useState<'choice' | 'scratch'>('choice');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PlanCategory>('course');
  const [startDate, setStartDate] = useState(() => toDateKey());
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const resetAndClose = () => {
    setMode('choice');
    setTitle('');
    setDescription('');
    onClose();
  };

  const handleCreateBlank = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const created = await createBlankPlan({
        title: title.trim(),
        category,
        startDate: startDate || null,
        description: description.trim() || null,
      });
      addToast(`Created "${created.title}"`, 'success');
      resetAndClose();
      navigate(`/plans/${created.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-plan-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={resetAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="new-plan-modal-title"
              className="text-lg font-bold text-[var(--text-primary)]"
            >
              {mode === 'choice' ? 'Create a new plan' : 'Start from scratch'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {mode === 'choice'
                ? 'Choose how you want to set up your day-by-day tracker.'
                : 'Create a blank plan and add days and tasks manually.'}
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close new plan modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'choice' ? (
          <div className="grid grid-cols-1 gap-3">
            <button
              type="button"
              onClick={() => {
                resetAndClose();
                navigate('/plans/import');
              }}
              className="text-left rounded-2xl border-2 border-[var(--btn-primary)] bg-[var(--banner-green-bg)]/45 p-4 hover:bg-[var(--banner-green-bg)]/70 transition space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <Sparkles className="w-4 h-4 text-[var(--tag-green-text)]" />
                  Import with AI
                </span>
                <Tag tone="green">RECOMMENDED</Tag>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Copy a ready-made prompt + schema for ChatGPT, Claude, or Gemini, paste the JSON
                back, and build a full tracker in seconds.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('scratch')}
              className="text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 hover:border-[var(--border-strong)] transition space-y-1.5"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <FilePlus2 className="w-4 h-4 text-[var(--text-secondary)]" />
                Start from scratch
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Start with a title, category, and start date, then add days and tasks manually.
              </p>
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleCreateBlank(e)} className="space-y-4">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">Plan title *</span>
              <input
                type="text"
                required
                maxLength={PLAN_LIMITS.maxTitleLength}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Linear Algebra Exam Prep"
                autoFocus
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PlanCategory)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                >
                  {PLAN_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {PLAN_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Start date (optional)
                </span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">
                Description (optional)
              </span>
              <textarea
                rows={2}
                maxLength={PLAN_LIMITS.maxDescriptionLength}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short goal or scope for this plan..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>

            <div className="flex items-center justify-between pt-2">
              <Button variant="ghost" size="sm" onClick={() => setMode('choice')}>
                Back
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={resetAndClose}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving || !title.trim()}>
                  {saving ? 'Creating...' : 'Create plan'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
