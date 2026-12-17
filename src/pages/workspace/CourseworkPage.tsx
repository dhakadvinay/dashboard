import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckSquare,
  ExternalLink,
  FileText,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Banner,
  Button,
  Card,
  CheckRow,
  EmptyState,
  PageHeader,
  SectionTitle,
  Tag,
} from '../../components/ui';
import { ConfirmModal } from '../../components/ConfirmModal';
import { CourseFormModal } from '../../components/CourseFormModal';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useCourseworkStore } from '../../store/useCourseworkStore';
import { useAppStore } from '../../features/dsa/store/useAppStore';
import { toDateKey, formatShortDate } from '../../features/dsa/lib/date';
import { sanitizeHttpUrl } from '../../lib/urlUtils';
import { formatCourseDeleteDescription } from '../../lib/cascadeDelete';
import { SAMPLE_COURSES } from '../../data/sampleWorkspace';
import { Course } from '../../types/workspace';

export function CourseworkPage() {
  const navigate = useNavigate();
  const hideSampleContent = useWorkspaceStore((s) => s.preferences.hideSampleContent);
  const courses = useCourseworkStore((s) => s.courses);
  const courseDetails = useCourseworkStore((s) => s.courseDetails);
  const lastOpenedCourseId = useCourseworkStore((s) => s.lastOpenedCourseId);
  const updateAssignment = useCourseworkStore((s) => s.updateAssignment);
  const deleteCourse = useCourseworkStore((s) => s.deleteCourse);
  const addToast = useAppStore((s) => s.addToast);

  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [deletingCourse, setDeletingCourse] = useState<Course | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [toolkitTargetTab, setToolkitTargetTab] = useState<'notes' | 'resources' | 'topics' | null>(
    null
  );

  const today = toDateKey();
  const showSamples = courses.length === 0 && !hideSampleContent;

  // Upcoming assignments across all courses sorted by due date
  const upcomingAssignments = useMemo(() => {
    const items: Array<{
      id: string;
      courseId: string;
      courseCode: string;
      courseName: string;
      title: string;
      dueDate: string;
      status: 'todo' | 'inprogress' | 'submitted' | 'graded';
      isOverdue: boolean;
    }> = [];

    for (const c of courses) {
      const det = courseDetails[c.id];
      for (const a of det?.assignments ?? []) {
        const isPending = a.status === 'todo' || a.status === 'inprogress';
        if (!isPending) continue;
        items.push({
          id: a.id,
          courseId: c.id,
          courseCode: c.code || c.name,
          courseName: c.name,
          title: a.title,
          dueDate: a.dueDate,
          status: a.status,
          isOverdue: Boolean(a.dueDate && a.dueDate < today),
        });
      }
    }

    return items.sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  }, [courses, courseDetails, today]);

  // Global search across courses, notes, resources, and assignments
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const matchedCourses = courses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
    );

    const matchedResources: Array<{
      id: string;
      courseId: string;
      courseName: string;
      title: string;
      url: string;
    }> = [];
    const matchedAssignments: Array<{
      id: string;
      courseId: string;
      courseName: string;
      title: string;
      dueDate: string;
    }> = [];

    for (const c of courses) {
      const det = courseDetails[c.id];
      for (const r of det?.resources ?? []) {
        if (
          r.title.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.tags.some((t) => t.toLowerCase().includes(q))
        ) {
          matchedResources.push({
            id: r.id,
            courseId: c.id,
            courseName: c.code || c.name,
            title: r.title,
            url: r.url,
          });
        }
      }
      for (const a of det?.assignments ?? []) {
        if (a.title.toLowerCase().includes(q) || a.notes.toLowerCase().includes(q)) {
          matchedAssignments.push({
            id: a.id,
            courseId: c.id,
            courseName: c.code || c.name,
            title: a.title,
            dueDate: a.dueDate,
          });
        }
      }
    }

    return { matchedCourses, matchedResources, matchedAssignments };
  }, [searchQuery, courses, courseDetails]);

  const handleOpenToolkitTab = (tab: 'notes' | 'resources' | 'topics') => {
    if (courses.length === 0) {
      setEditingCourse(null);
      setModalOpen(true);
      addToast('Add your first course to open the study toolkit.', 'info');
      return;
    }
    const recent = courses.find((c) => c.id === lastOpenedCourseId);
    if (recent) {
      navigate(`/coursework/${recent.id}?tab=${tab}`);
      return;
    }
    if (courses.length === 1) {
      navigate(`/coursework/${courses[0].id}?tab=${tab}`);
      return;
    }
    setToolkitTargetTab(tab);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCourse) return;
    setDeletingBusy(true);
    try {
      await deleteCourse(deletingCourse.id);
      addToast(`Deleted "${deletingCourse.name}"`, 'info');
      setDeletingCourse(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        section="Coursework & CG"
        title="Coursework & CG"
        subtitle="One organized home for your courses, notes and deadlines."
        showDemoPill={showSamples}
        action={
          <Button
            size="sm"
            onClick={() => {
              setEditingCourse(null);
              setModalOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add course</span>
          </Button>
        }
      />

      <Banner
        tone="green"
        eyebrow="YOUR ACADEMIC WORKSPACE"
        headline="Make space for the deep work."
        description="Keep each course, its resources, and the next step in one place."
        action={
          <Button
            size="sm"
            onClick={() => {
              if (courses.length === 0) {
                setEditingCourse(null);
                setModalOpen(true);
              } else {
                document.getElementById('courses-section')?.scrollIntoView({ behavior: 'smooth' });
              }
            }}
          >
            <span>Explore courses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        }
      />

      {/* Search across courses, notes, assignments & resources */}
      {courses.length > 0 && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search across courses, notes, assignments, and resources..."
              aria-label="Search coursework"
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pl-10 pr-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>

          {searchResults && (
            <Card padding="md" className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Search results
              </div>
              {searchResults.matchedCourses.length === 0 &&
              searchResults.matchedAssignments.length === 0 &&
              searchResults.matchedResources.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No matching courses, notes, assignments, or resources.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {searchResults.matchedCourses.map((c) => (
                    <Link
                      key={c.id}
                      to={`/coursework/${c.id}`}
                      className="rounded-xl bg-[var(--bg-subtle)] p-3 hover:opacity-90 transition"
                    >
                      <div className="font-bold text-[var(--text-primary)]">
                        {c.code ? `${c.code} · ` : ''}
                        {c.name}
                      </div>
                      <div className="text-[var(--text-secondary)] mt-0.5">Course &amp; notes</div>
                    </Link>
                  ))}
                  {searchResults.matchedAssignments.map((a) => (
                    <Link
                      key={a.id}
                      to={`/coursework/${a.courseId}?tab=assignments`}
                      className="rounded-xl bg-[var(--bg-subtle)] p-3 hover:opacity-90 transition"
                    >
                      <div className="font-bold text-[var(--text-primary)]">{a.title}</div>
                      <div className="text-[var(--text-secondary)] mt-0.5">
                        {a.courseName} · Assignment
                      </div>
                    </Link>
                  ))}
                  {searchResults.matchedResources.map((r) => {
                    const safeUrl = sanitizeHttpUrl(r.url);
                    return safeUrl ? (
                      <a
                        key={r.id}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl bg-[var(--bg-subtle)] p-3 hover:opacity-90 transition flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--text-primary)] truncate">
                            {r.title}
                          </div>
                          <div className="text-[var(--text-secondary)] mt-0.5">
                            {r.courseName} · Resource
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                      </a>
                    ) : null;
                  })}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* Your Courses Section */}
      <section id="courses-section" className="space-y-3">
        <SectionTitle
          title="Your courses"
          caption={showSamples ? 'EXAMPLE COURSES · EDIT ANYTIME' : `${courses.length} active`}
        />

        {showSamples ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SAMPLE_COURSES.map((sample) => (
              <Card key={sample.id} accentTop={sample.accentColor} className="flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Tag tone={sample.tagTone}>{sample.code}</Tag>
                    <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)]">{sample.name}</h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {sample.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">Notes · Assignments · Resources</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCourse(null);
                      setModalOpen(true);
                    }}
                    className="font-semibold text-[var(--tag-green-text)] inline-flex items-center gap-1 hover:underline"
                  >
                    <span>Add yours</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-5 h-5" />}
            title="Add your first course"
            description="Track assignments, markdown notes, useful links, revision topics, and grades per course."
            action={
              <Button
                size="sm"
                onClick={() => {
                  setEditingCourse(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add course</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {courses.map((course) => {
              const det = courseDetails[course.id];
              const pendingCount = (det?.assignments ?? []).filter(
                (a) => a.status === 'todo' || a.status === 'inprogress'
              ).length;
              const resourceCount = det?.resources?.length ?? 0;
              const topicCount = det?.topics?.length ?? 0;

              return (
                <Card
                  key={course.id}
                  accentTop={course.color}
                  className="flex flex-col justify-between space-y-4 hover:border-[var(--border-strong)] transition"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Tag tone="green">{course.code || 'COURSE'}</Tag>
                        {course.semester && <Tag tone="neutral">{course.semester}</Tag>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCourse(course);
                            setModalOpen(true);
                          }}
                          aria-label={`Edit ${course.name}`}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCourse(course)}
                          aria-label={`Delete ${course.name}`}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <Link to={`/coursework/${course.id}`} className="block group">
                      <h3 className="text-base font-bold text-[var(--text-primary)] group-hover:underline">
                        {course.name}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                        {course.description || 'Open workspace to add notes, deadlines, and links.'}
                      </p>
                    </Link>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--text-muted)] truncate">
                      {pendingCount} due · {resourceCount} links · {topicCount} topics
                    </span>
                    <Link
                      to={`/coursework/${course.id}`}
                      className="font-semibold text-[var(--tag-green-text)] inline-flex items-center gap-1 shrink-0 hover:underline"
                    >
                      <span>Open course</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom 2-column row: Coming up + Study toolkit */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card padding="lg" className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Coming up
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Pending assignments sorted by due date.
              </p>
            </div>
            <Link
              to="/calendar"
              className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingAssignments.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="w-4 h-4" />}
              title="No upcoming deadlines"
              description={
                courses.length === 0
                  ? 'Add a course first, then add its assignments and due dates.'
                  : 'All caught up! Add assignments inside any course workspace.'
              }
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]/60">
              {upcomingAssignments.slice(0, 8).map((item) => (
                <CheckRow
                  key={`${item.courseId}-${item.id}`}
                  checked={false}
                  onToggle={() =>
                    void updateAssignment(item.courseId, item.id, { status: 'submitted' })
                  }
                  title={item.title}
                  meta={`${item.courseCode} · ${
                    item.dueDate ? formatShortDate(item.dueDate) : 'No due date'
                  }${item.isOverdue ? ' · Overdue' : ''}`}
                  tagLabel={item.isOverdue ? 'OVERDUE' : item.status === 'inprogress' ? 'IN PROGRESS' : 'STUDY'}
                  tagTone={item.isOverdue ? 'warning' : 'green'}
                  trailing={
                    <Link
                      to={`/coursework/${item.courseId}?tab=assignments`}
                      aria-label={`Open ${item.courseName} assignments`}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  }
                />
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="space-y-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              Study toolkit
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Quick access to the materials you reach for most.
            </p>
          </div>

          <div className="space-y-2">
            {[
              {
                tab: 'notes' as const,
                icon: FileText,
                title: 'Notes & summaries',
                sub: 'Organize what you learn.',
              },
              {
                tab: 'resources' as const,
                icon: Link2,
                title: 'Useful resources',
                sub: 'Save links and references.',
              },
              {
                tab: 'topics' as const,
                icon: CheckSquare,
                title: 'Revision checklist',
                sub: 'Plan your next review.',
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.tab}
                  type="button"
                  onClick={() => handleOpenToolkitTab(row.tab)}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)] text-left transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--tag-green-text)] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        {row.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {row.sub}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Add / Edit Course Modal */}
      <CourseFormModal
        open={modalOpen}
        editingCourse={editingCourse}
        onClose={() => setModalOpen(false)}
      />

      {/* Delete Course Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deletingCourse)}
        title={`Delete "${deletingCourse?.name}"?`}
        description={formatCourseDeleteDescription(
          deletingCourse ? courseDetails[deletingCourse.id] : undefined
        )}
        confirmLabel="Delete course"
        danger
        loading={deletingBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingCourse(null)}
      />

      {/* Course Picker Modal for Study Toolkit */}
      {toolkitTargetTab && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pick a course"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setToolkitTargetTab(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text-primary)]">Pick a course</h3>
              <button
                type="button"
                onClick={() => setToolkitTargetTab(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {courses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    const tab = toolkitTargetTab;
                    setToolkitTargetTab(null);
                    navigate(`/coursework/${c.id}?tab=${tab}`);
                  }}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] text-left transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {c.name}
                      </div>
                      {c.code && (
                        <div className="text-xs text-[var(--text-muted)]">{c.code}</div>
                      )}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
