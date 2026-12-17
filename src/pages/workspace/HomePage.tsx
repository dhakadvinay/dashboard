import { FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Code2,
  ExternalLink,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  CheckRow,
  DateTile,
  EmptyState,
  PageHeader,
  SectionTitle,
  Tag,
  TagTone,
} from '../../components/ui';
import { ProfileIntroModal } from '../../components/ProfileIntroModal';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useCourseworkStore } from '../../store/useCourseworkStore';
import { useEventsStore } from '../../store/useEventsStore';
import { useWebDevStore } from '../../store/useWebDevStore';
import { useHobbiesStore } from '../../store/useHobbiesStore';
import { usePlansStore } from '../../features/plans/store/usePlansStore';
import { getPlanTaskEffectiveDay } from '../../features/plans/lib/planUtils';
import { useAppStore } from '../../features/dsa/store/useAppStore';
import { useAllProblems } from '../../features/dsa/hooks/useAllProblems';
import { addDays, getTodayPlanDay, parseDateKey, toDateKey } from '../../features/dsa/lib/date';
import { getEffectiveDay, isEffectiveBacklog } from '../../features/dsa/lib/progressUtils';
import { sanitizeHttpUrl } from '../../lib/urlUtils';
import { SAMPLE_PRIORITIES, SAMPLE_UPCOMING_ITEMS } from '../../data/sampleWorkspace';
import { PriorityTag } from '../../types/workspace';

function getTimeGreeting(): { phrase: string; emoji: string } {
  const hr = new Date().getHours();
  if (hr < 12) return { phrase: 'GOOD MORNING', emoji: '☀️' };
  if (hr < 17) return { phrase: 'GOOD AFTERNOON', emoji: '🌿' };
  return { phrase: 'GOOD EVENING', emoji: '🌙' };
}

function tagToTone(tag: PriorityTag): TagTone {
  if (tag === 'BUILD') return 'lavender';
  if (tag === 'LIFE') return 'peach';
  return 'green';
}

export function HomePage() {
  const profile = useWorkspaceStore((s) => s.profile);
  const preferences = useWorkspaceStore((s) => s.preferences);
  const priorities = useWorkspaceStore((s) => s.priorities);
  const addPriority = useWorkspaceStore((s) => s.addPriority);
  const togglePriority = useWorkspaceStore((s) => s.togglePriority);
  const updatePriority = useWorkspaceStore((s) => s.updatePriority);
  const deletePriority = useWorkspaceStore((s) => s.deletePriority);

  const dsaSettings = useAppStore((s) => s.settings);
  const dsaProgress = useAppStore((s) => s.progress);
  const focusedProblemId = useAppStore((s) => s.focusedProblemId);
  const activeTimer = useAppStore((s) => s.activeTimer);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const allProblems = useAllProblems();

  const courses = useCourseworkStore((s) => s.courses);
  const courseDetails = useCourseworkStore((s) => s.courseDetails);
  const lastOpenedCourseId = useCourseworkStore((s) => s.lastOpenedCourseId);
  const manualEvents = useEventsStore((s) => s.events);
  const icalEvents = useEventsStore((s) => s.icalEvents);
  const webdevProjects = useWebDevStore((s) => s.projects);
  const webdevFolders = useWebDevStore((s) => s.folders);
  const webdevItems = useWebDevStore((s) => s.items);
  const hobbyCategories = useHobbiesStore((s) => s.categories);
  const plans = usePlansStore((s) => s.plans);
  const planBundles = usePlansStore((s) => s.planBundles);

  const [introOpen, setIntroOpen] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskArea, setNewTaskArea] = useState('Study');
  const [newTaskTag, setNewTaskTag] = useState<PriorityTag>('STUDY');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [showAllFocus, setShowAllFocus] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const nowDate = useMemo(() => new Date(), []);
  const [calYear, setCalYear] = useState(() => nowDate.getFullYear());
  const [calMonth, setCalMonth] = useState(() => nowDate.getMonth());

  // Pull live DSA focus items without duplicating DSA logic
  const dsaFocus = useMemo(() => {
    const today = toDateKey();
    const todayPlanDay = getTodayPlanDay(dsaSettings.planStartDate, today);
    let doneCount = 0;
    let dueRevisions = 0;
    let backlogCount = 0;
    const items: Array<{ id: string; title: string; meta: string }> = [];

    for (const p of allProblems) {
      const prog = dsaProgress[p.id];
      const isDone = prog?.status === 'done';
      if (isDone) doneCount += 1;

      const isRevDue = Boolean(isDone && prog?.nextRevisionDate && prog.nextRevisionDate <= today);
      if (isRevDue) {
        dueRevisions += 1;
        if (items.length < 3) {
          items.push({ id: p.id, title: p.title, meta: `DSA · Due revision (${p.pattern})` });
        }
        continue;
      }

      const isBacklog = isEffectiveBacklog(p, prog, dsaSettings.planStartDate, today);
      if (isBacklog) backlogCount += 1;

      if (!isDone && prog?.status !== 'skipped' && !isBacklog && getEffectiveDay(p, prog) === todayPlanDay) {
        if (items.length < 3) {
          items.push({ id: p.id, title: p.title, meta: `DSA · Today's plan (${p.topic})` });
        }
      }
    }

    return {
      doneCount,
      totalCount: allProblems.length,
      dueRevisions,
      backlogCount,
      items,
    };
  }, [allProblems, dsaProgress, dsaSettings.planStartDate]);

  const plansFocus = useMemo(() => {
    const today = toDateKey();
    const items: Array<{
      id: string;
      planId: string;
      day: number;
      title: string;
      planTitle: string;
      meta: string;
    }> = [];

    for (const plan of plans) {
      if (plan.status !== 'active') continue;
      const bundle = planBundles[plan.id];
      if (!bundle) continue;
      const todayPlanDay = plan.startDate ? getTodayPlanDay(plan.startDate, today) : -1;

      for (const task of bundle.tasks) {
        if (items.length >= 6) break;
        const effDay = getPlanTaskEffectiveDay(task);
        const isRevDue = Boolean(
          task.status === 'done' && task.nextRevisionDate && task.nextRevisionDate <= today
        );
        if (isRevDue) {
          items.push({
            id: `${plan.id}-${task.id}-rev`,
            planId: plan.id,
            day: effDay,
            title: task.title,
            planTitle: plan.title,
            meta: `Due revision · Day ${effDay}${task.topic ? ` · ${task.topic}` : ''}`,
          });
          continue;
        }
        if (
          task.status !== 'done' &&
          task.status !== 'skipped' &&
          plan.startDate &&
          effDay === todayPlanDay
        ) {
          items.push({
            id: `${plan.id}-${task.id}`,
            planId: plan.id,
            day: effDay,
            title: task.title,
            planTitle: plan.title,
            meta: `Due today · Day ${effDay}${task.topic ? ` · ${task.topic}` : ''}`,
          });
        }
      }
    }
    return items;
  }, [plans, planBundles]);

  const continueProblem = useMemo(() => {
    const targetId = activeTimer?.problemId || focusedProblemId;
    if (!targetId) return null;
    return allProblems.find((p) => p.id === targetId) ?? null;
  }, [activeTimer?.problemId, focusedProblemId, allProblems]);

  const continueCourse = useMemo(() => {
    if (!lastOpenedCourseId) return null;
    return courses.find((c) => c.id === lastOpenedCourseId) ?? null;
  }, [courses, lastOpenedCourseId]);

  const courseworkSummary = useMemo(() => {
    const today = toDateKey();
    const weekEnd = addDays(today, 7);
    const upcoming: Array<{
      id: string;
      href: string;
      title: string;
      area: string;
      dueDate: string;
      dayNum: number;
      monthShort: string;
      tone: 'green' | 'lavender' | 'peach';
    }> = [];
    const eventDateKeys = new Set<string>();
    let dueThisWeek = 0;

    for (const c of courses) {
      const det = courseDetails[c.id];
      for (const a of det?.assignments ?? []) {
        if (a.dueDate) eventDateKeys.add(a.dueDate);
        if (a.status !== 'todo' && a.status !== 'inprogress') continue;
        if (a.dueDate && a.dueDate >= today && a.dueDate <= weekEnd) {
          dueThisWeek += 1;
        }
        if (a.dueDate && a.dueDate >= today) {
          const dt = parseDateKey(a.dueDate);
          upcoming.push({
            id: `cw-${c.id}-${a.id}`,
            href: `/coursework/${c.id}?tab=assignments`,
            title: a.title,
            area: `${c.code || c.name} · Coursework`,
            dueDate: a.dueDate,
            dayNum: dt.getDate(),
            monthShort: dt.toLocaleDateString(undefined, { month: 'short' }),
            tone: 'green',
          });
        }
      }
    }

    for (const ev of manualEvents) {
      const dk = ev.start.slice(0, 10);
      if (dk) eventDateKeys.add(dk);
      if (dk && dk >= today) {
        const dt = parseDateKey(dk);
        upcoming.push({
          id: `ev-${ev.id}`,
          href: '/calendar',
          title: ev.title,
          area: `Calendar · ${ev.type}`,
          dueDate: dk,
          dayNum: dt.getDate(),
          monthShort: dt.toLocaleDateString(undefined, { month: 'short' }),
          tone: ev.type === 'project' ? 'lavender' : ev.type === 'personal' ? 'peach' : 'green',
        });
      }
    }

    for (const iev of icalEvents) {
      const dk = iev.start.slice(0, 10);
      if (dk) eventDateKeys.add(dk);
      if (dk && dk >= today) {
        const dt = parseDateKey(dk);
        upcoming.push({
          id: `ics-${iev.id}`,
          href: '/calendar',
          title: iev.title,
          area: `${iev.calendarName} · iCal`,
          dueDate: dk,
          dayNum: dt.getDate(),
          monthShort: dt.toLocaleDateString(undefined, { month: 'short' }),
          tone: 'peach',
        });
      }
    }

    for (const plan of plans) {
      if (plan.status !== 'active' || !plan.startDate) continue;
      const bundle = planBundles[plan.id];
      if (!bundle) continue;
      for (const t of bundle.tasks) {
        if (t.status === 'skipped') continue;
        const dk = addDays(plan.startDate, getPlanTaskEffectiveDay(t) - 1);
        eventDateKeys.add(dk);
      }
    }

    upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return {
      courseCount: courses.length,
      dueThisWeek,
      upcoming: upcoming.slice(0, 4),
      eventDateKeys,
    };
  }, [courses, courseDetails, manualEvents, icalEvents, plans, planBundles]);

  const hasRealUserData =
    priorities.length > 0 ||
    courses.length > 0 ||
    manualEvents.length > 0 ||
    icalEvents.length > 0 ||
    webdevProjects.length > 0 ||
    webdevFolders.length > 0 ||
    webdevItems.length > 0 ||
    hobbyCategories.length > 0 ||
    plans.length > 0 ||
    dsaFocus.doneCount > 0 ||
    dsaFocus.dueRevisions > 0 ||
    Boolean(profile.name.trim()) ||
    Boolean(profile.bio.trim());

  const showSamples = !preferences.hideSampleContent && !hasRealUserData;

  const greeting = getTimeGreeting();
  const eyebrow = profile.name.trim()
    ? `${greeting.phrase}, ${profile.name.trim().toUpperCase()} ${greeting.emoji}`
    : `${greeting.phrase} ${greeting.emoji}`;

  const safePhotoUrl = !imgFailed ? sanitizeHttpUrl(profile.photoUrl) : null;

  const validatedLinks = useMemo(() => {
    const entries: Array<{ label: string; url: string | null }> = [
      { label: 'GitHub', url: sanitizeHttpUrl(profile.links.github) },
      { label: 'LinkedIn', url: sanitizeHttpUrl(profile.links.linkedin) },
      { label: 'Portfolio', url: sanitizeHttpUrl(profile.links.portfolio) },
      { label: 'LeetCode', url: sanitizeHttpUrl(profile.links.leetcode) },
    ];
    return entries.filter((e): e is { label: string; url: string } => Boolean(e.url));
  }, [profile.links]);

  const handleAddPriority = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    await addPriority({
      text: newTaskText,
      area: newTaskArea,
      tag: newTaskTag,
    });
    setNewTaskText('');
    setShowAddForm(false);
  };

  const handleSaveEdit = async (id: string) => {
    if (editingText.trim()) {
      await updatePriority(id, { text: editingText.trim() });
    }
    setEditingId(null);
    setEditingText('');
  };

  // Compact month grid calculation
  const calendarGrid = useMemo(() => {
    const startSunday = preferences.weekStartsOn === 'sunday';
    const firstOfMonth = new Date(calYear, calMonth, 1);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const rawDow = firstOfMonth.getDay(); // 0=Sun..6=Sat
    const leadingBlanks = startSunday ? rawDow : rawDow === 0 ? 6 : rawDow - 1;

    const cells: Array<{ day: number | null; isToday: boolean; hasDot: boolean }> = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ day: null, isToday: false, hasDot: false });
    }

    const todayObj = new Date();
    const isCurrentMonth =
      todayObj.getFullYear() === calYear && todayObj.getMonth() === calMonth;

    const sampleDotDays = showSamples
      ? new Set(
          SAMPLE_UPCOMING_ITEMS.map((item) => {
            const dt = new Date();
            dt.setDate(dt.getDate() + item.dayOffset);
            return dt.getFullYear() === calYear && dt.getMonth() === calMonth ? dt.getDate() : -1;
          })
        )
      : new Set<number>();

    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        isToday: isCurrentMonth && todayObj.getDate() === d,
        hasDot: showSamples ? sampleDotDays.has(d) : courseworkSummary.eventDateKeys.has(dk),
      });
    }

    const weekdays = startSunday
      ? ['S', 'M', 'T', 'W', 'T', 'F', 'S']
      : ['M', 'T', 'W', 'T', 'F', 'S'];

    const monthLabel = firstOfMonth.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });

    return { cells, weekdays, monthLabel };
  }, [calYear, calMonth, preferences.weekStartsOn, showSamples, courseworkSummary.eventDateKeys]);

  const upcomingPreview = useMemo(() => {
    if (!showSamples) return [];
    return SAMPLE_UPCOMING_ITEMS.map((item) => {
      const dt = new Date();
      dt.setDate(dt.getDate() + item.dayOffset);
      return {
        ...item,
        dayNum: dt.getDate(),
        monthShort: dt.toLocaleDateString(undefined, { month: 'short' }),
      };
    });
  }, [showSamples]);

  const visiblePriorities = showAllFocus ? priorities : priorities.slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        section="Home"
        title={preferences.pageHeading}
        subtitle={preferences.pageSubtitle}
        showDemoPill={showSamples}
        rightMeta={
          <div className="hidden sm:block text-right">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              {preferences.dashboardEyebrow}
            </div>
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              {preferences.dashboardSubtext}
            </div>
          </div>
        }
      />

      {/* Hero / Intro Banner */}
      <Banner
        tone="green"
        eyebrow={eyebrow}
        headline={profile.headline || 'Welcome to your corner of the web.'}
        description={`B.Tech CSE at ${profile.university || 'IIIT Hyderabad'} — ${
          profile.bio.trim()
            ? profile.bio.trim()
            : 'Add your bio, interests, and links to personalize this space.'
        }`}
        media={
          safePhotoUrl ? (
            <img
              src={safePhotoUrl}
              alt={profile.name ? `${profile.name}'s profile` : 'Profile avatar'}
              onError={() => setImgFailed(true)}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-black/10"
            />
          ) : undefined
        }
        action={
          <Button size="sm" onClick={() => setIntroOpen(true)}>
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit introduction</span>
          </Button>
        }
      />

      {(profile.interests.length > 0 || validatedLinks.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 -mt-2 px-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {profile.interests.map((tag) => (
              <Tag key={tag} tone="neutral">
                {tag}
              </Tag>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {validatedLinks.map((lnk) => (
              <a
                key={lnk.label}
                href={lnk.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-2 hover:underline"
              >
                <span>{lnk.label}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Main 2-column grid (2/3 left, 1/3 right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-2 space-y-6">
          <div className="space-y-3">
            <SectionTitle title="Your workspace" caption="Everything in one place" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link
                to="/coursework"
                className="group block rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 hover:border-[var(--border-strong)] transition shadow-[0_1px_2px_rgba(23,35,28,0.04)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <Tag tone="green">ACADEMICS</Tag>
                  <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition" />
                </div>
                <h3 className="text-base font-bold mt-3 text-[var(--text-primary)]">
                  Coursework &amp; CG
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {courseworkSummary.courseCount > 0
                    ? `${courseworkSummary.courseCount} course${
                        courseworkSummary.courseCount === 1 ? '' : 's'
                      } · ${courseworkSummary.dueThisWeek} due this week`
                    : 'Organize courses, notes, deadlines and resources.'}
                </p>
                <div className="mt-4 text-xs font-semibold text-[var(--tag-green-text)] inline-flex items-center gap-1">
                  <span>
                    {courseworkSummary.courseCount > 0 ? 'Open workspace' : 'Add your first course'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>

              <Link
                to="/webdev"
                className="group block rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 hover:border-[var(--border-strong)] transition shadow-[0_1px_2px_rgba(23,35,28,0.04)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <Tag tone="lavender">BUILD &amp; LEARN</Tag>
                  <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition" />
                </div>
                <h3 className="text-base font-bold mt-3 text-[var(--text-primary)]">
                  Web development
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {webdevProjects.length > 0 || webdevFolders.length > 0
                    ? `${webdevProjects.length} project${
                        webdevProjects.length === 1 ? '' : 's'
                      } · ${
                        webdevProjects.filter((p) => p.status === 'in_progress').length
                      } in progress`
                    : 'Keep projects, learning notes and ideas together.'}
                </p>
                <div className="mt-4 text-xs font-semibold text-[var(--tag-lavender-text)] inline-flex items-center gap-1">
                  <span>
                    {webdevProjects.length > 0 || webdevFolders.length > 0
                      ? 'Open workspace'
                      : 'Add your first project'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            </div>
          </div>

          {/* Focus Card */}
          <Card padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  A little focus goes a long way
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Your current priorities alongside today&apos;s DSA focus.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {priorities.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllFocus((v) => !v)}
                    className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {showAllFocus ? 'Show less' : `View all (${priorities.length})`}
                  </button>
                )}
                <Button size="sm" variant="secondary" onClick={() => setShowAddForm((v) => !v)}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add priority</span>
                </Button>
              </div>
            </div>

            {showAddForm && (
              <form
                onSubmit={(e) => void handleAddPriority(e)}
                className="rounded-xl bg-[var(--bg-subtle)] p-3 space-y-2.5 border border-[var(--border-subtle)]"
              >
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="What matters most next?"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={newTaskArea}
                    onChange={(e) => setNewTaskArea(e.target.value)}
                    placeholder="Area (e.g. OS, Project)"
                    className="flex-1 min-w-[120px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
                  />
                  <select
                    value={newTaskTag}
                    onChange={(e) => setNewTaskTag(e.target.value as PriorityTag)}
                    aria-label="Priority category"
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="STUDY">STUDY</option>
                    <option value="BUILD">BUILD</option>
                    <option value="LIFE">LIFE</option>
                  </select>
                  <Button type="submit" size="sm">
                    Add
                  </Button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[var(--border-subtle)]/60">
              {/* Active Plans due today & due revisions */}
              {plansFocus.map((item) => (
                <Link
                  key={`plan-${item.id}`}
                  to={`/plans/${item.planId}?day=${item.day}`}
                  className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl hover:bg-[var(--bg-subtle)]/70 transition"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] truncate">{item.meta}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Tag tone="lavender">{item.planTitle}</Tag>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </div>
                </Link>
              ))}

              {/* Live DSA items pulled from existing tracker */}
              {dsaFocus.items.map((item) => (
                <div
                  key={`dsa-${item.id}`}
                  className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl hover:bg-[var(--bg-subtle)]/70 transition"
                >
                  <button
                    type="button"
                    onClick={() => openDrawer(item.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] truncate">{item.meta}</div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <Tag tone="green">DSA</Tag>
                    <Link
                      to="/dsa"
                      aria-label="Open in DSA Tracker"
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}

              {/* Real user priority tasks */}
              {visiblePriorities.map((item) =>
                editingId === item.id ? (
                  <div key={item.id} className="flex items-center gap-2 py-2 px-3">
                    <input
                      type="text"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveEdit(item.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-sm"
                      autoFocus
                    />
                    <Button size="sm" onClick={() => void handleSaveEdit(item.id)}>
                      Save
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <CheckRow
                    key={item.id}
                    checked={item.done}
                    onToggle={() => void togglePriority(item.id)}
                    title={item.text}
                    meta={[item.area, item.note].filter(Boolean).join(' · ')}
                    tagLabel={item.tag}
                    tagTone={tagToTone(item.tag)}
                    trailing={
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditingText(item.text);
                          }}
                          aria-label={`Edit "${item.text}"`}
                          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deletePriority(item.id)}
                          aria-label={`Delete "${item.text}"`}
                          className="p-1 rounded text-[var(--text-muted)] hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    }
                  />
                )
              )}

              {/* Sample tasks only when no real tasks & sample mode enabled */}
              {priorities.length === 0 &&
                dsaFocus.items.length === 0 &&
                plansFocus.length === 0 &&
                showSamples && (
                <div className="space-y-1 pt-1">
                  <div className="px-3 pb-1 flex items-center justify-between">
                    <Tag tone="demo">SAMPLE TASKS</Tag>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Disappears as soon as you add your own
                    </span>
                  </div>
                  {SAMPLE_PRIORITIES.map((item) => (
                    <CheckRow
                      key={item.id}
                      checked={false}
                      onToggle={() => setShowAddForm(true)}
                      title={item.text}
                      meta={`${item.area} · ${item.note}`}
                      tagLabel={item.tag}
                      tagTone={tagToTone(item.tag)}
                    />
                  ))}
                </div>
              )}

              {/* True empty state if sample mode is hidden and no items */}
              {priorities.length === 0 &&
                dsaFocus.items.length === 0 &&
                plansFocus.length === 0 &&
                !showSamples && (
                <div className="pt-2">
                  <EmptyState
                    icon={<Sparkles className="w-4 h-4" />}
                    title="No priorities queued"
                    description="Add a small focus task for today or schedule questions in your DSA plan."
                    action={
                      <Button size="sm" onClick={() => setShowAddForm(true)}>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add first priority</span>
                      </Button>
                    }
                  />
                </div>
              )}
            </div>
          </Card>

          {/* Two smaller link cards side by side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              to="/hobbies"
              className="group rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 hover:border-[var(--border-strong)] transition flex items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <Tag tone="peach">LIFE</Tag>
                <div className="text-sm font-bold text-[var(--text-primary)] pt-1">
                  Make room for hobbies
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {hobbyCategories.length > 0
                    ? `${hobbyCategories.length} ${
                        hobbyCategories.length === 1 ? 'collection' : 'collections'
                      }`
                    : 'Interests, lists & recharge time'}
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0" />
            </Link>

            <Link
              to="/dsa"
              className="group rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 hover:border-[var(--border-strong)] transition flex items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <Tag tone="green">DSA TRACKER</Tag>
                <div className="text-sm font-bold text-[var(--text-primary)] pt-1">
                  Striver&apos;s 180 DSA Tracker
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {dsaFocus.doneCount}/{dsaFocus.totalCount} solved · {dsaFocus.dueRevisions} due rev
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0" />
            </Link>
          </div>

          {/* Continue where you left off (only shown if reliable real state exists) */}
          {(continueProblem || continueCourse) && (
            <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[var(--tag-green-bg)] text-[var(--tag-green-text)] flex items-center justify-center shrink-0">
                  <Code2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Continue where you left off
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {continueProblem ? continueProblem.title : continueCourse?.name}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {continueProblem ? (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openDrawer(continueProblem.id)}
                    >
                      Open notes
                    </Button>
                    <ButtonLink to="/dsa/plan" size="sm">
                      Go to plan
                    </ButtonLink>
                  </>
                ) : continueCourse ? (
                  <ButtonLink to={`/coursework/${continueCourse.id}`} size="sm">
                    Open course
                  </ButtonLink>
                ) : null}
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          {/* Compact Calendar Card */}
          <Card padding="md" className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">Calendar</h3>
                <p className="text-xs text-[var(--text-secondary)]">Keep your days in view</p>
              </div>
              <Link
                to="/calendar"
                aria-label="Open full Calendar"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {calendarGrid.monthLabel}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalMonth(11);
                      setCalYear((y) => y - 1);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  }}
                  aria-label="Previous month"
                  className="p-1 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalMonth(0);
                      setCalYear((y) => y + 1);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  }}
                  aria-label="Next month"
                  className="p-1 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarGrid.weekdays.map((wd, idx) => (
                <div
                  key={`${wd}-${idx}`}
                  className="text-[10px] font-semibold text-[var(--text-muted)] py-1"
                >
                  {wd}
                </div>
              ))}
              {calendarGrid.cells.map((cell, idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center justify-center h-8 text-xs font-medium"
                >
                  {cell.day !== null && (
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                        cell.isToday
                          ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)] font-bold'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      {cell.day}
                    </span>
                  )}
                  {cell.hasDot && !cell.isToday && (
                    <span className="w-1 h-1 rounded-full bg-[var(--tag-green-text)] -mt-0.5" />
                  )}
                </div>
              ))}
            </div>

            <Link
              to="/calendar"
              className="block rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs hover:bg-[var(--border-subtle)]/70 transition"
            >
              <div className="font-semibold text-[var(--text-primary)] flex items-center justify-between">
                <span>Connect Google Calendar</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                Bring your schedule here
              </div>
            </Link>
          </Card>

          {/* Coming Up Card */}
          <Card padding="md" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text-primary)]">Coming up</h3>
              {showSamples && <Tag tone="demo">SAMPLE</Tag>}
            </div>

            {courseworkSummary.upcoming.length > 0 ? (
              <div className="space-y-2.5">
                {courseworkSummary.upcoming.map((ev) => (
                  <Link
                    key={ev.id}
                    to={ev.href}
                    className="flex items-center gap-3 hover:opacity-85 transition"
                  >
                    <DateTile day={ev.dayNum} month={ev.monthShort} tone={ev.tone} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {ev.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate">{ev.area}</div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : upcomingPreview.length > 0 ? (
              <div className="space-y-2.5">
                {upcomingPreview.map((ev) => (
                  <div key={ev.id} className="flex items-center gap-3">
                    <DateTile day={ev.dayNum} month={ev.monthShort} tone={ev.tone} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {ev.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate">{ev.area}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Calendar className="w-4 h-4" />}
                title="Nothing upcoming yet"
                description="Manual events and Coursework deadlines will show here once added."
                action={
                  <ButtonLink to="/calendar" variant="secondary" size="sm">
                    Open calendar
                  </ButtonLink>
                }
              />
            )}

            <Link
              to="/calendar"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] pt-1"
            >
              <span>View calendar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </Card>
        </div>
      </div>

      <ProfileIntroModal open={introOpen} onClose={() => setIntroOpen(false)} />
    </div>
  );
}
