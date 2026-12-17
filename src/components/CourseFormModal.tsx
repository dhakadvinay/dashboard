import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { COURSE_COLOR_PRESETS, useCourseworkStore } from '../store/useCourseworkStore';
import { useAppStore } from '../features/dsa/store/useAppStore';
import { Course } from '../types/workspace';
import { Button } from './ui';

interface CourseFormModalProps {
  open: boolean;
  editingCourse?: Course | null;
  onClose: () => void;
  onCreated?: (course: Course) => void;
}

export function CourseFormModal({
  open,
  editingCourse,
  onClose,
  onCreated,
}: CourseFormModalProps) {
  const addCourse = useCourseworkStore((s) => s.addCourse);
  const updateCourse = useCourseworkStore((s) => s.updateCourse);
  const addToast = useAppStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [semester, setSemester] = useState('');
  const [color, setColor] = useState<string>(COURSE_COLOR_PRESETS[0].value);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingCourse) {
      setName(editingCourse.name);
      setCode(editingCourse.code);
      setSemester(editingCourse.semester);
      setColor(editingCourse.color);
      setDescription(editingCourse.description);
    } else {
      setName('');
      setCode('');
      setSemester('');
      setColor(COURSE_COLOR_PRESETS[0].value);
      setDescription('');
    }
  }, [open, editingCourse]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editingCourse) {
        await updateCourse(editingCourse.id, {
          name: name.trim(),
          code: code.trim().toUpperCase(),
          semester: semester.trim(),
          color,
          description: description.trim(),
        });
        addToast('Course updated', 'success');
      } else {
        const created = await addCourse({
          name,
          code,
          semester,
          color,
          description,
        });
        addToast(`Added "${created.name}"`, 'success');
        onCreated?.(created);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 id="course-modal-title" className="text-lg font-bold text-[var(--text-primary)]">
            {editingCourse ? 'Edit course' : 'Add course'}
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
            <span className="font-semibold text-[var(--text-secondary)]">Course name *</span>
            <input
              required
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Operating Systems and Networks"
              className={inputClass}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">Course code</span>
              <input
                type="text"
                maxLength={24}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CS3.301"
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">Semester</span>
              <input
                type="text"
                maxLength={32}
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="e.g. Monsoon 2026"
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
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Focus areas, instructor, or key goals"
              className={inputClass}
            />
          </label>

          <div className="space-y-1.5 text-xs">
            <span className="font-semibold text-[var(--text-secondary)] block">Accent colour</span>
            <div className="flex flex-wrap gap-2">
              {COURSE_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setColor(preset.value)}
                  aria-label={preset.label}
                  title={preset.label}
                  className={`w-7 h-7 rounded-full transition border-2 ${
                    color === preset.value
                      ? 'border-[var(--text-primary)] scale-110'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: preset.value }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving || !name.trim()}>
              {saving ? 'Saving...' : editingCourse ? 'Save changes' : 'Create course'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
