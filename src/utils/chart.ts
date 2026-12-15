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

/** The line under the chart's title: "Updated Mondays · 2 new entries". */
export function chartSubtitle(entries: Placing[]): string {
  const fresh = entries.filter((e) => chartMovement(e)?.kind === 'new').length;
  if (fresh === 0) return 'Updated Mondays';
  return `Updated Mondays · ${fresh} new ${fresh === 1 ? 'entry' : 'entries'}`;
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
