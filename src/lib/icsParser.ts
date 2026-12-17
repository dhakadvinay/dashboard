import { ExternalCalendarEvent } from '../types/workspace';

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const unfolded: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else {
      unfolded.push(line);
    }
  }
  return unfolded;
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function parseIcsDate(rawVal: string, params: string): { value: string; allDay: boolean } {
  const clean = rawVal.trim();
  const isDateOnly = params.includes('VALUE=DATE') || /^\d{8}$/.test(clean);

  if (isDateOnly && /^\d{8}/.test(clean)) {
    const y = clean.slice(0, 4);
    const m = clean.slice(4, 6);
    const d = clean.slice(6, 8);
    return { value: `${y}-${m}-${d}`, allDay: true };
  }

  // Match YYYYMMDDTHHMMSS(Z?)
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (match) {
    const [, y, m, d, hh, mm, ss, z] = match;
    if (z === 'Z') {
      const dt = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss)));
      const ly = dt.getFullYear();
      const lm = String(dt.getMonth() + 1).padStart(2, '0');
      const ld = String(dt.getDate()).padStart(2, '0');
      const lhh = String(dt.getHours()).padStart(2, '0');
      const lmm = String(dt.getMinutes()).padStart(2, '0');
      return { value: `${ly}-${lm}-${ld}T${lhh}:${lmm}`, allDay: false };
    }
    return { value: `${y}-${m}-${d}T${hh}:${mm}`, allDay: false };
  }

  return { value: clean.slice(0, 10), allDay: true };
}

/**
 * Lightweight client-side RFC 5545 .ics parser for VEVENT entries.
 * Never persists secret iCal URLs; produces read-only ExternalCalendarEvent items.
 */
export function parseIcsText(
  rawText: string,
  calendarLabel = 'Imported .ics'
): ExternalCalendarEvent[] {
  const lines = unfoldIcsLines(rawText);
  const events: ExternalCalendarEvent[] = [];

  let inEvent = false;
  let uid = '';
  let summary = '';
  let description = '';
  let location = '';
  let dtStart = '';
  let dtStartParams = '';
  let dtEnd = '';
  let dtEndParams = '';

  const flush = () => {
    if (!summary && !dtStart) return;
    const parsedStart = parseIcsDate(dtStart, dtStartParams);
    const parsedEnd = dtEnd ? parseIcsDate(dtEnd, dtEndParams) : parsedStart;
    if (!parsedStart.value) return;

    events.push({
      id: `ics-${uid || events.length}-${parsedStart.value}`,
      calendarId: 'ics-import',
      calendarName: calendarLabel,
      title: unescapeIcsText(summary || 'Untitled event'),
      start: parsedStart.value,
      end: parsedEnd.value,
      allDay: parsedStart.allDay,
      description: description ? unescapeIcsText(description) : undefined,
      location: location ? unescapeIcsText(location) : undefined,
      source: 'ical',
    });
  };

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      uid = '';
      summary = '';
      description = '';
      location = '';
      dtStart = '';
      dtStartParams = '';
      dtEnd = '';
      dtEndParams = '';
      continue;
    }
    if (line === 'END:VEVENT') {
      if (inEvent) flush();
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const left = line.slice(0, colonIdx);
    const val = line.slice(colonIdx + 1);
    const [propName, ...paramParts] = left.split(';');
    const prop = propName.toUpperCase();
    const params = paramParts.join(';').toUpperCase();

    if (prop === 'UID') uid = val.trim();
    else if (prop === 'SUMMARY') summary = val;
    else if (prop === 'DESCRIPTION') description = val;
    else if (prop === 'LOCATION') location = val;
    else if (prop === 'DTSTART') {
      dtStart = val;
      dtStartParams = params;
    } else if (prop === 'DTEND') {
      dtEnd = val;
      dtEndParams = params;
    }
  }

  return events;
}
