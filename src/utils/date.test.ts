import { formatAgo, formatVisitDate, formatVisitDay, fromISODate, toISODate } from './date';
import { uuidv4 } from './uuid';

describe('dates', () => {
  it('formats local dates as YYYY-MM-DD with padding', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toISODate(new Date(2026, 11, 14, 23, 59))).toBe('2026-12-14');
  });

  it('names the visit day: Today, Yesterday, no year this year', () => {
    const now = new Date(2026, 0, 1, 0, 30); // just after midnight on New Year's Day
    expect(formatVisitDay('2026-01-01', now)).toBe('Today');
    expect(formatVisitDay('2025-12-31', now)).toBe('Yesterday');
    expect(formatVisitDay('2025-12-30', now)).toBe(formatVisitDate('2025-12-30'));
    const later = new Date(2026, 11, 16, 12);
    const thisYear = formatVisitDay('2026-12-12', later);
    expect(thisYear).not.toMatch(/2026/);
    expect(thisYear).toMatch(/12/);
  });

  it('round-trips through fromISODate in local time', () => {
    const d = fromISODate('2026-12-14');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 14]);
    expect(toISODate(d)).toBe('2026-12-14');
  });
});

describe('uuidv4', () => {
  it('produces distinct v4 UUIDs that Google accepts as session tokens', () => {
    const a = uuidv4();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(uuidv4()).not.toBe(a);
  });
});

describe('formatAgo', () => {
  const now = new Date(2026, 11, 17, 20, 0); // Thu Dec 17 2026, 8 pm local
  const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).toISOString();

  it('counts calendar days, not 24-hour spans', () => {
    expect(formatAgo(at(2026, 11, 17, 1), now)).toBe('Today');
    expect(formatAgo(at(2026, 11, 16, 23), now)).toBe('Yesterday');
    expect(formatAgo(at(2026, 11, 14), now)).toBe('3 days ago');
  });

  it('switches to weeks, then to the date', () => {
    expect(formatAgo(at(2026, 11, 10), now)).toBe('1 week ago');
    expect(formatAgo(at(2026, 10, 25), now)).toBe('3 weeks ago');
    expect(formatAgo(at(2026, 10, 3), now)).not.toMatch(/ago|2026/);
    expect(formatAgo(at(2025, 10, 3), now)).toMatch(/2025/);
  });

  it('treats a clock slightly ahead as today', () => {
    expect(formatAgo(new Date(2026, 11, 17, 21).toISOString(), now)).toBe('Today');
  });
});
