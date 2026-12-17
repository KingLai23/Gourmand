import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { WATCHLIST_LIMIT, useAddToWatchlist, useRemoveFromWatchlist, useWatchlist } from '@/api/watchlist';
import { AppText } from '@/components/AppText';
import { PlacesAutocomplete } from '@/components/PlacesAutocomplete';
import { useDialog } from '@/hooks/useDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import type { Restaurant } from '@/types/models';

type AddedPlace = { id: string; name: string; city: string | null };

/**
 * Modal: add places to your watchlist, with the same search and map as picking a restaurant for a
 * review. Stays open after each add, so you can add a few: everything added this time is listed
 * at the top, each with an ✕ to take it off again. Places already on the list wear an "On your
 * list" pill, and tapping one takes it off. Done (top right) closes it.
 */
export default function AddToWatchlistScreen() {
  const { colors } = useTheme();
  const watchlist = useWatchlist();
  const add = useAddToWatchlist();
  const remove = useRemoveFromWatchlist();
  const [dialog, showDialog] = useDialog();
  // Added during this visit, newest first.
  const [added, setAdded] = useState<AddedPlace[]>([]);
  // The Google place being added or removed, so its row shows the wait.
  const [busyPlaceId, setBusyPlaceId] = useState<string | null>(null);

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
  const placeIdOf = (restaurantId: string) =>
    watchlist.data?.find((w) => w.restaurant.id === restaurantId)?.restaurant.google_place_id ?? null;
  const nameOf = (restaurantId: string) =>
    watchlist.data?.find((w) => w.restaurant.id === restaurantId)?.restaurant.name ??
    added.find((a) => a.id === restaurantId)?.name ??
    'this place';
  const busy = add.isPending || remove.isPending;

  const addPlace = (restaurant: Restaurant | null) => {
    if (!restaurant) return;
    setBusyPlaceId(restaurant.google_place_id);
    add.mutate(restaurant.id, {
      onSuccess: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const place = { id: restaurant.id, name: restaurant.name, city: restaurant.city };
        setAdded((list) => [place, ...list.filter((a) => a.id !== restaurant.id)]);
      },
      onError: (e) => showDialog({ title: `Couldn’t add ${restaurant.name}`, message: e.message }),
      onSettled: () => setBusyPlaceId(null),
    });
  };

  const removePlace = (restaurantId: string) => {
    const name = nameOf(restaurantId);
    setBusyPlaceId(placeIdOf(restaurantId));
    remove.mutate(restaurantId, {
      onSuccess: () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        setAdded((list) => list.filter((a) => a.id !== restaurantId));
      },
      onError: (e) => showDialog({ title: `Couldn’t remove ${name}`, message: e.message }),
      onSettled: () => setBusyPlaceId(null),
    });
  };

  return (
    <SafeAreaView edges={['bottom']} style={[styles.flex, { backgroundColor: colors.background }]}>
      {/* You can add several places, so the way out is Done, not a swipe nobody sees. */}
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
              <AppText style={[styles.done, { color: colors.accentText }]}>Done</AppText>
            </Pressable>
          ),
        }}
      />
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
            accessibilityLabel={
              watchlist.isLoading
                ? 'Loading your watchlist'
                : `${count} of ${WATCHLIST_LIMIT} places on your watchlist`
            }>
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
                  <View style={styles.flex}>
                    <AppText variant="label" numberOfLines={1}>
                      {place.name}
                    </AppText>
                    {place.city && (
                      <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                        {place.city}
                      </AppText>
                    )}
                  </View>
                  <Pressable
                    onPress={() => removePlace(place.id)}
                    disabled={busy}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${place.name}${place.city ? `, ${place.city},` : ''} from your watchlist`}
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
          unavailableLabel={full ? 'List full' : undefined}
          busyPlaceId={busyPlaceId}
        />
      </ScrollView>
      {dialog}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  done: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22 },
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
