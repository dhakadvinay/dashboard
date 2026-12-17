import { create } from 'zustand';
import {
  fetchGoogleCalendars,
  fetchGoogleEventsForRange,
  GoogleTokenExpiredError,
  isGoogleCalendarConfigured,
  requestGoogleCalendarToken,
  revokeGoogleToken,
} from '../lib/googleCalendar';
import { ExternalCalendarEvent, GoogleCalendarSummary } from '../types/workspace';

export type GoogleCalStatus = 'not_configured' | 'disconnected' | 'connecting' | 'connected' | 'expired';

interface GoogleCalendarState {
  // Strictly in-memory ONLY. Never persisted to localStorage or Firestore.
  status: GoogleCalStatus;
  accessToken: string | null;
  expiresAtMs: number | null;
  calendars: GoogleCalendarSummary[];
  selectedCalendarIds: string[];
  eventsByRange: Record<string, ExternalCalendarEvent[]>;
  activeRangeKey: string | null;
  loadingEvents: boolean;
  error: string | null;

  connect: (promptConsent?: boolean) => Promise<void>;
  disconnect: () => Promise<void>;
  toggleCalendarId: (calendarId: string) => void;
  ensureEventsForRange: (timeMinIso: string, timeMaxIso: string, force?: boolean) => Promise<void>;
  clearError: () => void;
}

export const useGoogleCalendarStore = create<GoogleCalendarState>((set, get) => ({
  status: isGoogleCalendarConfigured ? 'disconnected' : 'not_configured',
  accessToken: null,
  expiresAtMs: null,
  calendars: [],
  selectedCalendarIds: [],
  eventsByRange: {},
  activeRangeKey: null,
  loadingEvents: false,
  error: null,

  clearError: () => set({ error: null }),

  connect: async (promptConsent = false) => {
    if (!isGoogleCalendarConfigured) {
      set({
        status: 'not_configured',
        error: 'Google Calendar Client ID is not set in environment variables.',
      });
      return;
    }

    set({ status: 'connecting', error: null });
    try {
      const { accessToken, expiresIn } = await requestGoogleCalendarToken(
        promptConsent ? 'consent' : ''
      );
      const expiresAtMs = Date.now() + expiresIn * 1000;
      const calendars = await fetchGoogleCalendars(accessToken);
      const prevSelected = get().selectedCalendarIds;
      const validPrev = prevSelected.filter((id) => calendars.some((c) => c.id === id));
      const defaultSelected =
        validPrev.length > 0
          ? validPrev
          : calendars.filter((c) => c.primary).map((c) => c.id);

      set({
        status: 'connected',
        accessToken,
        expiresAtMs,
        calendars,
        selectedCalendarIds:
          defaultSelected.length > 0 ? defaultSelected : calendars.slice(0, 1).map((c) => c.id),
        eventsByRange: {},
        error: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect Google Calendar.';
      set({
        status: 'disconnected',
        accessToken: null,
        expiresAtMs: null,
        error: msg,
      });
    }
  },

  disconnect: async () => {
    const token = get().accessToken;
    if (token) {
      await revokeGoogleToken(token);
    }
    set({
      status: isGoogleCalendarConfigured ? 'disconnected' : 'not_configured',
      accessToken: null,
      expiresAtMs: null,
      calendars: [],
      selectedCalendarIds: [],
      eventsByRange: {},
      activeRangeKey: null,
      loadingEvents: false,
      error: null,
    });
  },

  toggleCalendarId: (calendarId) => {
    const cur = get().selectedCalendarIds;
    const next = cur.includes(calendarId)
      ? cur.filter((id) => id !== calendarId)
      : [...cur, calendarId];
    set({ selectedCalendarIds: next, eventsByRange: {} });
  },

  ensureEventsForRange: async (timeMinIso, timeMaxIso, force = false) => {
    const s = get();
    if (s.status !== 'connected' || !s.accessToken) return;

    if (s.expiresAtMs && Date.now() >= s.expiresAtMs - 15000) {
      set({
        status: 'expired',
        accessToken: null,
        error: 'Google Calendar session expired. Click Reconnect to refresh.',
      });
      return;
    }

    const selected = s.calendars.filter((c) => s.selectedCalendarIds.includes(c.id));
    const rangeKey = `${timeMinIso}..${timeMaxIso}|${selected.map((c) => c.id).sort().join(',')}`;

    if (!force && s.eventsByRange[rangeKey]) {
      set({ activeRangeKey: rangeKey });
      return;
    }

    if (!navigator.onLine) {
      set({ error: 'Offline: showing last loaded calendar events in memory.' });
      return;
    }

    if (selected.length === 0) {
      set((prev) => ({
        eventsByRange: { ...prev.eventsByRange, [rangeKey]: [] },
        activeRangeKey: rangeKey,
      }));
      return;
    }

    set({ loadingEvents: true, error: null, activeRangeKey: rangeKey });
    try {
      const events = await fetchGoogleEventsForRange({
        accessToken: s.accessToken,
        calendars: selected,
        timeMinIso,
        timeMaxIso,
      });
      set((prev) => ({
        eventsByRange: { ...prev.eventsByRange, [rangeKey]: events },
        activeRangeKey: rangeKey,
        loadingEvents: false,
      }));
    } catch (err) {
      if (err instanceof GoogleTokenExpiredError) {
        set({
          status: 'expired',
          accessToken: null,
          loadingEvents: false,
          error: err.message,
        });
      } else {
        set({
          loadingEvents: false,
          error: err instanceof Error ? err.message : 'Could not fetch Google Calendar events.',
        });
      }
    }
  },
}));
