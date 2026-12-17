import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';

function isInputFocused(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function useKeyboardShortcuts(): void {
  const commandPaletteOpen = useAppStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const activeDrawerProblemId = useAppStore((s) => s.activeDrawerProblemId);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const focusedProblemId = useAppStore((s) => s.focusedProblemId);
  const toggleProblemDone = useAppStore((s) => s.toggleProblemDone);
  const setAddProblemModalOpen = useAppStore((s) => s.setAddProblemModalOpen);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl/Cmd + K toggles command palette anywhere
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }

      if (e.key === 'Escape') {
        if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
          return;
        }
        if (activeDrawerProblemId) {
          openDrawer(null);
          return;
        }
        setAddProblemModalOpen(false);
        return;
      }

      if (isInputFocused(e.target)) return;

      if (e.key === '/') {
        const searchEl = document.querySelector<HTMLInputElement>('[data-global-search="true"]');
        if (searchEl) {
          e.preventDefault();
          searchEl.focus();
        } else {
          e.preventDefault();
          setCommandPaletteOpen(true);
        }
        return;
      }

      if (e.key.toLowerCase() === 'n' && focusedProblemId) {
        e.preventDefault();
        openDrawer(focusedProblemId);
        return;
      }

      if (e.key.toLowerCase() === 'd' && focusedProblemId) {
        e.preventDefault();
        toggleProblemDone(focusedProblemId);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [
    commandPaletteOpen,
    setCommandPaletteOpen,
    activeDrawerProblemId,
    openDrawer,
    focusedProblemId,
    toggleProblemDone,
    setAddProblemModalOpen,
  ]);
}
