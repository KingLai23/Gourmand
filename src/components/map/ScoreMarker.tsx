import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';
import * as Haptics from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { deepen, mixColors } from '@/utils/color';
import { formatRating, ratingColor } from '@/utils/rating';
import type { LatLng } from '@/utils/geo';

const INK = '#17110F'; // badge text stays dark on every band colour, as on RatingBadge

/**
 * Room around a watched pin for its ribbon, which pokes out of the sticker's top-right corner.
 * Markers are drawn as snapshots that cut off anything outside their box, so the box grows instead;
 * the sides grow evenly to keep the tail on the place's spot.
 */
const RIBBON_ROOM = 8;
const RIBBON_SIZE = 17;

/**
 * The watchlist's bookmark on a pin's top-right corner: a solid accent disc with the bookmark in
 * `onAccent`, ringed in a darker accent that is thicker underneath, the sticker edge buttons and
 * badges sit on. On the dark map a darker ring vanishes, so there it is a lighter accent instead.
 * It sits beside the score, never changing its band colour.
 */
function Ribbon() {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={[
        styles.ribbon,
        {
          backgroundColor: colors.accent,
          borderColor: scheme === 'dark' ? mixColors(colors.accent, '#FFFFFF', 0.35) : deepen(colors.accent, 0.3),
        },
      ]}
      pointerEvents="none">
      <Ionicons name="bookmark" size={9} color={colors.onAccent} />
    </View>
  );
}

type Props = {
  point: LatLng;
  /** The average score; null for a place nobody on Gourmand has reviewed yet. */
  score: number | null;
  selected?: boolean;
  /** A name tag under the selected pin. */
  label?: string;
  /** On the user's watchlist: a bookmark ribbon in the corner. */
  watched?: boolean;
  /** Covered by a selected pin: drawn as a small dot in place, still tappable. */
  dot?: boolean;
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
export function ScoreMarker({
  point,
  score,
  selected = false,
  label,
  watched = false,
  dot = false,
  accessibilityLabel,
  onPress,
}: Props) {
  const { colors } = useTheme();
  const tracking = useTrackedLook(
    `${selected}|${score}|${label}|${watched}|${dot}|${colors.surface}|${colors.accent}|${colors.accentText}`,
  );
  const press = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    Haptics.selectionAsync().catch(() => {});
    onPress();
  };

  if (dot) {
    // Under the selected sticker: the place keeps its spot and band colour, as a dot, until the map
    // zooms in enough to show it in full. The transparent box keeps a fair touch target.
    return (
      <Marker
        coordinate={{ latitude: point.lat, longitude: point.lng }}
        anchor={{ x: 0.5, y: 0.5 }}
        tracksViewChanges={tracking}
        zIndex={score != null ? score / 10 : 0}
        onPress={press}
        accessibilityLabel={accessibilityLabel}>
        <View style={styles.dotBox}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor: score != null ? ratingColor(score) : colors.surface,
                borderColor: watched ? colors.accentText : score != null ? colors.surface : colors.textMuted,
              },
            ]}
          />
        </View>
      </Marker>
    );
  }

  const scored = score != null;
  const fill = scored ? ratingColor(score) : selected ? colors.accent : colors.surface;
  const ink = scored ? INK : selected ? colors.onAccent : colors.textSecondary;
  // A watched place nobody has reviewed has no band colour to stand out with: its outline takes the
  // accent, so the sticker and its badge read as one mark, on the dark map too.
  const ring = selected ? colors.text : scored ? colors.surface : watched ? colors.accentText : colors.border;
  const big = selected;

  return (
    <Marker
      coordinate={{ latitude: point.lat, longitude: point.lng }}
      anchor={{ x: 0.5, y: label ? (watched ? 0.67 : 0.62) : 1 }}
      tracksViewChanges={tracking}
      // Selected on top, then watched places, then by score, so a neighbour can't cover either.
      zIndex={selected ? 40 : (watched ? 11 : 0) + (scored ? Math.round(score * 10) / 10 : 0)}
      onPress={press}
      accessibilityLabel={accessibilityLabel}>
      <View style={styles.wrap}>
        {/* The sticker and its tail, with the ribbon on the sticker's corner whatever the name tag's width. */}
        <View style={[styles.sticker, watched && styles.roomForRibbon]}>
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
          {watched && <Ribbon />}
        </View>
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
  /** Holds a place on the user's watchlist: the same ribbon as a watched pin. */
  watched?: boolean;
  accessibilityLabel: string;
  onPress: () => void;
};

/**
 * Several pins too close to tell apart at this zoom: a sticker with a second one peeking out behind
 * it, so it reads as a stack. It shows how many places it holds and, when any is reviewed, the best
 * score in its band colour, so a good place never hides inside a plain bubble.
 */
export function GroupMarker({ point, count, best, watched = false, accessibilityLabel, onPress }: GroupProps) {
  const { colors } = useTheme();
  const tracking = useTrackedLook(`${count}|${best}|${watched}|${colors.surface}|${colors.accent}`);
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
      <View style={[styles.groupWrap, watched && styles.roomForRibbon]}>
        <View
          style={[
            styles.groupBack,
            watched && styles.groupBackWatched,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.border,
            },
          ]}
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
            {
              backgroundColor: colors.surface,
              borderColor: colors.text,
              borderRightWidth: 2,
              borderBottomWidth: 2,
            },
          ]}
        />
        {watched && <Ribbon />}
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingBottom: 1 },
  dotBox: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  sticker: { alignItems: 'center' },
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
  groupWrap: {
    alignItems: 'center',
    paddingTop: 4,
    paddingHorizontal: 4,
    paddingBottom: 1,
  },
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
  groupScore: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  groupIcon: { marginLeft: 7 },
  groupCount: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 17,
    paddingLeft: 5,
    paddingRight: 8,
  },
  groupTail: { marginTop: -6 },
  roomForRibbon: { paddingTop: RIBBON_ROOM, paddingHorizontal: RIBBON_ROOM },
  // The back sticker keeps its place relative to the front one when the box grows.
  groupBackWatched: {
    top: RIBBON_ROOM - 4,
    left: RIBBON_ROOM + 4,
    right: RIBBON_ROOM - 4,
  },
  // Centred on the front sticker's top-right corner, half above it.
  ribbon: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: RIBBON_SIZE,
    height: RIBBON_SIZE,
    borderRadius: RIBBON_SIZE / 2,
    borderWidth: 1.5,
    borderBottomWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
