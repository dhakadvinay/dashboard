import { FormEvent, lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckSquare,
  ExternalLink,
  FileText,
  Film,
  FolderGit2,
  GraduationCap,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAppStore } from '../../features/dsa/store/useAppStore';
import { useCourseworkStore } from '../../store/useCourseworkStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { formatShortDate, toDateKey } from '../../features/dsa/lib/date';
import { sanitizeHttpUrl } from '../../lib/urlUtils';
import { formatCourseDeleteDescription } from '../../lib/cascadeDelete';
import {
  AssignmentStatus,
  CourseAssignment,
  CourseGrade,
  CourseResource,
  ResourceType,
} from '../../types/workspace';
import { Button, Card, CheckRow, EmptyState, PageHeader, Tag } from '../../components/ui';
import { ConfirmModal } from '../../components/ConfirmModal';
import { CourseFormModal } from '../../components/CourseFormModal';

const LazyMarkdownEditor = lazy(() =>
  import('../../components/CourseMarkdownEditor').then((m) => ({
    default: m.CourseMarkdownEditor,
  }))
);

type CourseTab = 'overview' | 'assignments' | 'notes' | 'resources' | 'topics' | 'grades';

const TABS: Array<{ id: CourseTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'notes', label: 'Notes' },
  { id: 'resources', label: 'Resources' },
  { id: 'topics', label: 'Revision Topics' },
  { id: 'grades', label: 'Grades' },
];

const RESOURCE_ICON: Record<ResourceType, typeof Link2> = {
  lecture: BookOpen,
  pdf: FileText,
  repo: FolderGit2,
  video: Film,
  reference: Link2,
};

const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  todo: 'To do',
  inprogress: 'In progress',
  submitted: 'Submitted',
  graded: 'Graded',
};

export function CourseWorkspacePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const uid = useAppStore((s) => s.user?.uid);
  const addToast = useAppStore((s) => s.addToast);
  const setRulesNotDeployedLocally = useWorkspaceStore((s) => s.setRulesNotDeployedLocally);

  const courses = useCourseworkStore((s) => s.courses);
  const courseDetails = useCourseworkStore((s) => s.courseDetails);
  const notesSaveStatus = useCourseworkStore((s) => s.notesSaveStatus);
  const setLastOpenedCourseId = useCourseworkStore((s) => s.setLastOpenedCourseId);
  const hydrateCourseSubcollection = useCourseworkStore((s) => s.hydrateCourseSubcollection);
  const updateCourse = useCourseworkStore((s) => s.updateCourse);
  const deleteCourse = useCourseworkStore((s) => s.deleteCourse);
  const addAssignment = useCourseworkStore((s) => s.addAssignment);
  const updateAssignment = useCourseworkStore((s) => s.updateAssignment);
  const deleteAssignment = useCourseworkStore((s) => s.deleteAssignment);
  const addResource = useCourseworkStore((s) => s.addResource);
  const deleteResource = useCourseworkStore((s) => s.deleteResource);
  const addTopic = useCourseworkStore((s) => s.addTopic);
  const toggleTopic = useCourseworkStore((s) => s.toggleTopic);
  const deleteTopic = useCourseworkStore((s) => s.deleteTopic);
  const addGrade = useCourseworkStore((s) => s.addGrade);
  const deleteGrade = useCourseworkStore((s) => s.deleteGrade);

  const course = courses.find((c) => c.id === courseId);
  const bundle = (courseId && courseDetails[courseId]) || {
    assignments: [],
    resources: [],
    topics: [],
    grades: [],
  };

  const tabParam = searchParams.get('tab') as CourseTab | null;
  const activeTab: CourseTab =
    tabParam && TABS.some((t) => t.id === tabParam) ? tabParam : 'overview';

  const setActiveTab = (tab: CourseTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  // Track last opened course reliably
  useEffect(() => {
    if (course) setLastOpenedCourseId(course.id);
  }, [course, setLastOpenedCourseId]);

  // Attach 1 listener per subcollection for the open course only
  useEffect(() => {
    if (!uid || !db || !courseId) return;
    const onErr = (err: unknown) => {
      if ((err as { code?: string })?.code === 'permission-denied') {
        setRulesNotDeployedLocally(true);
      } else {
        console.error('Course subcollection listener error:', err);
      }
    };

    const uAssign = onSnapshot(
      collection(db, 'users', uid, 'courses', courseId, 'assignments'),
      (snap) => {
        hydrateCourseSubcollection(
          courseId,
          'assignments',
          snap.docs.map((d) => ({
            ...(d.data() as Omit<CourseAssignment, 'id' | 'courseId'>),
            id: d.id,
            courseId,
          }))
        );
      },
      onErr
    );
    const uRes = onSnapshot(
      collection(db, 'users', uid, 'courses', courseId, 'resources'),
      (snap) => {
        hydrateCourseSubcollection(
          courseId,
          'resources',
          snap.docs.map((d) => ({
            ...(d.data() as Omit<CourseResource, 'id' | 'courseId'>),
            id: d.id,
            courseId,
          }))
        );
      },
      onErr
    );
    const uTopics = onSnapshot(
      collection(db, 'users', uid, 'courses', courseId, 'topics'),
      (snap) => {
        hydrateCourseSubcollection(
          courseId,
          'topics',
          snap.docs.map((d) => ({
            ...(d.data() as Omit<typeof bundle.topics[number], 'id' | 'courseId'>),
            id: d.id,
            courseId,
          }))
        );
      },
      onErr
    );
    const uGrades = onSnapshot(
      collection(db, 'users', uid, 'courses', courseId, 'grades'),
      (snap) => {
        hydrateCourseSubcollection(
          courseId,
          'grades',
          snap.docs.map((d) => ({
            ...(d.data() as Omit<CourseGrade, 'id' | 'courseId'>),
            id: d.id,
            courseId,
          }))
        );
      },
      onErr
    );

    return () => {
      uAssign();
      uRes();
      uTopics();
      uGrades();
    };
  }, [uid, courseId, hydrateCourseSubcollection, setRulesNotDeployedLocally]);

  // Modal & form states
  const [editCourseOpen, setEditCourseOpen] = useState(false);
  const [confirmDeleteCourseOpen, setConfirmDeleteCourseOpen] = useState(false);
  const [deletingCourseBusy, setDeletingCourseBusy] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<{
    kind: 'assignment' | 'resource' | 'topic' | 'grade';
    id: string;
    label: string;
  } | null>(null);

  // Assignment form
  const [asgTitle, setAsgTitle] = useState('');
  const [asgDue, setAsgDue] = useState('');
  const [asgStatus, setAsgStatus] = useState<AssignmentStatus>('todo');
  const [asgNotes, setAsgNotes] = useState('');

  // Resource form
  const [resTitle, setResTitle] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resType, setResType] = useState<ResourceType>('reference');
  const [resTagsText, setResTagsText] = useState('');
  const [resNotes, setResNotes] = useState('');
  const [resError, setResError] = useState<string | null>(null);

  // Topic form
  const [topicTitle, setTopicTitle] = useState('');

  // Grade form
  const [grdLabel, setGrdLabel] = useState('');
  const [grdScore, setGrdScore] = useState('');
  const [grdMax, setGrdMax] = useState('100');
  const [grdWeight, setGrdWeight] = useState('');

  const today = toDateKey();

  const sortedAssignments = useMemo(
    () =>
      [...bundle.assignments].sort((a, b) =>
        (a.dueDate || '9999').localeCompare(b.dueDate || '9999')
      ),
    [bundle.assignments]
  );

  const topicStats = useMemo(() => {
    const total = bundle.topics.length;
    const done = bundle.topics.filter((t) => t.done).length;
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [bundle.topics]);

  // Plain arithmetic grade totals ONLY (no assumed CGPA or curve formula)
  const gradeTotals = useMemo(() => {
    let sumScore = 0;
    let sumMax = 0;
    let hasWeights = false;
    let weightedAchieved = 0;
    let totalWeight = 0;

    for (const g of bundle.grades) {
      if (g.maxScore > 0) {
        sumScore += g.score;
        sumMax += g.maxScore;
        if (typeof g.weight === 'number' && g.weight > 0) {
          hasWeights = true;
          weightedAchieved += (g.score / g.maxScore) * g.weight;
          totalWeight += g.weight;
        }
      }
    }

    const rawPct = sumMax > 0 ? (sumScore / sumMax) * 100 : null;
    return { sumScore, sumMax, rawPct, hasWeights, weightedAchieved, totalWeight };
  }, [bundle.grades]);

  if (!course) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Coursework & CG"
          title="Course not found"
          subtitle="This course may have been removed."
        />
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="Course unavailable"
          description="Return to Coursework & CG to select or create a course."
          action={
            <Link to="/coursework">
              <Button size="sm">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to courses</span>
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const handleAddAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!asgTitle.trim()) return;
    await addAssignment(course.id, {
      title: asgTitle,
      dueDate: asgDue,
      status: asgStatus,
      notes: asgNotes,
    });
    setAsgTitle('');
    setAsgDue('');
    setAsgStatus('todo');
    setAsgNotes('');
    addToast('Assignment added', 'success');
  };

  const handleAddResource = async (e: FormEvent) => {
    e.preventDefault();
    const safe = sanitizeHttpUrl(resUrl);
    if (!safe) {
      setResError('Enter a valid http:// or https:// URL.');
      return;
    }
    setResError(null);
    const tags = resTagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);
    await addResource(course.id, {
      title: resTitle,
      url: safe,
      type: resType,
      tags,
      notes: resNotes,
    });
    setResTitle('');
    setResUrl('');
    setResTagsText('');
    setResNotes('');
    addToast('Resource link added', 'success');
  };

  const handleAddTopic = async (e: FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) return;
    await addTopic(course.id, topicTitle);
    setTopicTitle('');
  };

  const handleAddGrade = async (e: FormEvent) => {
    e.preventDefault();
    const score = Number(grdScore);
    const maxScore = Number(grdMax);
    const weight = grdWeight.trim() ? Number(grdWeight) : null;
    if (!grdLabel.trim() || Number.isNaN(score) || Number.isNaN(maxScore) || maxScore <= 0) return;

    await addGrade(course.id, {
      label: grdLabel,
      score,
      maxScore,
      weight: weight !== null && !Number.isNaN(weight) ? weight : null,
    });
    setGrdLabel('');
    setGrdScore('');
    setGrdMax('100');
    setGrdWeight('');
    addToast('Grade entry added', 'success');
  };

  const handleConfirmDeleteItem = async () => {
    if (!confirmDeleteItem) return;
    if (confirmDeleteItem.kind === 'assignment') {
      await deleteAssignment(course.id, confirmDeleteItem.id);
    } else if (confirmDeleteItem.kind === 'resource') {
      await deleteResource(course.id, confirmDeleteItem.id);
    } else if (confirmDeleteItem.kind === 'topic') {
      await deleteTopic(course.id, confirmDeleteItem.id);
    } else if (confirmDeleteItem.kind === 'grade') {
      await deleteGrade(course.id, confirmDeleteItem.id);
    }
    setConfirmDeleteItem(null);
    addToast('Item removed', 'info');
  };

  const inputClass =
    'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/coursework"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All courses</span>
        </Link>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditCourseOpen(true)}>
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit course</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteCourseOpen(true)}>
            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
          </Button>
        </div>
      </div>

      <PageHeader
        section={course.code || course.name}
        title={course.name}
        subtitle={
          [course.code, course.semester, course.description].filter(Boolean).join(' · ') ||
          'Course workspace'
        }
        showEditProfile={false}
      />

      {/* Tabs */}
      <Card padding="none" accentTop={course.color} className="overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 px-4 pt-3">
          <nav aria-label="Course tabs" className="flex items-center gap-1.5 overflow-x-auto pb-3">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  activeTab === t.id
                    ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-5 sm:p-6">
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[var(--bg-subtle)] p-4 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Assignments
                  </div>
                  <div className="text-xl font-bold text-[var(--text-primary)]">
                    {
                      bundle.assignments.filter(
                        (a) => a.status === 'todo' || a.status === 'inprogress'
                      ).length
                    }{' '}
                    pending
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {bundle.assignments.length} total tracked
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--bg-subtle)] p-4 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Revision Topics
                  </div>
                  <div className="text-xl font-bold text-[var(--text-primary)]">
                    {topicStats.done} / {topicStats.total}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {topicStats.pct}% reviewed
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--bg-subtle)] p-4 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Entered Grades
                  </div>
                  <div className="text-xl font-bold text-[var(--text-primary)]">
                    {gradeTotals.rawPct !== null ? `${gradeTotals.rawPct.toFixed(1)}%` : '—'}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {bundle.grades.length > 0
                      ? `${gradeTotals.sumScore}/${gradeTotals.sumMax} plain points`
                      : 'No entries yet'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setActiveTab('assignments')}>
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Manage assignments</span>
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setActiveTab('notes')}>
                  <FileText className="w-3.5 h-3.5" />
                  <span>Open notes</span>
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setActiveTab('resources')}>
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Saved resources ({bundle.resources.length})</span>
                </Button>
              </div>
            </div>
          )}

          {/* ASSIGNMENTS TAB */}
          {activeTab === 'assignments' && (
            <div className="space-y-5">
              <form
                onSubmit={(e) => void handleAddAssignment(e)}
                className="rounded-2xl bg-[var(--bg-subtle)] p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <label className="sm:col-span-4 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Title *</span>
                  <input
                    required
                    type="text"
                    maxLength={120}
                    value={asgTitle}
                    onChange={(e) => setAsgTitle(e.target.value)}
                    placeholder="e.g. Lab 3 — xv6 Scheduler"
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <label className="sm:col-span-3 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Due date</span>
                  <input
                    type="date"
                    value={asgDue}
                    onChange={(e) => setAsgDue(e.target.value)}
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Status</span>
                  <select
                    value={asgStatus}
                    onChange={(e) => setAsgStatus(e.target.value as AssignmentStatus)}
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  >
                    {Object.entries(ASSIGNMENT_STATUS_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Notes</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={asgNotes}
                    onChange={(e) => setAsgNotes(e.target.value)}
                    placeholder="Optional note"
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <div className="sm:col-span-1">
                  <Button type="submit" size="sm" className="w-full">
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </form>

              {sortedAssignments.length === 0 ? (
                <EmptyState
                  icon={<CalendarClock className="w-5 h-5" />}
                  title="No assignments yet"
                  description="Assignments added here automatically feed your Home upcoming list and Calendar."
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {sortedAssignments.map((a) => {
                    const isOverdue =
                      Boolean(a.dueDate && a.dueDate < today) &&
                      (a.status === 'todo' || a.status === 'inprogress');
                    return (
                      <div
                        key={a.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm font-semibold ${
                                a.status === 'submitted' || a.status === 'graded'
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {a.title}
                            </span>
                            {isOverdue && <Tag tone="warning">OVERDUE</Tag>}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {a.dueDate ? `Due ${formatShortDate(a.dueDate)}` : 'No due date'}
                            {a.notes ? ` · ${a.notes}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            aria-label={`Status for ${a.title}`}
                            value={a.status}
                            onChange={(e) =>
                              void updateAssignment(course.id, a.id, {
                                status: e.target.value as AssignmentStatus,
                              })
                            }
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-semibold"
                          >
                            {Object.entries(ASSIGNMENT_STATUS_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteItem({
                                kind: 'assignment',
                                id: a.id,
                                label: a.title,
                              })
                            }
                            aria-label={`Delete ${a.title}`}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* NOTES TAB */}
          {activeTab === 'notes' && (
            <Suspense
              fallback={
                <div className="h-64 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
              }
            >
              <LazyMarkdownEditor
                value={course.notes}
                onChange={(val) => void updateCourse(course.id, { notes: val }, true)}
                saveStatus={notesSaveStatus}
              />
            </Suspense>
          )}

          {/* RESOURCES TAB */}
          {activeTab === 'resources' && (
            <div className="space-y-5">
              {resError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {resError}
                </div>
              )}
              <form
                onSubmit={(e) => void handleAddResource(e)}
                className="rounded-2xl bg-[var(--bg-subtle)] p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <label className="sm:col-span-3 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Title *</span>
                  <input
                    required
                    type="text"
                    maxLength={100}
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="Lecture 5 slides"
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <label className="sm:col-span-4 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Link (http/https) *</span>
                  <input
                    required
                    type="text"
                    maxLength={400}
                    value={resUrl}
                    onChange={(e) => setResUrl(e.target.value)}
                    placeholder="https://..."
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Type</span>
                  <select
                    value={resType}
                    onChange={(e) => setResType(e.target.value as ResourceType)}
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  >
                    <option value="lecture">Lecture</option>
                    <option value="pdf">PDF</option>
                    <option value="repo">GitHub Repo</option>
                    <option value="video">Video</option>
                    <option value="reference">Reference</option>
                  </select>
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Tags</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={resTagsText}
                    onChange={(e) => setResTagsText(e.target.value)}
                    placeholder="midsem, notes"
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <div className="sm:col-span-1">
                  <Button type="submit" size="sm" className="w-full">
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </form>

              {bundle.resources.length === 0 ? (
                <EmptyState
                  icon={<Link2 className="w-5 h-5" />}
                  title="No resource links saved"
                  description="Save links to lecture slides, PDFs, GitHub repos, and reference material."
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {bundle.resources.map((r) => {
                    const Icon = RESOURCE_ICON[r.type] || Link2;
                    const safe = sanitizeHttpUrl(r.url);
                    return (
                      <div
                        key={r.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--tag-green-text)] shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {safe ? (
                                <a
                                  href={safe}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-sm font-semibold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1"
                                >
                                  <span>{r.title}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-sm font-semibold text-[var(--text-primary)]">
                                  {r.title}
                                </span>
                              )}
                              <Tag tone="neutral">{r.type}</Tag>
                              {r.tags.map((tag) => (
                                <Tag key={tag} tone="green">
                                  {tag}
                                </Tag>
                              ))}
                            </div>
                            {r.notes && (
                              <p className="text-xs text-[var(--text-secondary)]">{r.notes}</p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteItem({ kind: 'resource', id: r.id, label: r.title })
                          }
                          aria-label={`Delete ${r.title}`}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* REVISION TOPICS TAB */}
          {activeTab === 'topics' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                  <span>Syllabus &amp; revision checklist</span>
                  <span>
                    {topicStats.done}/{topicStats.total} ({topicStats.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--btn-primary)] transition-all"
                    style={{ width: `${topicStats.pct}%` }}
                  />
                </div>
              </div>

              <form onSubmit={(e) => void handleAddTopic(e)} className="flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={topicTitle}
                  onChange={(e) => setTopicTitle(e.target.value)}
                  placeholder="Add topic to revise (e.g. Page tables & TLB)"
                  className={`flex-1 ${inputClass}`}
                />
                <Button type="submit" size="sm">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add topic</span>
                </Button>
              </form>

              {bundle.topics.length === 0 ? (
                <EmptyState
                  icon={<CheckSquare className="w-5 h-5" />}
                  title="No revision topics yet"
                  description="Break the syllabus into checkable topics and track your review progress."
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]/60">
                  {bundle.topics.map((t) => (
                    <CheckRow
                      key={t.id}
                      checked={t.done}
                      onToggle={() => void toggleTopic(course.id, t.id)}
                      title={t.title}
                      trailing={
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteItem({ kind: 'topic', id: t.id, label: t.title })
                          }
                          aria-label={`Delete ${t.title}`}
                          className="p-1 rounded text-[var(--text-muted)] hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* GRADES TAB */}
          {activeTab === 'grades' && (
            <div className="space-y-5">
              <form
                onSubmit={(e) => void handleAddGrade(e)}
                className="rounded-2xl bg-[var(--bg-subtle)] p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <label className="sm:col-span-4 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Assessment *</span>
                  <input
                    required
                    type="text"
                    maxLength={80}
                    value={grdLabel}
                    onChange={(e) => setGrdLabel(e.target.value)}
                    placeholder="e.g. Quiz 1, Midsem"
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Score *</span>
                  <input
                    required
                    type="number"
                    step="any"
                    min={0}
                    value={grdScore}
                    onChange={(e) => setGrdScore(e.target.value)}
                    placeholder="18"
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Max *</span>
                  <input
                    required
                    type="number"
                    step="any"
                    min={0.01}
                    value={grdMax}
                    onChange={(e) => setGrdMax(e.target.value)}
                    placeholder="20"
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <label className="sm:col-span-3 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Weight % (optional)
                  </span>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    max={100}
                    value={grdWeight}
                    onChange={(e) => setGrdWeight(e.target.value)}
                    placeholder="e.g. 25"
                    className={`w-full ${inputClass} bg-[var(--bg-card)]`}
                  />
                </label>
                <div className="sm:col-span-1">
                  <Button type="submit" size="sm" className="w-full">
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </form>

              {bundle.grades.length === 0 ? (
                <EmptyState
                  icon={<GraduationCap className="w-5 h-5" />}
                  title="No grade entries yet"
                  description="Log scores as plain numbers. Only simple arithmetic of what you enter is shown — no assumed GPA formulas."
                />
              ) : (
                <div className="space-y-4">
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {bundle.grades.map((g) => {
                      const pct = g.maxScore > 0 ? ((g.score / g.maxScore) * 100).toFixed(1) : '0';
                      return (
                        <div
                          key={g.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div>
                            <span className="font-semibold text-[var(--text-primary)]">
                              {g.label}
                            </span>
                            {typeof g.weight === 'number' && g.weight > 0 && (
                              <span className="ml-2 text-xs text-[var(--text-muted)]">
                                (weight {g.weight}%)
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                              {g.score} / {g.maxScore} ({pct}%)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteItem({ kind: 'grade', id: g.id, label: g.label })
                              }
                              aria-label={`Delete ${g.label}`}
                              className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-xl bg-[var(--bg-subtle)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
                    <div>
                      <span className="font-semibold text-[var(--text-secondary)]">
                        Plain total:{' '}
                      </span>
                      <strong className="text-[var(--text-primary)]">
                        {gradeTotals.sumScore} / {gradeTotals.sumMax} (
                        {gradeTotals.rawPct?.toFixed(1)}%)
                      </strong>
                    </div>
                    {gradeTotals.hasWeights && (
                      <div>
                        <span className="font-semibold text-[var(--text-secondary)]">
                          Weighted points earned:{' '}
                        </span>
                        <strong className="text-[var(--text-primary)]">
                          {gradeTotals.weightedAchieved.toFixed(2)} / {gradeTotals.totalWeight}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      <CourseFormModal
        open={editCourseOpen}
        editingCourse={course}
        onClose={() => setEditCourseOpen(false)}
      />

      <ConfirmModal
        open={confirmDeleteCourseOpen}
        title={`Delete "${course.name}"?`}
        description={formatCourseDeleteDescription(bundle)}
        confirmLabel="Delete course"
        danger
        loading={deletingCourseBusy}
        onConfirm={() => {
          setDeletingCourseBusy(true);
          void deleteCourse(course.id)
            .then(() => {
              setConfirmDeleteCourseOpen(false);
              addToast(`Deleted "${course.name}"`, 'info');
              navigate('/coursework');
            })
            .finally(() => setDeletingCourseBusy(false));
        }}
        onCancel={() => setConfirmDeleteCourseOpen(false)}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteItem)}
        title={`Delete "${confirmDeleteItem?.label}"?`}
        description="This item will be permanently removed."
        confirmLabel="Delete"
        danger
        onConfirm={() => void handleConfirmDeleteItem()}
        onCancel={() => setConfirmDeleteItem(null)}
      />
    </div>
  );
}
