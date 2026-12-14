import { profileStats, searchMyReviews } from './profileStats';

const review = (overall: number, created_at: string, city: string | null, name = 'Place') => ({
  overall,
  created_at,
  restaurant: { name, city },
});

describe('profileStats', () => {
  it('is empty with no reviews', () => {
    expect(profileStats([])).toEqual({ reviewCount: 0, averageOverall: null, topCity: null, topCityCount: 0 });
  });

  it('counts, averages to one decimal and finds the top city', () => {
    const s = profileStats([
      review(7.2, '2026-12-01', 'Toronto'),
      review(8.0, '2026-12-02', 'Markham'),
      review(9.1, '2026-12-03', 'Toronto'),
      review(6.0, '2026-12-04', null),
    ]);
    expect(s).toEqual({ reviewCount: 4, averageOverall: 7.6, topCity: 'Toronto', topCityCount: 2 });
  });

  it('breaks a city tie by the most recent review', () => {
    const s = profileStats([review(7, '2026-12-01', 'Toronto'), review(8, '2026-12-05', 'Markham')]);
    expect(s.topCity).toBe('Markham');
  });

  it('rounds the average like the rest of the app (8.25 → 8.3)', () => {
    expect(profileStats([review(8.2, 'a', null), review(8.3, 'b', null)]).averageOverall).toBe(8.3);
  });
});

describe('searchMyReviews', () => {
  const reviews = [
    { id: 'a', body: 'Best dumplings in town', restaurant: { name: 'King’s Wok House', city: 'Markham' } },
    { id: 'b', body: null, restaurant: { name: 'Pizzeria Libretto', city: 'Toronto' } },
    { id: 'c', body: 'Crème brûlée was perfect', restaurant: { name: 'Le Petit', city: 'Montréal' } },
    { id: 'd', body: 'Fine', restaurant: null },
  ];
  const ids = (q: string) => searchMyReviews(reviews, q).map((r) => r.id);

  it('returns everything for a blank query', () => {
    expect(ids('')).toEqual(['a', 'b', 'c', 'd']);
    expect(ids('   ')).toEqual(['a', 'b', 'c', 'd']);
  });
  it('matches restaurant name, city and review text, ignoring case', () => {
    expect(ids('pizz')).toEqual(['b']);
    expect(ids('MARKHAM')).toEqual(['a']);
    expect(ids('dumplings')).toEqual(['a']);
  });
  it('ignores accents both ways', () => {
    expect(ids('creme brulee')).toEqual(['c']);
    expect(ids('montreal')).toEqual(['c']);
    expect(ids('crème')).toEqual(['c']);
  });
  it('needs every word to match, in any field', () => {
    expect(ids('toronto libretto')).toEqual(['b']);
    expect(ids('toronto dumplings')).toEqual([]);
  });
  it('copes with a missing restaurant', () => {
    expect(ids('fine')).toEqual(['d']);
  });
});
