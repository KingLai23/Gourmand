import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase, supabaseAnonKey, supabaseUrl } from '@/lib/supabase';
import { PHOTO_SMALL_EDGE, newPhotoPath, shrinkTarget, smallPhotoPath } from '@/utils/photos';
import { uuidv4 } from '@/utils/uuid';
import type { DraftPhoto } from '@/utils/validation';

export const REVIEW_PHOTOS_BUCKET = 'review-photos';

/**
 * Resize to at most 1600 px on the longest side and re-encode as JPEG. Re-encoding also drops the
 * photo's metadata (EXIF), including the GPS location phones embed in camera photos.
 */
async function shrinkPhoto(asset: { uri: string; width: number; height: number }): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  const target = shrinkTarget(asset.width, asset.height);
  if (target) context.resize(target);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
  return saved.uri;
}

/**
 * A small copy of a shrunk photo, for cards and strips: loaded at most PHOTO_SMALL_EDGE on each
 * side (the loader keeps the shape and never enlarges), then saved as JPEG.
 */
async function smallCopy(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri, { maxWidth: PHOTO_SMALL_EDGE, maxHeight: PHOTO_SMALL_EDGE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
  return saved.uri;
}

async function uploadJpeg(path: string, uri: string) {
  const bytes = await new File(uri).arrayBuffer();
  const { error } = await supabase.storage
    .from(REVIEW_PHOTOS_BUCKET)
    .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
}

/**
 * Best effort: upload a small copy of each new photo. They go up only after every full photo has,
 * so they never hold up or fail a review; a photo without one shows full size (ReviewPhoto falls
 * back).
 */
async function uploadSmallCopies(photos: { path: string; uri: string }[]) {
  await Promise.allSettled(photos.map(async (p) => uploadJpeg(smallPhotoPath(p.path), await smallCopy(p.uri))));
}

async function toDraftPhotos(result: ImagePicker.ImagePickerResult): Promise<DraftPhoto[]> {
  if (result.canceled) return [];
  const out: DraftPhoto[] = [];
  for (const asset of result.assets) {
    out.push({ kind: 'local', uri: await shrinkPhoto(asset), key: uuidv4() });
  }
  return out;
}

/** Thrown when the user has said no to camera or photo access. */
export class PhotoPermissionError extends Error {}

export async function takePhoto(): Promise<DraftPhoto[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new PhotoPermissionError('Gourmand needs camera access to take photos. You can allow it in Settings.');
  }
  return toDraftPhotos(await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 1 }));
}

export async function choosePhotos(limit: number): Promise<DraftPhoto[]> {
  // No permission prompt needed: the system photo picker only shares what the user picks.
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: 'images',
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    quality: 1,
  });
  return (await toDraftPhotos(result)).slice(0, limit);
}

/**
 * Upload the photos picked on this phone and return every photo's Storage path, in order.
 * The uploads run at the same time. If any fails, this waits for the rest to finish, deletes every
 * one that did upload, and throws: deleting as soon as the first failed would miss uploads still in
 * flight and leave them in Storage with no review.
 */
export async function uploadDraftPhotos(
  userId: string,
  photos: DraftPhoto[],
): Promise<{ paths: string[]; uploaded: string[] }> {
  const results = await Promise.allSettled(
    photos.map(async (photo) => {
      if (photo.kind === 'stored') return { path: photo.path, isNew: false, uri: null };
      const path = newPhotoPath(userId, uuidv4());
      await uploadJpeg(path, photo.uri);
      return { path, isNew: true, uri: photo.uri };
    }),
  );

  const done = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const uploaded = done.filter((d) => d.isNew).map((d) => d.path);
  const failure = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failure) {
    await deleteReviewPhotos(uploaded);
    const reason: unknown = failure.reason;
    throw new Error(
      `Couldn’t upload your photos. Check your connection and try again.${
        reason instanceof Error && reason.message ? ` (${reason.message})` : ''
      }`,
    );
  }
  await uploadSmallCopies(done.flatMap((d) => (d.isNew && d.uri ? [{ path: d.path, uri: d.uri }] : [])));
  return { paths: done.map((d) => d.path), uploaded };
}

/**
 * Best-effort delete (e.g. after a review or photo is removed), with each photo's small copy;
 * failures only leave unused files. Removing a small copy that was never made is not an error.
 */
export async function deleteReviewPhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await supabase.storage
    .from(REVIEW_PHOTOS_BUCKET)
    .remove([...paths, ...paths.map(smallPhotoPath)]);
  if (error) console.warn('Could not delete review photos', error.message);
}

/**
 * Image source for a stored photo, full size or its small copy. The bucket is private, so the
 * request carries the signed-in user's token; the cache key keeps the downloaded photo across
 * sessions and token refreshes.
 */
export function reviewPhotoSource(path: string, accessToken: string | undefined, small = false) {
  if (small) path = smallPhotoPath(path);
  return {
    uri: `${supabaseUrl}/storage/v1/object/authenticated/${REVIEW_PHOTOS_BUCKET}/${path}`,
    headers: {
      apikey: supabaseAnonKey,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    cacheKey: `review-photo:${path}`,
  };
}
