import { formatVisitDate, formatVisitDay, fromISODate, toISODate } from './date';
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
