import { z } from 'zod';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

/** Same rule as the database's username_format check: 3–20 letters, digits, "_" or ".". */
export const usernameSchema = z
  .string()
  .trim()
  .min(USERNAME_MIN, `At least ${USERNAME_MIN} characters`)
  .max(USERNAME_MAX, `At most ${USERNAME_MAX} characters`)
  .regex(/^[A-Za-z0-9_.]+$/, 'Only letters, numbers, "_" and "." (no spaces)');

export const REVIEW_BODY_MAX = 500;

const rating = (what: string) =>
  z
    .number({ error: `Rate the ${what}` })
    .min(0, 'Ratings go from 0 to 10')
    .max(10, 'Ratings go from 0 to 10')
    .transform((v) => Math.round((v + Number.EPSILON) * 10) / 10);

/** Most photos on one review (the database enforces the same limit). */
export const REVIEW_PHOTOS_MAX = 10;

/**
 * A photo in the review form: either already uploaded (`stored`, a Storage path), or just picked
 * on this phone (`local`, uploaded when the review is saved). `key` keeps list items stable.
 */
export type DraftPhoto =
  | { kind: 'stored'; path: string; key: string }
  | { kind: 'local'; uri: string; key: string };

const draftPhoto = z.union([
  z.object({ kind: z.literal('stored'), path: z.string().min(1), key: z.string() }),
  z.object({ kind: z.literal('local'), uri: z.string().min(1), key: z.string() }),
]);

/** A review as the form collects it. Mirrors the database checks on public.reviews. */
export const reviewSchema = z.object({
  restaurantId: z.string({ error: 'Choose a restaurant' }).min(1, 'Choose a restaurant'),
  overall: rating('place overall'),
  food: rating('food'),
  service: rating('service'),
  atmosphere: rating('atmosphere'),
  value: rating('value'),
  body: z.string().trim().max(REVIEW_BODY_MAX, `Keep it to ${REVIEW_BODY_MAX} characters`),
  visitedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick the date you went')
    .refine((d) => d <= isoToday(), 'The visit date can’t be in the future'),
  photos: z.array(draftPhoto).max(REVIEW_PHOTOS_MAX, `Up to ${REVIEW_PHOTOS_MAX} photos`),
});

/** For editing a review from before Value was added (2026-12-22): it can stay without one. */
const reviewSchemaValueOptional = reviewSchema.extend({ value: reviewSchema.shape.value.nullable() });

export type ReviewValues = z.output<typeof reviewSchemaValueOptional>;
export type ReviewDraft = {
  restaurantId: string | null;
  overall: number | null;
  food: number | null;
  service: number | null;
  atmosphere: number | null;
  value: number | null;
  body: string;
  visitedOn: string;
  photos: DraftPhoto[];
};
export type ReviewErrors = Partial<Record<keyof ReviewDraft, string>>;

function isoToday(): string {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/**
 * What still has to be filled in before a review can be posted, in form order, e.g.
 * ["a restaurant", "Food", "Atmosphere"]. Empty when everything required is set.
 * The written review is optional, so it never appears here. `valueOptional` is for editing a review
 * that never had a Value score.
 */
export function missingForPost(draft: ReviewDraft, valueOptional = false): string[] {
  const missing: string[] = [];
  if (!draft.restaurantId) missing.push('a restaurant');
  if (draft.overall === null) missing.push('Overall');
  if (draft.food === null) missing.push('Food');
  if (draft.service === null) missing.push('Service');
  if (draft.atmosphere === null) missing.push('Atmosphere');
  if (draft.value === null && !valueOptional) missing.push('Value');
  return missing;
}

/**
 * True when the draft holds work that closing the form would lose: a rating, the text, the visit
 * date or the photos differ from how the form opened. The restaurant alone doesn't count, since
 * picking it again is quick (and the new-review screen may leave for "Edit my review" right after).
 */
export function hasUnsavedReviewChanges(initial: ReviewDraft, draft: ReviewDraft): boolean {
  return (
    draft.overall !== initial.overall ||
    draft.food !== initial.food ||
    draft.service !== initial.service ||
    draft.atmosphere !== initial.atmosphere ||
    draft.value !== initial.value ||
    draft.body !== initial.body ||
    draft.visitedOn !== initial.visitedOn ||
    draft.photos.length !== initial.photos.length ||
    draft.photos.some((photo, i) => photo.key !== initial.photos[i].key)
  );
}

/**
 * Validate a draft: the clean values, or the first message for each field. `valueOptional` is for
 * editing a review that never had a Value score.
 */
export function validateReview(
  draft: ReviewDraft,
  valueOptional = false,
): { ok: true; values: ReviewValues } | { ok: false; errors: ReviewErrors } {
  const result = (valueOptional ? reviewSchemaValueOptional : reviewSchema).safeParse(draft);
  if (result.success) return { ok: true, values: result.data };
  const errors: ReviewErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof ReviewDraft | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { ok: false, errors };
}

/** First validation problem with a username, or null if it's valid. */
export function usernameError(value: string): string | null {
  const result = usernameSchema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? 'Invalid username');
}
