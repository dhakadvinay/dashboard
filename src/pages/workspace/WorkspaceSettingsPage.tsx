import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { useBlocker } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  LogOut,
  ShieldAlert,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { useAppStore } from '../../features/dsa/store/useAppStore';
import { useAllProblems } from '../../features/dsa/hooks/useAllProblems';
import { downloadTextFile } from '../../features/dsa/lib/exportImport';
import { toDateKey } from '../../features/dsa/lib/date';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useCourseworkStore } from '../../store/useCourseworkStore';
import { useEventsStore } from '../../store/useEventsStore';
import { useWebDevStore } from '../../store/useWebDevStore';
import { useHobbiesStore } from '../../store/useHobbiesStore';
import { usePlansStore } from '../../features/plans/store/usePlansStore';
import { useGoogleCalendarStore } from '../../store/useGoogleCalendarStore';
import { isGoogleCalendarConfigured } from '../../lib/googleCalendar';
import {
  buildUnifiedExport,
  exportAllNotesAsMarkdown,
  ValidatedUnifiedImport,
  validateUnifiedImport,
} from '../../lib/workspaceExportImport';
import { isValidOptionalHttpUrl } from '../../lib/urlUtils';
import { ConfirmModal } from '../../components/ConfirmModal';
import { SyncBadge } from '../../components/SyncBadge';
import { Button, ButtonLink, Card, PageHeader, Tag } from '../../components/ui';
import { LandingRoute, UserProfile, WorkspacePreferences } from '../../types/workspace';

export function WorkspaceSettingsPage() {
  const user = useAppStore((s) => s.user);
  const demoMode = useAppStore((s) => s.demoMode);
  const exitDemoMode = useAppStore((s) => s.exitDemoMode);
  const dsaSettings = useAppStore((s) => s.settings);
  const dsaProgress = useAppStore((s) => s.progress);
  const dsaSessions = useAppStore((s) => s.sessions);
  const dsaCustomProblems = useAppStore((s) => s.customProblems);
  const updateDsaSettings = useAppStore((s) => s.updateSettings);
  const importBundle = useAppStore((s) => s.importBundle);
  const deleteAllDsaData = useAppStore((s) => s.deleteAllUserData);
  const addToast = useAppStore((s) => s.addToast);
  const allProblems = useAllProblems();

  const profile = useWorkspaceStore((s) => s.profile);
  const preferences = useWorkspaceStore((s) => s.preferences);
  const priorities = useWorkspaceStore((s) => s.priorities);
  const rulesNotDeployedLocally = useWorkspaceStore((s) => s.rulesNotDeployedLocally);
  const updateProfile = useWorkspaceStore((s) => s.updateProfile);
  const updatePreferences = useWorkspaceStore((s) => s.updatePreferences);
  const importWorkspaceData = useWorkspaceStore((s) => s.importWorkspaceData);
  const deleteAllWorkspaceData = useWorkspaceStore((s) => s.deleteAllWorkspaceData);

  const courses = useCourseworkStore((s) => s.courses);
  const courseDetails = useCourseworkStore((s) => s.courseDetails);
  const importCoursesData = useCourseworkStore((s) => s.importCoursesData);
  const deleteAllCoursesData = useCourseworkStore((s) => s.deleteAllCoursesData);

  const events = useEventsStore((s) => s.events);
  const importEventsData = useEventsStore((s) => s.importEventsData);
  const deleteAllEventsData = useEventsStore((s) => s.deleteAllEventsData);

  const webdevProjects = useWebDevStore((s) => s.projects);
  const webdevFolders = useWebDevStore((s) => s.folders);
  const webdevItems = useWebDevStore((s) => s.items);
  const importWebDevData = useWebDevStore((s) => s.importWebDevData);
  const deleteAllWebDevData = useWebDevStore((s) => s.deleteAllWebDevData);

  const hobbyCategories = useHobbiesStore((s) => s.categories);
  const hobbyItemsByCategory = useHobbiesStore((s) => s.itemsByCategory);
  const importHobbiesData = useHobbiesStore((s) => s.importHobbiesData);
  const deleteAllHobbiesData = useHobbiesStore((s) => s.deleteAllHobbiesData);

  const plans = usePlansStore((s) => s.plans);
  const planBundles = usePlansStore((s) => s.planBundles);
  const importPlansData = usePlansStore((s) => s.importPlansData);
  const deleteAllPlansData = usePlansStore((s) => s.deleteAllPlansData);

  const gcalStatus = useGoogleCalendarStore((s) => s.status);
  const gcalConnect = useGoogleCalendarStore((s) => s.connect);
  const gcalDisconnect = useGoogleCalendarStore((s) => s.disconnect);

  // Draft form states
  const [draftProfile, setDraftProfile] = useState<UserProfile>(profile);
  const [interestsText, setInterestsText] = useState(profile.interests.join(', '));
  const [draftPrefs, setDraftPrefs] = useState<WorkspacePreferences>(preferences);
  const [draftPlanStartDate, setDraftPlanStartDate] = useState(dsaSettings.planStartDate);

  const [showLabelsEditor, setShowLabelsEditor] = useState(false);
  const [privacyTab, setPrivacyTab] = useState<'account' | 'data'>('account');
  const [savedNotice, setSavedNotice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<ValidatedUnifiedImport | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  // Sync draft when store hydrates externally (e.g. initial snapshot) and form isn't dirty
  const isDirty = useMemo(() => {
    const normalizedInterests = interestsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const profileChanged =
      JSON.stringify({ ...draftProfile, interests: normalizedInterests }) !==
      JSON.stringify(profile);
    const prefsChanged = JSON.stringify(draftPrefs) !== JSON.stringify(preferences);
    const dsaStartChanged = draftPlanStartDate !== dsaSettings.planStartDate;
    return profileChanged || prefsChanged || dsaStartChanged;
  }, [draftProfile, interestsText, profile, draftPrefs, preferences, draftPlanStartDate, dsaSettings.planStartDate]);

  useEffect(() => {
    setDraftProfile(profile);
    setInterestsText(profile.interests.join(', '));
  }, [profile]);

  useEffect(() => {
    setDraftPrefs(preferences);
  }, [preferences]);

  useEffect(() => {
    setDraftPlanStartDate(dsaSettings.planStartDate);
  }, [dsaSettings.planStartDate]);

  // Warn on tab close/refresh when unsaved changes exist
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // In-app navigation blocker for unsaved changes
  const blocker = useBlocker(isDirty);

  const handleSaveChanges = async () => {
    const urlChecks: Array<[string, string]> = [
      ['Profile photo URL', draftProfile.photoUrl],
      ['GitHub URL', draftProfile.links.github],
      ['LinkedIn URL', draftProfile.links.linkedin],
      ['Portfolio URL', draftProfile.links.portfolio],
      ['LeetCode URL', draftProfile.links.leetcode],
    ];
    for (const [label, val] of urlChecks) {
      if (!isValidOptionalHttpUrl(val)) {
        setFormError(`${label} must be a valid http:// or https:// URL.`);
        return;
      }
    }

    setFormError(null);
    setSaving(true);
    try {
      const interests = interestsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12);

      await Promise.all([
        updateProfile({
          ...draftProfile,
          name: draftProfile.name.trim(),
          university: draftProfile.university.trim() || 'IIIT Hyderabad',
          headline: draftProfile.headline.trim() || 'Welcome to your corner of the web.',
          bio: draftProfile.bio.trim(),
          interests,
          photoUrl: draftProfile.photoUrl.trim(),
          links: {
            github: draftProfile.links.github.trim(),
            linkedin: draftProfile.links.linkedin.trim(),
            portfolio: draftProfile.links.portfolio.trim(),
            leetcode: draftProfile.links.leetcode.trim(),
          },
        }),
        updatePreferences(draftPrefs),
      ]);

      if (draftPlanStartDate && draftPlanStartDate !== dsaSettings.planStartDate) {
        updateDsaSettings({ planStartDate: draftPlanStartDate });
      }

      setSavedNotice(true);
      addToast('Settings saved', 'success');
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleExportAllJson = () => {
    const bundle = buildUnifiedExport({
      dsa: {
        settings: dsaSettings,
        progress: dsaProgress,
        sessions: dsaSessions,
        customProblems: dsaCustomProblems,
      },
      workspace: {
        profile,
        preferences,
        priorities,
        courses,
        courseDetails,
        events,
        webdev: {
          projects: webdevProjects,
          folders: webdevFolders,
          items: webdevItems,
        },
        hobbies: {
          categories: hobbyCategories,
          itemsByCategory: hobbyItemsByCategory,
        },
        plans,
        planBundles,
      },
    });
    downloadTextFile(
      `studyspace-full-backup-${toDateKey()}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
    addToast('Full workspace JSON backup downloaded', 'success');
  };

  const handleExportAllMarkdown = () => {
    const md = exportAllNotesAsMarkdown({
      profile,
      priorities,
      courses,
      webdevProjects,
      plans,
      planBundles,
      problems: allProblems,
      progress: dsaProgress,
    });
    downloadTextFile(`studyspace-notes-${toDateKey()}.md`, md, 'text/markdown');
    addToast('Markdown notes exported', 'success');
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = validateUnifiedImport(parsed);
      if (!res.valid) {
        addToast(res.error || 'Invalid backup file.', 'error');
        return;
      }
      setPendingImport(res);
    } catch {
      addToast('Could not parse JSON backup file.', 'error');
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setBusyAction(true);
    try {
      if (pendingImport.dsaBundle) {
        await importBundle(pendingImport.dsaBundle);
      }
      if (pendingImport.workspaceData) {
        await importWorkspaceData(pendingImport.workspaceData);
        if (pendingImport.workspaceData.courses) {
          await importCoursesData(
            pendingImport.workspaceData.courses,
            pendingImport.workspaceData.courseDetails ?? {}
          );
        }
        if (pendingImport.workspaceData.events) {
          await importEventsData(pendingImport.workspaceData.events);
        }
        if (pendingImport.workspaceData.webdev) {
          await importWebDevData(pendingImport.workspaceData.webdev);
        }
        if (pendingImport.workspaceData.hobbies) {
          await importHobbiesData(pendingImport.workspaceData.hobbies);
        }
        if (pendingImport.workspaceData.plans) {
          await importPlansData(
            pendingImport.workspaceData.plans,
            pendingImport.workspaceData.planBundles ?? {}
          );
        }
      }
      setPendingImport(null);
      addToast('Workspace & DSA backup restored', 'success');
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmDeleteAll = async () => {
    if (deletePhrase.trim().toUpperCase() !== 'DELETE') return;
    setBusyAction(true);
    try {
      await Promise.all([
        deleteAllWorkspaceData(),
        deleteAllCoursesData(),
        deleteAllEventsData(),
        deleteAllWebDevData(),
        deleteAllHobbiesData(),
        deleteAllPlansData(),
        deleteAllDsaData(),
      ]);
      setConfirmDeleteOpen(false);
      setDeletePhrase('');
      addToast('All workspace and DSA data deleted', 'info');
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

  const inputClass =
    'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';

  return (
    <div className="space-y-6">
      <PageHeader
        section="Settings"
        title="Settings"
        subtitle="Make this workspace feel like yours."
        showEditProfile={false}
        action={
          <div className="flex items-center gap-2.5">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--tag-green-text)]">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
            <Button
              size="md"
              disabled={saving || !isDirty}
              onClick={() => void handleSaveChanges()}
            >
              {saving ? 'Saving...' : 'Save changes'}
            </Button>
          </div>
        }
      />

      {rulesNotDeployedLocally && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          New workspace collections (`profile`, `priorities`) are cached locally in this browser
          until the updated `firestore.rules` are reviewed and deployed in Stage 7. Your existing
          DSA Tracker collections continue syncing normally.
        </div>
      )}

      {formError && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* LEFT COLUMN (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Your profile */}
          <Card padding="lg" className="space-y-5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Your profile
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                The introduction that appears on your dashboard.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">Name</span>
                <input
                  type="text"
                  maxLength={80}
                  value={draftProfile.name}
                  onChange={(e) => setDraftProfile({ ...draftProfile, name: e.target.value })}
                  placeholder="Add your name"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">University</span>
                <input
                  type="text"
                  maxLength={100}
                  value={draftProfile.university}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, university: e.target.value })
                  }
                  placeholder="IIIT Hyderabad"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 text-xs block sm:col-span-2">
                <span className="font-semibold text-[var(--text-secondary)]">About you</span>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={draftProfile.bio}
                  onChange={(e) => setDraftProfile({ ...draftProfile, bio: e.target.value })}
                  placeholder="Add your bio"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 text-xs block">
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

              <label className="space-y-1.5 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Profile photo URL
                </span>
                <input
                  type="url"
                  maxLength={400}
                  value={draftProfile.photoUrl}
                  onChange={(e) => setDraftProfile({ ...draftProfile, photoUrl: e.target.value })}
                  placeholder="https://..."
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">GitHub</span>
                <input
                  type="text"
                  maxLength={250}
                  value={draftProfile.links.github}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      links: { ...draftProfile.links, github: e.target.value },
                    })
                  }
                  placeholder="Add a profile link"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">Portfolio</span>
                <input
                  type="text"
                  maxLength={250}
                  value={draftProfile.links.portfolio}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      links: { ...draftProfile.links, portfolio: e.target.value },
                    })
                  }
                  placeholder="Add a website link"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">LinkedIn</span>
                <input
                  type="text"
                  maxLength={250}
                  value={draftProfile.links.linkedin}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      links: { ...draftProfile.links, linkedin: e.target.value },
                    })
                  }
                  placeholder="Add a LinkedIn link"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 text-xs block">
                <span className="font-semibold text-[var(--text-secondary)]">LeetCode</span>
                <input
                  type="text"
                  maxLength={250}
                  value={draftProfile.links.leetcode}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      links: { ...draftProfile.links, leetcode: e.target.value },
                    })
                  }
                  placeholder="Add a LeetCode link"
                  className={inputClass}
                />
              </label>
            </div>

            {/* Editable Workspace Shell & Home Copy */}
            <div className="pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setShowLabelsEditor((v) => !v)}
                className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {showLabelsEditor ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
                <span>Customize sidebar brand &amp; Home copy</span>
              </button>

              {showLabelsEditor && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
                  <label className="space-y-1 text-xs block">
                    <span className="font-semibold text-[var(--text-secondary)]">Brand letter</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={draftPrefs.brandLetter}
                      onChange={(e) =>
                        setDraftPrefs({ ...draftPrefs, brandLetter: e.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="space-y-1 text-xs block">
                    <span className="font-semibold text-[var(--text-secondary)]">Brand name</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={draftPrefs.brandName}
                      onChange={(e) => setDraftPrefs({ ...draftPrefs, brandName: e.target.value })}
                      className={inputClass}
                    />
                  </label>
                  <label className="space-y-1 text-xs block">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Brand tagline
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      value={draftPrefs.brandTagline}
                      onChange={(e) =>
                        setDraftPrefs({ ...draftPrefs, brandTagline: e.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="space-y-1 text-xs block">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Banner headline
                    </span>
                    <input
                      type="text"
                      maxLength={120}
                      value={draftProfile.headline}
                      onChange={(e) =>
                        setDraftProfile({ ...draftProfile, headline: e.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="space-y-1 text-xs block sm:col-span-2">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Home page heading
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      value={draftPrefs.pageHeading}
                      onChange={(e) =>
                        setDraftPrefs({ ...draftPrefs, pageHeading: e.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="space-y-1 text-xs block sm:col-span-2">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Home page subtitle
                    </span>
                    <input
                      type="text"
                      maxLength={140}
                      value={draftPrefs.pageSubtitle}
                      onChange={(e) =>
                        setDraftPrefs({ ...draftPrefs, pageSubtitle: e.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                </div>
              )}
            </div>
          </Card>

          {/* Workspace Preferences */}
          <Card padding="lg" className="space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Workspace preferences
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Choose how your space works for you.
              </p>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">Appearance</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Light matches the studio workspace; Dark switches to low-light surfaces.
                  </div>
                </div>
                <select
                  aria-label="Appearance"
                  value={draftPrefs.appearance}
                  onChange={(e) =>
                    setDraftPrefs({
                      ...draftPrefs,
                      appearance: e.target.value as WorkspacePreferences['appearance'],
                    })
                  }
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="light">Light (Default)</option>
                  <option value="dark">Dark</option>
                  <option value="system">System</option>
                </select>
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Week starts on
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Used by the Home mini calendar and full Calendar grid.
                  </div>
                </div>
                <select
                  aria-label="Week starts on"
                  value={draftPrefs.weekStartsOn}
                  onChange={(e) =>
                    setDraftPrefs({
                      ...draftPrefs,
                      weekStartsOn: e.target.value === 'sunday' ? 'sunday' : 'monday',
                    })
                  }
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="monday">Monday</option>
                  <option value="sunday">Sunday</option>
                </select>
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Default landing page
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Where the app opens on initial launch.
                  </div>
                </div>
                <select
                  aria-label="Default landing page"
                  value={draftPrefs.defaultLanding}
                  onChange={(e) =>
                    setDraftPrefs({
                      ...draftPrefs,
                      defaultLanding: e.target.value as LandingRoute,
                    })
                  }
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="/">Home</option>
                  <option value="/calendar">Calendar</option>
                  <option value="/coursework">Coursework &amp; CG</option>
                  <option value="/webdev">Web development</option>
                  <option value="/hobbies">Hobbies</option>
                  <option value="/dsa">DSA Tracker</option>
                </select>
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Sample content
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Hide demo examples even before you add real items.
                  </div>
                </div>
                <select
                  aria-label="Sample content visibility"
                  value={draftPrefs.hideSampleContent ? 'hide' : 'show'}
                  onChange={(e) =>
                    setDraftPrefs({
                      ...draftPrefs,
                      hideSampleContent: e.target.value === 'hide',
                    })
                  }
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="show">Show when empty</option>
                  <option value="hide">Hide sample content</option>
                </select>
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    DSA plan start date (Day 1)
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Synced directly with your Striver 180 tracker setting.{' '}
                    <ButtonLink
                      to="/dsa/settings"
                      variant="ghost"
                      size="sm"
                      className="!px-1.5 !py-0.5 inline-flex"
                    >
                      Open DSA Settings →
                    </ButtonLink>
                  </div>
                </div>
                <input
                  type="date"
                  aria-label="DSA plan start date"
                  value={draftPlanStartDate}
                  onChange={(e) => {
                    if (e.target.value) setDraftPlanStartDate(e.target.value);
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                />
              </div>
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN (1/3) */}
        <div className="space-y-6">
          {/* Connected accounts */}
          <Card padding="lg" className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">Connected accounts</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Manage the services you use with your dashboard.
              </p>
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] p-4 space-y-3 border border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  Google Calendar
                </span>
                <Tag tone={gcalStatus === 'connected' ? 'green' : gcalStatus === 'expired' ? 'warning' : 'neutral'}>
                  {gcalStatus === 'connected'
                    ? 'CONNECTED'
                    : gcalStatus === 'expired'
                    ? 'EXPIRED'
                    : !isGoogleCalendarConfigured
                    ? 'SETUP NEEDED'
                    : 'NOT CONNECTED'}
                </Tag>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {gcalStatus === 'connected'
                  ? 'Read-only Google Calendar sync is active in this browser session.'
                  : !isGoogleCalendarConfigured
                  ? 'Add VITE_GOOGLE_CLIENT_ID in .env.local (see Calendar setup guide) to connect Google Calendar.'
                  : 'Bring your schedule into one place when you are ready (read-only).'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {gcalStatus === 'connected' ? (
                  <>
                    <ButtonLink to="/calendar" variant="secondary" size="sm">
                      <span>Open calendar</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </ButtonLink>
                    <Button variant="ghost" size="sm" onClick={() => void gcalDisconnect()}>
                      Disconnect
                    </Button>
                  </>
                ) : isGoogleCalendarConfigured ? (
                  <Button
                    size="sm"
                    disabled={gcalStatus === 'connecting'}
                    onClick={() => void gcalConnect(gcalStatus === 'expired')}
                  >
                    {gcalStatus === 'expired' ? 'Reconnect calendar' : 'Connect calendar'}
                  </Button>
                ) : (
                  <ButtonLink to="/calendar" variant="primary" size="sm">
                    <span>Calendar &amp; setup guide</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </ButtonLink>
                )}
              </div>
            </div>
          </Card>

          {/* Privacy & data */}
          <Card padding="lg" className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">Privacy &amp; data</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Your workspace should stay yours. Manage account and data preferences here.
              </p>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => setPrivacyTab('account')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition ${
                  privacyTab === 'account'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Account details
              </button>
              <button
                type="button"
                onClick={() => setPrivacyTab('data')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition ${
                  privacyTab === 'data'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Data preferences
              </button>
            </div>

            {privacyTab === 'account' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[var(--tag-green-bg)] text-[var(--tag-green-text)] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {demoMode
                        ? 'Local Offline Mode'
                        : user?.displayName || user?.email || 'Signed-in User'}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {demoMode ? 'Saved in browser storage' : user?.email || user?.uid}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <SyncBadge />
                  <Button variant="secondary" size="sm" onClick={() => void handleSignOut()}>
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{demoMode ? 'Sign in' : 'Sign out'}</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleExportAllJson}
                    className="justify-start"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export all data (JSON)</span>
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleExportAllMarkdown}
                    className="justify-start"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Export all notes (.md)</span>
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="justify-start"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import backup (JSON)</span>
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => void handleFileChange(e)}
                    className="hidden"
                  />
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Danger zone</span>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="w-full"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete all my data</span>
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Unsaved Changes Blocker Modal */}
      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Unsaved changes"
        description="You have unsaved changes in Settings. Leave this page without saving?"
        confirmLabel="Leave without saving"
        cancelLabel="Stay on Settings"
        danger
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />

      {/* Import Backup Modal */}
      <ConfirmModal
        open={Boolean(pendingImport)}
        title="Restore backup?"
        description={
          pendingImport
            ? pendingImport.workspaceData
              ? `This restores your workspace profile, preferences, ${pendingImport.workspaceData.priorities.length} priorities, and ${
                  pendingImport.dsaBundle
                    ? `${Object.keys(pendingImport.dsaBundle.progress).length} DSA problem records`
                    : 'DSA settings'
                }.`
              : 'This restores your v1 DSA Tracker backup.'
            : ''
        }
        confirmLabel="Restore backup"
        loading={busyAction}
        onConfirm={() => void handleConfirmImport()}
        onCancel={() => setPendingImport(null)}
      />

      {/* Delete All Data Modal */}
      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete all workspace & DSA data?"
        description="This permanently removes your profile, priorities, courses, events, web dev items, hobbies, plans, DSA progress, timer sessions, custom problems, and settings from Firestore and local storage."
        confirmLabel="Delete everything"
        danger
        loading={busyAction}
        extraContent={
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Type <span className="font-mono font-bold text-rose-600">DELETE</span> to confirm
            </label>
            <input
              type="text"
              value={deletePhrase}
              onChange={(e) => setDeletePhrase(e.target.value)}
              placeholder="DELETE"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm"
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
