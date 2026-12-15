import { chartMovement, chartWeekRange, leaderNote, movementPhrase, ordinal } from './chart';

const entry = (rank: number, previous_rank: number | null, has_previous_chart = true, weeks_on_top: number | null = null) => ({
  rank,
  previous_rank,
  has_previous_chart,
  weeks_on_top,
});

describe('chartMovement', () => {
  it('compares with last week', () => {
    expect(chartMovement(entry(2, 5))).toEqual({ kind: 'up', by: 3 });
    expect(chartMovement(entry(4, 2))).toEqual({ kind: 'down', by: 2 });
    expect(chartMovement(entry(3, 3))).toEqual({ kind: 'same' });
  });

  it('marks places that weren’t in last week’s chart as new', () => {
    expect(chartMovement(entry(1, null))).toEqual({ kind: 'new' });
  });

  it('says nothing when there was no chart last week', () => {
    expect(chartMovement(entry(1, null, false))).toBeNull();
    expect(chartMovement(entry(1, 4, false))).toBeNull();
  });
});

describe('movementPhrase', () => {
  it('reads the movement out', () => {
    expect(movementPhrase({ kind: 'up', by: 1 })).toBe('up 1 since last week');
    expect(movementPhrase({ kind: 'down', by: 2 })).toBe('down 2 since last week');
    expect(movementPhrase({ kind: 'same' })).toBe('same place as last week');
    expect(movementPhrase({ kind: 'new' })).toBe('new this week');
    expect(movementPhrase(null)).toBe('');
  });
});

describe('ordinal', () => {
  it('adds the right ending', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th',
    ]);
  });
});

describe('chartWeekRange', () => {
  it('gives Monday to Sunday, naming the month once', () => {
    expect(chartWeekRange('2026-12-14')).toBe('Dec 14 – 20');
  });

  it('names both months when the week crosses into the next, even into a new year', () => {
    expect(chartWeekRange('2026-11-30')).toBe('Nov 30 – Dec 6');
    expect(chartWeekRange('2026-12-28')).toBe('Dec 28 – Jan 3');
  });

  it('handles a leap day', () => {
    expect(chartWeekRange('2028-02-28')).toBe('Feb 28 – Mar 5');
  });
});

describe('leaderNote', () => {
  it('prefers the run on top', () => {
    expect(leaderNote(entry(1, 1, true, 3))).toBe('3rd week on top');
  });

  it('otherwise says where it came from', () => {
    expect(leaderNote(entry(1, 4, true, 1))).toBe('Up from #4');
    expect(leaderNote(entry(1, null, true, 1))).toBe('New this week');
  });

  it('says nothing in the first week', () => {
    expect(leaderNote(entry(1, null, false, 1))).toBeNull();
  });
});
