import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  ClockAlert,
  CopyPlus,
  Download,
  FileText,
  Filter,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Tag,
} from '../../../components/ui';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { formatPlanDeleteDescription } from '../../../lib/cascadeDelete';
import { downloadTextFile } from '../../dsa/lib/exportImport';
import { getTodayPlanDay, toDateKey } from '../../dsa/lib/date';
import { useAppStore } from '../../dsa/store/useAppStore';
import {
  PLAN_CATEGORY_LABELS,
  PLAN_LIMITS,
  TASK_TYPES,
} from '../schema';
import {
  buildPlanSchemaExportJson,
  exportPlanNotesAsMarkdown,
  getPlanTaskEffectiveDay,
  getPlanTaskEffectiveStatus,
  hasPlanTaskNotes,
  isPlanTaskEffectiveBacklog,
} from '../lib/planUtils';
import { usePlansStore } from '../store/usePlansStore';
import type { PlanDayDoc, PlanTaskDoc } from '../types';
import { ProgressRing } from '../components/PlanCharts';
import { PlanDayCard } from '../components/PlanDayCard';
import { PlanTaskNotesDrawer } from '../components/PlanTaskNotesDrawer';
import { PlanTimerBar } from '../components/PlanTimerBar';
import { AddDaysWithAiModal } from '../components/AddDaysWithAiModal';
import { PlanBacklogTab } from '../components/PlanBacklogTab';
import { PlanRevisionsTab } from '../components/PlanRevisionsTab';
import { PlanDashboardTab } from '../components/PlanDashboardTab';

type TrackerTab = 'days' | 'backlog' | 'revisions' | 'dashboard';

export function PlanTrackerPage() {
  const { planId } = useParams<{ planId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const plans = usePlansStore((s) => s.plans);
  const planBundles = usePlansStore((s) => s.planBundles);
  const setActivePlanId = usePlansStore((s) => s.setActivePlanId);
  const markPlanOpened = usePlansStore((s) => s.markPlanOpened);
  const updatePlanMeta = usePlansStore((s) => s.updatePlanMeta);
  const duplicatePlan = usePlansStore((s) => s.duplicatePlan);
  const deletePlan = usePlansStore((s) => s.deletePlan);
  const addDay = usePlansStore((s) => s.addDay);
  const deleteDay = usePlansStore((s) => s.deleteDay);
  const addToast = useAppStore((s) => s.addToast);

  const plan = useMemo(() => plans.find((p) => p.id === planId), [plans, planId]);
  const bundle = useMemo(
    () => (planId ? planBundles[planId] ?? { days: [], tasks: [] } : { days: [], tasks: [] }),
    [planBundles, planId]
  );

  const [tab, setTab] = useState<TrackerTab>('days');
  const [editMode, setEditMode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [addDaysAiOpen, setAddDaysAiOpen] = useState(false);
  const [confirmDeletePlanOpen, setConfirmDeletePlanOpen] = useState(false);
  const [deletingPlan, setDeletingPlan] = useState(false);
  const [dayToDelete, setDayToDelete] = useState<{ dayDoc: PlanDayDoc; taskCount: number } | null>(
    null
  );

  // Add day inline form
  const [addingDay, setAddingDay] = useState(false);
  const [newDayTitle, setNewDayTitle] = useState('');
  const [newDayGoal, setNewDayGoal] = useState('');
  const [newDayCheckpoint, setNewDayCheckpoint] = useState('');

  // Search & filters
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [onlyHasNotes, setOnlyHasNotes] = useState(false);
  const [onlyRevision, setOnlyRevision] = useState(false);

  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>(() => {
    const paramDay = Number(searchParams.get('day'));
    if (paramDay >= 1) return { [paramDay]: true };
    return { 1: true };
  });

  useEffect(() => {
    if (!planId) return;
    setActivePlanId(planId);
    markPlanOpened(planId);
    return () => setActivePlanId(null);
  }, [planId, setActivePlanId, markPlanOpened]);

  // Auto-expand today's day (or ?day=N) when plan loads
  useEffect(() => {
    const paramDay = Number(searchParams.get('day'));
    if (paramDay >= 1) {
      setExpandedDays((prev) => ({ ...prev, [paramDay]: true }));
      return;
    }
    if (plan?.startDate) {
      const todayDay = getTodayPlanDay(plan.startDate, toDateKey());
      if (todayDay >= 1 && todayDay <= Math.max(1, plan.totalDays)) {
        setExpandedDays((prev) => ({ ...prev, [todayDay]: true }));
      }
    }
  }, [plan?.id, plan?.startDate, plan?.totalDays, searchParams]);

  const today = toDateKey();
  const todayPlanDay = plan?.startDate ? getTodayPlanDay(plan.startDate, today) : -1;

  const topicsList = useMemo(() => {
    const set = new Set<string>();
    for (const t of bundle.tasks) {
      if (t.topic) set.add(t.topic);
    }
    return Array.from(set).sort();
  }, [bundle.tasks]);

  const backlogCount = useMemo(() => {
    if (!plan) return 0;
    return bundle.tasks.filter((t) => isPlanTaskEffectiveBacklog(t, plan.startDate, today)).length;
  }, [bundle.tasks, plan, today]);

  const dueRevisionsCount = useMemo(
    () =>
      bundle.tasks.filter(
        (t) => t.status === 'done' && t.nextRevisionDate && t.nextRevisionDate <= today
      ).length,
    [bundle.tasks, today]
  );

  const notesCount = useMemo(
    () => bundle.tasks.filter((t) => hasPlanTaskNotes(t)).length,
    [bundle.tasks]
  );

  const filteredTasksByDay = useMemo(() => {
    const map: Record<number, PlanTaskDoc[]> = {};
    if (!plan) return map;
    const q = search.trim().toLowerCase();

    for (const t of bundle.tasks) {
      const effStatus = getPlanTaskEffectiveStatus(t, plan.startDate, today);
      if (statusFilter !== 'all' && effStatus !== statusFilter) continue;
      if (topicFilter !== 'all' && (t.topic || '') !== topicFilter) continue;
      if (typeFilter !== 'all' && t.type !== typeFilter) continue;
      if (onlyHasNotes && !hasPlanTaskNotes(t)) continue;
      if (onlyRevision && !t.needsRevision) continue;
      if (q) {
        const hay = [
          t.title,
          t.topic || '',
          t.type,
          t.source || '',
          t.planNotes || '',
          t.approach,
          t.learnings,
          t.mistakes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }

      const effDay = getPlanTaskEffectiveDay(t);
      if (!map[effDay]) map[effDay] = [];
      map[effDay].push(t);
    }

    for (const key of Object.keys(map)) {
      map[Number(key)].sort((a, b) => a.order - b.order);
    }
    return map;
  }, [
    plan,
    bundle.tasks,
    today,
    search,
    statusFilter,
    topicFilter,
    typeFilter,
    onlyHasNotes,
    onlyRevision,
  ]);

  const sortedDays = useMemo(
    () => [...bundle.days].sort((a, b) => a.day - b.day),
    [bundle.days]
  );

  const visibleDays = useMemo(() => {
    const hasFilter =
      Boolean(search.trim()) ||
      statusFilter !== 'all' ||
      topicFilter !== 'all' ||
      typeFilter !== 'all' ||
      onlyHasNotes ||
      onlyRevision;
    if (!hasFilter) return sortedDays;
    return sortedDays.filter((d) => (filteredTasksByDay[d.day]?.length ?? 0) > 0);
  }, [
    sortedDays,
    filteredTasksByDay,
    search,
    statusFilter,
    topicFilter,
    typeFilter,
    onlyHasNotes,
    onlyRevision,
  ]);

  if (!plan) {
    return (
      <div className="space-y-4">
        <PageHeader
          section="Plans"
          title="Plan not found"
          subtitle="This plan may have been deleted or hasn't finished syncing yet."
          action={
            <ButtonLink to="/plans" variant="secondary" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Plans</span>
            </ButtonLink>
          }
        />
        <EmptyState
          title="No matching plan"
          description="Return to Plans to open an active tracker or import a new one."
          action={
            <ButtonLink to="/plans" size="sm">
              Go to Plans
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!renameValue.trim()) return;
    await updatePlanMeta(plan.id, {
      title: renameValue.trim().slice(0, PLAN_LIMITS.maxTitleLength),
    });
    setRenameOpen(false);
    addToast('Plan renamed', 'success');
  };

  const handleAddDaySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newDayTitle.trim()) return;
    await addDay(plan.id, {
      title: newDayTitle.trim(),
      goal: newDayGoal.trim() || null,
      checkpoint: newDayCheckpoint.trim() || null,
    });
    setNewDayTitle('');
    setNewDayGoal('');
    setNewDayCheckpoint('');
    setAddingDay(false);
    addToast('Day added', 'success');
  };

  const handleExportJson = (includeProgress: boolean) => {
    const payload = buildPlanSchemaExportJson(
      plan,
      bundle.days,
      bundle.tasks,
      includeProgress
    );
    const slug = plan.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'plan';
    downloadTextFile(
      `${slug}${includeProgress ? '-with-progress' : ''}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setMenuOpen(false);
    addToast('Plan JSON downloaded', 'success');
  };

  const handleExportMarkdown = () => {
    const md = exportPlanNotesAsMarkdown(plan, bundle.days, bundle.tasks);
    const slug = plan.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'plan';
    downloadTextFile(`${slug}-notes.md`, md, 'text/markdown');
    setMenuOpen(false);
    addToast('Markdown notes exported', 'success');
  };

  const handleDuplicate = async () => {
    setMenuOpen(false);
    const copy = await duplicatePlan(plan.id);
    if (copy) {
      addToast(`Duplicated "${plan.title}"`, 'success');
      navigate(`/plans/${copy.id}`);
    }
  };

  const handleArchiveToggle = async () => {
    setMenuOpen(false);
    const nextStatus = plan.status === 'archived' ? 'active' : 'archived';
    await updatePlanMeta(plan.id, { status: nextStatus });
    addToast(
      nextStatus === 'archived' ? 'Plan archived' : 'Plan restored to active',
      'info'
    );
  };

  const handleConfirmDeletePlan = async () => {
    setDeletingPlan(true);
    try {
      await deletePlan(plan.id);
      addToast(`Deleted "${plan.title}"`, 'info');
      navigate('/plans');
    } finally {
      setDeletingPlan(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <ButtonLink to="/plans" variant="ghost" size="sm">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Plans</span>
          </ButtonLink>

          <div className="flex items-center gap-2 flex-wrap">
            <Button size="sm" variant="secondary" onClick={() => setAddDaysAiOpen(true)}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Add more days with AI</span>
            </Button>

            <Button
              size="sm"
              variant={editMode ? 'primary' : 'secondary'}
              onClick={() => setEditMode((v) => !v)}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{editMode ? 'Done editing' : 'Edit'}</span>
            </Button>

            <div className="relative">
              <Button
                size="sm"
                variant="secondary"
                aria-label="Plan actions menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <MoreHorizontal className="w-4 h-4" />
              </Button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-xl p-1.5 z-40 space-y-0.5 text-xs"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRenameValue(plan.title);
                      setRenameOpen(true);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-left font-medium"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Rename plan</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExportJson(false)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-left font-medium"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export schema JSON</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExportJson(true)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-left font-medium"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON + progress</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExportMarkdown}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-left font-medium"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Export notes (Markdown)</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleDuplicate()}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-left font-medium"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>Duplicate plan</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleArchiveToggle()}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-left font-medium"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{plan.status === 'archived' ? 'Unarchive plan' : 'Archive plan'}</span>
                  </button>
                  <div className="my-1 border-t border-[var(--border-subtle)]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmDeletePlanOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-left font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete plan</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <Card padding="md" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone="green">{PLAN_CATEGORY_LABELS[plan.category]}</Tag>
              {plan.status !== 'active' && <Tag tone="neutral">{plan.status}</Tag>}
              {plan.tags.map((tag) => (
                <Tag key={tag} tone="neutral">
                  #{tag}
                </Tag>
              ))}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {plan.title}
            </h1>

            {plan.description && (
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-2xl">
                {plan.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
              <label className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                <span className="font-semibold">Start date:</span>
                <input
                  type="date"
                  aria-label="Plan start date"
                  value={plan.startDate ?? ''}
                  onChange={(e) =>
                    void updatePlanMeta(plan.id, { startDate: e.target.value || null })
                  }
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                />
              </label>
              <span className="text-[var(--text-muted)]">
                {plan.totalDays} day{plan.totalDays === 1 ? '' : 's'} · {plan.doneTasks}/
                {plan.totalTasks} tasks done
              </span>
            </div>
          </div>

          <div className="shrink-0 self-start md:self-center dsa-themed">
            <ProgressRing
              done={plan.doneTasks}
              total={plan.totalTasks}
              size={96}
              strokeWidth={9}
              label="Done"
            />
          </div>
        </Card>
      </div>

      {/* Inline rename modal */}
      {renameOpen && (
        <Card padding="sm" className="border-[var(--btn-primary)]">
          <form onSubmit={(e) => void handleRenameSubmit(e)} className="flex flex-wrap gap-2 items-center">
            <input
              type="text"
              required
              maxLength={PLAN_LIMITS.maxTitleLength}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              aria-label="New plan title"
              autoFocus
              className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-sm"
            />
            <Button type="submit" size="sm">
              Save title
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
          </form>
        </Card>
      )}

      {/* Active Timer Bar */}
      <PlanTimerBar />

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Plan tracker sections"
        className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-2"
      >
        {(
          [
            { id: 'days', label: 'Days', icon: ListChecks, count: null },
            { id: 'backlog', label: 'Backlog', icon: ClockAlert, count: backlogCount },
            { id: 'revisions', label: 'Revisions', icon: RefreshCw, count: dueRevisionsCount },
            { id: 'dashboard', label: 'Dashboard', icon: BarChart3, count: null },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold transition ${
                active
                  ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.count !== null && t.count > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB: DAYS */}
      {tab === 'days' && (
        <div className="space-y-4">
          {/* Search & Filter bar */}
          <Card padding="sm" className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tasks, topics, notes..."
                  aria-label="Search plan tasks"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-9 pr-3 py-2 text-xs sm:text-sm text-[var(--text-primary)]"
                />
              </div>

              <Button
                size="sm"
                variant={showFilters ? 'primary' : 'secondary'}
                onClick={() => setShowFilters((v) => !v)}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters</span>
              </Button>

              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const next: Record<number, boolean> = {};
                  for (const d of sortedDays) next[d.day] = true;
                  setExpandedDays(next);
                }}
              >
                Expand all
              </Button>

              <Button size="sm" variant="secondary" onClick={() => setExpandedDays({})}>
                Collapse
              </Button>
            </div>

            {showFilters && (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    aria-label="Filter by task status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
                  >
                    <option value="all">All statuses</option>
                    <option value="todo">Todo</option>
                    <option value="inprogress">In Progress</option>
                    <option value="done">Done</option>
                    <option value="backlog">Backlog</option>
                    <option value="skipped">Skipped</option>
                  </select>

                  <select
                    aria-label="Filter by topic"
                    value={topicFilter}
                    onChange={(e) => setTopicFilter(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
                  >
                    <option value="all">All topics</option>
                    {topicsList.map((tp) => (
                      <option key={tp} value={tp}>
                        {tp}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by task type"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
                  >
                    <option value="all">All types</option>
                    {TASK_TYPES.map((tp) => (
                      <option key={tp} value={tp}>
                        {tp}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setOnlyHasNotes((v) => !v)}
                    className={`px-2.5 py-1 rounded-full border font-medium ${
                      onlyHasNotes
                        ? 'bg-[var(--tag-green-bg)] border-[var(--border-strong)] text-[var(--tag-green-text)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Has notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyRevision((v) => !v)}
                    className={`px-2.5 py-1 rounded-full border font-medium ${
                      onlyRevision
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Needs revision
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('all');
                      setTopicFilter('all');
                      setTypeFilter('all');
                      setOnlyHasNotes(false);
                      setOnlyRevision(false);
                    }}
                    className="ml-auto text-[var(--tag-green-text)] hover:underline font-semibold"
                  >
                    Reset filters
                  </button>
                </div>
              </div>
            )}
          </Card>

          {/* Day Cards */}
          {visibleDays.length === 0 ? (
            <EmptyState
              title="No matching days or tasks"
              description="Adjust your search or filters, or add a new day to this plan."
            />
          ) : (
            <div className="space-y-3">
              {visibleDays.map((dayDoc) => {
                const dayTasks = filteredTasksByDay[dayDoc.day] || [];
                const hasQuery = Boolean(search.trim());
                return (
                  <PlanDayCard
                    key={dayDoc.id}
                    planId={plan.id}
                    planStartDate={plan.startDate}
                    dayDoc={dayDoc}
                    tasks={dayTasks}
                    isToday={dayDoc.day === todayPlanDay}
                    isOpen={Boolean(expandedDays[dayDoc.day] ?? hasQuery)}
                    editMode={editMode}
                    totalDays={sortedDays.length}
                    onToggleOpen={() =>
                      setExpandedDays((prev) => ({
                        ...prev,
                        [dayDoc.day]: !prev[dayDoc.day],
                      }))
                    }
                    onRequestDeleteDay={(dd, taskCount) =>
                      setDayToDelete({ dayDoc: dd, taskCount })
                    }
                  />
                );
              })}
            </div>
          )}

          {/* Add new day */}
          {addingDay ? (
            <Card padding="md">
              <form onSubmit={(e) => void handleAddDaySubmit(e)} className="space-y-3">
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  Add Day {sortedDays.length + 1}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    maxLength={PLAN_LIMITS.maxDayTitleLength}
                    value={newDayTitle}
                    onChange={(e) => setNewDayTitle(e.target.value)}
                    placeholder="Day title (e.g. Trees & Graphs)"
                    autoFocus
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs sm:text-sm"
                  />
                  <input
                    type="text"
                    maxLength={PLAN_LIMITS.maxGoalLength}
                    value={newDayGoal}
                    onChange={(e) => setNewDayGoal(e.target.value)}
                    placeholder="Day goal (optional)"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <input
                  type="text"
                  maxLength={PLAN_LIMITS.maxCheckpointLength}
                  value={newDayCheckpoint}
                  onChange={(e) => setNewDayCheckpoint(e.target.value)}
                  placeholder="Checkpoint self-test question (optional)"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs sm:text-sm"
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setAddingDay(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm">
                    Add day
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <div className="flex justify-start">
              <Button size="sm" variant="secondary" onClick={() => setAddingDay(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add day</span>
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB: BACKLOG */}
      {tab === 'backlog' && <PlanBacklogTab plan={plan} tasks={bundle.tasks} />}

      {/* TAB: REVISIONS */}
      {tab === 'revisions' && <PlanRevisionsTab plan={plan} tasks={bundle.tasks} />}

      {/* TAB: DASHBOARD */}
      {tab === 'dashboard' && (
        <PlanDashboardTab plan={plan} days={bundle.days} tasks={bundle.tasks} />
      )}

      {/* Notes Drawer */}
      <PlanTaskNotesDrawer />

      {/* Add more days with AI */}
      <AddDaysWithAiModal
        open={addDaysAiOpen}
        planId={plan.id}
        planTitle={plan.title}
        nextDayNumber={sortedDays.length + 1}
        existingTopics={topicsList}
        onClose={() => setAddDaysAiOpen(false)}
      />

      {/* Delete Plan Confirmation Modal */}
      <ConfirmModal
        open={confirmDeletePlanOpen}
        danger
        loading={deletingPlan}
        title={`Delete "${plan.title}"?`}
        description={formatPlanDeleteDescription(
          bundle.days.length,
          bundle.tasks.length,
          notesCount
        )}
        confirmLabel="Delete plan"
        onConfirm={() => void handleConfirmDeletePlan()}
        onCancel={() => setConfirmDeletePlanOpen(false)}
      />

      {/* Delete Day Confirmation Modal */}
      <ConfirmModal
        open={Boolean(dayToDelete)}
        danger
        title={
          dayToDelete
            ? `Delete Day ${dayToDelete.dayDoc.day}: "${dayToDelete.dayDoc.title}"?`
            : ''
        }
        description={
          dayToDelete
            ? `This deletes Day ${dayToDelete.dayDoc.day} and ${dayToDelete.taskCount} task(s) inside it, and renumbers the remaining days.`
            : ''
        }
        confirmLabel="Delete day"
        onConfirm={async () => {
          if (!dayToDelete) return;
          await deleteDay(plan.id, dayToDelete.dayDoc.id);
          setDayToDelete(null);
          addToast('Day deleted', 'info');
        }}
        onCancel={() => setDayToDelete(null)}
      />
    </div>
  );
}
