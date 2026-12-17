import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  HelpCircle,
  Plus,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import {
  Banner,
  Button,
  Card,
  DateTile,
  EmptyState,
  PageHeader,
  Tag,
  TagTone,
} from '../../components/ui';
import { EventFormModal } from '../../components/EventFormModal';
import { GoogleCalendarGuideModal } from '../../components/GoogleCalendarGuideModal';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useCourseworkStore } from '../../store/useCourseworkStore';
import { useEventsStore } from '../../store/useEventsStore';
import { useGoogleCalendarStore } from '../../store/useGoogleCalendarStore';
import { usePlansStore } from '../../features/plans/store/usePlansStore';
import { getPlanTaskEffectiveDay } from '../../features/plans/lib/planUtils';
import { useAppStore } from '../../features/dsa/store/useAppStore';
import { isGoogleCalendarConfigured } from '../../lib/googleCalendar';
import { parseIcsText } from '../../lib/icsParser';
import { sanitizeHttpUrl } from '../../lib/urlUtils';
import { addDays, formatShortDate, getDayDate, parseDateKey, toDateKey } from '../../features/dsa/lib/date';
import { SAMPLE_UPCOMING_ITEMS } from '../../data/sampleWorkspace';
import { EventType, ExternalCalendarEvent, WorkspaceEvent } from '../../types/workspace';

type CalendarViewMode = 'month' | 'week' | 'agenda';

interface UnifiedCalItem {
  id: string;
  title: string;
  dateKey: string; // YYYY-MM-DD
  timeLabel: string;
  badgeLabel: string;
  tone: TagTone;
  pillClass: string;
  sourceKind: 'manual' | 'coursework' | 'google' | 'ical' | 'plan';
  areaMeta: string;
  manualEvent?: WorkspaceEvent;
  courseworkMeta?: {
    courseId: string;
    courseName: string;
    status: string;
    notes: string;
  };
  externalEvent?: ExternalCalendarEvent;
  planMeta?: {
    planId: string;
    day: number;
  };
}

const MANUAL_PILL_STYLE: Record<EventType, { cls: string; tone: TagTone; label: string }> = {
  assignment: {
    cls: 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]',
    tone: 'green',
    label: 'Assignment',
  },
  project: {
    cls: 'bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)]',
    tone: 'lavender',
    label: 'Project',
  },
  exam: {
    cls: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200',
    tone: 'warning',
    label: 'Exam',
  },
  class: {
    cls: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200',
    tone: 'green',
    label: 'Class',
  },
  personal: {
    cls: 'bg-[var(--tag-peach-bg)] text-[var(--tag-peach-text)]',
    tone: 'peach',
    label: 'Personal',
  },
};

export function CalendarPage() {
  const navigate = useNavigate();
  const preferences = useWorkspaceStore((s) => s.preferences);
  const courses = useCourseworkStore((s) => s.courses);
  const courseDetails = useCourseworkStore((s) => s.courseDetails);
  const manualEvents = useEventsStore((s) => s.events);
  const icalEvents = useEventsStore((s) => s.icalEvents);
  const setIcalEvents = useEventsStore((s) => s.setIcalEvents);
  const clearIcalEvents = useEventsStore((s) => s.clearIcalEvents);
  const plans = usePlansStore((s) => s.plans);
  const planBundles = usePlansStore((s) => s.planBundles);
  const addToast = useAppStore((s) => s.addToast);

  const gcalStatus = useGoogleCalendarStore((s) => s.status);
  const gcalCalendars = useGoogleCalendarStore((s) => s.calendars);
  const gcalSelectedIds = useGoogleCalendarStore((s) => s.selectedCalendarIds);
  const gcalEventsByRange = useGoogleCalendarStore((s) => s.eventsByRange);
  const gcalActiveRangeKey = useGoogleCalendarStore((s) => s.activeRangeKey);
  const gcalLoading = useGoogleCalendarStore((s) => s.loadingEvents);
  const gcalError = useGoogleCalendarStore((s) => s.error);
  const gcalConnect = useGoogleCalendarStore((s) => s.connect);
  const gcalDisconnect = useGoogleCalendarStore((s) => s.disconnect);
  const gcalToggleCalendarId = useGoogleCalendarStore((s) => s.toggleCalendarId);
  const gcalEnsureEvents = useGoogleCalendarStore((s) => s.ensureEventsForRange);

  const [cursorDate, setCursorDate] = useState<string>(() => toDateKey());
  const [viewMode, setViewMode] = useState<CalendarViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'agenda' : 'month'
  );

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [modalInitialDate, setModalInitialDate] = useState<string | undefined>(undefined);
  const [editingEvent, setEditingEvent] = useState<WorkspaceEvent | null>(null);
  const [inspectingItem, setInspectingItem] = useState<UnifiedCalItem | null>(null);
  const [dayOverflow, setDayOverflow] = useState<{ dateKey: string; items: UnifiedCalItem[] } | null>(
    null
  );

  const [guideOpen, setGuideOpen] = useState(false);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [icalUrlInput, setIcalUrlInput] = useState('');
  const [icalLoading, setIcalLoading] = useState(false);
  const icsFileRef = useRef<HTMLInputElement>(null);

  const today = toDateKey();
  const parsedCursor = parseDateKey(cursorDate);
  const curYear = parsedCursor.getFullYear();
  const curMonth = parsedCursor.getMonth();

  // Compute visible date range for Month / Week / Agenda so Google Calendar caches & fetches cleanly
  const visibleRange = useMemo(() => {
    if (viewMode === 'month') {
      const start = new Date(curYear, curMonth, 1);
      start.setDate(start.getDate() - 7);
      const end = new Date(curYear, curMonth + 1, 0);
      end.setDate(end.getDate() + 7);
      return {
        timeMinIso: start.toISOString(),
        timeMaxIso: end.toISOString(),
      };
    }
    const startDt = parseDateKey(addDays(cursorDate, -7));
    const endDt = parseDateKey(addDays(cursorDate, 21));
    return {
      timeMinIso: startDt.toISOString(),
      timeMaxIso: endDt.toISOString(),
    };
  }, [viewMode, curYear, curMonth, cursorDate]);

  useEffect(() => {
    if (gcalStatus === 'connected') {
      void gcalEnsureEvents(visibleRange.timeMinIso, visibleRange.timeMaxIso);
    }
  }, [
    gcalStatus,
    visibleRange.timeMinIso,
    visibleRange.timeMaxIso,
    gcalSelectedIds,
    gcalEnsureEvents,
  ]);

  const googleEvents: ExternalCalendarEvent[] = useMemo(() => {
    if (gcalStatus !== 'connected' || !gcalActiveRangeKey) return [];
    return gcalEventsByRange[gcalActiveRangeKey] ?? [];
  }, [gcalStatus, gcalActiveRangeKey, gcalEventsByRange]);

  // Combine Manual + Coursework deadlines + Google + iCal events
  const allItems = useMemo(() => {
    const list: UnifiedCalItem[] = [];

    for (const ev of manualEvents) {
      const dateKey = ev.start.slice(0, 10);
      if (!dateKey) continue;
      const meta = MANUAL_PILL_STYLE[ev.type] || MANUAL_PILL_STYLE.personal;
      const timeLabel = ev.allDay ? 'All day' : ev.start.slice(11, 16) || 'Timed';
      list.push({
        id: `m-${ev.id}`,
        title: ev.title,
        dateKey,
        timeLabel,
        badgeLabel: meta.label,
        tone: meta.tone,
        pillClass: meta.cls,
        sourceKind: 'manual',
        areaMeta: `${meta.label} · ${timeLabel}`,
        manualEvent: ev,
      });
    }

    for (const course of courses) {
      const det = courseDetails[course.id];
      for (const a of det?.assignments ?? []) {
        if (!a.dueDate) continue;
        list.push({
          id: `cw-${course.id}-${a.id}`,
          title: a.title,
          dateKey: a.dueDate,
          timeLabel: 'Coursework',
          badgeLabel: 'Coursework',
          tone: 'green',
          pillClass: 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]',
          sourceKind: 'coursework',
          areaMeta: `${course.code || course.name} · Coursework`,
          courseworkMeta: {
            courseId: course.id,
            courseName: course.name,
            status: a.status,
            notes: a.notes,
          },
        });
      }
    }

    for (const gev of googleEvents) {
      const dateKey = gev.start.slice(0, 10);
      if (!dateKey) continue;
      const timeLabel = gev.allDay ? 'All day' : gev.start.slice(11, 16) || 'Timed';
      list.push({
        id: gev.id,
        title: gev.title,
        dateKey,
        timeLabel,
        badgeLabel: 'Google',
        tone: 'neutral',
        pillClass: 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200',
        sourceKind: 'google',
        areaMeta: `${gev.calendarName} · Google`,
        externalEvent: gev,
      });
    }

    for (const iev of icalEvents) {
      const dateKey = iev.start.slice(0, 10);
      if (!dateKey) continue;
      const timeLabel = iev.allDay ? 'All day' : iev.start.slice(11, 16) || 'Timed';
      list.push({
        id: iev.id,
        title: iev.title,
        dateKey,
        timeLabel,
        badgeLabel: 'iCal',
        tone: 'neutral',
        pillClass: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
        sourceKind: 'ical',
        areaMeta: `${iev.calendarName} · iCal`,
        externalEvent: iev,
      });
    }

    for (const plan of plans) {
      if (plan.status !== 'active' || !plan.startDate) continue;
      const bundle = planBundles[plan.id];
      if (!bundle) continue;

      for (const task of bundle.tasks) {
        if (task.status === 'skipped') continue;
        const effDay = getPlanTaskEffectiveDay(task);
        const dateKey = getDayDate(plan.startDate, effDay);
        list.push({
          id: `plan-task-${plan.id}-${task.id}`,
          title: task.title,
          dateKey,
          timeLabel: task.estMinutes ? `${task.estMinutes}m` : 'Plan task',
          badgeLabel: 'Plan',
          tone: 'lavender',
          pillClass: 'bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)]',
          sourceKind: 'plan',
          areaMeta: `${plan.title} · Day ${effDay}`,
          planMeta: { planId: plan.id, day: effDay },
        });
      }

      for (const d of bundle.days) {
        if (!d.checkpoint) continue;
        const dateKey = getDayDate(plan.startDate, d.day);
        list.push({
          id: `plan-cp-${plan.id}-${d.id}`,
          title: `Checkpoint: ${d.checkpoint}`,
          dateKey,
          timeLabel: 'Checkpoint',
          badgeLabel: 'Checkpoint',
          tone: 'peach',
          pillClass: 'bg-[var(--tag-peach-bg)] text-[var(--tag-peach-text)]',
          sourceKind: 'plan',
          areaMeta: `${plan.title} · Day ${d.day} self-test`,
          planMeta: { planId: plan.id, day: d.day },
        });
      }

      if (plan.totalDays >= 1) {
        const endDate = getDayDate(plan.startDate, plan.totalDays);
        list.push({
          id: `plan-end-${plan.id}`,
          title: `${plan.title} — Target finish`,
          dateKey: endDate,
          timeLabel: 'Milestone',
          badgeLabel: 'Milestone',
          tone: 'green',
          pillClass: 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]',
          sourceKind: 'plan',
          areaMeta: `${plan.title} · Day ${plan.totalDays}`,
          planMeta: { planId: plan.id, day: plan.totalDays },
        });
      }
    }

    return list.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.timeLabel.localeCompare(b.timeLabel));
  }, [manualEvents, courses, courseDetails, googleEvents, icalEvents, plans, planBundles]);

  const itemsByDate = useMemo(() => {
    const map: Record<string, UnifiedCalItem[]> = {};
    for (const item of allItems) {
      if (!map[item.dateKey]) map[item.dateKey] = [];
      map[item.dateKey].push(item);
    }
    return map;
  }, [allItems]);

  const hasRealEvents = allItems.length > 0;
  const showSamples = !hasRealEvents && !preferences.hideSampleContent;

  const upcomingItems = useMemo(() => {
    return allItems.filter((item) => item.dateKey >= today).slice(0, 6);
  }, [allItems, today]);

  const sampleUpcoming = useMemo(() => {
    if (!showSamples) return [];
    return SAMPLE_UPCOMING_ITEMS.map((item) => {
      const dt = new Date();
      dt.setDate(dt.getDate() + item.dayOffset);
      return {
        ...item,
        dateKey: toDateKey(dt),
        dayNum: dt.getDate(),
        monthShort: dt.toLocaleDateString(undefined, { month: 'short' }),
      };
    });
  }, [showSamples]);

  // Month grid cells
  const monthGrid = useMemo(() => {
    const startSunday = preferences.weekStartsOn === 'sunday';
    const first = new Date(curYear, curMonth, 1);
    const daysInMonth = new Date(curYear, curMonth + 1, 0).getDate();
    const rawDow = first.getDay();
    const leading = startSunday ? rawDow : rawDow === 0 ? 6 : rawDow - 1;
    const totalCells = Math.ceil((leading + daysInMonth) / 7) * 7;

    const cells: Array<{ dateKey: string | null; dayNum: number | null; inMonth: boolean }> = [];
    for (let i = 0; i < totalCells; i++) {
      const dayOffset = i - leading + 1;
      if (dayOffset < 1 || dayOffset > daysInMonth) {
        cells.push({ dateKey: null, dayNum: null, inMonth: false });
      } else {
        const dt = new Date(curYear, curMonth, dayOffset);
        cells.push({
          dateKey: toDateKey(dt),
          dayNum: dayOffset,
          inMonth: true,
        });
      }
    }

    const weekdays = startSunday
      ? ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
      : ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

    const heading = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    return { cells, weekdays, heading };
  }, [curYear, curMonth, preferences.weekStartsOn]);

  // Week days for Week view
  const weekDays = useMemo(() => {
    const startSunday = preferences.weekStartsOn === 'sunday';
    const dt = parseDateKey(cursorDate);
    const dow = dt.getDay();
    const diff = startSunday ? -dow : dow === 0 ? -6 : 1 - dow;
    const weekStart = addDays(cursorDate, diff);
    return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  }, [cursorDate, preferences.weekStartsOn]);

  const shiftCursor = (dir: -1 | 1) => {
    if (viewMode === 'month') {
      const dt = new Date(curYear, curMonth + dir, 1);
      setCursorDate(toDateKey(dt));
    } else {
      setCursorDate(addDays(cursorDate, dir * 7));
    }
  };

  const openNewEvent = (dateKey?: string) => {
    setEditingEvent(null);
    setModalInitialDate(dateKey || today);
    setEventModalOpen(true);
  };

  const handleItemClick = (item: UnifiedCalItem) => {
    if (item.sourceKind === 'manual' && item.manualEvent) {
      setEditingEvent(item.manualEvent);
      setEventModalOpen(true);
      return;
    }
    if (item.sourceKind === 'plan' && item.planMeta) {
      navigate(`/plans/${item.planMeta.planId}?day=${item.planMeta.day}`);
      return;
    }
    setInspectingItem(item);
  };

  const handleIcsUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseIcsText(text, file.name.replace(/\.ics$/i, ''));
      if (parsed.length === 0) {
        addToast('No events found inside that .ics file.', 'warning');
        return;
      }
      setIcalEvents(parsed);
      addToast(`Loaded ${parsed.length} events from ${file.name}`, 'success');
    } catch {
      addToast('Could not read .ics file.', 'error');
    }
  };

  const handleFetchIcalUrl = async (e: FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeHttpUrl(icalUrlInput);
    if (!safeUrl) {
      addToast('Enter a valid http:// or https:// iCal URL.', 'error');
      return;
    }
    setIcalLoading(true);
    try {
      const res = await fetch(safeUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const parsed = parseIcsText(text, 'iCal URL');
      if (parsed.length === 0) {
        addToast('Fetched calendar, but no events were found.', 'warning');
      } else {
        setIcalEvents(parsed);
        addToast(`Loaded ${parsed.length} events from iCal feed`, 'success');
      }
      setIcalUrlInput('');
    } catch {
      addToast(
        'Browser blocked or failed fetching the iCal URL (CORS). Export & upload the .ics file instead.',
        'warning'
      );
    } finally {
      setIcalLoading(false);
    }
  };

  const connectionBadge = (() => {
    if (gcalStatus === 'connected') return { label: 'CONNECTED', tone: 'green' as TagTone };
    if (gcalStatus === 'expired') return { label: 'EXPIRED', tone: 'warning' as TagTone };
    if (!isGoogleCalendarConfigured) return { label: 'SETUP NEEDED', tone: 'neutral' as TagTone };
    return { label: 'NOT CONNECTED', tone: 'neutral' as TagTone };
  })();

  return (
    <div className="space-y-6">
      <PageHeader
        section="Calendar"
        title="Calendar"
        subtitle="See the big picture and make room for what matters."
        showDemoPill={showSamples}
        action={
          <Button size="sm" onClick={() => openNewEvent(today)}>
            <Plus className="w-3.5 h-3.5" />
            <span>New event</span>
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* LEFT WIDE CALENDAR CARD (2/3) */}
        <Card padding="lg" className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                {viewMode === 'week'
                  ? `${formatShortDate(weekDays[0])} – ${formatShortDate(weekDays[6])}`
                  : monthGrid.heading}
              </h2>
              <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {viewMode.toUpperCase()} VIEW{showSamples ? ' · EXAMPLE' : ''}
                {gcalLoading ? ' · SYNCING GOOGLE...' : ''}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
                <button
                  type="button"
                  onClick={() => shiftCursor(-1)}
                  aria-label="Previous"
                  className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCursorDate(today)}
                  className="px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-lg"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftCursor(1)}
                  aria-label="Next"
                  className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <select
                aria-label="Calendar view mode"
                value={viewMode}
                onChange={(e) => setViewMode(e.target.value as CalendarViewMode)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                <option value="month">Month</option>
                <option value="week">Week</option>
                <option value="agenda">Agenda</option>
              </select>
            </div>
          </div>

          {/* MONTH VIEW */}
          {viewMode === 'month' && (
            <div className="space-y-2">
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {monthGrid.weekdays.map((wd) => (
                  <div
                    key={wd}
                    className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)] py-1"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthGrid.cells.map((cell, idx) => {
                  if (!cell.inMonth || !cell.dateKey || cell.dayNum === null) {
                    return (
                      <div
                        key={`blank-${idx}`}
                        className="min-h-[82px] sm:min-h-[96px] rounded-xl bg-[var(--bg-subtle)]/30"
                      />
                    );
                  }

                  const dayItems = itemsByDate[cell.dateKey] ?? [];
                  const isToday = cell.dateKey === today;

                  return (
                    <div
                      key={cell.dateKey}
                      onClick={() => openNewEvent(cell.dateKey!)}
                      className={`min-h-[82px] sm:min-h-[96px] rounded-xl border p-1.5 flex flex-col gap-1 cursor-pointer transition ${
                        isToday
                          ? 'bg-[var(--banner-green-bg)]/60 border-[var(--tag-green-text)]/30'
                          : 'bg-[var(--bg-subtle)]/45 border-[var(--border-subtle)]/60 hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold w-6 h-6 rounded-lg flex items-center justify-center ${
                            isToday
                              ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                      </div>

                      <div className="space-y-1 min-w-0">
                        {dayItems.slice(0, 2).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleItemClick(item);
                            }}
                            title={`${item.title} (${item.badgeLabel})`}
                            className={`w-full text-left px-1.5 py-0.5 rounded-md text-[10px] font-semibold truncate block ${item.pillClass}`}
                          >
                            {item.title}
                          </button>
                        ))}
                        {dayItems.length > 2 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDayOverflow({ dateKey: cell.dateKey!, items: dayItems });
                            }}
                            className="text-[10px] font-semibold text-[var(--text-secondary)] hover:underline px-1"
                          >
                            +{dayItems.length - 2} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* WEEK VIEW */}
          {viewMode === 'week' && (
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {weekDays.map((dk) => {
                const dt = parseDateKey(dk);
                const dayItems = itemsByDate[dk] ?? [];
                const isToday = dk === today;
                return (
                  <div
                    key={dk}
                    onClick={() => openNewEvent(dk)}
                    className={`rounded-xl border p-2.5 min-h-[140px] space-y-2 cursor-pointer transition ${
                      isToday
                        ? 'bg-[var(--banner-green-bg)]/50 border-[var(--tag-green-text)]/30'
                        : 'bg-[var(--bg-subtle)]/45 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                        {dt.toLocaleDateString(undefined, { weekday: 'short' })}
                      </span>
                      <span
                        className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${
                          isToday
                            ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {dt.getDate()}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {dayItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleItemClick(item);
                          }}
                          className={`w-full text-left px-2 py-1 rounded-lg text-[11px] font-semibold block ${item.pillClass}`}
                        >
                          <div className="truncate">{item.title}</div>
                          <div className="text-[9px] opacity-80">{item.timeLabel}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* AGENDA VIEW (mobile-friendly list) */}
          {viewMode === 'agenda' && (
            <div className="space-y-3">
              {allItems.length === 0 ? (
                <EmptyState
                  icon={<CalendarIcon className="w-5 h-5" />}
                  title="No scheduled events yet"
                  description="Tap + New event to add classes, exams, or personal blocks. Coursework deadlines appear automatically."
                  action={
                    <Button size="sm" onClick={() => openNewEvent(today)}>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add first event</span>
                    </Button>
                  }
                />
              ) : (
                allItems.map((item) => {
                  const dt = parseDateKey(item.dateKey);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]/60 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <DateTile
                          day={dt.getDate()}
                          month={dt.toLocaleDateString(undefined, { month: 'short' })}
                          tone={item.tone}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] truncate">
                            {formatShortDate(item.dateKey)} · {item.areaMeta}
                          </div>
                        </div>
                      </div>
                      <Tag tone={item.tone}>{item.badgeLabel}</Tag>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </Card>

        {/* RIGHT COLUMN (1/3) */}
        <div className="space-y-6">
          {/* 1. Connection Card */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Tag tone={connectionBadge.tone}>{connectionBadge.label}</Tag>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                aria-label="Google Calendar setup guide"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Setup guide</span>
              </button>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Bring your calendar in
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                See classes, deadlines and personal plans together in one place (read-only).
              </p>
            </div>

            {gcalError && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                {gcalError}
              </div>
            )}

            {!isGoogleCalendarConfigured ? (
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3.5 space-y-2.5 text-xs text-[var(--text-secondary)]">
                <p>
                  <strong>Setup needed:</strong> Add{' '}
                  <code className="px-1 py-0.5 rounded bg-[var(--bg-card)]">
                    VITE_GOOGLE_CLIENT_ID
                  </code>{' '}
                  to <code className="px-1 py-0.5 rounded bg-[var(--bg-card)]">.env.local</code> to
                  enable one-click read-only Google Calendar sync.
                </p>
                <Button size="sm" variant="secondary" onClick={() => setGuideOpen(true)}>
                  View Google Cloud Console steps
                </Button>
              </div>
            ) : gcalStatus === 'connected' ? (
              <div className="space-y-3">
                {gcalCalendars.length > 0 && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto rounded-xl bg-[var(--bg-subtle)] p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      Calendars to show
                    </div>
                    {gcalCalendars.map((cal) => (
                      <label
                        key={cal.id}
                        className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer py-0.5"
                      >
                        <input
                          type="checkbox"
                          checked={gcalSelectedIds.includes(cal.id)}
                          onChange={() => gcalToggleCalendarId(cal.id)}
                        />
                        <span className="truncate">{cal.summary}</span>
                      </label>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={gcalLoading}
                    onClick={() =>
                      void gcalEnsureEvents(visibleRange.timeMinIso, visibleRange.timeMaxIso, true)
                    }
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${gcalLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void gcalDisconnect()}>
                    Disconnect
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                size="sm"
                disabled={gcalStatus === 'connecting'}
                onClick={() => void gcalConnect(gcalStatus === 'expired')}
                className="w-full"
              >
                {gcalStatus === 'connecting'
                  ? 'Connecting...'
                  : gcalStatus === 'expired'
                  ? 'Reconnect Google Calendar'
                  : 'Connect Google Calendar'}
              </Button>
            )}

            {/* .ics / Secret iCal Fallback */}
            <div className="pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setFallbackOpen((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <span>No-OAuth fallback (.ics / iCal)</span>
                <ChevronDown
                  className={`w-4 h-4 transition ${fallbackOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {fallbackOpen && (
                <div className="pt-3 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => icsFileRef.current?.click()}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import .ics file</span>
                    </Button>
                    {icalEvents.length > 0 && (
                      <Button size="sm" variant="ghost" onClick={clearIcalEvents}>
                        Clear ({icalEvents.length})
                      </Button>
                    )}
                    <input
                      ref={icsFileRef}
                      type="file"
                      accept=".ics,text/calendar"
                      onChange={(e) => void handleIcsUpload(e)}
                      className="hidden"
                    />
                  </div>

                  <form onSubmit={(e) => void handleFetchIcalUrl(e)} className="space-y-2">
                    <input
                      type="url"
                      value={icalUrlInput}
                      onChange={(e) => setIcalUrlInput(e.target.value)}
                      placeholder="Paste Google secret iCal address (.ics)"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
                    />
                    <Button type="submit" size="sm" variant="secondary" disabled={icalLoading}>
                      {icalLoading ? 'Loading...' : 'Load iCal feed'}
                    </Button>
                  </form>

                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-2.5 text-[11px] text-amber-800 dark:text-amber-200 space-y-1">
                    <div className="font-semibold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Security &amp; CORS note
                    </div>
                    <p>
                      Never share your Google &quot;Secret address in iCal format&quot; (it grants
                      read access without login and is never stored here). Browser CORS often blocks
                      direct iCal URL fetches — exporting a <code>.ics</code> file from Google
                      Calendar and importing it above works offline and without CORS.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* 2. Coming up Card */}
          <Card padding="lg" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[var(--text-primary)]">Coming up</h3>
              {showSamples && <Tag tone="demo">EXAMPLE EVENTS</Tag>}
            </div>

            {upcomingItems.length > 0 ? (
              <div className="space-y-2.5">
                {upcomingItems.map((item) => {
                  const dt = parseDateKey(item.dateKey);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className="w-full text-left flex items-center gap-3 hover:opacity-85 transition"
                    >
                      <DateTile
                        day={dt.getDate()}
                        month={dt.toLocaleDateString(undefined, { month: 'short' })}
                        tone={item.tone}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {item.areaMeta}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : sampleUpcoming.length > 0 ? (
              <div className="space-y-2.5">
                {sampleUpcoming.map((ev) => (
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
              <p className="text-xs text-[var(--text-secondary)]">
                No upcoming events scheduled.
              </p>
            )}
          </Card>

          {/* 3. Pale green note card (only while sample content shows) */}
          {showSamples && (
            <Banner
              tone="green"
              eyebrow="SAMPLE MODE"
              headline="Your week, your pace."
              description="Events shown here are examples until you add or connect your own."
            />
          )}
        </div>
      </div>

      {/* Add / Edit Manual Event Modal */}
      <EventFormModal
        open={eventModalOpen}
        initialDate={modalInitialDate}
        editingEvent={editingEvent}
        onClose={() => setEventModalOpen(false)}
      />

      {/* Day Overflow Modal */}
      {dayOverflow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Events for day"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setDayOverflow(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {formatShortDate(dayOverflow.dateKey)}
              </h3>
              <button
                type="button"
                onClick={() => setDayOverflow(null)}
                aria-label="Close"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {dayOverflow.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setDayOverflow(null);
                    handleItemClick(item);
                  }}
                  className="w-full text-left p-2.5 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{item.title}</div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {item.areaMeta}
                    </div>
                  </div>
                  <Tag tone={item.tone}>{item.badgeLabel}</Tag>
                </button>
              ))}
            </div>
            <Button
              size="sm"
              onClick={() => {
                const dk = dayOverflow.dateKey;
                setDayOverflow(null);
                openNewEvent(dk);
              }}
              className="w-full"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add event on {formatShortDate(dayOverflow.dateKey)}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Inspect Read-Only Coursework / Google / iCal Event Modal */}
      {inspectingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Event details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setInspectingItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <Tag tone={inspectingItem.tone}>{inspectingItem.badgeLabel}</Tag>
                <h3 className="text-base font-bold text-[var(--text-primary)] pt-1">
                  {inspectingItem.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {formatShortDate(inspectingItem.dateKey)} · {inspectingItem.areaMeta}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingItem(null)}
                aria-label="Close"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectingItem.courseworkMeta && (
              <div className="space-y-3 text-xs text-[var(--text-secondary)]">
                <div>
                  Status: <strong className="uppercase">{inspectingItem.courseworkMeta.status}</strong>
                </div>
                {inspectingItem.courseworkMeta.notes && (
                  <p className="rounded-xl bg-[var(--bg-subtle)] p-3">
                    {inspectingItem.courseworkMeta.notes}
                  </p>
                )}
                <Link
                  to={`/coursework/${inspectingItem.courseworkMeta.courseId}?tab=assignments`}
                  onClick={() => setInspectingItem(null)}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--tag-green-text)] hover:underline"
                >
                  <span>Open in Coursework</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {inspectingItem.externalEvent && (
              <div className="space-y-2.5 text-xs text-[var(--text-secondary)]">
                {inspectingItem.externalEvent.location && (
                  <div>
                    <strong>Location:</strong> {inspectingItem.externalEvent.location}
                  </div>
                )}
                {inspectingItem.externalEvent.description && (
                  <p className="rounded-xl bg-[var(--bg-subtle)] p-3 whitespace-pre-wrap max-h-40 overflow-y-auto">
                    {inspectingItem.externalEvent.description}
                  </p>
                )}
                {sanitizeHttpUrl(inspectingItem.externalEvent.htmlLink) && (
                  <a
                    href={sanitizeHttpUrl(inspectingItem.externalEvent.htmlLink)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)] hover:underline"
                  >
                    <span>Open in Google Calendar</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <GoogleCalendarGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
