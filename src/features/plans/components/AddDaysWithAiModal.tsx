import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardPaste, Plus, X } from 'lucide-react';
import { Button } from '../../../components/ui';
import { parseAndValidatePlanJson } from '../parser';
import { CopyPromptPanel } from './CopyPromptPanel';
import { usePlansStore } from '../store/usePlansStore';
import { useAppStore } from '../../dsa/store/useAppStore';

interface AddDaysWithAiModalProps {
  open: boolean;
  planId: string;
  planTitle: string;
  nextDayNumber: number;
  existingTopics: string[];
  onClose: () => void;
}

export function AddDaysWithAiModal({
  open,
  planId,
  planTitle,
  nextDayNumber,
  existingTopics,
  onClose,
}: AddDaysWithAiModalProps) {
  const appendDaysFromImport = usePlansStore((s) => s.appendDaysFromImport);
  const addToast = useAppStore((s) => s.addToast);

  const [tab, setTab] = useState<'prompt' | 'paste'>('prompt');
  const [rawJson, setRawJson] = useState('');
  const [saving, setSaving] = useState(false);

  const parseResult = useMemo(() => {
    if (!rawJson.trim()) return null;
    return parseAndValidatePlanJson(rawJson);
  }, [rawJson]);

  if (!open) return null;

  const handlePaste = async () => {
    if (!navigator.clipboard?.readText) return;
    try {
      const txt = await navigator.clipboard.readText();
      if (txt.trim()) setRawJson(txt);
    } catch {
      addToast('Paste manually into the box below.', 'info');
    }
  };

  const handleMerge = async () => {
    if (!parseResult?.ok || !parseResult.data) return;
    setSaving(true);
    try {
      const added = await appendDaysFromImport(planId, parseResult.data);
      addToast(`Added ${added} day(s) to "${planTitle}"`, 'success');
      setRawJson('');
      setTab('prompt');
      onClose();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to append days.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-days-ai-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div>
            <h2 id="add-days-ai-title" className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              Add more days with AI (starting Day {nextDayNumber})
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Generate a continuation prompt, then paste the returned JSON to append days to this
              plan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 flex items-center gap-2 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setTab('prompt')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
              tab === 'prompt'
                ? 'border-[var(--btn-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            1. Copy continuation prompt
          </button>
          <button
            type="button"
            onClick={() => setTab('paste')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
              tab === 'paste'
                ? 'border-[var(--btn-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            2. Paste &amp; merge JSON
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'prompt' ? (
            <>
              <CopyPromptPanel
                initialMode="continue"
                allowModeSwitch={false}
                continueContext={{
                  planTitle,
                  nextDayNumber,
                  existingTopics,
                }}
              />
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setTab('paste')}>
                  Next: Paste returned JSON →
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Paste the AI&apos;s continuation JSON
                </span>
                <Button size="sm" variant="secondary" onClick={() => void handlePaste()}>
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste</span>
                </Button>
              </div>

              <textarea
                rows={10}
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                placeholder='{ "schemaVersion": 1, "title": "...", "category": "course", "days": [ ... ] }'
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3 font-mono text-xs text-[var(--text-primary)]"
              />

              {parseResult && !parseResult.ok && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Errors</span>
                  </div>
                  <ul className="list-disc pl-5 font-mono text-[11px]">
                    {parseResult.errors.slice(0, 8).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {parseResult?.ok && parseResult.data && (
                <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--tag-green-bg)]/60 p-3 text-xs text-[var(--tag-green-text)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Ready to append <strong>{parseResult.data.days.length}</strong> day(s) starting
                    at Day {nextDayNumber}.
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" size="sm" onClick={() => setTab('prompt')}>
                  Back
                </Button>
                <Button
                  size="sm"
                  disabled={!parseResult?.ok || saving}
                  onClick={() => void handleMerge()}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{saving ? 'Merging...' : 'Append days to plan'}</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
