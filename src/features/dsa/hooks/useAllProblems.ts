import { useMemo } from 'react';
import { PROBLEMS } from '../data/problems';
import { useAppStore } from '../store/useAppStore';
import { Problem } from '../types';

export function useAllProblems(): Problem[] {
  const customProblems = useAppStore((s) => s.customProblems);
  return useMemo(() => {
    return [...PROBLEMS, ...customProblems].sort((a, b) => a.day - b.day || a.order - b.order);
  }, [customProblems]);
}
