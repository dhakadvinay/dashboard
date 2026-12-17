import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Code2,
  ExternalLink,
  Folder,
  FolderPlus,
  Globe,
  GripVertical,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  CheckRow,
  EmptyState,
  PageHeader,
  SectionTitle,
  Tag,
  TagTone,
} from '../../components/ui';
import { ConfirmModal } from '../../components/ConfirmModal';
import { MarkdownView } from '../../components/MarkdownView';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useWebDevStore } from '../../store/useWebDevStore';
import { useAppStore } from '../../features/dsa/store/useAppStore';
import { isValidOptionalHttpUrl, sanitizeHttpUrl } from '../../lib/urlUtils';
import { formatWebDevFolderDeleteDescription } from '../../lib/cascadeDelete';
import { SAMPLE_WEBDEV_PROJECTS } from '../../data/sampleWorkspace';
import {
  WebDevFolder,
  WebDevItemKind,
  WebDevProject,
  WebDevProjectStatus,
} from '../../types/workspace';

const STATUS_META: Record<WebDevProjectStatus, { label: string; tone: TagTone }> = {
  idea: { label: 'IDEA', tone: 'lavender' },
  in_progress: { label: 'IN PROGRESS', tone: 'green' },
  exploring: { label: 'EXPLORING', tone: 'peach' },
  live: { label: 'LIVE', tone: 'green' },
  paused: { label: 'PAUSED', tone: 'neutral' },
};

const SUGGESTED_STARTER_FOLDERS = [
  { name: 'Frontend notes', desc: 'Components, CSS architecture, and UI notes.' },
  { name: 'Backend & APIs', desc: 'Auth, databases, caching, and deployment notes.' },
  { name: 'Inspiration & references', desc: 'Design systems, tools, and articles.' },
];

export function WebDevPage() {
  const hideSampleContent = useWorkspaceStore((s) => s.preferences.hideSampleContent);
  const projects = useWebDevStore((s) => s.projects);
  const folders = useWebDevStore((s) => s.folders);
  const items = useWebDevStore((s) => s.items);
  const addProject = useWebDevStore((s) => s.addProject);
  const updateProject = useWebDevStore((s) => s.updateProject);
  const deleteProject = useWebDevStore((s) => s.deleteProject);
  const addFolder = useWebDevStore((s) => s.addFolder);
  const renameFolder = useWebDevStore((s) => s.renameFolder);
  const deleteFolder = useWebDevStore((s) => s.deleteFolder);
  const addItem = useWebDevStore((s) => s.addItem);
  const toggleItemDone = useWebDevStore((s) => s.toggleItemDone);
  const reorderItems = useWebDevStore((s) => s.reorderItems);
  const deleteItem = useWebDevStore((s) => s.deleteItem);
  const addToast = useAppStore((s) => s.addToast);

  const [statusFilter, setStatusFilter] = useState<'all' | WebDevProjectStatus>('all');
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<WebDevProject | null>(null);
  const [activeProjectDetail, setActiveProjectDetail] = useState<WebDevProject | null>(null);
  const [deletingProject, setDeletingProject] = useState<WebDevProject | null>(null);

  // Project form state
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pStatus, setPStatus] = useState<WebDevProjectStatus>('idea');
  const [pRepo, setPRepo] = useState('');
  const [pLive, setPLive] = useState('');
  const [pStack, setPStack] = useState('');
  const [pError, setPError] = useState<string | null>(null);

  // Folder workspace state
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [activeFolder, setActiveFolder] = useState<WebDevFolder | null>(null);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renamingFolderText, setRenamingFolderText] = useState('');
  const [deletingFolder, setDeletingFolder] = useState<WebDevFolder | null>(null);
  const [deletingFolderBusy, setDeletingFolderBusy] = useState(false);

  // Folder item form
  const [fItemKind, setFItemKind] = useState<WebDevItemKind>('note');
  const [fItemTitle, setFItemTitle] = useState('');
  const [fItemBody, setFItemBody] = useState('');
  const [fItemUrl, setFItemUrl] = useState('');
  const [fItemErr, setFItemErr] = useState<string | null>(null);

  // Standalone ideas & tasks state
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const showSamples =
    projects.length === 0 && folders.length === 0 && items.length === 0 && !hideSampleContent;

  const filteredProjects = useMemo(() => {
    if (statusFilter === 'all') return projects;
    return projects.filter((p) => p.status === statusFilter);
  }, [projects, statusFilter]);

  const standaloneTasks = useMemo(
    () =>
      items
        .filter((it) => !it.folderId)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [items]
  );

  const openCreateProject = () => {
    setEditingProject(null);
    setPName('');
    setPDesc('');
    setPStatus('idea');
    setPRepo('');
    setPLive('');
    setPStack('');
    setPError(null);
    setProjectModalOpen(true);
  };

  const openEditProject = (proj: WebDevProject) => {
    setEditingProject(proj);
    setPName(proj.name);
    setPDesc(proj.description);
    setPStatus(proj.status);
    setPRepo(proj.repoUrl);
    setPLive(proj.liveUrl);
    setPStack(proj.techStack.join(', '));
    setPError(null);
    setProjectModalOpen(true);
  };

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    if (!isValidOptionalHttpUrl(pRepo) || !isValidOptionalHttpUrl(pLive)) {
      setPError('Repository and Live URLs must be valid http:// or https:// links.');
      return;
    }
    setPError(null);
    const techStack = pStack
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    if (editingProject) {
      await updateProject(editingProject.id, {
        name: pName.trim(),
        description: pDesc.trim(),
        status: pStatus,
        repoUrl: pRepo.trim(),
        liveUrl: pLive.trim(),
        techStack,
      });
      addToast('Project updated', 'success');
    } else {
      await addProject({
        name: pName,
        description: pDesc,
        status: pStatus,
        repoUrl: pRepo,
        liveUrl: pLive,
        techStack,
      });
      addToast('Project added', 'success');
    }
    setProjectModalOpen(false);
  };

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const created = await addFolder(newFolderName);
    setNewFolderName('');
    setShowNewFolder(false);
    setActiveFolder(created);
    addToast(`Created folder "${created.name}"`, 'success');
  };

  const handleAddFolderItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeFolder || !fItemTitle.trim()) return;
    if (fItemKind === 'resource') {
      const safe = sanitizeHttpUrl(fItemUrl);
      if (!safe) {
        setFItemErr('Resource links must start with http:// or https://');
        return;
      }
    }
    setFItemErr(null);
    await addItem({
      kind: fItemKind,
      title: fItemTitle,
      body: fItemBody,
      url: fItemUrl,
      folderId: activeFolder.id,
    });
    setFItemTitle('');
    setFItemBody('');
    setFItemUrl('');
  };

  const handleAddStandaloneTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await addItem({
      kind: 'task',
      title: newTaskTitle,
      folderId: null,
    });
    setNewTaskTitle('');
    setShowAddTask(false);
  };

  const moveStandaloneTask = (id: string, dir: -1 | 1) => {
    const idx = standaloneTasks.findIndex((t) => t.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= standaloneTasks.length) return;
    const nextOrder = standaloneTasks.map((t) => t.id);
    [nextOrder[idx], nextOrder[targetIdx]] = [nextOrder[targetIdx], nextOrder[idx]];
    void reorderItems(nextOrder);
  };

  const handleDropTask = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const ids = standaloneTasks.map((t) => t.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedId);
    setDraggedId(null);
    void reorderItems(ids);
  };

  const liveProjectDetail = activeProjectDetail
    ? projects.find((p) => p.id === activeProjectDetail.id) ?? activeProjectDetail
    : null;
  const liveActiveFolder = activeFolder
    ? folders.find((f) => f.id === activeFolder.id) ?? activeFolder
    : null;
  const activeFolderItems = liveActiveFolder
    ? items.filter((it) => it.folderId === liveActiveFolder.id)
    : [];

  const inputClass =
    'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  return (
    <div className="space-y-6">
      <PageHeader
        section="Web development"
        title="Web development"
        subtitle="A home for the things you're learning, building and shipping."
        showDemoPill={showSamples}
        action={
          <Button size="sm" onClick={openCreateProject}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add project</span>
          </Button>
        }
      />

      <Banner
        tone="lavender"
        eyebrow="YOUR BUILD SPACE"
        headline="Ideas are better when you make them."
        description="Keep experiments, projects and useful links close at hand."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink to="/dsa/patterns" variant="secondary" size="sm">
              <Code2 className="w-3.5 h-3.5" />
              <span>Link DSA patterns</span>
            </ButtonLink>
            <Button
              size="sm"
              onClick={() =>
                document.getElementById('learning-library')?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              <span>Explore resources</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        }
      />

      {/* Projects Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle
            title="Projects"
            caption={
              showSamples ? 'EXAMPLE PROJECTS · ADD YOUR OWN' : `${projects.length} projects`
            }
          />

          {projects.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'idea', 'in_progress', 'exploring', 'live', 'paused'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                      statusFilter === st
                        ? 'bg-[var(--btn-primary)] text-[var(--btn-primary-text)]'
                        : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {st === 'all' ? 'All' : STATUS_META[st].label}
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {showSamples ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SAMPLE_WEBDEV_PROJECTS.map((sample) => (
              <Card key={sample.id} className="flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Tag tone={sample.tagTone}>{sample.statusLabel}</Tag>
                    <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)]">{sample.name}</h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {sample.description}
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {sample.stack.map((t) => (
                      <Tag key={t} tone="neutral">
                        {t}
                      </Tag>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={openCreateProject}
                    className="text-xs font-semibold text-[var(--tag-lavender-text)] hover:underline shrink-0"
                  >
                    Add yours →
                  </button>
                </div>
              </Card>
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <EmptyState
            icon={<Code2 className="w-5 h-5" />}
            title={projects.length === 0 ? 'Add your first project' : 'No projects in this status'}
            description={
              projects.length === 0
                ? 'Track side projects, ideas, tech stack tags, repo links, and project notes.'
                : 'Switch filter or add a new project.'
            }
            action={
              <Button size="sm" onClick={openCreateProject}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add project</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filteredProjects.map((proj) => {
              const meta = STATUS_META[proj.status] || STATUS_META.idea;
              const safeRepo = sanitizeHttpUrl(proj.repoUrl);
              const safeLive = sanitizeHttpUrl(proj.liveUrl);

              return (
                <Card
                  key={proj.id}
                  className="flex flex-col justify-between space-y-4 hover:border-[var(--border-strong)] transition"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <Tag tone={meta.tone}>{meta.label}</Tag>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditProject(proj)}
                          aria-label={`Edit ${proj.name}`}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingProject(proj)}
                          aria-label={`Delete ${proj.name}`}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-[var(--text-primary)]">{proj.name}</h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                        {proj.description || 'Open project to add notes and details.'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                    {proj.techStack.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {proj.techStack.map((tech) => (
                          <Tag key={tech} tone="neutral">
                            {tech}
                          </Tag>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5">
                        {safeRepo && (
                          <a
                            href={safeRepo}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium"
                          >
                            <span>Repo</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {safeLive && (
                          <a
                            href={safeLive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium"
                          >
                            <Globe className="w-3 h-3" />
                            <span>Live</span>
                          </a>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveProjectDetail(proj)}
                        className="font-semibold text-[var(--tag-lavender-text)] inline-flex items-center gap-1 hover:underline ml-auto"
                      >
                        <span>View project</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom 2-column row: Learning library + Ideas & next steps */}
      <div id="learning-library" className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card padding="lg" className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Learning library
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Create your own folders for notes, resource links, and learning tasks.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setShowNewFolder((v) => !v)}>
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Add folder</span>
            </Button>
          </div>

          {showNewFolder && (
            <form onSubmit={(e) => void handleCreateFolder(e)} className="flex gap-2">
              <input
                type="text"
                required
                maxLength={60}
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name (e.g. React, System Design, CSS)"
                className={`flex-1 ${inputClass}`}
              />
              <Button type="submit" size="sm">
                Create
              </Button>
            </form>
          )}

          {folders.length === 0 ? (
            <div className="space-y-3">
              <div className="text-xs text-[var(--text-secondary)]">
                No folders yet. Start with a custom folder or click a suggested starter to create it:
              </div>
              <div className="space-y-2">
                {SUGGESTED_STARTER_FOLDERS.map((sug) => (
                  <button
                    key={sug.name}
                    type="button"
                    onClick={() => void addFolder(sug.name)}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)] text-left transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)] flex items-center justify-center shrink-0">
                        <Folder className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          {sug.name}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          {sug.desc}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[var(--tag-lavender-text)] shrink-0">
                      + Create
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {folders.map((folder) => {
                const count = items.filter((it) => it.folderId === folder.id).length;
                return (
                  <div
                    key={folder.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    {renamingFolderId === folder.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={renamingFolderText}
                          onChange={(e) => setRenamingFolderText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              void renameFolder(folder.id, renamingFolderText);
                              setRenamingFolderId(null);
                            }
                            if (e.key === 'Escape') setRenamingFolderId(null);
                          }}
                          className={`flex-1 ${inputClass}`}
                          autoFocus
                        />
                        <Button
                          size="sm"
                          onClick={() => {
                            void renameFolder(folder.id, renamingFolderText);
                            setRenamingFolderId(null);
                          }}
                        >
                          Save
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveFolder(folder)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                      >
                        <div className="w-9 h-9 rounded-xl bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)] flex items-center justify-center shrink-0">
                          <Folder className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--text-primary)] group-hover:underline truncate">
                            {folder.name}
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            {count} {count === 1 ? 'item' : 'items'}
                          </div>
                        </div>
                      </button>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingFolderId(folder.id);
                          setRenamingFolderText(folder.name);
                        }}
                        aria-label={`Rename ${folder.name}`}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingFolder(folder)}
                        aria-label={`Delete ${folder.name}`}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFolder(folder)}
                        aria-label={`Open ${folder.name}`}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Ideas & next steps */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Ideas &amp; next steps
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">A place to start small.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddTask((v) => !v)}
              className="text-xs font-semibold text-[var(--tag-lavender-text)] hover:underline shrink-0"
            >
              + Add a note
            </button>
          </div>

          {showAddTask && (
            <form onSubmit={(e) => void handleAddStandaloneTask(e)} className="flex gap-2">
              <input
                type="text"
                required
                maxLength={140}
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Small idea or next step..."
                className={`flex-1 ${inputClass}`}
              />
              <Button type="submit" size="sm">
                Add
              </Button>
            </form>
          )}

          {standaloneTasks.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-2">
              No quick tasks or ideas yet. Click &quot;+ Add a note&quot; to capture one.
            </p>
          ) : (
            <div className="space-y-1">
              {standaloneTasks.map((task, idx) => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={() => setDraggedId(task.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropTask(task.id)}
                  className="flex items-center gap-1 rounded-xl"
                >
                  <span
                    className="hidden sm:inline-flex p-1 text-[var(--text-muted)] cursor-grab"
                    title="Drag to reorder"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <CheckRow
                      checked={task.done}
                      onToggle={() => void toggleItemDone(task.id)}
                      title={task.title}
                      trailing={
                        <div className="flex items-center gap-0.5">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => moveStandaloneTask(task.id, -1)}
                              aria-label="Move up"
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                          )}
                          {idx < standaloneTasks.length - 1 && (
                            <button
                              type="button"
                              onClick={() => moveStandaloneTask(task.id, 1)}
                              aria-label="Move down"
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteItem(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Create / Edit Project Modal */}
      {projectModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setProjectModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="project-modal-title" className="text-lg font-bold text-[var(--text-primary)]">
                {editingProject ? 'Edit project' : 'Add project'}
              </h2>
              <button
                type="button"
                onClick={() => setProjectModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {pError}
              </div>
            )}

            <form onSubmit={(e) => void handleSaveProject(e)} className="space-y-3.5">
              <label className="space-y-1 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">Project name *</span>
                <input
                  required
                  type="text"
                  maxLength={100}
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g. StudySpace Dashboard"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">Description</span>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="What are you building or exploring?"
                  className={inputClass}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Status</span>
                  <select
                    value={pStatus}
                    onChange={(e) => setPStatus(e.target.value as WebDevProjectStatus)}
                    className={inputClass}
                  >
                    <option value="idea">Idea</option>
                    <option value="in_progress">In progress</option>
                    <option value="exploring">Exploring</option>
                    <option value="live">Live</option>
                    <option value="paused">Paused</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Tech stack (comma-separated)
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={pStack}
                    onChange={(e) => setPStack(e.target.value)}
                    placeholder="React, TypeScript, Tailwind"
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Repo URL</span>
                  <input
                    type="text"
                    maxLength={300}
                    value={pRepo}
                    onChange={(e) => setPRepo(e.target.value)}
                    placeholder="https://github.com/..."
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Live URL</span>
                  <input
                    type="text"
                    maxLength={300}
                    value={pLive}
                    onChange={(e) => setPLive(e.target.value)}
                    placeholder="https://..."
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" size="sm" onClick={() => setProjectModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  {editingProject ? 'Save changes' : 'Create project'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Project Detail & Notes Modal */}
      {liveProjectDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${liveProjectDetail.name} notes`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setActiveProjectDetail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <Tag tone={STATUS_META[liveProjectDetail.status].tone}>
                  {STATUS_META[liveProjectDetail.status].label}
                </Tag>
                <h2 className="text-lg font-bold text-[var(--text-primary)] pt-1">
                  {liveProjectDetail.name}
                </h2>
                {liveProjectDetail.description && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {liveProjectDetail.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveProjectDetail(null)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                Project notes (Markdown, autosaves)
              </label>
              <textarea
                rows={7}
                value={liveProjectDetail.notes}
                onChange={(e) =>
                  void updateProject(liveProjectDetail.id, { notes: e.target.value }, true)
                }
                placeholder="Architecture notes, TODOs, bugs, or deployment reminders..."
                className={`${inputClass} font-mono`}
              />
            </div>

            {liveProjectDetail.notes.trim() && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-4">
                <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)] mb-2">
                  Preview
                </div>
                <MarkdownView content={liveProjectDetail.notes} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Folder Workspace Modal */}
      {liveActiveFolder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={liveActiveFolder.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setActiveFolder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--tag-lavender-bg)] text-[var(--tag-lavender-text)] flex items-center justify-center">
                  <Folder className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {liveActiveFolder.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveFolder(null)}
                aria-label="Close folder"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {fItemErr && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {fItemErr}
              </div>
            )}

            <form
              onSubmit={(e) => void handleAddFolderItem(e)}
              className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={fItemKind}
                  onChange={(e) => setFItemKind(e.target.value as WebDevItemKind)}
                  aria-label="Item type"
                  className={`${inputClass} bg-[var(--bg-card)]`}
                >
                  <option value="note">Note</option>
                  <option value="resource">Resource link</option>
                  <option value="task">Task</option>
                </select>
                <input
                  required
                  type="text"
                  maxLength={120}
                  value={fItemTitle}
                  onChange={(e) => setFItemTitle(e.target.value)}
                  placeholder="Title..."
                  className={`sm:col-span-2 ${inputClass} bg-[var(--bg-card)]`}
                />
              </div>
              {fItemKind === 'resource' && (
                <input
                  required
                  type="url"
                  maxLength={350}
                  value={fItemUrl}
                  onChange={(e) => setFItemUrl(e.target.value)}
                  placeholder="https://..."
                  className={`${inputClass} bg-[var(--bg-card)]`}
                />
              )}
              {fItemKind === 'note' && (
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={fItemBody}
                  onChange={(e) => setFItemBody(e.target.value)}
                  placeholder="Optional note body..."
                  className={`${inputClass} bg-[var(--bg-card)]`}
                />
              )}
              <div className="flex justify-end">
                <Button type="submit" size="sm">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add to folder</span>
                </Button>
              </div>
            </form>

            {activeFolderItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">
                This folder is empty. Add a note, resource link, or task above.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {activeFolderItems.map((it) => {
                  const safeUrl = sanitizeHttpUrl(it.url);
                  if (it.kind === 'task') {
                    return (
                      <CheckRow
                        key={it.id}
                        checked={it.done}
                        onToggle={() => void toggleItemDone(it.id)}
                        title={it.title}
                        tagLabel="TASK"
                        tagTone="lavender"
                        trailing={
                          <button
                            type="button"
                            onClick={() => void deleteItem(it.id)}
                            aria-label={`Delete ${it.title}`}
                            className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        }
                      />
                    );
                  }
                  return (
                    <div key={it.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Tag tone={it.kind === 'resource' ? 'green' : 'lavender'}>
                            {it.kind}
                          </Tag>
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-semibold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>{it.title}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {it.title}
                            </span>
                          )}
                        </div>
                        {it.body && (
                          <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap">
                            {it.body}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteItem(it.id)}
                        aria-label={`Delete ${it.title}`}
                        className="p-1 text-[var(--text-muted)] hover:text-rose-500 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletingProject)}
        title={`Delete "${deletingProject?.name}"?`}
        description="This project card and its notes will be permanently deleted."
        confirmLabel="Delete project"
        danger
        onConfirm={() => {
          if (deletingProject) {
            void deleteProject(deletingProject.id);
            setDeletingProject(null);
            addToast('Project deleted', 'info');
          }
        }}
        onCancel={() => setDeletingProject(null)}
      />

      <ConfirmModal
        open={Boolean(deletingFolder)}
        title={`Delete folder "${deletingFolder?.name}"?`}
        description={formatWebDevFolderDeleteDescription(
          deletingFolder ? items.filter((it) => it.folderId === deletingFolder.id).length : 0
        )}
        confirmLabel="Delete folder"
        danger
        loading={deletingFolderBusy}
        onConfirm={() => {
          if (!deletingFolder) return;
          const target = deletingFolder;
          setDeletingFolderBusy(true);
          void deleteFolder(target.id)
            .then(() => {
              if (activeFolder?.id === target.id) setActiveFolder(null);
              setDeletingFolder(null);
              addToast('Folder deleted', 'info');
            })
            .finally(() => setDeletingFolderBusy(false));
        }}
        onCancel={() => setDeletingFolder(null)}
      />
    </div>
  );
}
