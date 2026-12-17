import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Copy,
  ListChecks,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  PageHeader,
  Tag,
  type TagTone,
} from '../../../components/ui';
import { usePlansStore } from '../store/usePlansStore';
import {
  EXAMPLE_PLAN_JSON,
  PLAN_CATEGORIES,
  PLAN_CATEGORY_LABELS,
  type PlanCategory,
} from '../schema';
import { computeCurrentOrNextDay } from '../lib/planUtils';
import { formatShortDate } from '../../dsa/lib/date';
import { NewPlanModal } from '../components/NewPlanModal';

const CATEGORY_TONES: Record<PlanCategory, TagTone> = {
  course: 'green',
  'interview-prep': 'lavender',
  skill: 'peach',
  project: 'lavender',
  exam: 'warning',
  other: 'neutral',
};

export function PlansListPage() {
  const plans = usePlansStore((s) => s.plans);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PlanCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'archived'>(
    'active'
  );

  const sortedAndFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...plans]
      .sort((a, b) => (b.lastOpenedAt || '').localeCompare(a.lastOpenedAt || ''))
      .filter((p) => {
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (q) {
          const hay = [p.title, p.description || '', ...(p.tags || [])].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [plans, search, categoryFilter, statusFilter]);

  const exampleTotalTasks = useMemo(
    () => EXAMPLE_PLAN_JSON.days.reduce((sum, d) => sum + d.tasks.length, 0),
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        section="Plans"
        title="Plans"
        subtitle="Turn any plan into a tracker you can follow day by day."
        action={
          <Button size="md" onClick={() => setNewModalOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>New plan</span>
          </Button>
        }
      />

      <Banner
        tone="green"
        eyebrow="YOUR PLANS"
        headline="Bring a plan, get a tracker."
        description="Paste a plan from any AI and start tracking it in minutes."
        action={
          <ButtonLink to="/plans/import" size="sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Import with AI</span>
          </ButtonLink>
        }
      />

      {plans.length === 0 ? (
        <div className="space-y-6">
          <Card padding="lg" className="space-y-5">
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                How Plans work in 3 steps
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                No AI API keys or backend required — use ChatGPT, Claude, Gemini, or any AI chat
                you already have.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 space-y-2">
                <Tag tone="green">STEP 1</Tag>
                <div className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Copy className="w-4 h-4 text-[var(--tag-green-text)]" />
                  <span>Copy the prompt</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Grab our ready-made prompt &amp; schema tailored to your target hours and plan
                  category.
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 space-y-2">
                <Tag tone="lavender">STEP 2</Tag>
                <div className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--tag-lavender-text)]" />
                  <span>Paste into an AI</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Drop your syllabus, exam schedule, or goal into your favorite AI chat and let it
                  return structured JSON.
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 space-y-2">
                <Tag tone="peach">STEP 3</Tag>
                <div className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-[var(--tag-peach-text)]" />
                  <span>Paste the JSON back</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  We validate, auto-repair formatting, and build day cards, notes, backlog, and
                  spaced revision.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink to="/plans/import" size="md">
                <Sparkles className="w-4 h-4" />
                <span>Import with AI</span>
              </ButtonLink>
              <Button variant="secondary" size="md" onClick={() => setNewModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>Start from scratch</span>
              </Button>
            </div>
          </Card>

          {/* Clearly labelled Example card (never saved or counted in stats) */}
          <Card padding="md" className="border-dashed space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tag tone="demo">Example</Tag>
                <span className="text-xs text-[var(--text-muted)]">
                  Sample preview only — not saved or counted in stats
                </span>
              </div>
              <ButtonLink to="/plans/import?example=1" size="sm" variant="secondary">
                <span>Try importing this example</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </ButtonLink>
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                {EXAMPLE_PLAN_JSON.title}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {EXAMPLE_PLAN_JSON.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <Tag tone="green">{PLAN_CATEGORY_LABELS[EXAMPLE_PLAN_JSON.category]}</Tag>
              <span>{EXAMPLE_PLAN_JSON.days.length} days</span>
              <span>·</span>
              <span>{exampleTotalTasks} tasks</span>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search & Filters */}
          <Card padding="sm" className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search plans by title, description, or tag..."
                aria-label="Search plans"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-9 pr-3 py-2 text-xs sm:text-sm text-[var(--text-primary)]"
              />
            </div>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | PlanCategory)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="all">All categories</option>
              {PLAN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {PLAN_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'completed' | 'archived')
              }
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </Card>

          {sortedAndFiltered.length === 0 ? (
            <Card padding="lg" className="text-center space-y-2">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                No plans match these filters
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Try switching status to &quot;All statuses&quot; or clearing your search.
              </p>
              <div className="pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('all');
                    setStatusFilter('all');
                  }}
                >
                  Reset filters
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedAndFiltered.map((plan) => {
                const pct =
                  plan.totalTasks > 0
                    ? Math.round((plan.doneTasks / plan.totalTasks) * 100)
                    : 0;
                const currentDay = computeCurrentOrNextDay(plan);
                return (
                  <Link
                    key={plan.id}
                    to={`/plans/${plan.id}`}
                    className="group block rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 hover:border-[var(--border-strong)] transition shadow-[0_1px_2px_rgba(23,35,28,0.04)] space-y-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Tag tone={CATEGORY_TONES[plan.category]}>
                          {PLAN_CATEGORY_LABELS[plan.category]}
                        </Tag>
                        {plan.status !== 'active' && (
                          <Tag tone={plan.status === 'completed' ? 'green' : 'neutral'}>
                            {plan.status}
                          </Tag>
                        )}
                      </div>
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition shrink-0" />
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-[var(--text-primary)] line-clamp-1">
                        {plan.title}
                      </h3>
                      {plan.description && (
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                          {plan.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {plan.doneTasks}/{plan.totalTasks} tasks
                        </span>
                        <span className="font-mono text-[var(--text-muted)]">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--tag-green-text)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]/70">
                      <span>
                        Day {currentDay} of {Math.max(1, plan.totalDays)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {plan.startDate ? formatShortDate(plan.startDate) : 'No start date'}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      <NewPlanModal open={newModalOpen} onClose={() => setNewModalOpen(false)} />
    </div>
  );
}
