import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { PhotoPicker } from '@/components/PhotoPicker';
import { PlacesAutocomplete } from '@/components/PlacesAutocomplete';
import { RatingInput } from '@/components/RatingInput';
import { VisitDatePicker } from '@/components/VisitDatePicker';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import type { Restaurant } from '@/types/models';
import {
  REVIEW_BODY_MAX,
  missingForPost,
  validateReview,
  type ReviewDraft,
  type ReviewErrors,
  type ReviewValues,
} from '@/utils/validation';

type Props = {
  initialDraft: ReviewDraft;
  initialRestaurant: Restaurant | null;
  restaurantLocked?: boolean;
  initialQuery?: string;
  submitLabel: string;
  /** Save the review; throw an Error with a readable message on failure. */
  onSubmit: (values: ReviewValues) => Promise<void>;
  /** Called when the chosen restaurant changes (the new-review screen checks for an existing review). */
  onRestaurantChange?: (restaurant: Restaurant | null) => void;
  /** Shown under the restaurant picker, e.g. "You already reviewed this place". */
  restaurantNotice?: ReactNode;
  /** When set, saving is disabled and this reason is shown instead. */
  blockedReason?: string | null;
  /** Extra content at the bottom, e.g. a Delete button. */
  footer?: ReactNode;
};

export function ReviewForm({
  initialDraft,
  initialRestaurant,
  restaurantLocked,
  initialQuery,
  submitLabel,
  onSubmit,
  onRestaurantChange,
  restaurantNotice,
  blockedReason,
  footer,
}: Props) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<ReviewDraft>(initialDraft);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(initialRestaurant);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Errors appear after the first Save attempt, then update live as fields are fixed.
  const validation = validateReview(draft);
  const errors: ReviewErrors = attempted && !validation.ok ? validation.errors : {};
  // Post stays disabled until the restaurant and all four ratings are set; the text is optional.
  const missing = missingForPost(draft);

  const set = <K extends keyof ReviewDraft>(key: K, value: ReviewDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setSubmitError(null);
  };

  const chooseRestaurant = (r: Restaurant | null) => {
    setRestaurant(r);
    set('restaurantId', r?.id ?? null);
    onRestaurantChange?.(r);
  };

  const submit = async () => {
    setAttempted(true);
    if (!validation.ok || blockedReason || missing.length > 0) return;
    setSaving(true);
    setSubmitError(null);
    try {
      await onSubmit(validation.values);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save the review.');
    } finally {
      setSaving(false);
    }
  };

  const bodyLength = draft.body.length;

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        // The iOS 26 modal header is translucent; without this the top of the form sits under it.
        contentInsetAdjustmentBehavior="automatic">
        <Section title="Where did you eat?">
          <PlacesAutocomplete
            selected={restaurant}
            onSelect={chooseRestaurant}
            locked={restaurantLocked}
            initialQuery={initialQuery}
            error={errors.restaurantId}
          />
          {restaurantNotice}
        </Section>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <RatingInput
            label="Overall"
            size="lg"
            value={draft.overall}
            onChange={(v) => set('overall', v)}
            error={errors.overall}
          />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <RatingInput label="Food" value={draft.food} onChange={(v) => set('food', v)} error={errors.food} />
          <RatingInput
            label="Service"
            value={draft.service}
            onChange={(v) => set('service', v)}
            error={errors.service}
          />
          <RatingInput
            label="Atmosphere"
            value={draft.atmosphere}
            onChange={(v) => set('atmosphere', v)}
            error={errors.atmosphere}
          />
        </View>

        <Section title="Your review">
          <TextInput
            value={draft.body}
            onChangeText={(t) => set('body', t)}
            placeholder="What stood out? (optional)"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={REVIEW_BODY_MAX}
            textAlignVertical="top"
            accessibilityLabel={`Review text, optional, up to ${REVIEW_BODY_MAX} characters`}
            style={[
              styles.body,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: errors.body ? colors.danger : colors.border,
              },
            ]}
          />
          <View style={styles.counterRow}>
            <AppText variant="caption" color="danger">
              {errors.body ?? ''}
            </AppText>
            <AppText
              variant="caption"
              color={bodyLength >= REVIEW_BODY_MAX ? 'danger' : bodyLength >= REVIEW_BODY_MAX - 30 ? 'text' : 'textMuted'}>
              {bodyLength}/{REVIEW_BODY_MAX}
            </AppText>
          </View>
        </Section>

        <Section title="Photos">
          <PhotoPicker photos={draft.photos} onChange={(p) => set('photos', p)} disabled={saving} />
          {errors.photos && (
            <AppText variant="caption" color="danger">
              {errors.photos}
            </AppText>
          )}
        </Section>

        <VisitDatePicker
          value={draft.visitedOn}
          onChange={(v) => set('visitedOn', v)}
          error={errors.visitedOn}
        />

        {(submitError || blockedReason) && (
          <AppText variant="label" color="danger" accessibilityRole="alert">
            {submitError ?? blockedReason}
          </AppText>
        )}
        {attempted && !validation.ok && (
          <AppText variant="caption" color="danger">
            Fix the highlighted fields to save.
          </AppText>
        )}

        <Button
          label={submitLabel}
          icon="checkmark"
          onPress={submit}
          loading={saving}
          disabled={!!blockedReason || missing.length > 0}
        />
        {missing.length > 0 && !blockedReason && (
          <AppText variant="caption" color="textMuted" style={styles.hint}>
            Still needed: {missing.join(', ')}
          </AppText>
        )}
        {footer}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading">{title}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  section: { gap: spacing.sm },
  card: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  body: {
    minHeight: 120,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 23,
  },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between' },
  hint: { textAlign: 'center', marginTop: -spacing.md },
});
