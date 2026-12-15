/** Longest side of an uploaded photo, in pixels. Plenty for a phone screen; ~300 KB as JPEG. */
export const PHOTO_MAX_EDGE = 1600;

/**
 * Longest side of a photo's small copy, in pixels. Cards and strips show photos at most about 290
 * points wide; at a phone's 2.6 to 3 pixels per point that needs roughly 750 to 870 px, so 800 px
 * looks the same there at about a quarter of the download.
 */
export const PHOTO_SMALL_EDGE = 800;

/**
 * Where a photo's small copy lives: next to it, with "_sm" before ".jpg". The name still matches
 * the bucket's upload rule (review_photo_paths_ok), so no rule had to change.
 */
export function smallPhotoPath(path: string): string {
  return path.replace(/\.jpg$/, '_sm.jpg');
}

/** Where a new photo goes in the review-photos bucket: the user's own folder. */
export function newPhotoPath(userId: string, id: string): string {
  return `${userId}/${id}.jpg`;
}

/** How to resize so the longest side is at most `max` (null = already small enough). */
export function shrinkTarget(
  width: number,
  height: number,
  max = PHOTO_MAX_EDGE,
): { width: number } | { height: number } | null {
  if (!(width > 0 && height > 0) || Math.max(width, height) <= max) return null;
  return width >= height ? { width: max } : { height: max };
}

/** Uploaded files a review no longer uses after an edit, so they can be deleted. */
export function removedPhotoPaths(before: readonly string[], after: readonly string[]): string[] {
  const kept = new Set(after);
  return before.filter((p) => !kept.has(p));
}
