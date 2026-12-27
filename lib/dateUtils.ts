/**
 * Real-time date, month, and year utilities used across billing,
 * calendar adjustments, and trend graphs.
 */

export function getCurrentDate(): Date {
  return new Date();
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}

/** Returns current real-time month as "YYYY-MM". */
export function getCurrentMonthKey(ref: Date = new Date()): string {
  const year = ref.getFullYear();
  const month = String(ref.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/** Returns exact number of calendar days in a "YYYY-MM" month (handles leap years). */
export function getDaysInMonth(monthKey: string): number {
  const parts = monthKey.split('-').map(Number);
  if (parts.length !== 2 || !parts[0] || !parts[1] || parts[1] < 1 || parts[1] > 12) {
    return 31;
  }
  return new Date(parts[0], parts[1], 0).getDate();
}

/** Clamps a day count to the valid range [1, daysInMonth]. */
export function clampDaysToMonth(days: number, monthKey: string): number {
  const maxDays = getDaysInMonth(monthKey);
  if (!Number.isFinite(days)) return 1;
  return Math.max(1, Math.min(maxDays, Math.round(days)));
}

/** Formats "YYYY-MM" into a human-readable label like "Dec 2026". */
export function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-').map(Number);
  if (parts.length !== 2 || !parts[0] || !parts[1]) return monthKey;
  const date = new Date(parts[0], parts[1] - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

/** Formats today's real-time date for headers and audit stamps (e.g. "27 Dec 2026"). */
export function formatTodayLabel(ref: Date = new Date()): string {
  return ref.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Returns an ordered list of the last N real-time month keys ending at ref. */
export function getTrailingMonthKeys(count: number, ref: Date = new Date()): string[] {
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(ref.getFullYear(), ref.getMonth() - i, 1);
    result.push(getCurrentMonthKey(d));
  }
  return result;
}
