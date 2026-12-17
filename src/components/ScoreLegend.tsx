import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { DashedLine } from '@/components/DashedLine';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { deepen } from '@/utils/color';
import { RATING_BANDS } from '@/utils/rating';

/** The score bands, top to bottom: the color, the range, its name and what it means. */
export function ScoreLegend() {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {RATING_BANDS.map((band, i) => {
        const next = RATING_BANDS[i - 1];
        const range = band.min === 0 ? `<${RATING_BANDS[i - 1]?.min ?? 10}` : `${band.min}+`;
        const spoken =
          band.min === 0
            ? `Under ${RATING_BANDS[i - 1]?.min ?? 10}`
            : next
              ? `${band.min} to under ${next.min}`
              : `${band.min} and up`;
        return (
          <Fragment key={band.name}>
            {i > 0 && <DashedLine />}
            <View style={styles.row} accessible accessibilityLabel={`${spoken}: ${band.name}. ${band.meaning}.`}>
              <View
                style={[
                  styles.chip,
                  { backgroundColor: band.color, borderBottomColor: deepen(band.color, 0.22) },
                ]}>
                <AppText style={styles.range}>{range}</AppText>
              </View>
              <AppText style={styles.name} numberOfLines={1}>
                {band.name}
              </AppText>
              <AppText variant="caption" color="textMuted" style={styles.meaning}>
                {band.meaning}
              </AppText>
            </View>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, paddingHorizontal: spacing.lg },
  // Meanings may wrap with larger text, so rows grow from 48 with a little room above and below.
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48, paddingVertical: 6 },
  chip: {
    width: 46,
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: 1,
    borderRadius: 9,
    borderBottomWidth: 2,
  },
  range: { color: '#17110F', fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  name: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  meaning: { flex: 1, textAlign: 'right' },
});
