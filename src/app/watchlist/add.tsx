import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { WATCHLIST_LIMIT, useAddToWatchlist, useRemoveFromWatchlist, useWatchlist } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { PlacesAutocomplete } from '@/components/PlacesAutocomplete';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import type { Restaurant } from '@/types/models';

type AddedPlace = { id: string; name: string };

/**
 * Modal: add places to your watchlist, with the same search and map as picking a restaurant for a
 * review. Stays open after each add, so you can add a few: everything added this time is listed
 * at the top, each with an ✕ to take it off again. Places already on the list wear an "On your
 * list" pill, and tapping one takes it off.
 */
export default function AddToWatchlistScreen() {
  const { colors } = useTheme();
  const watchlist = useWatchlist();
  const add = useAddToWatchlist();
  const remove = useRemoveFromWatchlist();
  // Added during this visit, newest first.
  const [added, setAdded] = useState<AddedPlace[]>([]);

  const count = watchlist.data?.length ?? 0;
  const full = count >= WATCHLIST_LIMIT;
  // Watched restaurants by Google place id, which is what the search and map know them by.
  const byPlaceId = useMemo(
    () =>
      new Map(
        (watchlist.data ?? []).flatMap((w) =>
          w.restaurant.google_place_id ? [[w.restaurant.google_place_id, w.restaurant.id] as const] : [],
        ),
      ),
    [watchlist.data],
  );
  const onList = useMemo(() => new Set(byPlaceId.keys()), [byPlaceId]);
  const busy = add.isPending || remove.isPending;

  const addPlace = (restaurant: Restaurant | null) => {
    if (!restaurant) return;
    add.mutate(restaurant.id, {
      onSuccess: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setAdded((list) => [{ id: restaurant.id, name: restaurant.name }, ...list.filter((a) => a.id !== restaurant.id)]);
      },
    });
  };

  const removePlace = (restaurantId: string) =>
    remove.mutate(restaurantId, {
      onSuccess: () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        setAdded((list) => list.filter((a) => a.id !== restaurantId));
      },
    });

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <View style={styles.intro}>
          <AppText color="textSecondary" style={styles.flex}>
            Places you want to try. When someone reviews one, it shows on Home.
          </AppText>
          {/* Dark pill like See all: how full the list is. */}
          <View
            style={[styles.count, { backgroundColor: colors.text }]}
            accessible
            accessibilityLabel={`${count} of ${WATCHLIST_LIMIT} places on your watchlist`}>
            {watchlist.isLoading ? (
              <ActivityIndicator size="small" color={colors.background} />
            ) : (
              <AppText style={[styles.countText, { color: colors.background }]}>
                {count} of {WATCHLIST_LIMIT}
              </AppText>
            )}
          </View>
        </View>

        {full && (
          <View
            accessibilityRole="alert"
            style={[styles.notice, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="bookmark" size={18} color={colors.accentText} style={styles.noticeIcon} />
            <View style={styles.flex}>
              <AppText variant="label">Your watchlist is full</AppText>
              <AppText variant="caption" color="textSecondary">
                Remove a place to make room for another.
              </AppText>
            </View>
            {/* To You, where the list is (wherever this screen was opened from). */}
            <Pressable
              onPress={() => router.dismissTo({ pathname: '/profile', params: { focus: 'watchlist' } })}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Manage your watchlist">
              <AppText variant="label" style={{ color: colors.accentText }}>
                Manage
              </AppText>
            </Pressable>
          </View>
        )}

        {added.length > 0 && (
          <View style={[styles.added, { backgroundColor: colors.surface, borderColor: colors.accentText }]}>
            <AppText variant="overline" color="textSecondary" style={styles.addedTitle}>
              Added
            </AppText>
            {added.map((place, i) => {
              const removing = remove.isPending && remove.variables === place.id;
              return (
                <View
                  key={place.id}
                  style={[
                    styles.addedRow,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                  ]}>
                  <Ionicons name="checkmark-circle" size={18} color={colors.accentText} />
                  <AppText variant="label" style={styles.flex} numberOfLines={1}>
                    {place.name}
                  </AppText>
                  <Pressable
                    onPress={() => removePlace(place.id)}
                    disabled={busy}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${place.name} from your watchlist`}
                    style={({ pressed }) => [
                      styles.removeButton,
                      { backgroundColor: pressed ? colors.border : colors.surfaceRaised },
                    ]}>
                    {removing ? (
                      <ActivityIndicator size="small" color={colors.textSecondary} />
                    ) : (
                      <Ionicons name="close" size={16} color={colors.text} />
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        <PlacesAutocomplete
          selected={null}
          onSelect={addPlace}
          actionLabel="Add"
          listTitle="Nearby · tap to add"
          marked={onList}
          markedLabel="On your list"
          markedHint="Removes it from your watchlist"
          onMarkedPress={(placeId) => {
            const restaurantId = byPlaceId.get(placeId);
            if (restaurantId) removePlace(restaurantId);
          }}
          markedBusy={busy}
          pickingDisabled={full || busy || watchlist.isLoading}
          error={add.error?.message ?? remove.error?.message}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  intro: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  count: {
    minWidth: 64,
    height: 28,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  noticeIcon: { alignSelf: 'flex-start', marginTop: 1 },
  added: {
    paddingHorizontal: spacing.md + 2,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  addedTitle: { marginBottom: spacing.xs },
  addedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  removeButton: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
