import {
  missingForPost,
  usernameError,
  usernameSchema,
  validateReview,
  type ReviewDraft,
} from './validation';

describe('validateReview', () => {
  const good: ReviewDraft = {
    restaurantId: 'a0000000-0000-4000-8000-000000000001',
    overall: 8.25,
    food: 9,
    service: 7.5,
    atmosphere: 0,
    body: '  Great noodles.  ',
    visitedOn: '2026-12-01',
    photos: [],
  };

  it('accepts a complete review and cleans it up', () => {
    const r = validateReview(good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.values.overall).toBe(8.3); // rounded to one decimal
      expect(r.values.atmosphere).toBe(0); // 0 is a real rating, not "missing"
      expect(r.values.body).toBe('Great noodles.');
    }
  });

  it('allows an empty review text', () => {
    expect(validateReview({ ...good, body: '' }).ok).toBe(true);
  });

  it('reports each missing or invalid field', () => {
    const r = validateReview({
      ...good,
      restaurantId: null,
      overall: null,
      service: 10.5,
      body: 'x'.repeat(501),
      visitedOn: '2999-01-01',
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors).toEqual({
        restaurantId: 'Choose a restaurant',
        overall: 'Rate the place overall',
        service: 'Ratings go from 0 to 10',
        body: 'Keep it to 500 characters',
        visitedOn: 'The visit date can’t be in the future',
      });
    }
  });

  it('lists what is missing before posting (the text is optional)', () => {
    expect(missingForPost({ ...good, body: '' })).toEqual([]);
    expect(missingForPost({ ...good, atmosphere: 0 })).toEqual([]); // 0 counts as rated
    expect(
      missingForPost({ ...good, restaurantId: null, overall: null, food: null, service: null, atmosphere: null }),
    ).toEqual(['a restaurant', 'Overall', 'Food', 'Service', 'Atmosphere']);
    expect(missingForPost({ ...good, food: null, atmosphere: null })).toEqual(['Food', 'Atmosphere']);
  });

  it('counts 500 characters as fine', () => {
    expect(validateReview({ ...good, body: 'y'.repeat(500) }).ok).toBe(true);
  });
});

describe('usernameError', () => {
  it('accepts valid usernames (the database rule)', () => {
    for (const ok of ['King9857', 'abc', 'maya_eats', 'theo.tastes', 'A_B.C_123', 'x'.repeat(20)]) {
      expect(usernameError(ok)).toBeNull();
    }
  });

  it('trims surrounding spaces before checking', () => {
    expect(usernameError('  King9857  ')).toBeNull();
    expect(usernameSchema.parse('  King9857  ')).toBe('King9857');
  });

  it('explains what is wrong', () => {
    expect(usernameError('ab')).toBe('At least 3 characters');
    expect(usernameError('x'.repeat(21))).toBe('At most 20 characters');
    expect(usernameError('king lai')).toMatch(/no spaces/);
    expect(usernameError('king!')).toMatch(/Only letters/);
    expect(usernameError('émile')).toMatch(/Only letters/);
  });
});

describe('review photos', () => {
  const base: ReviewDraft = {
    restaurantId: 'r1',
    overall: 8,
    food: 8,
    service: 8,
    atmosphere: 8,
    body: '',
    visitedOn: '2026-12-01',
    photos: [],
  };
  const local = (n: number) => ({ kind: 'local' as const, uri: `file:///p${n}.jpg`, key: `k${n}` });

  it('allows up to 4 photos, stored and new mixed', () => {
    const photos = [{ kind: 'stored' as const, path: 'u/a.jpg', key: 's' }, local(1), local(2), local(3)];
    const r = validateReview({ ...base, photos });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.values.photos).toEqual(photos);
  });

  it('rejects a fifth photo', () => {
    const r = validateReview({ ...base, photos: [1, 2, 3, 4, 5].map(local) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.photos).toBe('Up to 4 photos');
  });
});
