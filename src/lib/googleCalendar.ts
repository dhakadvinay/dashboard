import { ExternalCalendarEvent, GoogleCalendarSummary } from '../types/workspace';

export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
export const isGoogleCalendarConfigured = Boolean(GOOGLE_CLIENT_ID);

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GisTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

export function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services.')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Could not load Google Identity Services. Check network or ad blockers.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export async function requestGoogleCalendarToken(prompt: '' | 'consent' = ''): Promise<{
  accessToken: string;
  expiresIn: number;
}> {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error('VITE_GOOGLE_CLIENT_ID is not configured.');
  }
  if (!navigator.onLine) {
    throw new Error('You are offline. Connect to the internet to link Google Calendar.');
  }

  await loadGisScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services failed to initialize.');
  }

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_CALENDAR_SCOPE,
      callback: (resp) => {
        if (resp.error) {
          if (resp.error === 'access_denied') {
            reject(new Error('Google Calendar permission was denied.'));
          } else {
            reject(new Error(resp.error_description || `Google OAuth error: ${resp.error}`));
          }
          return;
        }
        if (!resp.access_token) {
          reject(new Error('No access token returned by Google.'));
          return;
        }
        resolve({
          accessToken: resp.access_token,
          expiresIn: typeof resp.expires_in === 'number' ? resp.expires_in : 3600,
        });
      },
      error_callback: (err) => {
        if (err.type === 'popup_failed_to_open') {
          reject(new Error('Sign-in popup was blocked by your browser. Allow popups and try again.'));
        } else if (err.type === 'popup_closed') {
          reject(new Error('Google sign-in popup was closed before completing.'));
        } else {
          reject(new Error(err.message || 'Google sign-in failed.'));
        }
      },
    });

    client.requestAccessToken({ prompt });
  });
}

export function revokeGoogleToken(token: string): Promise<void> {
  return new Promise((resolve) => {
    const revoke = window.google?.accounts?.oauth2?.revoke;
    if (!revoke || !token) {
      resolve();
      return;
    }
    try {
      revoke(token, () => resolve());
    } catch {
      resolve();
    }
  });
}

export class GoogleTokenExpiredError extends Error {
  constructor() {
    super('Google Calendar session expired. Please reconnect.');
    this.name = 'GoogleTokenExpiredError';
  }
}

export async function fetchGoogleCalendars(accessToken: string): Promise<GoogleCalendarSummary[]> {
  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) throw new GoogleTokenExpiredError();
  if (!res.ok) {
    throw new Error(`Google Calendar list failed (${res.status}).`);
  }
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      backgroundColor?: string;
      primary?: boolean;
    }>;
  };
  return (data.items || []).map((c) => ({
    id: c.id,
    summary: c.summary || 'Calendar',
    backgroundColor: c.backgroundColor,
    primary: Boolean(c.primary),
  }));
}

interface GoogleEventDateTime {
  date?: string;
  dateTime?: string;
}

export async function fetchGoogleEventsForRange(params: {
  accessToken: string;
  calendars: GoogleCalendarSummary[];
  timeMinIso: string;
  timeMaxIso: string;
}): Promise<ExternalCalendarEvent[]> {
  const { accessToken, calendars, timeMinIso, timeMaxIso } = params;
  const all: ExternalCalendarEvent[] = [];

  for (const cal of calendars) {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events`
    );
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');
    url.searchParams.set('timeMin', timeMinIso);
    url.searchParams.set('timeMax', timeMaxIso);
    url.searchParams.set('maxResults', '250');

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.status === 401) throw new GoogleTokenExpiredError();
    if (!res.ok) {
      throw new Error(`Failed loading events for "${cal.summary}" (${res.status}).`);
    }

    const data = (await res.json()) as {
      items?: Array<{
        id: string;
        status?: string;
        summary?: string;
        description?: string;
        location?: string;
        htmlLink?: string;
        start?: GoogleEventDateTime;
        end?: GoogleEventDateTime;
      }>;
    };

    for (const item of data.items || []) {
      if (item.status === 'cancelled') continue;
      const startVal = item.start?.dateTime || item.start?.date || '';
      const endVal = item.end?.dateTime || item.end?.date || startVal;
      if (!startVal) continue;

      const allDay = Boolean(item.start?.date && !item.start?.dateTime);
      all.push({
        id: `gcal-${cal.id}-${item.id}`,
        calendarId: cal.id,
        calendarName: cal.summary,
        title: item.summary || '(No title)',
        start: allDay ? startVal.slice(0, 10) : toLocalMinuteString(startVal),
        end: allDay ? endVal.slice(0, 10) : toLocalMinuteString(endVal),
        allDay,
        description: item.description,
        location: item.location,
        htmlLink: item.htmlLink,
        source: 'google',
      });
    }
  }

  return all;
}

function toLocalMinuteString(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 16);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}
