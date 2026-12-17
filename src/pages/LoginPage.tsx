import { FormEvent, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, LogIn, ShieldCheck } from 'lucide-react';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { useAppStore } from '../features/dsa/store/useAppStore';

export function LoginPage() {
  const enterDemoMode = useAppStore((s) => s.enterDemoMode);
  const addToast = useAppStore((s) => s.addToast);

  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (!auth || !googleProvider) {
      setError('Firebase is not configured yet. Add VITE_FIREBASE_* variables to .env.local.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      addToast('Signed in with Google', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setError('Firebase is not configured yet. Add VITE_FIREBASE_* variables to .env.local.');
      return;
    }
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        addToast('Welcome back!', 'success');
      } else if (mode === 'signup') {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        addToast('Account created & synced!', 'success');
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setInfo('Password reset email sent. Check your inbox.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex w-12 h-12 rounded-2xl bg-[var(--sidebar-bg)] text-[var(--accent-lime)] items-center justify-center shadow-md font-extrabold text-lg">
            S
          </div>
          <h1 className="text-2xl font-bold tracking-tight">StudySpace</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Personal student workspace with Striver&apos;s 180 DSA Tracker, coursework, calendar,
            and real-time offline sync.
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 space-y-2">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Firebase Environment Variables Not Detected
            </div>
            <p className="opacity-90 leading-relaxed">
              Copy <code className="px-1 py-0.5 rounded bg-[var(--bg-subtle)]">.env.example</code> to{' '}
              <code className="px-1 py-0.5 rounded bg-[var(--bg-subtle)]">.env.local</code> and add
              your <code>VITE_FIREBASE_*</code> keys for cloud sync, or use Local Mode below.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 shadow-lg space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loading || !isFirebaseConfigured}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-2.5 px-4 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            Continue with Google
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--border-subtle)]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-2 bg-[var(--bg-card)] text-[var(--text-muted)]">or with email</span>
            </div>
          </div>

          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Email
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Password
                </label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !isFirebaseConfigured}
              className="w-full py-2.5 rounded-full bg-[var(--btn-primary)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-sm font-semibold transition disabled:opacity-50"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                ? 'Create Account'
                : 'Send Reset Email'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] pt-1">
            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="hover:text-[var(--text-primary)] underline-offset-2 hover:underline"
                >
                  Create an account
                </button>
                <button
                  type="button"
                  onClick={() => setMode('reset')}
                  className="hover:text-[var(--text-primary)] underline-offset-2 hover:underline"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setMode('login')}
                className="hover:text-[var(--text-primary)] underline-offset-2 hover:underline"
              >
                Back to sign in
              </button>
            )}
          </div>
        </div>

        <div className="text-center space-y-2">
          <button
            type="button"
            onClick={enterDemoMode}
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
          >
            Continue in Local Offline Mode (browser storage only, no cloud sync)
          </button>
          <p className="text-[11px] text-[var(--text-muted)] flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            Protected by per-user Firebase Security Rules
          </p>
        </div>
      </div>
    </div>
  );
}
