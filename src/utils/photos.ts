/** Longest side of an uploaded photo, in pixels. Plenty for a phone screen; ~300 KB as JPEG. */
export const PHOTO_MAX_EDGE = 1600;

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
