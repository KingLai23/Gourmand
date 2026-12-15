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

/** A map pin that is a little score sticker with a tail, coloured by the rating bands. */
export function ScoreMarker({ point, score, selected = false, label, accessibilityLabel, onPress }: Props) {
  const { colors } = useTheme();
  // Custom views are snapshotted on Android; redraw for a moment whenever the look changes, then
  // stop so dozens of pins don't re-render on every map frame.
  const look = `${selected}|${score}|${label}|${colors.surface}`;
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
});
