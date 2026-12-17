import { FormEvent, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { PATTERN_META } from '../data/patterns';

const TOPICS = [
  'Arrays',
  'Binary Search',
  'Sliding Window & Two Pointers',
  'Recursion & Backtracking',
  'Linked List',
  'Stack & Queues',
  'Greedy Algorithms',
  'Heaps',
  'Binary Trees & BST',
  'Graphs',
  'Dynamic Programming',
  'Trie, Strings, Bit & Math',
  'Custom',
];

export function AddProblemModal() {
  const open = useAppStore((s) => s.addProblemModalOpen);
  const setOpen = useAppStore((s) => s.setAddProblemModalOpen);
  const addCustomProblem = useAppStore((s) => s.addCustomProblem);

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [topic, setTopic] = useState('Arrays');
  const [pattern, setPattern] = useState(PATTERN_META[0].name);
  const [platform, setPlatform] = useState('LeetCode');
  const [day, setDay] = useState(1);
  const [estMin, setEstMin] = useState(25);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    setSubmitting(true);
    try {
      await addCustomProblem({
        title: title.trim(),
        url: url.trim(),
        topic,
        pattern,
        platform,
        day,
        estMin: Math.max(5, Number(estMin) || 20),
        urlVerified: true,
        premium: false,
      });
      setTitle('');
      setUrl('');
      setOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-problem-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 dsa-themed"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2
            id="add-problem-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Add Custom DSA Problem
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Problem Title *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 3Sum Closest"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Problem URL *
            </label>
            <input
              required
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://leetcode.com/problems/..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Topic
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Pattern
              </label>
              <select
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {PATTERN_META.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Platform
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="LeetCode">LeetCode</option>
                <option value="GFG">GFG</option>
                <option value="Code360">Code360</option>
                <option value="CSES">CSES</option>
                <option value="AtCoder">AtCoder</option>
                <option value="SPOJ">SPOJ</option>
                <option value="Codeforces">Codeforces</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Day (1–12)
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={day}
                onChange={(e) => setDay(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Est. Min
              </label>
              <input
                type="number"
                min={5}
                max={180}
                value={estMin}
                onChange={(e) => setEstMin(Number(e.target.value) || 20)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Add Problem
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
