import { X } from 'lucide-react';
import { Button } from './ui';

interface GoogleCalendarGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GoogleCalendarGuideModal({ open, onClose }: GoogleCalendarGuideModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gcal-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="gcal-guide-title" className="text-lg font-bold text-[var(--text-primary)]">
              Google Calendar Read-Only Setup Guide
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Uses browser-only OAuth 2.0 (`calendar.readonly`). No client secret is needed or
              stored.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="list-decimal pl-5 space-y-2.5 text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
          <li>
            Open <strong>Google Cloud Console</strong> and select your Firebase project (
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-xs">dsa180-c8b51</code>{' '}
            or a dedicated project).
          </li>
          <li>
            Go to <strong>APIs &amp; Services → Library</strong>, search for{' '}
            <strong>Google Calendar API</strong>, and click <strong>Enable</strong>.
          </li>
          <li>
            Go to <strong>Google Auth Platform / OAuth consent screen</strong>:
            <ul className="list-disc pl-5 mt-1 space-y-1 text-[var(--text-secondary)]">
              <li>
                Choose <strong>External</strong> user type and keep Publishing status in{' '}
                <strong>Testing</strong> mode.
              </li>
              <li>
                Under <strong>Test users</strong>, add your own Google email address.
              </li>
              <li>
                Add the single read-only scope:{' '}
                <code className="px-1 py-0.5 rounded bg-[var(--bg-subtle)] text-[11px]">
                  https://www.googleapis.com/auth/calendar.readonly
                </code>
                .
              </li>
            </ul>
          </li>
          <li>
            Go to <strong>Clients / Credentials → Create Credentials → OAuth client ID</strong>{' '}
            (Application type: <strong>Web application</strong>) and add these{' '}
            <strong>Authorized JavaScript origins</strong>:
            <ul className="list-disc pl-5 mt-1 space-y-1 font-mono text-xs text-[var(--text-secondary)]">
              <li>http://localhost:5173</li>
              <li>https://dsa180-c8b51.web.app</li>
              <li>https://dsa180-c8b51.firebaseapp.com</li>
              <li>(plus any custom domain you connect later)</li>
            </ul>
          </li>
          <li>
            Copy the generated <strong>Client ID</strong> into your local{' '}
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-xs">.env.local</code>{' '}
            file (never commit{' '}
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-xs">.env.local</code>
            ):
            <pre className="mt-1.5 rounded-xl bg-[var(--bg-subtle)] p-3 text-xs font-mono overflow-x-auto">
              VITE_GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
            </pre>
            Then restart <code className="text-xs">npm run dev</code> (and rebuild before
            deploying).
          </li>
        </ol>

        <div className="rounded-xl bg-[var(--bg-subtle)] p-4 space-y-1.5 text-xs text-[var(--text-secondary)]">
          <div className="font-bold text-[var(--text-primary)]">
            What to expect in Testing mode
          </div>
          <p>
            • Google will show an <strong>&quot;Unverified app&quot;</strong> screen during sign-in
            — click <strong>Continue</strong> (safe because only you as a test user are granting
            read-only access to your own Client ID).
          </p>
          <p>
            • You do <strong>not</strong> need Google app verification for personal use. Testing
            mode allows up to 100 test users, and browser access tokens expire quickly (and
            refresh prompts/consents in Testing mode expire every 7 days, so you simply click
            Connect/Reconnect again).
          </p>
        </div>

        <div className="flex justify-end">
          <Button size="sm" onClick={onClose}>
            Got it
          </Button>
        </div>
      </div>
    </div>
  );
}
