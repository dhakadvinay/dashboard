import { lazy, Suspense, useEffect } from 'react';
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
  useNavigate,
} from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShellLayout, PageSkeleton } from './components/AppShellLayout';
import { ToastContainer } from './components/ToastContainer';
import { PwaUpdatePrompt } from './components/PwaUpdatePrompt';
import { NotesDrawer } from './features/dsa/components/NotesDrawer';
import { CommandPalette } from './features/dsa/components/CommandPalette';
import { AddProblemModal } from './features/dsa/components/AddProblemModal';
import { useFirestoreSync } from './features/dsa/hooks/useFirestoreSync';
import { useWorkspaceSync } from './hooks/useWorkspaceSync';
import { usePlansSync } from './hooks/usePlansSync';
import { useKeyboardShortcuts } from './features/dsa/hooks/useKeyboardShortcuts';
import { useAppStore } from './features/dsa/store/useAppStore';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { useWorkspaceUiStore } from './store/useWorkspaceUiStore';
import { LoginPage } from './pages/LoginPage';

// Lazy-loaded workspace sections
const HomePage = lazy(() =>
  import('./pages/workspace/HomePage').then((m) => ({ default: m.HomePage }))
);
const CalendarPage = lazy(() =>
  import('./pages/workspace/CalendarPage').then((m) => ({
    default: m.CalendarPage,
  }))
);
const CourseworkPage = lazy(() =>
  import('./pages/workspace/CourseworkPage').then((m) => ({
    default: m.CourseworkPage,
  }))
);
const CourseWorkspacePage = lazy(() =>
  import('./pages/workspace/CourseWorkspacePage').then((m) => ({
    default: m.CourseWorkspacePage,
  }))
);
const WebDevPage = lazy(() =>
  import('./pages/workspace/WebDevPage').then((m) => ({
    default: m.WebDevPage,
  }))
);
const HobbiesPage = lazy(() =>
  import('./pages/workspace/HobbiesPage').then((m) => ({
    default: m.HobbiesPage,
  }))
);
const PlansListPage = lazy(() =>
  import('./features/plans/pages/PlansListPage').then((m) => ({
    default: m.PlansListPage,
  }))
);
const PlanImportPage = lazy(() =>
  import('./features/plans/pages/PlanImportPage').then((m) => ({
    default: m.PlanImportPage,
  }))
);
const PlanTrackerPage = lazy(() =>
  import('./features/plans/pages/PlanTrackerPage').then((m) => ({
    default: m.PlanTrackerPage,
  }))
);
const WorkspaceSettingsPage = lazy(() =>
  import('./pages/workspace/WorkspaceSettingsPage').then((m) => ({
    default: m.WorkspaceSettingsPage,
  }))
);

// Lazy-loaded DSA Tracker module & pages
const DsaLayout = lazy(() =>
  import('./features/dsa/components/DsaLayout').then((m) => ({ default: m.DsaLayout }))
);
const DsaDashboardPage = lazy(() =>
  import('./features/dsa/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const DsaPlanPage = lazy(() =>
  import('./features/dsa/pages/PlanPage').then((m) => ({ default: m.PlanPage }))
);
const DsaBacklogPage = lazy(() =>
  import('./features/dsa/pages/BacklogPage').then((m) => ({ default: m.BacklogPage }))
);
const DsaRevisionsPage = lazy(() =>
  import('./features/dsa/pages/RevisionsPage').then((m) => ({ default: m.RevisionsPage }))
);
const DsaPatternsPage = lazy(() =>
  import('./features/dsa/pages/PatternsPage').then((m) => ({ default: m.PatternsPage }))
);
const DsaNotesLibraryPage = lazy(() =>
  import('./features/dsa/pages/NotesLibraryPage').then((m) => ({ default: m.NotesLibraryPage }))
);
const DsaAnalyticsPage = lazy(() =>
  import('./features/dsa/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const DsaFlashcardsPage = lazy(() =>
  import('./features/dsa/pages/FlashcardsPage').then((m) => ({ default: m.FlashcardsPage }))
);
const DsaMockInterviewPage = lazy(() =>
  import('./features/dsa/pages/MockInterviewPage').then((m) => ({ default: m.MockInterviewPage }))
);
const DsaWeeklyReviewPage = lazy(() =>
  import('./features/dsa/pages/WeeklyReviewPage').then((m) => ({ default: m.WeeklyReviewPage }))
);
const DsaSettingsPage = lazy(() =>
  import('./features/dsa/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function HomeRouteEntry() {
  const defaultLanding = useWorkspaceStore((s) => s.preferences.defaultLanding);
  const navigate = useNavigate();

  useEffect(() => {
    const alreadyApplied = sessionStorage.getItem('studyspace_landing_applied');
    if (alreadyApplied) return;
    sessionStorage.setItem('studyspace_landing_applied', '1');
    if (defaultLanding && defaultLanding !== '/') {
      navigate(defaultLanding, { replace: true });
    }
  }, [defaultLanding, navigate]);

  return <HomePage />;
}

function RouterChrome() {
  return (
    <>
      <Outlet />
      <NotesDrawer />
      <CommandPalette />
      <AddProblemModal />
      <ToastContainer />
      <PwaUpdatePrompt />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <RouterChrome />,
    children: [
      {
        path: '/',
        element: <AppShellLayout />,
        children: [
          { index: true, element: <HomeRouteEntry /> },
          { path: 'calendar', element: <CalendarPage /> },
          { path: 'coursework', element: <CourseworkPage /> },
          { path: 'coursework/:courseId', element: <CourseWorkspacePage /> },
          { path: 'webdev', element: <WebDevPage /> },
          { path: 'plans', element: <PlansListPage /> },
          { path: 'plans/import', element: <PlanImportPage /> },
          { path: 'plans/:planId', element: <PlanTrackerPage /> },
          { path: 'hobbies', element: <HobbiesPage /> },
          { path: 'settings', element: <WorkspaceSettingsPage /> },
          {
            path: 'dsa',
            element: (
              <Suspense fallback={<PageSkeleton />}>
                <DsaLayout />
              </Suspense>
            ),
            children: [
              { index: true, element: <DsaDashboardPage /> },
              { path: 'plan', element: <DsaPlanPage /> },
              { path: 'backlog', element: <DsaBacklogPage /> },
              { path: 'revisions', element: <DsaRevisionsPage /> },
              { path: 'patterns', element: <DsaPatternsPage /> },
              { path: 'notes', element: <DsaNotesLibraryPage /> },
              { path: 'analytics', element: <DsaAnalyticsPage /> },
              { path: 'flashcards', element: <DsaFlashcardsPage /> },
              { path: 'mock', element: <DsaMockInterviewPage /> },
              { path: 'review', element: <DsaWeeklyReviewPage /> },
              { path: 'settings', element: <DsaSettingsPage /> },
            ],
          },
          // Legacy URL redirects
          { path: 'plan', element: <Navigate to="/dsa/plan" replace /> },
          { path: 'backlog', element: <Navigate to="/dsa/backlog" replace /> },
          { path: 'revisions', element: <Navigate to="/dsa/revisions" replace /> },
          { path: 'patterns', element: <Navigate to="/dsa/patterns" replace /> },
          { path: 'notes', element: <Navigate to="/dsa/notes" replace /> },
          { path: 'analytics', element: <Navigate to="/dsa/analytics" replace /> },
          { path: 'flashcards', element: <Navigate to="/dsa/flashcards" replace /> },
          { path: 'mock', element: <Navigate to="/dsa/mock" replace /> },
          { path: 'review', element: <Navigate to="/dsa/review" replace /> },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);

function useWorkspaceTheme() {
  const appearance = useWorkspaceUiStore((s) => s.appearance);

  useEffect(() => {
    const root = document.documentElement;
    const apply = (dark: boolean) => {
      if (dark) root.classList.add('dark');
      else root.classList.remove('dark');
    };

    if (appearance === 'dark') {
      apply(true);
      return;
    }
    if (appearance === 'light') {
      apply(false);
      return;
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    apply(mq.matches);
    const onChange = (e: MediaQueryListEvent) => apply(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [appearance]);
}

function AppShell() {
  useWorkspaceTheme();
  useFirestoreSync();
  useWorkspaceSync();
  usePlansSync();
  useKeyboardShortcuts();

  const authReady = useAppStore((s) => s.authReady);
  const user = useAppStore((s) => s.user);
  const demoMode = useAppStore((s) => s.demoMode);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-page)] text-[var(--text-secondary)]">
        <div className="flex items-center gap-3 text-sm font-medium">
          <div className="w-5 h-5 rounded-full border-2 border-[var(--btn-primary)] border-t-transparent animate-spin" />
          Initializing StudySpace...
        </div>
      </div>
    );
  }

  if (!user && !demoMode) {
    return (
      <>
        <LoginPage />
        <ToastContainer />
        <PwaUpdatePrompt />
      </>
    );
  }

  return <RouterProvider router={router} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
