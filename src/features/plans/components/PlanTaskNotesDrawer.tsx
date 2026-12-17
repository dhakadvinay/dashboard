import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Link2,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Button, Tag } from '../../../components/ui';
import { MarkdownView } from '../../../components/MarkdownView';
import { sanitizeHttpUrl } from '../../../lib/urlUtils';
import { toDateKey } from '../../dsa/lib/date';
import { useAppStore } from '../../dsa/store/useAppStore';
import { usePlansStore } from '../store/usePlansStore';
import {
  computePlanInitialRevision,
  resolvePlanResourceUrl,
} from '../lib/planUtils';
import type { PlanTaskDoc } from '../types';

export function PlanTaskNotesDrawer() {
  const target = usePlansStore((s) => s.activeDrawerTask);
  const openTaskDrawer = usePlansStore((s) => s.openTaskDrawer);
  const planBundles = usePlansStore((s) => s.planBundles);
  const updateTask = usePlansStore((s) => s.updateTask);
  const setTaskStatus = usePlansStore((s) => s.setTaskStatus);
  const startTimerForTask = usePlansStore((s) => s.startTimerForTask);
  const noteSaveStatus = usePlansStore((s) => s.noteSaveStatus);
  const addToast = useAppStore((s) => s.addToast);

  const [previewMd, setPreviewMd] = useState(false);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  useEffect(() => {
    setPreviewMd(false);
    setLinkLabel('');
    setLinkUrl('');
  }, [target?.planId, target?.taskId]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') openTaskDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, openTaskDrawer]);

  if (!target) return null;
  const bundle = planBundles[target.planId];
  const task: PlanTaskDoc | undefined = bundle?.tasks.find((t) => t.id === target.taskId);
  if (!task) return null;

  const updateDebounced = (updater: (prev: PlanTaskDoc) => PlanTaskDoc) => {
    updateTask(target.planId, task.id, updater, { debounced: true });
  };

  const updateImmediate = (updater: (prev: PlanTaskDoc) => PlanTaskDoc) => {
    updateTask(target.planId, task.id, updater, { debounced: false });
  };

  const handleConfidenceOrRevisionChange = (nextConf: number, nextNeedsRev: boolean) => {
    updateImmediate((prev) => {
      const doneDate = prev.doneDate || (prev.status === 'done' ? toDateKey() : null);
      const revSchedule =
        prev.status === 'done' && doneDate
          ? computePlanInitialRevision(doneDate, nextConf, nextNeedsRev)
          : {
              nextRevisionDate: prev.nextRevisionDate,
              revisionIntervalDays: prev.revisionIntervalDays,
              revisionEase: prev.revisionEase,
            };
      return {
        ...prev,
        confidence: nextConf,
        needsRevision: nextNeedsRev,
        ...revSchedule,
      };
    });
  };

  const handleAddUserLink = (e: FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeHttpUrl(linkUrl);
    if (!safeUrl) {
      addToast('Enter a valid http:// or https:// URL.', 'error');
      return;
    }
    const label = linkLabel.trim() || safeUrl;
    updateImmediate((prev) => ({
      ...prev,
      userLinks: [...(prev.userLinks || []), { label, url: safeUrl }],
    }));
    setLinkLabel('');
    setLinkUrl('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Notes for ${task.title}`}
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
      onClick={() => openTaskDrawer(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl h-full bg-[var(--bg-card)] border-l border-[var(--border-subtle)] shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {task.title}
                </h2>
                {noteSaveStatus === 'saving' && (
                  <span className="text-[11px] font-medium text-amber-600 dark:text-amber-300">
                    Saving...
                  </span>
                )}
                {noteSaveStatus === 'saved' && (
                  <span className="text-[11px] font-medium text-[var(--tag-green-text)] inline-flex items-center gap-0.5">
                    <Check className="w-3 h-3" /> Saved
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Day {task.day} · {task.type}
                {task.topic ? ` · ${task.topic}` : ''}
                {task.estMinutes ? ` · Est. ${task.estMinutes}m` : ''}
                {task.source ? ` · ${task.source}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openTaskDrawer(null)}
              aria-label="Close task notes drawer"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={task.status === 'done' ? 'primary' : 'secondary'}
                onClick={() =>
                  setTaskStatus(target.planId, task.id, task.status === 'done' ? 'todo' : 'done')
                }
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{task.status === 'done' ? 'Done' : 'Mark Done'}</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => startTimerForTask(target.planId, task.id, task.title)}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Timer</span>
              </Button>
            </div>

            <Button size="sm" variant="ghost" onClick={() => setPreviewMd((v) => !v)}>
              {previewMd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{previewMd ? 'Edit Markdown' : 'Preview'}</span>
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {task.planNotes && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3 text-xs text-[var(--text-secondary)]">
              <span className="font-bold text-[var(--text-primary)] block mb-0.5">
                Plan instruction
              </span>
              {task.planNotes}
            </div>
          )}

          {/* Confidence, Actual time, Needs Revision */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] p-3 space-y-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                Confidence (1–5)
              </div>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() =>
                      handleConfidenceOrRevisionChange(
                        task.confidence === n ? 0 : n,
                        task.needsRevision
                      )
                    }
                    className={`flex-1 py-1 rounded-lg text-xs font-semibold border transition ${
                      task.confidence === n
                        ? 'bg-[var(--btn-primary)] border-[var(--btn-primary)] text-[var(--btn-primary-text)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] p-3">
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Actual Minutes
              </label>
              <input
                type="number"
                min={0}
                max={1440}
                value={task.actualMin}
                onChange={(e) =>
                  updateDebounced((p) => ({
                    ...p,
                    actualMin: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <button
              type="button"
              onClick={() => handleConfidenceOrRevisionChange(task.confidence, !task.needsRevision)}
              className={`rounded-xl border p-3 flex items-center justify-center gap-2 text-xs font-semibold transition ${
                task.needsRevision
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <Flag className="w-4 h-4" />
              <span>{task.needsRevision ? 'Needs Revision: ON' : 'Needs Revision: OFF'}</span>
            </button>
          </div>

          {task.nextRevisionDate && (
            <div className="text-xs rounded-xl border border-[var(--border-strong)] bg-[var(--tag-green-bg)]/60 text-[var(--tag-green-text)] px-3.5 py-2.5">
              Next scheduled spaced revision: <strong>{task.nextRevisionDate}</strong> (interval{' '}
              {task.revisionIntervalDays || 1}d)
            </div>
          )}

          {/* Markdown Note Sections */}
          <section className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
              What I Learned (Markdown)
            </label>
            {previewMd ? (
              <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40">
                <MarkdownView content={task.learnings} />
              </div>
            ) : (
              <textarea
                rows={4}
                value={task.learnings}
                onChange={(e) => updateDebounced((p) => ({ ...p, learnings: e.target.value }))}
                placeholder="Key concepts, formulas, or takeaways..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            )}
          </section>

          <section className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
              Approach / Summary (Markdown)
            </label>
            {previewMd ? (
              <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40">
                <MarkdownView content={task.approach} />
              </div>
            ) : (
              <textarea
                rows={3}
                value={task.approach}
                onChange={(e) => updateDebounced((p) => ({ ...p, approach: e.target.value }))}
                placeholder="How you tackled this topic or problem..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            )}
          </section>

          <section className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
              Mistakes &amp; Things to Watch Out For (Markdown)
            </label>
            {previewMd ? (
              <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40">
                <MarkdownView content={task.mistakes} />
              </div>
            ) : (
              <textarea
                rows={3}
                value={task.mistakes}
                onChange={(e) => updateDebounced((p) => ({ ...p, mistakes: e.target.value }))}
                placeholder="Where you got stuck, common pitfalls..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            )}
          </section>

          {/* Resources & My Own Links */}
          <section className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              <span>Resources &amp; My Links</span>
            </div>

            {task.resources.length > 0 && (
              <div className="space-y-1.5">
                {task.resources.map((r, idx) => {
                  const resolved = resolvePlanResourceUrl(r);
                  if (!resolved.href) return null;
                  return (
                    <a
                      key={idx}
                      href={resolved.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs hover:bg-[var(--bg-subtle)]/60 transition"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)] truncate">
                        {resolved.isSearchLink ? (
                          <Search className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                        ) : (
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[var(--tag-green-text)]" />
                        )}
                        <span className="truncate">{r.label}</span>
                      </span>
                      {resolved.isSearchLink && <Tag tone="neutral">search link</Tag>}
                    </a>
                  );
                })}
              </div>
            )}

            {(task.userLinks || []).length > 0 && (
              <div className="space-y-1.5">
                {task.userLinks.map((lnk, idx) => {
                  const safe = sanitizeHttpUrl(lnk.url);
                  if (!safe) return null;
                  return (
                    <div
                      key={`${safe}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs"
                    >
                      <a
                        href={safe}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-medium text-[var(--tag-green-text)] hover:underline truncate"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{lnk.label}</span>
                      </a>
                      <button
                        type="button"
                        aria-label={`Remove link ${lnk.label}`}
                        onClick={() =>
                          updateImmediate((prev) => ({
                            ...prev,
                            userLinks: prev.userLinks.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1 rounded text-[var(--text-muted)] hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleAddUserLink} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <input
                type="text"
                maxLength={80}
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="Link label"
                className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
              />
              <input
                type="url"
                required
                maxLength={400}
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </Button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
