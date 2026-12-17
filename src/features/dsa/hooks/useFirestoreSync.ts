import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../../../lib/firebase';
import { useAppStore } from '../store/useAppStore';
import { Problem, ProblemProgress, TimerSession, UserSettings } from '../types';
import { createDefaultProgress, createDefaultSettings } from '../lib/progressUtils';

export function useFirestoreSync(): void {
  const setUser = useAppStore((s) => s.setUser);
  const setAuthReady = useAppStore((s) => s.setAuthReady);
  const setSyncState = useAppStore((s) => s.setSyncState);
  const setDataLoading = useAppStore((s) => s.setDataLoading);
  const hydrateSettings = useAppStore((s) => s.hydrateSettings);
  const hydrateProgress = useAppStore((s) => s.hydrateProgress);
  const hydrateSessions = useAppStore((s) => s.hydrateSessions);
  const hydrateCustomProblems = useAppStore((s) => s.hydrateCustomProblems);

  // Listen to browser online/offline status
  useEffect(() => {
    const onOnline = () => setSyncState('synced');
    const onOffline = () => setSyncState('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setSyncState]);

  // Auth listener
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setUser({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
        });
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, [setUser, setAuthReady]);

  const uid = useAppStore((s) => s.user?.uid);

  // Single listener per collection/doc for the signed-in user
  useEffect(() => {
    if (!uid || !db) return;

    setDataLoading(true);
    const defaults = createDefaultSettings();
    const baseProg = createDefaultProgress();

    let settingsLoaded = false;
    let progressLoaded = false;
    const maybeDoneLoading = () => {
      if (settingsLoaded && progressLoaded) {
        setDataLoading(false);
      }
    };

    const updateSyncFromMeta = (hasPendingWrites: boolean) => {
      if (!navigator.onLine) {
        setSyncState('offline');
      } else if (hasPendingWrites) {
        setSyncState('syncing');
      } else {
        setSyncState('synced');
      }
    };

    const unsubSettings = onSnapshot(
      doc(db, 'users', uid, 'settings', 'main'),
      { includeMetadataChanges: true },
      (snap) => {
        updateSyncFromMeta(snap.metadata.hasPendingWrites);
        if (snap.exists()) {
          const data = snap.data() as Partial<UserSettings>;
          hydrateSettings({
            ...defaults,
            ...data,
            patternNotes: data.patternNotes ?? {},
            weeklyPlans: data.weeklyPlans ?? {},
          });
        } else {
          hydrateSettings(defaults);
        }
        settingsLoaded = true;
        maybeDoneLoading();
      },
      (err) => {
        console.error('Settings listener error:', err);
        settingsLoaded = true;
        maybeDoneLoading();
      }
    );

    const unsubProgress = onSnapshot(
      collection(db, 'users', uid, 'progress'),
      { includeMetadataChanges: true },
      (snap) => {
        updateSyncFromMeta(snap.metadata.hasPendingWrites);
        const map: Record<string, ProblemProgress> = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Partial<ProblemProgress>;
          map[docSnap.id] = {
            ...baseProg,
            ...data,
            hints: { ...baseProg.hints, ...(data.hints || {}) },
            attempts: Array.isArray(data.attempts) ? data.attempts : [],
            mistakeTags: Array.isArray(data.mistakeTags) ? data.mistakeTags : [],
            customTags: Array.isArray(data.customTags) ? data.customTags : [],
            revisionsDone: Array.isArray(data.revisionsDone) ? data.revisionsDone : [],
          };
        });
        hydrateProgress(map);
        progressLoaded = true;
        maybeDoneLoading();
      },
      (err) => {
        console.error('Progress listener error:', err);
        progressLoaded = true;
        maybeDoneLoading();
      }
    );

    const unsubSessions = onSnapshot(
      query(collection(db, 'users', uid, 'sessions'), orderBy('end', 'desc')),
      (snap) => {
        const list: TimerSession[] = [];
        snap.forEach((docSnap) => {
          list.push(docSnap.data() as TimerSession);
        });
        hydrateSessions(list);
      },
      (err) => console.error('Sessions listener error:', err)
    );

    const unsubCustom = onSnapshot(
      collection(db, 'users', uid, 'customProblems'),
      (snap) => {
        const list: Problem[] = [];
        snap.forEach((docSnap) => {
          list.push(docSnap.data() as Problem);
        });
        hydrateCustomProblems(list);
      },
      (err) => console.error('Custom problems listener error:', err)
    );

    return () => {
      unsubSettings();
      unsubProgress();
      unsubSessions();
      unsubCustom();
    };
  }, [
    uid,
    setDataLoading,
    setSyncState,
    hydrateSettings,
    hydrateProgress,
    hydrateSessions,
    hydrateCustomProblems,
  ]);
}
