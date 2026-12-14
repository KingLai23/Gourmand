import { newPhotoPath, removedPhotoPaths, shrinkTarget } from './photos';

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
});
