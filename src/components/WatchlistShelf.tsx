import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useRelationship } from '@/api/follows';
import {
  WATCHLIST_LIMIT,
  useRemoveFromWatchlist,
  useUserWatchlist,
  useWatchlist,
  type WatchedPlace,
} from '@/api/watchlist';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChristmasFriend, SNOW_ROOM, SnowCaps } from '@/components/Christmas';
import { PhotoCover } from '@/components/PhotoCover';
import { RatingBadge } from '@/components/RatingBadge';
import { WatchlistSkeleton } from '@/components/Skeleton';
import { useDialog } from '@/hooks/useDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { isMutual } from '@/utils/follows';
import { formatRating } from '@/utils/rating';

const TILE_WIDTH = 128;

const openAdd = () => router.push('/watchlist/add');

/**
 * The You tab's watchlist: up to 10 places you want to try, as a row of small cards that scrolls
 * sideways. Tap one to open it; hold one to remove it. Their reviews show on Home.
 */
export function WatchlistShelf() {
  const { colors } = useTheme();
  const watchlist = useWatchlist();
  const remove = useRemoveFromWatchlist();
  const [dialog, showDialog] = useDialog();
  // Kept after the sheet closes, so its title doesn't vanish while it fades out.
  const [holding, setHolding] = useState<WatchedPlace | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const places = watchlist.data ?? [];

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.title}>
          <AppText variant="heading" accessibilityRole="header">
            Watchlist
          </AppText>
          {watchlist.data && (
            <AppText variant="caption" color="textMuted">
              {places.length} of {WATCHLIST_LIMIT}
            </AppText>
          )}
        </View>
        {places.length > 0 && (
          <Pressable
            onPress={openAdd}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Add to your watchlist">
            <AppText variant="label" style={{ color: colors.accentText }}>
              Add
            </AppText>
          </Pressable>
        )}
      </View>

      {watchlist.isLoading ? (
        <WatchlistSkeleton />
      ) : watchlist.error ? (
        <View style={[styles.empty, { borderColor: colors.border }]}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceRaised }]}>
            <Ionicons name="cloud-offline-outline" size={17} color={colors.textSecondary} />
          </View>
          <View style={styles.emptyText}>
            <AppText variant="label">Couldn’t load your watchlist</AppText>
            <AppText variant="caption" color="textSecondary">
              Check your connection and try again.
            </AppText>
          </View>
          <Button
            label="Try again"
            variant="secondary"
            compact
            loading={watchlist.isFetching}
            onPress={() => watchlist.refetch()}
          />
        </View>
      ) : places.length === 0 ? (
        // One compact row: what it's for and the one thing to do, without pushing My reviews down.
        <View style={[styles.empty, { borderColor: colors.border }]}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceRaised }]}>
            <Ionicons name="bookmark" size={17} color={colors.accentText} />
          </View>
          <View style={styles.emptyText}>
            <AppText variant="label">Keep a list of places to try</AppText>
            <AppText variant="caption" color="textSecondary">
              Up to {WATCHLIST_LIMIT}. Their new reviews show on Home.
            </AppText>
          </View>
          <Button label="Add" icon="add" compact onPress={openAdd} />
        </View>
      ) : (
        <>
          <AppText variant="caption" color="textSecondary">
            Places you want to try. Their new reviews show on Home. Hold one to remove it.
          </AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.row}>
            {places.map((p) => (
              <WatchTile key={p.restaurant.id} place={p} onLongPress={() => {
                  setHolding(p);
                  setSheetOpen(true);
                }} />
            ))}
          </ScrollView>
        </>
      )}

      <ActionSheet
        visible={sheetOpen}
        title={holding?.restaurant.name ?? ''}
        options={[
          {
            label: 'Open restaurant',
            icon: 'restaurant-outline',
            onPress: () => holding && router.push(`/restaurant/${holding.restaurant.id}`),
          },
          {
            label: 'Remove from watchlist',
            icon: 'bookmark-outline',
            onPress: () =>
              holding &&
              remove.mutate(holding.restaurant.id, {
                onError: (e) => showDialog({ title: 'Something went wrong', message: e.message }),
              }),
          },
        ]}
        onClose={() => setSheetOpen(false)}
      />
      {dialog}
    </View>
  );
}

/** Why someone's watchlist is hidden from you, when one of you follows the other; null otherwise. */
function lockedReason(rel: ReturnType<typeof useRelationship>, username: string): string | null {
  if (!rel) return null;
  if (rel.outgoing === 'accepted') return `Shows once ${username} follows you back`;
  if (rel.incoming === 'accepted') {
    return rel.outgoing === 'pending'
      ? `Shows once ${username} accepts your request`
      : `Follow ${username} back to see their watchlist`;
  }
  return null;
}

/**
 * The watchlist of someone you follow each other with, on their profile, view only: tap a place to
 * open it. An empty one says so in a compact row. When only one of you follows the other, a locked
 * row says what would show it; for anyone else (and while loading, or on an error) nothing at all.
 */
export function PersonWatchlist({ userId, username }: { userId: string; username: string }) {
  const { colors } = useTheme();
  const rel = useRelationship(userId);
  const mutual = rel ? isMutual(rel) : false;
  const watchlist = useUserWatchlist(userId, mutual);
  const places = watchlist.data ?? [];

  if (!mutual) {
    const reason = lockedReason(rel, username);
    if (!reason) return null;
    // Say why there's no list rather than hide it silently.
    return (
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Watchlist
        </AppText>
        <View style={[styles.empty, { borderColor: colors.border }]}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceRaised }]}>
            <Ionicons name="lock-closed-outline" size={16} color={colors.textSecondary} />
          </View>
          <View style={styles.emptyText}>
            <AppText variant="label">{reason}</AppText>
            <AppText variant="caption" color="textSecondary">
              People who follow each other see each other’s watchlist.
            </AppText>
          </View>
        </View>
      </View>
    );
  }

  if (places.length === 0) {
    if (!watchlist.isSuccess) return null;
    return (
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Watchlist
        </AppText>
        <View style={[styles.empty, { borderColor: colors.border }]}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceRaised }]}>
            <Ionicons name="bookmark-outline" size={17} color={colors.textSecondary} />
          </View>
          <View style={styles.emptyText}>
            <AppText variant="label">{username} hasn’t added any places yet</AppText>
            <AppText variant="caption" color="textSecondary">
              Places they want to try will show here.
            </AppText>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <View style={styles.title}>
        <AppText variant="heading" accessibilityRole="header">
          Watchlist
        </AppText>
        <AppText variant="caption" color="textMuted">
          {places.length} {places.length === 1 ? 'place' : 'places'}
        </AppText>
      </View>
      <AppText variant="caption" color="textSecondary">
        Places {username} wants to try. You see each other’s because you follow each other.
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
        {places.map((p) => (
          <WatchTile key={p.restaurant.id} place={p} />
        ))}
      </ScrollView>
    </View>
  );
}

/** One watched place: tap opens it; on your own list, holding offers to remove it. */
function WatchTile({ place, onLongPress }: { place: WatchedPlace; onLongPress?: () => void }) {
  const { colors } = useTheme();
  const { restaurant, stats } = place;
  const rated = stats?.avg_overall != null;
  const label = [
    restaurant.name,
    rated ? `rated ${formatRating(stats.avg_overall!)}` : 'no reviews yet',
    restaurant.city,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      onPress={() => router.push(`/restaurant/${restaurant.id}`)}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={onLongPress ? 'Hold to remove it from your watchlist' : undefined}
      accessibilityActions={onLongPress ? [{ name: 'longpress', label: 'Remove from watchlist' }] : undefined}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && onLongPress?.()}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <View>
        <PhotoCover
          key={stats?.cover_photo_path ?? 'none'}
          path={stats?.cover_photo_path}
          name={restaurant.name}
          letterSize={28}
          style={styles.cover}
        />
        {rated ? (
          <RatingBadge value={stats.avg_overall!} size="sm" style={styles.badge} />
        ) : (
          <View style={[styles.unrated, { backgroundColor: colors.surface }]}>
            <AppText style={[styles.unratedText, { color: colors.textSecondary }]}>No reviews yet</AppText>
          </View>
        )}
        <SnowCaps id={restaurant.id} size={0.62} right={false} />
        {/* Stands on the cover's top edge, left of the score on its corner. */}
        <ChristmasFriend id={restaurant.id} right={46} />
      </View>
      <View>
        <AppText numberOfLines={1} style={styles.name}>
          {restaurant.name}
        </AppText>
        {restaurant.city ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {restaurant.city}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginTop: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  title: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, flexShrink: 1 },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  emptyIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { flex: 1, gap: 2 },
  // The rows pad their tops for Christmas snow on the covers, and take it back so nothing moves.
  bleed: { marginHorizontal: -spacing.lg, marginTop: -SNOW_ROOM },
  row: { paddingHorizontal: spacing.lg, paddingTop: SNOW_ROOM, gap: spacing.md },
  tile: { width: TILE_WIDTH, gap: 6 },
  pressed: { opacity: 0.85 },
  cover: { width: TILE_WIDTH, height: 96, borderRadius: radius.md, overflow: 'hidden' },
  badge: { position: 'absolute', right: spacing.sm, top: spacing.sm },
  unrated: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  unratedText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15 },
  name: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },
});
