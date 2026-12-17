import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  Bell,
  Download,
  FileText,
  LogOut,
  Plus,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldAlert,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { auth } from '../../../lib/firebase';
import { useAppStore } from '../store/useAppStore';
import { useAllProblems } from '../hooks/useAllProblems';
import {
  buildExportBundle,
  downloadTextFile,
  exportNotesAsMarkdown,
  validateImportBundle,
} from '../lib/exportImport';
import { toDateKey } from '../lib/date';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { SyncBadge } from '../../../components/SyncBadge';
import { ExportBundle } from '../types';

export function SettingsPage() {
  const user = useAppStore((s) => s.user);
  const demoMode = useAppStore((s) => s.demoMode);
  const exitDemoMode = useAppStore((s) => s.exitDemoMode);
  const settings = useAppStore((s) => s.settings);
  const progress = useAppStore((s) => s.progress);
  const sessions = useAppStore((s) => s.sessions);
  const customProblems = useAppStore((s) => s.customProblems);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setAddProblemModalOpen = useAppStore((s) => s.setAddProblemModalOpen);
  const deleteCustomProblem = useAppStore((s) => s.deleteCustomProblem);
  const importBundle = useAppStore((s) => s.importBundle);
  const resetAllProgress = useAppStore((s) => s.resetAllProgress);
  const deleteAllUserData = useAppStore((s) => s.deleteAllUserData);
  const addToast = useAppStore((s) => s.addToast);
  const allProblems = useAllProblems();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<ExportBundle | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const linkStats = useMemo(() => {
    const unverified = allProblems.filter((p) => !p.urlVerified).length;
    const premium = allProblems.filter((p) => p.premium).length;
    return { total: allProblems.length, unverified, premium };
  }, [allProblems]);

  const handleToggleNotifications = async (enabled: boolean) => {
    if (enabled && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          addToast('Browser notification permission was not granted.', 'warning');
          updateSettings({ notificationsEnabled: false });
          return;
        }
      } catch {
        // ignore if unsupported
      }
    }
    updateSettings({ notificationsEnabled: enabled });
  };

  const handleExportJson = () => {
    const bundle = buildExportBundle(settings, progress, sessions, customProblems);
    downloadTextFile(
      `striver180-backup-${toDateKey()}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
    addToast('JSON backup downloaded', 'success');
  };

  const handleExportMarkdown = () => {
    const md = exportNotesAsMarkdown(allProblems, progress);
    downloadTextFile(`striver180-notes-${toDateKey()}.md`, md, 'text/markdown');
    addToast('Markdown notes exported', 'success');
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = validateImportBundle(parsed);
      if (!res.valid || !res.bundle) {
        addToast(res.error || 'Invalid backup file.', 'error');
        return;
      }
      setPendingImport(res.bundle);
    } catch {
      addToast('Could not parse JSON backup file.', 'error');
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setBusyAction(true);
    try {
      await importBundle(pendingImport);
      setPendingImport(null);
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmReset = async () => {
    setBusyAction(true);
    try {
      await resetAllProgress();
      setConfirmResetOpen(false);
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmDeleteAll = async () => {
    if (deletePhrase.trim().toUpperCase() !== 'DELETE') return;
    setBusyAction(true);
    try {
      await deleteAllUserData();
      setConfirmDeleteOpen(false);
      setDeletePhrase('');
      addToast('All saved data deleted', 'info');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSignOut = async () => {
    if (demoMode) {
      exitDemoMode();
      addToast('Exited local demo mode', 'info');
      return;
    }
    if (auth) {
      await signOut(auth);
      addToast('Signed out', 'info');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-indigo-500" />
          Settings & Backup
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Configure your 12-day sprint schedule, daily goal, reminders, and export/import backups.
        </p>
      </div>

      {/* Account Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">
                {demoMode
                  ? 'Local Demo Mode'
                  : user?.displayName || user?.email || 'Signed-in User'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {demoMode
                  ? 'Saved in browser localStorage (sign in to sync across devices)'
                  : user?.email || `UID: ${user?.uid}`}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SyncBadge />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              {demoMode ? 'Switch to Sign In' : 'Sign Out'}
            </button>
          </div>
        </div>
      </section>

      {/* Study Plan & Goals */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-4">
        <h2 className="text-sm font-semibold">Study Schedule & Preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Plan Start Date (Day 1)
            </span>
            <input
              type="date"
              value={settings.planStartDate}
              onChange={(e) => {
                if (e.target.value) updateSettings({ planStartDate: e.target.value });
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">Theme</span>
            <select
              value={settings.theme}
              onChange={(e) =>
                updateSettings({ theme: e.target.value === 'light' ? 'light' : 'dark' })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="dark">Dark Mode</option>
              <option value="light">Light Mode</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">Daily Goal Type</span>
            <select
              value={settings.dailyGoalType}
              onChange={(e) =>
                updateSettings({
                  dailyGoalType: e.target.value === 'minutes' ? 'minutes' : 'questions',
                })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="questions">Questions per day</option>
              <option value="minutes">Minutes per day</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Daily Goal ({settings.dailyGoalType === 'questions' ? '1–600 problems' : '1–600 min'})
            </span>
            <input
              type="number"
              min={1}
              max={600}
              value={settings.dailyGoal}
              onChange={(e) => {
                const val = Math.max(1, Math.min(600, Number(e.target.value) || 1));
                updateSettings({ dailyGoal: val });
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Daily Reminder Time
            </span>
            <input
              type="time"
              value={settings.reminderTime}
              onChange={(e) => updateSettings({ reminderTime: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <div className="flex items-end">
            <label className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs cursor-pointer">
              <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <Bell className="w-4 h-4 text-indigo-500" />
                Browser Notifications
              </span>
              <input
                type="checkbox"
                checked={settings.notificationsEnabled}
                onChange={(e) => void handleToggleNotifications(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Custom Problems */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Custom Problems ({customProblems.length})</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Extra practice links you added alongside the 170 Striver sheet problems.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddProblemModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Problem
          </button>
        </div>

        {customProblems.length === 0 ? (
          <p className="text-xs text-slate-400">No custom problems added yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {customProblems.map((cp) => (
              <div
                key={cp.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{cp.title}</div>
                  <div className="text-[11px] text-slate-400">
                    Day {cp.day} • {cp.topic} • {cp.pattern}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteCustomProblem(cp.id)}
                  aria-label={`Delete ${cp.title}`}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Export & Import */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Export & Import Backups</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Keep a full JSON snapshot of all progress, sessions, and settings, or export your notes
            as Markdown.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition"
          >
            <Download className="w-4 h-4 text-indigo-500" />
            Export JSON Backup
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition"
          >
            <FileText className="w-4 h-4 text-emerald-500" />
            Export Notes (.md)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition"
          >
            <Upload className="w-4 h-4" />
            Import JSON Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>

        <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
          Dataset summary: {linkStats.total} problems ({linkStats.premium} marked premium,{' '}
          {linkStats.unverified} with unverified/search fallback links — editable per problem in
          Notes Drawer).
        </div>
      </section>

      {/* Danger Zone */}
      <section className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-rose-500">
          <ShieldAlert className="w-4 h-4" />
          <h2 className="text-sm font-semibold">Danger Zone</h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Destructive actions cannot be undone unless you exported a JSON backup first.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-medium transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Progress & Sessions
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete All User Data
          </button>
        </div>
      </section>

      {/* Import Confirmation Modal */}
      <ConfirmModal
        open={Boolean(pendingImport)}
        title="Restore JSON Backup?"
        description={
          pendingImport
            ? `This will overwrite your current settings, ${Object.keys(pendingImport.progress).length} problem records, ${pendingImport.sessions.length} timer sessions, and ${pendingImport.customProblems.length} custom problems.`
            : ''
        }
        confirmLabel="Restore Backup"
        loading={busyAction}
        onConfirm={() => void handleConfirmImport()}
        onCancel={() => setPendingImport(null)}
      />

      {/* Reset Progress Confirmation Modal */}
      <ConfirmModal
        open={confirmResetOpen}
        title="Reset all progress & timer sessions?"
        description="All problem statuses, notes, attempts, revisions, and timer logs will be cleared. Your settings and custom problem list will remain."
        confirmLabel="Reset Progress"
        danger
        loading={busyAction}
        onConfirm={() => void handleConfirmReset()}
        onCancel={() => setConfirmResetOpen(false)}
      />

      {/* Delete All Data Confirmation Modal */}
      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete all user data?"
        description="This permanently deletes your progress, sessions, custom problems, and settings from Firestore and local storage."
        confirmLabel="Delete Everything"
        danger
        loading={busyAction}
        extraContent={
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Type <span className="font-mono font-bold text-rose-500">DELETE</span> to confirm
            </label>
            <input
              type="text"
              value={deletePhrase}
              onChange={(e) => setDeletePhrase(e.target.value)}
              placeholder="DELETE"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-sm"
            />
          </div>
        }
        onConfirm={() => void handleConfirmDeleteAll()}
        onCancel={() => {
          setConfirmDeleteOpen(false);
          setDeletePhrase('');
        }}
      />
    </div>
  );
}
