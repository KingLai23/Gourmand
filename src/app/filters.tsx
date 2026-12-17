import Slider from '@react-native-community/slider';
import { router, Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRestaurantCount, useReviewedCities } from '@/api/restaurants';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RatingBadge } from '@/components/RatingBadge';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { setRestaurantFilters, useRestaurantFilters } from '@/hooks/useRestaurantFilters';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { formatRating, ratingColor } from '@/utils/rating';
import { resetFilters, type RestaurantFilters, type ReviewedBy } from '@/utils/restaurantFilters';

type ScoreKey = 'minOverall' | 'minFood' | 'minService' | 'minAtmosphere';
const SCORES: { key: ScoreKey; label: string }[] = [
  { key: 'minOverall', label: 'Overall' },
  { key: 'minFood', label: 'Food' },
  { key: 'minService', label: 'Service' },
  { key: 'minAtmosphere', label: 'Atmosphere' },
];
const REVIEW_COUNTS = ['1', '2', '3', '5'] as const;
const REVIEWED_BY: { value: ReviewedBy; label: string }[] = [
  { value: 'anyone', label: 'Anyone' },
  { value: 'following', label: 'Following' },
  { value: 'me', label: 'Me' },
];

/**
 * The Restaurants tab's filters. Changes apply when you tap "Show …". The sort has its own pill on
 * the tab, so it isn't here.
 */
export default function FiltersScreen() {
  const { colors } = useTheme();
  const applied = useRestaurantFilters();
  const [draft, setDraft] = useState<RestaurantFilters>(applied);
  // Count once the filters stop changing: a slider moves in 0.5 steps, and each step would
  // otherwise send its own count request. "Show" still applies the draft as it is.
  const settledDraft = useDebouncedValue(draft, 150);
  const count = useRestaurantCount(settledDraft);
  const cities = useReviewedCities();
  const set = <K extends keyof RestaurantFilters>(key: K, value: RestaurantFilters[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const apply = () => {
    // The search and the sort live on the tab; keep whatever they are now.
    setRestaurantFilters((f) => ({ ...draft, name: f.name, sort: f.sort }));
    router.back();
  };

  const n = count.data;
  // "Nearest" only lists places within reach, so the overall count would promise too many.
  const showCount = n !== undefined && applied.sort !== 'nearest';
  const noMatches = n === 0 && !count.isPlaceholderData;
  const showLabel = noMatches
    ? 'No matches'
    : showCount
      ? `Show ${n} ${n === 1 ? 'restaurant' : 'restaurants'}`
      : 'Show restaurants';

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      {Platform.OS === 'ios' && (
        // Swiping down also closes it, but nothing on screen said so.
        <Stack.Screen
          options={{
            headerLeft: () => (
              <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
                <AppText style={[styles.cancel, { color: colors.accentText }]}>Cancel</AppText>
              </Pressable>
            ),
          }}
        />
      )}
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <Section title="City">
          <View style={styles.chips}>
            <Chip label="Any city" selected={draft.city === null} onPress={() => set('city', null)} />
            {(cities.data ?? []).map((c) =>
              c.city ? (
                <Chip
                  key={c.city}
                  label={`${c.city} (${c.restaurant_count ?? 0})`}
                  selected={draft.city === c.city}
                  onPress={() => set('city', c.city)}
                />
              ) : null,
            )}
          </View>
        </Section>

        <Section title="Minimum scores">
          <View style={[styles.group, styles.padded, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {SCORES.map(({ key, label }) => {
              const value = draft[key];
              return (
                <View key={key} style={styles.scoreRow}>
                  <View style={styles.scoreHeader}>
                    <AppText variant="label">{label}</AppText>
                    {/* The score as a sticker: band colors are too light for text on the page. */}
                    {value > 0 ? (
                      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                        <RatingBadge value={value} size="sm" />
                      </View>
                    ) : (
                      <AppText variant="label" color="textMuted">
                        Any
                      </AppText>
                    )}
                  </View>
                  <Slider
                    minimumValue={0}
                    maximumValue={9.5}
                    step={0.5}
                    value={value}
                    onValueChange={(v) => set(key, v)}
                    minimumTrackTintColor={value > 0 ? ratingColor(value) : colors.border}
                    maximumTrackTintColor={colors.border}
                    thumbTintColor={value > 0 ? ratingColor(value) : colors.textMuted}
                    accessibilityLabel={`Minimum ${label} score`}
                    accessibilityValue={{ text: value > 0 ? `${formatRating(value)} or more` : 'Any' }}
                  />
                </View>
              );
            })}
          </View>
        </Section>

        <Section title="Number of reviews">
          <SegmentedControl
            options={REVIEW_COUNTS.map((c) => ({ value: c, label: c === '1' ? 'Any' : `${c}+` }))}
            value={(REVIEW_COUNTS.find((c) => Number(c) === draft.minReviews) ?? '1') as (typeof REVIEW_COUNTS)[number]}
            onChange={(c) => set('minReviews', Number(c))}
          />
        </Section>

        <Section title="Reviewed by">
          <SegmentedControl options={REVIEWED_BY} value={draft.reviewedBy} onChange={(v) => set('reviewedBy', v)} />
        </Section>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        <View style={styles.footerButton}>
          <Button label="Reset" variant="secondary" onPress={() => setDraft(resetFilters)} />
        </View>
        <View style={styles.footerMain}>
          <Button label={showLabel} onPress={apply} disabled={noMatches} />
        </View>
      </View>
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

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
        },
      ]}>
      <AppText variant="label" style={{ color: selected ? colors.onAccent : colors.text }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cancel: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 22 },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  section: { gap: spacing.sm },
  group: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  padded: { padding: spacing.md, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  scoreRow: { gap: 2 },
  // Tall enough for the sticker, so the row doesn't jump when "Any" becomes a score.
  scoreHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 22 },
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerButton: { flex: 1 },
  footerMain: { flex: 2 },
});
