import Ionicons from '@expo/vector-icons/Ionicons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useGoogleRating } from '@/api/places';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { compactCount, googleMapsUrl } from '@/utils/maps';

type Place = { name: string; address: string | null; lat: number | null; lng: number | null; google_place_id: string };

/**
 * Google's attribution text colours, fixed by Google's terms (white, #1F1F1F or #5E5E5E, at least
 * 4.5:1): #5E5E5E is 5.1:1 on the light theme's surfaceRaised, white far more on the dark one's.
 */
const GOOGLE_TEXT = { light: '#5E5E5E', dark: '#FFFFFF' } as const;

const HEIGHT = 26;

/**
 * A two-part badge under the restaurant's address, like a README badge: "Google Maps" on the left
 * in Google's required attribution style, the place's Google rating and count on the right in ours.
 * It always opens the place on Google Maps. With no rating to show (signed out, Google has none, the
 * day's share of the free allowance used, a failed call) the right side is just the open arrow, so
 * the chip reads as a plain link rather than as something missing.
 */
export function GoogleMapsChip({ place, signedIn }: { place: Place; signedIn: boolean }) {
  const { colors, scheme } = useTheme();
  const { data: rating } = useGoogleRating(place.google_place_id, { enabled: signedIn });
  const url = rating?.url ?? googleMapsUrl(place);

  const label = rating
    ? `Google Maps rating ${rating.rating} out of 5, from ${rating.count.toLocaleString()} ratings`
    : 'Open in Google Maps';

  return (
    <Pressable
      onPress={() =>
        Linking.openURL(url).catch(() => {
          /* No browser or maps app available: nothing useful to do. */
        })
      }
      hitSlop={{ top: (44 - HEIGHT) / 2, bottom: (44 - HEIGHT) / 2, left: 4, right: 4 }}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint={rating ? 'Opens Google Maps' : undefined}
      style={({ pressed }) => [styles.chip, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
      <View style={[styles.half, { backgroundColor: colors.surfaceRaised }]}>
        <Text
          // Google's terms: the exact words, never translated or wrapped, Roboto 400 at 12–16.
          numberOfLines={1}
          maxFontSizeMultiplier={16 / 12}
          style={[styles.google, { color: GOOGLE_TEXT[scheme] }]}>
          Google Maps
        </Text>
      </View>
      <View style={[styles.half, styles.ours, { backgroundColor: colors.surface }]}>
        {rating && (
          <>
            <Ionicons name="star" size={11} color={colors.textSecondary} />
            <AppText variant="label" style={styles.score} maxFontSizeMultiplier={1.4}>
              {rating.rating.toFixed(1)}
            </AppText>
            <AppText variant="caption" color="textMuted" maxFontSizeMultiplier={1.4}>
              ({compactCount(rating.count)})
            </AppText>
          </>
        )}
        <Ionicons name="open-outline" size={12} color={colors.textMuted} style={rating ? styles.open : undefined} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    minHeight: HEIGHT,
    borderWidth: 1,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  half: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  ours: { gap: 3 },
  google: { fontFamily: fonts.google, fontSize: 12, lineHeight: 16 },
  score: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17, fontVariant: ['tabular-nums'] },
  open: { marginLeft: 2 },
});
