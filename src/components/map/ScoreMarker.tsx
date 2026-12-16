import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';
import * as Haptics from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { formatRating, ratingColor } from '@/utils/rating';
import type { LatLng } from '@/utils/geo';

const INK = '#17110F'; // badge text stays dark on every band colour, as on RatingBadge

type Props = {
  point: LatLng;
  /** The average score; null for a place nobody on Gourmand has reviewed yet. */
  score: number | null;
  selected?: boolean;
  /** A name tag under the selected pin. */
  label?: string;
  accessibilityLabel: string;
  onPress: () => void;
};

/**
 * Custom marker views are snapshotted on Android: redraw for a moment whenever `look` changes, then
 * stop, so dozens of pins don't re-render on every map frame. Returns tracksViewChanges.
 */
function useTrackedLook(look: string): boolean {
  const [trackedLook, setTrackedLook] = useState(look);
  const [tracking, setTracking] = useState(true);
  if (look !== trackedLook) {
    setTrackedLook(look);
    setTracking(true);
  }
  useEffect(() => {
    if (!tracking) return;
    const t = setTimeout(() => setTracking(false), 600);
    return () => clearTimeout(t);
  }, [tracking, look]);
  return tracking;
}

/** A map pin that is a little score sticker with a tail, coloured by the rating bands. */
export function ScoreMarker({ point, score, selected = false, label, accessibilityLabel, onPress }: Props) {
  const { colors } = useTheme();
  const tracking = useTrackedLook(`${selected}|${score}|${label}|${colors.surface}`);

  const scored = score != null;
  const fill = scored ? ratingColor(score) : selected ? colors.accent : colors.surface;
  const ink = scored ? INK : selected ? colors.onAccent : colors.textSecondary;
  const ring = selected ? colors.text : scored ? colors.surface : colors.border;
  const big = selected;

  return (
    <Marker
      coordinate={{ latitude: point.lat, longitude: point.lng }}
      anchor={{ x: 0.5, y: label ? 0.62 : 1 }}
      tracksViewChanges={tracking}
      zIndex={selected ? 10 : scored ? Math.round(score * 10) / 10 : 0}
      onPress={(e) => {
        e.stopPropagation();
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      accessibilityLabel={accessibilityLabel}>
      <View style={styles.wrap}>
        <View
          style={[
            styles.badge,
            big && styles.badgeBig,
            {
              backgroundColor: fill,
              borderColor: ring,
              borderWidth: big ? 3 : 2,
            },
          ]}>
          {scored ? (
            <AppText style={[big ? styles.scoreBig : styles.score, { color: ink }]}>{formatRating(score)}</AppText>
          ) : (
            <Ionicons name="restaurant" size={big ? 15 : 12} color={ink} />
          )}
        </View>
        <View
          style={[
            styles.tail,
            {
              backgroundColor: fill,
              borderColor: ring,
              borderRightWidth: big ? 3 : 2,
              borderBottomWidth: big ? 3 : 2,
            },
          ]}
        />
        {label && (
          <View style={[styles.tag, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText numberOfLines={1} style={[styles.tagText, { color: colors.text }]}>
              {label}
            </AppText>
          </View>
        )}
      </View>
    </Marker>
  );
}

type GroupProps = {
  point: LatLng;
  /** How many places the bubble stands for. */
  count: number;
  /** The best score among them; null when none is reviewed. */
  best: number | null;
  accessibilityLabel: string;
  onPress: () => void;
};

/**
 * Several pins too close to tell apart at this zoom: a sticker with a second one peeking out behind
 * it, so it reads as a stack. It shows how many places it holds and, when any is reviewed, the best
 * score in its band colour, so a good place never hides inside a plain bubble.
 */
export function GroupMarker({ point, count, best, accessibilityLabel, onPress }: GroupProps) {
  const { colors } = useTheme();
  const tracking = useTrackedLook(`${count}|${best}|${colors.surface}`);
  return (
    <Marker
      coordinate={{ latitude: point.lat, longitude: point.lng }}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracking}
      zIndex={best != null ? 20 + best : 15}
      onPress={(e) => {
        e.stopPropagation();
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      accessibilityLabel={accessibilityLabel}>
      <View style={styles.groupWrap}>
        <View
          style={[styles.groupBack, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
        />
        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.text }]}>
          {best != null ? (
            <View style={[styles.groupScore, { backgroundColor: ratingColor(best) }]}>
              <AppText style={[styles.score, { color: INK }]}>{formatRating(best)}</AppText>
            </View>
          ) : (
            <Ionicons name="restaurant" size={12} color={colors.textSecondary} style={styles.groupIcon} />
          )}
          <AppText style={[styles.groupCount, { color: colors.text }]}>{count}</AppText>
        </View>
        <View
          style={[
            styles.tail,
            styles.groupTail,
            { backgroundColor: colors.surface, borderColor: colors.text, borderRightWidth: 2, borderBottomWidth: 2 },
          ]}
        />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingBottom: 1 },
  badge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeBig: {
    minWidth: 34,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 11,
  },
  score: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 15 },
  scoreBig: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 19 },
  tail: {
    width: 9,
    height: 9,
    marginTop: -6,
    transform: [{ rotate: '45deg' }],
  },
  tag: {
    marginTop: 3,
    maxWidth: 160,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
  },
  tagText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15 },
  // Room above and to the right for the sticker peeking out behind.
  // Even side padding keeps the tail on the pin's spot; the back sticker peeks out top right.
  groupWrap: { alignItems: 'center', paddingTop: 4, paddingHorizontal: 4, paddingBottom: 1 },
  groupBack: {
    position: 'absolute',
    top: 0,
    left: 8,
    right: 0,
    height: 28,
    borderRadius: 10,
    borderWidth: 2,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 28,
    borderRadius: 10,
    borderWidth: 2,
    overflow: 'hidden',
  },
  groupScore: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 5 },
  groupIcon: { marginLeft: 7 },
  groupCount: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 17, paddingLeft: 5, paddingRight: 8 },
  groupTail: { marginTop: -6 },
});
