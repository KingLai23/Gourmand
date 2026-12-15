import type { ChartEntry } from '@/types/models';

type Placing = Pick<ChartEntry, 'rank' | 'previous_rank' | 'has_previous_chart'>;

/** How a place moved since last week's chart. Null when there was no chart last week. */
export type Movement =
  | { kind: 'up'; by: number }
  | { kind: 'down'; by: number }
  | { kind: 'same' }
  | { kind: 'new' }
  | null;

export function chartMovement(entry: Placing): Movement {
  if (!entry.has_previous_chart) return null;
  if (entry.previous_rank == null) return { kind: 'new' };
  const by = entry.previous_rank - entry.rank;
  if (by > 0) return { kind: 'up', by };
  if (by < 0) return { kind: 'down', by: -by };
  return { kind: 'same' };
}

/** The movement in words, for screen readers: "up 2 since last week". Empty when unknown. */
export function movementPhrase(movement: Movement): string {
  if (!movement) return '';
  switch (movement.kind) {
    case 'up':
      return `up ${movement.by} since last week`;
    case 'down':
      return `down ${movement.by} since last week`;
    case 'same':
      return 'same place as last week';
    case 'new':
      return 'new this week';
  }
}

/** 1 → "1st", 2 → "2nd", 11 → "11th", 23 → "23rd". */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * The chart's week, Monday to Sunday, for the line under its title: "Dec 14 – 20", or
 * "Dec 28 – Jan 3" across a month. `weekStart` is the Monday as YYYY-MM-DD (`week_start`).
 */
export function chartWeekRange(weekStart: string): string {
  const [y, m, d] = weekStart.split('-').map(Number);
  // UTC throughout, so the device's time zone can't shift the days.
  const start = new Date(Date.UTC(y, m - 1, d));
  const end = new Date(Date.UTC(y, m - 1, d + 6));
  const from = `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()}`;
  const to =
    end.getUTCMonth() === start.getUTCMonth()
      ? `${end.getUTCDate()}`
      : `${MONTHS[end.getUTCMonth()]} ${end.getUTCDate()}`;
  return `${from} – ${to}`;
}

/**
 * What to say about the number one beside "#1 this week": its run on top, where it came from, or
 * that it's new. Null when there's nothing to say (first week, or no chart last week).
 */
export function leaderNote(entry: Placing & Pick<ChartEntry, 'weeks_on_top'>): string | null {
  if (entry.weeks_on_top != null && entry.weeks_on_top > 1) {
    return `${ordinal(entry.weeks_on_top)} week on top`;
  }
  const movement = chartMovement(entry);
  if (movement?.kind === 'new') return 'New this week';
  if (movement?.kind === 'up') return `Up from #${entry.previous_rank}`;
  return null;
}
