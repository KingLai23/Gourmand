/** Local calendar date as "YYYY-MM-DD" (the format of reviews.visited_on). */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse "YYYY-MM-DD" as a local date (new Date("2026-12-14") would be UTC midnight). */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/**
 * The visit date on the review form: "Today", "Yesterday", "Sat, Dec 12" this year, or
 * "Dec 12, 2025" for an earlier year (user decision 2026-12-16). `now` is for tests.
 */
export function formatVisitDay(iso: string, now: Date = new Date()): string {
  const today = toISODate(now);
  const yesterday = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  if (iso === today) return 'Today';
  if (iso === yesterday) return 'Yesterday';
  const date = fromISODate(iso);
  return date.getFullYear() === now.getFullYear()
    ? date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    : formatVisitDate(iso);
}

/** "Dec 14, 2026" in the user's locale. */
export function formatVisitDate(iso: string): string {
  return fromISODate(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * How long ago something happened, by calendar day: "Today", "Yesterday", "3 days ago",
 * "2 weeks ago", then "Nov 3" this year or "Nov 3, 2025" before. `now` is for tests.
 */
export function formatAgo(timestamp: string, now: Date = new Date()): string {
  const then = new Date(timestamp);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(then)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 28) {
    const weeks = Math.floor(days / 7);
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
  }
  return then.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}
