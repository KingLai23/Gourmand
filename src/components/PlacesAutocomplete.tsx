import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { usePlaceSearch, useSelectPlace } from '@/api/places';
import { AppText } from '@/components/AppText';
import { SearchBar } from '@/components/SearchBar';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import type { Restaurant } from '@/types/models';
import { uuidv4 } from '@/utils/uuid';

type Props = {
  selected: Restaurant | null;
  onSelect: (restaurant: Restaurant | null) => void;
  /** The restaurant can't be changed (editing a review, or reviewing from a restaurant page). */
  locked?: boolean;
  initialQuery?: string;
  error?: string;
};

/** Search Google Places for a restaurant; picking one saves it and returns the restaurants row. */
export function PlacesAutocomplete({ selected, onSelect, locked, initialQuery = '', error }: Props) {
  const { colors } = useTheme();
  const [query, setQuery] = useState(initialQuery);
  // One Google billing session per search: autocomplete requests, then a single details request.
  const [sessionToken, setSessionToken] = useState(uuidv4);
  const debounced = useDebouncedValue(query, 300);
  const search = usePlaceSearch(debounced, sessionToken);
  const select = useSelectPlace();

  if (selected) {
    return (
      <View style={[styles.selected, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="restaurant" size={22} color={colors.accentText} />
        <View style={styles.flex}>
          <AppText variant="label" numberOfLines={1}>
            {selected.name}
          </AppText>
          {selected.address && (
            <AppText variant="caption" color="textSecondary" numberOfLines={2}>
              {selected.address}
            </AppText>
          )}
        </View>
        {!locked && (
          <Pressable
            onPress={() => {
              onSelect(null);
              setQuery('');
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Choose a different restaurant">
            <AppText variant="label" style={{ color: colors.accentText }}>
              Change
            </AppText>
          </Pressable>
        )}
      </View>
    );
  }

  const typedEnough = debounced.trim().length >= 2;
  const results = search.data ?? [];
  const message = select.error?.message ?? search.error?.message ?? error;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search for a restaurant" />
      </View>

      {(search.isFetching || select.isPending) && <ActivityIndicator color={colors.accentText} />}

      {message && (
        <AppText variant="caption" color="danger" accessibilityRole="alert">
          {message}
        </AppText>
      )}

      {typedEnough && !search.isFetching && !search.isError && results.length === 0 && (
        <AppText variant="caption" color="textMuted">
          No places found. Try the name and the neighbourhood or city.
        </AppText>
      )}

      {results.length > 0 && (
        <View style={[styles.results, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {results.map((r, i) => (
            <Pressable
              key={r.placeId}
              disabled={select.isPending}
              onPress={() =>
                select.mutate(
                  { placeId: r.placeId, sessionToken },
                  {
                    onSuccess: (restaurant) => {
                      setSessionToken(uuidv4()); // the details call ends the session
                      onSelect(restaurant);
                    },
                  },
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`${r.name}${r.secondary ? `, ${r.secondary}` : ''}`}
              style={({ pressed }) => [
                styles.result,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                pressed && { backgroundColor: colors.surfaceRaised },
              ]}>
              <Ionicons name="location-outline" size={18} color={colors.textMuted} />
              <View style={styles.flex}>
                <AppText variant="label" numberOfLines={1}>
                  {r.name}
                </AppText>
                {r.secondary && (
                  <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                    {r.secondary}
                  </AppText>
                )}
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {/* Google requires attribution when showing Places results without a Google map. */}
      {results.length > 0 && (
        <AppText variant="caption" color="textMuted" style={styles.attribution}>
          Powered by Google
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  row: { flexDirection: 'row' },
  flex: { flex: 1 },
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  results: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  attribution: { textAlign: 'right' },
});
