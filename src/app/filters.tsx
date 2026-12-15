import Slider from '@react-native-community/slider';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useRestaurantCount, useReviewedCities } from '@/api/restaurants';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { setRestaurantFilters, useRestaurantFilters } from '@/hooks/useRestaurantFilters';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { formatRating, ratingColor } from '@/utils/rating';
import { SORT_OPTIONS, resetFilters, type RestaurantFilters } from '@/utils/restaurantFilters';

type ScoreKey = 'minOverall' | 'minFood' | 'minService' | 'minAtmosphere';
const SCORES: { key: ScoreKey; label: string }[] = [
  { key: 'minOverall', label: 'Overall' },
  { key: 'minFood', label: 'Food' },
  { key: 'minService', label: 'Service' },
  { key: 'minAtmosphere', label: 'Atmosphere' },
];
const REVIEW_COUNTS = ['1', '2', '3', '5'] as const;

/** Sort & filter sheet for the Restaurants tab. Changes apply when you tap "Show …". */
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
    setRestaurantFilters(draft);
    router.back();
  };

  const n = count.data;
  const showLabel =
    n === undefined ? 'Show restaurants' : `Show ${n} ${n === 1 ? 'restaurant' : 'restaurants'}`;

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <Section title="Sort by">
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {SORT_OPTIONS.map((o, i) => {
              const selected = draft.sort === o.value;
              return (
                <Pressable
                  key={o.value}
                  onPress={() => set('sort', o.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.option,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                    pressed && { backgroundColor: colors.surfaceRaised },
                  ]}>
                  <AppText>{o.label}</AppText>
                  {selected && <Ionicons name="checkmark" size={20} color={colors.accentText} />}
                </Pressable>
              );
            })}
          </View>
        </Section>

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
                    <AppText
                      variant="label"
                      style={{ color: value > 0 ? ratingColor(value) : colors.textMuted }}>
                      {value > 0 ? `${formatRating(value)}+` : 'Any'}
                    </AppText>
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
          <SegmentedControl
            options={[
              { value: 'anyone', label: 'Anyone' },
              { value: 'me', label: 'Me' },
            ]}
            value={draft.reviewedBy}
            onChange={(v) => set('reviewedBy', v)}
          />
        </Section>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        <View style={styles.footerButton}>
          <Button label="Reset" variant="secondary" onPress={() => setDraft(resetFilters)} />
        </View>
        <View style={styles.footerMain}>
          <Button label={showLabel} onPress={apply} />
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
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  section: { gap: spacing.sm },
  group: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  padded: { padding: spacing.md, gap: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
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
  scoreHeader: { flexDirection: 'row', justifyContent: 'space-between' },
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
