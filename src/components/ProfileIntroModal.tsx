import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { useAppStore } from '../features/dsa/store/useAppStore';
import { isValidOptionalHttpUrl } from '../lib/urlUtils';
import { Button } from './ui';

interface ProfileIntroModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileIntroModal({ open, onClose }: ProfileIntroModalProps) {
  const profile = useWorkspaceStore((s) => s.profile);
  const updateProfile = useWorkspaceStore((s) => s.updateProfile);
  const addToast = useAppStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [university, setUniversity] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [interestsText, setInterestsText] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [github, setGithub] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [portfolio, setPortfolio] = useState('');
  const [leetcode, setLeetcode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setUniversity(profile.university);
    setHeadline(profile.headline);
    setBio(profile.bio);
    setInterestsText(profile.interests.join(', '));
    setPhotoUrl(profile.photoUrl);
    setGithub(profile.links.github);
    setLinkedin(profile.links.linkedin);
    setPortfolio(profile.links.portfolio);
    setLeetcode(profile.links.leetcode);
    setError(null);
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const urlChecks: Array<[string, string]> = [
      ['Profile photo URL', photoUrl],
      ['GitHub URL', github],
      ['LinkedIn URL', linkedin],
      ['Portfolio URL', portfolio],
      ['LeetCode URL', leetcode],
    ];
    for (const [label, val] of urlChecks) {
      if (!isValidOptionalHttpUrl(val)) {
        setError(`${label} must be a valid http:// or https:// link.`);
        return;
      }
    }

    setError(null);
    setSaving(true);
    try {
      const interests = interestsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12);

      await updateProfile({
        name: name.trim(),
        university: university.trim() || 'IIIT Hyderabad',
        headline: headline.trim() || 'Welcome to your corner of the web.',
        bio: bio.trim(),
        interests,
        photoUrl: photoUrl.trim(),
        links: {
          github: github.trim(),
          linkedin: linkedin.trim(),
          portfolio: portfolio.trim(),
          leetcode: leetcode.trim(),
        },
      });
      addToast('Introduction updated', 'success');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-intro-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 id="edit-intro-title" className="text-lg font-bold text-[var(--text-primary)]">
              Edit introduction
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Personalize what appears in your Home welcome banner.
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

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">Name</span>
              <input
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Add your name"
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">University</span>
              <input
                type="text"
                maxLength={100}
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="IIIT Hyderabad"
                className={inputClass}
              />
            </label>
          </div>

          <label className="space-y-1 text-xs block">
            <span className="font-semibold text-[var(--text-secondary)]">Banner headline</span>
            <input
              type="text"
              maxLength={120}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Welcome to your corner of the web."
              className={inputClass}
            />
          </label>

          <label className="space-y-1 text-xs block">
            <span className="font-semibold text-[var(--text-secondary)]">Short bio</span>
            <textarea
              rows={2}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Add your bio"
              className={inputClass}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">
                Interests (comma-separated)
              </span>
              <input
                type="text"
                maxLength={200}
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                placeholder="Systems, Web Dev, Music"
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">
                Profile photo URL (optional)
              </span>
              <input
                type="url"
                maxLength={400}
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">GitHub</span>
              <input
                type="text"
                maxLength={250}
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="https://github.com/..."
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">LinkedIn</span>
              <input
                type="text"
                maxLength={250}
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">Portfolio</span>
              <input
                type="text"
                maxLength={250}
                value={portfolio}
                onChange={(e) => setPortfolio(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-xs block">
              <span className="font-semibold text-[var(--text-secondary)]">LeetCode</span>
              <input
                type="text"
                maxLength={250}
                value={leetcode}
                onChange={(e) => setLeetcode(e.target.value)}
                placeholder="https://leetcode.com/u/..."
                className={inputClass}
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save introduction'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
