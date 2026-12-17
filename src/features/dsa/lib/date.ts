import { DAY_META } from '../data/problems';

/** Format a Date as local YYYY-MM-DD */
export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse YYYY-MM-DD as local midnight Date */
export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

/** Add N days to a YYYY-MM-DD string */
export function addDays(dateStr: string, days: number): string {
  const dt = parseDateKey(dateStr);
  dt.setDate(dt.getDate() + days);
  return toDateKey(dt);
}

/** Difference in calendar days: b - a */
export function diffDays(a: string, b: string): number {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((db.getTime() - da.getTime()) / msPerDay);
}

/** Plan day N -> YYYY-MM-DD */
export function getDayDate(planStartDate: string, day: number): string {
  return addDays(planStartDate, day - 1);
}

/** Format YYYY-MM-DD nicely e.g. "Fri, Dec 11" */
export function formatShortDate(dateStr: string): string {
  const dt = parseDateKey(dateStr);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/** Get the effective plan day number for today given planStartDate */
export function getTodayPlanDay(planStartDate: string, today: string = toDateKey()): number {
  return diffDays(planStartDate, today) + 1;
}

/** Human label for day number */
export function getDayLabel(day: number): string {
  if (DAY_META[day]) return DAY_META[day].label;
  if (day <= 7) return `Day ${day}`;
  if (day <= 12) return `Sprint 2 - Day ${day - 7}`;
  return `Extra Day ${day}`;
}

/** Start of week (Monday) YYYY-MM-DD for a given date */
export function getWeekStart(dateStr: string = toDateKey()): string {
  const dt = parseDateKey(dateStr);
  const day = dt.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return toDateKey(dt);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}
