import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  ExternalLink,
  Link2,
  Pencil,
  Plus,
  Sparkles,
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
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { HOBBY_COLOR_PRESETS, useHobbiesStore } from '../../store/useHobbiesStore';
import { useAppStore } from '../../features/dsa/store/useAppStore';
import { sanitizeHttpUrl } from '../../lib/urlUtils';
import { formatHobbyCategoryDeleteDescription } from '../../lib/cascadeDelete';
import { SAMPLE_HOBBY_CATEGORIES } from '../../data/sampleWorkspace';
import { HobbyCategory, HobbyItem, HobbyItemKind } from '../../types/workspace';

const SUGGESTED_CATEGORIES = [
  { name: 'Music', emoji: '🎧' },
  { name: 'Gaming', emoji: '🎮' },
  { name: 'Fitness', emoji: '🏃' },
  { name: 'Reading', emoji: '📚' },
  { name: 'Photography', emoji: '📷' },
];

export function HobbiesPage() {
  const hideSampleContent = useWorkspaceStore((s) => s.preferences.hideSampleContent);
  const categories = useHobbiesStore((s) => s.categories);
  const itemsByCategory = useHobbiesStore((s) => s.itemsByCategory);
  const addCategory = useHobbiesStore((s) => s.addCategory);
  const updateCategory = useHobbiesStore((s) => s.updateCategory);
  const deleteCategory = useHobbiesStore((s) => s.deleteCategory);
  const addItem = useHobbiesStore((s) => s.addItem);
  const toggleItemDone = useHobbiesStore((s) => s.toggleItemDone);
  const deleteItem = useHobbiesStore((s) => s.deleteItem);
  const addToast = useAppStore((s) => s.addToast);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<HobbyCategory | null>(null);
  const [deletingCat, setDeletingCat] = useState<HobbyCategory | null>(null);
  const [deletingCatBusy, setDeletingCatBusy] = useState(false);
  const [activeCat, setActiveCat] = useState<HobbyCategory | null>(null);

  // Category form state
  const [cName, setCName] = useState('');
  const [cEmoji, setCEmoji] = useState('✨');
  const [cColor, setCColor] = useState<string>(HOBBY_COLOR_PRESETS[0].value);
  const [cDesc, setCDesc] = useState('');

  // Collection item form state
  const [itemKind, setItemKind] = useState<HobbyItemKind>('note');
  const [itemTitle, setItemTitle] = useState('');
  const [itemBody, setItemBody] = useState('');
  const [itemUrl, setItemUrl] = useState('');
  const [itemErr, setItemErr] = useState<string | null>(null);

  // Quick goal / quick note form
  const [showQuickGoal, setShowQuickGoal] = useState(false);
  const [quickGoalText, setQuickGoalText] = useState('');
  const [showQuickNote, setShowQuickNote] = useState(false);
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteBody, setQuickNoteBody] = useState('');

  const showSamples = categories.length === 0 && !hideSampleContent;

  const allItems = useMemo(() => {
    const out: Array<HobbyItem & { categoryName: string; categoryEmoji: string }> = [];
    for (const cat of categories) {
      for (const it of itemsByCategory[cat.id] ?? []) {
        out.push({ ...it, categoryName: cat.name, categoryEmoji: cat.emoji });
      }
    }
    return out;
  }, [categories, itemsByCategory]);

  const inspirationItems = useMemo(
    () => allItems.filter((it) => it.kind === 'note' || it.kind === 'link'),
    [allItems]
  );

  const gentleGoals = useMemo(() => allItems.filter((it) => it.kind === 'goal'), [allItems]);

  const openCreateCat = () => {
    setEditingCat(null);
    setCName('');
    setCEmoji('✨');
    setCColor(HOBBY_COLOR_PRESETS[0].value);
    setCDesc('');
    setCatModalOpen(true);
  };

  const openEditCat = (cat: HobbyCategory) => {
    setEditingCat(cat);
    setCName(cat.name);
    setCEmoji(cat.emoji);
    setCColor(cat.color);
    setCDesc(cat.description || '');
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    if (editingCat) {
      await updateCategory(editingCat.id, {
        name: cName.trim(),
        emoji: cEmoji.trim() || '✨',
        color: cColor,
        description: cDesc.trim(),
      });
      addToast('Category updated', 'success');
    } else {
      const created = await addCategory({
        name: cName,
        emoji: cEmoji,
        color: cColor,
        description: cDesc,
      });
      addToast(`Created "${created.name}"`, 'success');
    }
    setCatModalOpen(false);
  };

  const handleAddCollectionItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeCat || !itemTitle.trim()) return;
    if (itemKind === 'link') {
      const safe = sanitizeHttpUrl(itemUrl);
      if (!safe) {
        setItemErr('Links must start with http:// or https://');
        return;
      }
    }
    setItemErr(null);
    await addItem(activeCat.id, {
      kind: itemKind,
      title: itemTitle,
      body: itemBody,
      url: itemUrl,
    });
    setItemTitle('');
    setItemBody('');
    setItemUrl('');
  };

  const ensureDefaultCategory = async (): Promise<HobbyCategory> => {
    if (categories.length > 0) return categories[0];
    return addCategory({
      name: 'Personal',
      emoji: '🌿',
      color: HOBBY_COLOR_PRESETS[0].value,
      description: 'Personal notes and gentle goals',
    });
  };

  const handleAddQuickGoal = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickGoalText.trim()) return;
    const targetCat = await ensureDefaultCategory();
    await addItem(targetCat.id, {
      kind: 'goal',
      title: quickGoalText,
    });
    setQuickGoalText('');
    setShowQuickGoal(false);
  };

  const handleAddQuickNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickNoteTitle.trim()) return;
    const targetCat = await ensureDefaultCategory();
    await addItem(targetCat.id, {
      kind: 'note',
      title: quickNoteTitle,
      body: quickNoteBody,
    });
    setQuickNoteTitle('');
    setQuickNoteBody('');
    setShowQuickNote(false);
  };

  const liveActiveCat = activeCat
    ? categories.find((c) => c.id === activeCat.id) ?? activeCat
    : null;
  const activeItems = liveActiveCat ? itemsByCategory[liveActiveCat.id] ?? [] : [];

  const inputClass =
    'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  return (
    <div className="space-y-6">
      <PageHeader
        section="Hobbies & life"
        title="Hobbies & life"
        subtitle="Make room for the things you enjoy outside of work."
        showDemoPill={showSamples}
        action={
          <Button size="sm" onClick={openCreateCat}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add a hobby</span>
          </Button>
        }
      />

      <Banner
        tone="peach"
        eyebrow="A LITTLE SPACE FOR YOU"
        headline="Curiosity doesn't end after class."
        description="Collect what you love, come back to it, and make time for more."
        action={
          <Button size="sm" onClick={openCreateCat}>
            <span>Add an interest</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        }
      />

      {/* Your Interests Section */}
      <section className="space-y-3">
        <SectionTitle
          title="Your interests"
          caption={
            showSamples
              ? 'SAMPLE CATEGORIES · MAKE THEM YOURS'
              : `${categories.length} ${categories.length === 1 ? 'category' : 'categories'}`
          }
        />

        {showSamples ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SAMPLE_HOBBY_CATEGORIES.map((sample) => (
              <Card
                key={sample.id}
                accentTop={sample.accentColor}
                className="flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Tag tone={sample.tagTone}>{sample.tagLabel}</Tag>
                    <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                      <span>{sample.emoji}</span>
                      <span>{sample.name}</span>
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {sample.description}
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">Notes · Links · Lists</span>
                  <button
                    type="button"
                    onClick={openCreateCat}
                    className="font-semibold text-[var(--tag-peach-text)] hover:underline"
                  >
                    Make yours →
                  </button>
                </div>
              </Card>
            ))}
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<Compass className="w-5 h-5" />}
            title="Create your first hobby category"
            description="Keep notes, saved links, checklists, and gentle goals for Music, Reading, Fitness, or anything you enjoy."
            action={
              <Button size="sm" onClick={openCreateCat}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add a hobby</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {categories.map((cat) => {
              const catItems = itemsByCategory[cat.id] ?? [];
              const notesCount = catItems.filter((i) => i.kind === 'note').length;
              const linksCount = catItems.filter((i) => i.kind === 'link').length;
              const listsCount = catItems.filter(
                (i) => i.kind === 'list' || i.kind === 'goal'
              ).length;

              return (
                <Card
                  key={cat.id}
                  accentTop={cat.color}
                  className="flex flex-col justify-between space-y-4 hover:border-[var(--border-strong)] transition"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <Tag tone="peach">COLLECTION</Tag>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditCat(cat)}
                          aria-label={`Edit ${cat.name}`}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCat(cat)}
                          aria-label={`Delete ${cat.name}`}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveCat(cat)}
                      className="text-left block w-full group"
                    >
                      <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2 group-hover:underline">
                        <span>{cat.emoji}</span>
                        <span>{cat.name}</span>
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                        {cat.description || 'Open collection to add notes, links, lists, or goals.'}
                      </p>
                    </button>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--text-muted)] truncate">
                      {notesCount} notes · {linksCount} links · {listsCount} lists
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCat(cat)}
                      className="font-semibold text-[var(--tag-peach-text)] inline-flex items-center gap-1 shrink-0 hover:underline"
                    >
                      <span>Open collection</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom 2-column row: A little inspiration + Make time for you */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card padding="lg" className="lg:col-span-2 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                A little inspiration
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Notes, quotes, and saved links from your collections.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickNote((v) => !v)}
              className="text-xs font-semibold text-[var(--tag-peach-text)] hover:underline shrink-0"
            >
              + Add note
            </button>
          </div>

          {showQuickNote && (
            <form
              onSubmit={(e) => void handleAddQuickNote(e)}
              className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 space-y-2.5"
            >
              <input
                required
                type="text"
                maxLength={120}
                value={quickNoteTitle}
                onChange={(e) => setQuickNoteTitle(e.target.value)}
                placeholder="Note title..."
                className={`${inputClass} bg-[var(--bg-card)]`}
              />
              <textarea
                rows={2}
                maxLength={800}
                value={quickNoteBody}
                onChange={(e) => setQuickNoteBody(e.target.value)}
                placeholder="Write a thought, album, book, or idea..."
                className={`${inputClass} bg-[var(--bg-card)]`}
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={() => setShowQuickNote(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Save note
                </Button>
              </div>
            </form>
          )}

          {inspirationItems.length === 0 ? (
            <EmptyState
              badge={<Tag tone="peach">YOUR PERSONAL COLLECTION</Tag>}
              icon={<Sparkles className="w-4 h-4" />}
              title="Keep the things that make you curious."
              description="Save notes, playlists, recipes, books, or links without turning them into tasks."
              action={
                <Button size="sm" variant="secondary" onClick={() => setShowQuickNote(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add your first note</span>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {inspirationItems.map((it) => {
                const safeUrl = sanitizeHttpUrl(it.url);
                return (
                  <div
                    key={it.id}
                    className="rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        {it.categoryEmoji} {it.categoryName}
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteItem(it.categoryId, it.id)}
                        aria-label={`Delete ${it.title}`}
                        className="p-0.5 text-[var(--text-muted)] hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1"
                      >
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{it.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ) : (
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        {it.title}
                      </div>
                    )}
                    {it.body && (
                      <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap">
                        {it.body}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Make time for you (gentle goals — NO due dates, NO overdue) */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Make time for you
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Gentle reminders, not another deadline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickGoal((v) => !v)}
              className="text-xs font-semibold text-[var(--tag-peach-text)] hover:underline shrink-0"
            >
              + Add a goal
            </button>
          </div>

          {showQuickGoal && (
            <form onSubmit={(e) => void handleAddQuickGoal(e)} className="flex gap-2">
              <input
                required
                type="text"
                maxLength={120}
                value={quickGoalText}
                onChange={(e) => setQuickGoalText(e.target.value)}
                placeholder="e.g. Play guitar for 20 mins"
                className={`flex-1 ${inputClass}`}
              />
              <Button type="submit" size="sm">
                Add
              </Button>
            </form>
          )}

          {gentleGoals.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-2">
              No gentle goals yet. Add one whenever you feel like it — no due dates here.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]/60">
              {gentleGoals.map((goal) => (
                <CheckRow
                  key={goal.id}
                  checked={goal.done}
                  onToggle={() => void toggleItemDone(goal.categoryId, goal.id)}
                  title={goal.title}
                  meta={`${goal.categoryEmoji} ${goal.categoryName}`}
                  tagLabel="GOAL"
                  tagTone="peach"
                  trailing={
                    <button
                      type="button"
                      onClick={() => void deleteItem(goal.categoryId, goal.id)}
                      aria-label={`Delete ${goal.title}`}
                      className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  }
                />
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Add / Edit Hobby Category Modal */}
      {catModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hobby-cat-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setCatModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="hobby-cat-modal-title"
                className="text-lg font-bold text-[var(--text-primary)]"
              >
                {editingCat ? 'Edit hobby category' : 'Add a hobby category'}
              </h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!editingCat && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Suggestions (optional):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_CATEGORIES.map((sug) => (
                    <button
                      key={sug.name}
                      type="button"
                      onClick={() => {
                        setCName(sug.name);
                        setCEmoji(sug.emoji);
                      }}
                      className="px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] transition"
                    >
                      {sug.emoji} {sug.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveCategory(e)} className="space-y-3.5">
              <div className="grid grid-cols-4 gap-3">
                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Emoji</span>
                  <input
                    type="text"
                    maxLength={8}
                    value={cEmoji}
                    onChange={(e) => setCEmoji(e.target.value)}
                    className={`${inputClass} text-center`}
                  />
                </label>
                <label className="col-span-3 space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Category name *</span>
                  <input
                    required
                    type="text"
                    maxLength={60}
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="e.g. Music, Reading, Fitness"
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="space-y-1 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Short description (optional)
                </span>
                <input
                  type="text"
                  maxLength={140}
                  value={cDesc}
                  onChange={(e) => setCDesc(e.target.value)}
                  placeholder="What do you like collecting here?"
                  className={inputClass}
                />
              </label>

              <div className="space-y-1.5 text-xs">
                <span className="font-semibold text-[var(--text-secondary)] block">
                  Soft accent colour
                </span>
                <div className="flex flex-wrap gap-2">
                  {HOBBY_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setCColor(preset.value)}
                      aria-label={preset.label}
                      title={preset.label}
                      className={`w-7 h-7 rounded-full transition border-2 ${
                        cColor === preset.value
                          ? 'border-[var(--text-primary)] scale-110'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: preset.value }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" size="sm" onClick={() => setCatModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  {editingCat ? 'Save changes' : 'Create category'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collection Workspace Modal */}
      {liveActiveCat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={liveActiveCat.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setActiveCat(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{liveActiveCat.emoji}</span>
                <div>
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    {liveActiveCat.name}
                  </h2>
                  {liveActiveCat.description && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {liveActiveCat.description}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCat(null)}
                aria-label="Close collection"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {itemErr && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {itemErr}
              </div>
            )}

            <form
              onSubmit={(e) => void handleAddCollectionItem(e)}
              className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={itemKind}
                  onChange={(e) => setItemKind(e.target.value as HobbyItemKind)}
                  aria-label="Item kind"
                  className={`${inputClass} bg-[var(--bg-card)]`}
                >
                  <option value="note">Note</option>
                  <option value="link">Link</option>
                  <option value="list">List item</option>
                  <option value="goal">Gentle goal</option>
                </select>
                <input
                  required
                  type="text"
                  maxLength={120}
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="Title..."
                  className={`sm:col-span-2 ${inputClass} bg-[var(--bg-card)]`}
                />
              </div>

              {itemKind === 'link' && (
                <input
                  required
                  type="url"
                  maxLength={350}
                  value={itemUrl}
                  onChange={(e) => setItemUrl(e.target.value)}
                  placeholder="https://..."
                  className={`${inputClass} bg-[var(--bg-card)]`}
                />
              )}

              {itemKind === 'note' && (
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={itemBody}
                  onChange={(e) => setItemBody(e.target.value)}
                  placeholder="Optional note body..."
                  className={`${inputClass} bg-[var(--bg-card)]`}
                />
              )}

              <div className="flex justify-end">
                <Button type="submit" size="sm">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add to collection</span>
                </Button>
              </div>
            </form>

            {activeItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">
                Nothing in this collection yet. Add a note, link, list item, or gentle goal above.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {activeItems.map((it) => {
                  const safeUrl = sanitizeHttpUrl(it.url);
                  if (it.kind === 'list' || it.kind === 'goal') {
                    return (
                      <CheckRow
                        key={it.id}
                        checked={it.done}
                        onToggle={() => void toggleItemDone(liveActiveCat.id, it.id)}
                        title={it.title}
                        tagLabel={it.kind.toUpperCase()}
                        tagTone="peach"
                        trailing={
                          <button
                            type="button"
                            onClick={() => void deleteItem(liveActiveCat.id, it.id)}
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
                          <Tag tone="peach">{it.kind}</Tag>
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
                        onClick={() => void deleteItem(liveActiveCat.id, it.id)}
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
        open={Boolean(deletingCat)}
        title={`Delete "${deletingCat?.name}"?`}
        description={formatHobbyCategoryDeleteDescription(
          deletingCat ? (itemsByCategory[deletingCat.id]?.length ?? 0) : 0
        )}
        confirmLabel="Delete category"
        danger
        loading={deletingCatBusy}
        onConfirm={() => {
          if (!deletingCat) return;
          const target = deletingCat;
          setDeletingCatBusy(true);
          void deleteCategory(target.id)
            .then(() => {
              if (activeCat?.id === target.id) setActiveCat(null);
              setDeletingCat(null);
              addToast('Hobby category deleted', 'info');
            })
            .finally(() => setDeletingCatBusy(false));
        }}
        onCancel={() => setDeletingCat(null)}
      />
    </div>
  );
}
