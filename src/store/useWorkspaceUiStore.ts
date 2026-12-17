import { create } from 'zustand';

export type AppearanceMode = 'light' | 'dark' | 'system';

export interface WorkspaceShellMeta {
  brandLetter: string;
  brandName: string;
  brandTagline: string;
  sidebarCardEyebrow: string;
  sidebarCardTitle: string;
  sidebarCardBody: string;
}

const UI_STORAGE_KEY = 'studyspace_ui_prefs_v1';

interface PersistedUiPrefs {
  appearance: AppearanceMode;
  sidebarCollapsed: boolean;
  shellMeta: WorkspaceShellMeta;
}

const DEFAULT_SHELL_META: WorkspaceShellMeta = {
  brandLetter: 'S',
  brandName: 'STUDYSPACE',
  brandTagline: 'personal workspace',
  sidebarCardEyebrow: 'YOUR SPACE',
  sidebarCardTitle: 'Made for your journey.',
  sidebarCardBody: 'A calm home for study, projects, and life.',
};

function loadUiPrefs(): PersistedUiPrefs {
  try {
    const raw = localStorage.getItem(UI_STORAGE_KEY);
    if (!raw) {
      return {
        appearance: 'light',
        sidebarCollapsed: false,
        shellMeta: DEFAULT_SHELL_META,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedUiPrefs>;
    return {
      appearance:
        parsed.appearance === 'dark' || parsed.appearance === 'system'
          ? parsed.appearance
          : 'light',
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      shellMeta: { ...DEFAULT_SHELL_META, ...(parsed.shellMeta || {}) },
    };
  } catch {
    return {
      appearance: 'light',
      sidebarCollapsed: false,
      shellMeta: DEFAULT_SHELL_META,
    };
  }
}

function saveUiPrefs(prefs: PersistedUiPrefs): void {
  try {
    localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

interface WorkspaceUiState extends PersistedUiPrefs {
  setAppearance: (appearance: AppearanceMode) => void;
  toggleAppearance: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  updateShellMeta: (partial: Partial<WorkspaceShellMeta>) => void;
}

const initial = loadUiPrefs();

export const useWorkspaceUiStore = create<WorkspaceUiState>((set, get) => ({
  ...initial,
  setAppearance: (appearance) => {
    set({ appearance });
    const s = get();
    saveUiPrefs({
      appearance: s.appearance,
      sidebarCollapsed: s.sidebarCollapsed,
      shellMeta: s.shellMeta,
    });
  },
  toggleAppearance: () => {
    const cur = get().appearance;
    const next: AppearanceMode = cur === 'dark' ? 'light' : 'dark';
    get().setAppearance(next);
  },
  setSidebarCollapsed: (sidebarCollapsed) => {
    set({ sidebarCollapsed });
    const s = get();
    saveUiPrefs({
      appearance: s.appearance,
      sidebarCollapsed: s.sidebarCollapsed,
      shellMeta: s.shellMeta,
    });
  },
  updateShellMeta: (partial) => {
    const nextMeta = { ...get().shellMeta, ...partial };
    set({ shellMeta: nextMeta });
    const s = get();
    saveUiPrefs({
      appearance: s.appearance,
      sidebarCollapsed: s.sidebarCollapsed,
      shellMeta: s.shellMeta,
    });
  },
}));
