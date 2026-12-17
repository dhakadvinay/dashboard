import { FormEvent, useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useEventsStore } from '../store/useEventsStore';
import { useCourseworkStore } from '../store/useCourseworkStore';
import { useAppStore } from '../features/dsa/store/useAppStore';
import { EventType, WorkspaceEvent } from '../types/workspace';
import { Button } from './ui';
import { ConfirmModal } from './ConfirmModal';

interface EventFormModalProps {
  open: boolean;
  initialDate?: string; // YYYY-MM-DD
  editingEvent?: WorkspaceEvent | null;
  onClose: () => void;
}

const EVENT_TYPES: Array<{ value: EventType; label: string }> = [
  { value: 'class', label: 'Class / Lecture' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'exam', label: 'Exam / Quiz' },
  { value: 'project', label: 'Project' },
  { value: 'personal', label: 'Personal' },
];

export function EventFormModal({
  open,
  initialDate,
  editingEvent,
  onClose,
}: EventFormModalProps) {
  const addEvent = useEventsStore((s) => s.addEvent);
  const updateEvent = useEventsStore((s) => s.updateEvent);
  const deleteEvent = useEventsStore((s) => s.deleteEvent);
  const courses = useCourseworkStore((s) => s.courses);
  const addToast = useAppStore((s) => s.addToast);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<EventType>('personal');
  const [allDay, setAllDay] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('10:00');
  const [courseId, setCourseId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDeleteOpen(false);
    if (editingEvent) {
      setTitle(editingEvent.title);
      setType(editingEvent.type);
      setAllDay(editingEvent.allDay);
      setStartDate(editingEvent.start.slice(0, 10));
      setEndDate((editingEvent.end || editingEvent.start).slice(0, 10));
      setStartTime(editingEvent.start.length > 10 ? editingEvent.start.slice(11, 16) : '09:00');
      setEndTime(editingEvent.end.length > 10 ? editingEvent.end.slice(11, 16) : '10:00');
      setCourseId(editingEvent.courseId || '');
      setNotes(editingEvent.notes || '');
    } else {
      const dateStr = initialDate || new Date().toISOString().slice(0, 10);
      setTitle('');
      setType('personal');
      setAllDay(true);
      setStartDate(dateStr);
      setEndDate(dateStr);
      setStartTime('09:00');
      setEndTime('10:00');
      setCourseId('');
      setNotes('');
    }
  }, [open, editingEvent, initialDate]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startDate) return;
    setSaving(true);
    try {
      const start = allDay ? startDate : `${startDate}T${startTime}`;
      const safeEndDate = endDate && endDate >= startDate ? endDate : startDate;
      const end = allDay ? safeEndDate : `${safeEndDate}T${endTime}`;

      if (editingEvent) {
        await updateEvent(editingEvent.id, {
          title: title.trim(),
          type,
          allDay,
          start,
          end,
          courseId: courseId || null,
          notes: notes.trim(),
        });
        addToast('Event updated', 'success');
      } else {
        await addEvent({
          title,
          type,
          allDay,
          start,
          end,
          courseId: courseId || null,
          notes,
        });
        addToast('Event added', 'success');
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingEvent) return;
    await deleteEvent(editingEvent.id);
    addToast('Event deleted', 'info');
    setConfirmDeleteOpen(false);
    onClose();
  };

  const inputClass =
    'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 id="event-modal-title" className="text-lg font-bold text-[var(--text-primary)]">
              {editingEvent ? 'Edit event' : 'New event'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">Title *</span>
              <input
                required
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. OS Lecture, Midsem Exam, Project Sync"
                className={inputClass}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">Type</span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as EventType)}
                  className={inputClass}
                >
                  {EVENT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Linked course (optional)
                </span>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">None</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code ? `${c.code} · ` : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
                className="rounded border-[var(--border-strong)]"
              />
              <span>All-day event</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">Start date *</span>
                <input
                  required
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
                  }}
                  className={inputClass}
                />
              </label>
              {!allDay ? (
                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">Start time</span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className={inputClass}
                  />
                </label>
              ) : (
                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">End date</span>
                  <input
                    type="date"
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={inputClass}
                  />
                </label>
              )}
            </div>

            {!allDay && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">End date</span>
                  <input
                    type="date"
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1 text-xs block">
                  <span className="font-semibold text-[var(--text-secondary)]">End time</span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>
            )}

            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">Notes (optional)</span>
              <textarea
                rows={2}
                maxLength={400}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Room number, syllabus topics, or reminder..."
                className={inputClass}
              />
            </label>

            <div className="flex items-center justify-between gap-2 pt-2">
              {editingEvent ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="text-rose-600 dark:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </Button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving || !title.trim()}>
                  {saving ? 'Saving...' : editingEvent ? 'Save changes' : 'Create event'}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title={`Delete "${editingEvent?.title}"?`}
        description="This manual calendar event will be permanently removed."
        confirmLabel="Delete event"
        danger
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
