/**
 * Parses a YYYY-MM-DD string into a local Date at midnight (no timezone drift).
 */
export function parseISODate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

/**
 * Formats a Date as YYYY-MM-DD in local time.
 */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's date shifted by `offsetDays` as YYYY-MM-DD.
 */
export function offsetTodayISO(offsetDays: number): string {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return toISODate(date);
}

/**
 * Shifts a YYYY-MM-DD string to the next weekday if it falls on a weekend.
 */
export function ensureWeekdayISO(iso: string): string {
  const date = parseISODate(iso);
  const day = date.getDay();
  if (day === 6) {
    date.setDate(date.getDate() + 2);
  } else if (day === 0) {
    date.setDate(date.getDate() + 1);
  }
  return toISODate(date);
}

/**
 * Adds business days (Mon-Fri) to a weekday start date.
 */
export function addBusinessDaysISO(startIso: string, count: number): string {
  const date = parseISODate(startIso);
  let added = 0;
  while (added < count) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) {
      added += 1;
    }
  }
  return toISODate(date);
}

/**
 * Counts working days (Mon-Fri) between two YYYY-MM-DD dates, inclusive.
 */
export function countBusinessDays(startIso: string, endIso: string): number {
  if (!startIso || !endIso) return 0;
  const start = parseISODate(startIso);
  const end = parseISODate(endIso);
  if (end < start) return 0;

  let count = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      count += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

/**
 * Checks whether two inclusive YYYY-MM-DD ranges overlap.
 */
export function rangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  return startA <= endB && startB <= endA;
}

/**
 * Checks whether a single date falls inside an inclusive YYYY-MM-DD range.
 */
export function isDateInRange(dateIso: string, startIso: string, endIso: string): boolean {
  return dateIso >= startIso && dateIso <= endIso;
}

/**
 * Formats a YYYY-MM-DD string as e.g. "Jan 14, 2027".
 */
export function formatDateShort(iso: string, includeYear = true): string {
  const date = parseISODate(iso);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

/**
 * Formats a range like "Jan 14 – Jan 18, 2027" or "Jan 14, 2027" when single day.
 */
export function formatDateRange(startIso: string, endIso: string): string {
  if (startIso === endIso) {
    return formatDateShort(startIso, true);
  }
  const start = parseISODate(startIso);
  const end = parseISODate(endIso);
  if (start.getFullYear() === end.getFullYear()) {
    return `${formatDateShort(startIso, false)} – ${formatDateShort(endIso, true)}`;
  }
  return `${formatDateShort(startIso, true)} – ${formatDateShort(endIso, true)}`;
}

/**
 * Returns the next `days` weekdays starting from today.
 */
export function getUpcomingWeekdays(count: number): Date[] {
  const result: Date[] = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  while (result.length < count) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      result.push(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}

export function formatDaysLabel(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}
