import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { FilterChip } from '@/components/FilterChip';
import { SearchBar } from '@/components/SearchBar';
import { SegmentedControl } from '@/components/SegmentedControl';
import { spacing } from '@/theme/tokens';
import { HIGH_SCORE, isFiltering, type RestaurantReviewFilters } from '@/utils/reviewFilters';

type Props = {
  filters: RestaurantReviewFilters;
  onChange: (patch: Partial<RestaurantReviewFilters>) => void;
  placeholder: string;
  shownCount: number;
  totalCount: number;
  /** How many of the reviews are by people you follow; the Following chip shows only when this is above 0. */
  followingReviewCount?: number;
};

/** Search box, filter chips and sort for a list of reviews. */
export function ReviewFilterControls({
  filters,
  onChange,
  placeholder,
  shownCount,
  totalCount,
  followingReviewCount = 0,
}: Props) {
  return (
    <View style={styles.controls}>
      <SearchBar
        value={filters.query}
        onChangeText={(query) => onChange({ query })}
        placeholder={placeholder}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.bleed}
        contentContainerStyle={styles.chips}>
        {followingReviewCount > 0 && (
          <FilterChip
            label={`Following (${followingReviewCount})`}
            icon="people-outline"
            selected={filters.followingOnly}
            onPress={() => onChange({ followingOnly: !filters.followingOnly })}
          />
        )}
        <FilterChip
          label="With photos"
          icon="image-outline"
          selected={filters.withPhotos}
          onPress={() => onChange({ withPhotos: !filters.withPhotos })}
        />
        <FilterChip
          label={`${HIGH_SCORE}+ only`}
          selected={filters.minOverall != null}
          onPress={() => onChange({ minOverall: filters.minOverall == null ? HIGH_SCORE : null })}
        />
      </ScrollView>
      <SegmentedControl
        options={[
          { value: 'newest', label: 'Newest' },
          { value: 'highest', label: 'Highest' },
          { value: 'lowest', label: 'Lowest' },
        ]}
        value={filters.sort}
        onChange={(sort) => onChange({ sort })}
      />
      {isFiltering(filters) && shownCount > 0 && (
        <AppText variant="caption" color="textMuted">
          {shownCount} of {totalCount} reviews
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { gap: spacing.sm },
  // The chip row scrolls edge to edge, past the screen padding.
  bleed: { marginHorizontal: -spacing.lg },
  chips: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg },
});
