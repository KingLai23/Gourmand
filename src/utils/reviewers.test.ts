import { reviewersLine, reviewersSpoken } from './reviewers';

describe('reviewersLine', () => {
  it('is empty when nobody you know has been', () => {
    expect(reviewersLine(false, [])).toBeNull();
    expect(reviewersSpoken(false, [])).toBeNull();
  });

  it('names you and the people you follow', () => {
    expect(reviewersLine(true, [])).toBe('You’ve been');
    expect(reviewersLine(false, ['ana'])).toBe('ana');
    expect(reviewersLine(true, ['ana'])).toBe('You and ana');
    expect(reviewersLine(false, ['ana', 'bo'])).toBe('ana and bo');
  });

  it('counts the rest once there are more than fit', () => {
    expect(reviewersLine(false, ['ana', 'bo', 'cy'])).toBe('ana and 2 others');
    expect(reviewersLine(true, ['ana', 'bo'])).toBe('You, ana and 1 other');
    expect(reviewersLine(true, ['ana', 'bo', 'cy'])).toBe('You, ana and 2 others');
  });

  it('reads out as a sentence', () => {
    expect(reviewersSpoken(true, ['ana'])).toBe('Reviewed by you and ana');
    expect(reviewersSpoken(true, [])).toBe('You’ve reviewed it');
    expect(reviewersSpoken(false, ['ana', 'bo'])).toBe('Reviewed by ana and bo');
  });
});
