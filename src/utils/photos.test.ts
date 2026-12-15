import { PHOTO_SMALL_EDGE, newPhotoPath, removedPhotoPaths, shrinkTarget, smallPhotoPath } from './photos';

describe('photo helpers', () => {
  it('puts new photos in the user folder', () => {
    expect(newPhotoPath('user-1', 'abc-123')).toBe('user-1/abc-123.jpg');
  });

  it('shrinks only photos larger than the limit, along the longest side', () => {
    expect(shrinkTarget(4032, 3024)).toEqual({ width: 1600 });
    expect(shrinkTarget(3024, 4032)).toEqual({ height: 1600 });
    expect(shrinkTarget(1200, 900)).toBeNull();
    expect(shrinkTarget(1600, 1600)).toBeNull();
    expect(shrinkTarget(0, 0)).toBeNull();
  });

  it('finds photos removed by an edit', () => {
    expect(removedPhotoPaths(['u/a.jpg', 'u/b.jpg', 'u/c.jpg'], ['u/b.jpg', 'u/d.jpg'])).toEqual([
      'u/a.jpg',
      'u/c.jpg',
    ]);
    expect(removedPhotoPaths([], ['u/a.jpg'])).toEqual([]);
  });

  it('puts the small copy next to the photo', () => {
    expect(smallPhotoPath('user-1/abc-123.jpg')).toBe('user-1/abc-123_sm.jpg');
  });

  it('names small copies so the bucket upload rule accepts them', () => {
    // The same pattern as review_photo_paths_ok in the review_photos migration.
    const owner = '6f1c2a9e-1234-4abc-9def-0123456789ab';
    const rule = new RegExp(`^${owner}/[A-Za-z0-9_-]{8,64}\\.jpg$`);
    const path = newPhotoPath(owner, 'c0ffee00-1111-4222-8333-444455556666');
    expect(rule.test(path)).toBe(true);
    expect(rule.test(smallPhotoPath(path))).toBe(true);
  });

  it('shrinks the small copy to its own edge', () => {
    expect(shrinkTarget(1600, 1200, PHOTO_SMALL_EDGE)).toEqual({ width: 800 });
    expect(shrinkTarget(900, 1600, PHOTO_SMALL_EDGE)).toEqual({ height: 800 });
  });
});
