import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RatingBadge } from '@/components/RatingBadge';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { mixColors } from '@/utils/color';

/**
 * A few pieces of the app drawn in the current accent: a button, a chosen filter, a place tag,
 * next to a score that keeps its own color. Look only; nothing here can be tapped.
 */
export function AccentPreview() {
  const { colors } = useTheme();
  const tint = mixColors(colors.accent, colors.surface, 0.84);
  return (
    <View
      accessible
      accessibilityLabel="Live preview of the accent color on a button, a filter and a place tag"
      pointerEvents="none"
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="overline" color="textMuted">
        Live preview
      </AppText>
      <View style={styles.row}>
        <Button label="New" icon="add" compact onPress={() => {}} />
        <View style={[styles.pill, { backgroundColor: tint }]}>
          <AppText style={[styles.pillText, { color: colors.accentText }]}>Highest</AppText>
        </View>
        <View style={[styles.pill, styles.outlined, { borderColor: colors.border }]}>
          <Ionicons name="location" size={14} color={colors.accentText} />
          <AppText style={[styles.pillText, { color: colors.text }]}>Toronto</AppText>
        </View>
      </View>
      <RatingBadge value={7.9} size="md" style={styles.badge} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.xl, borderWidth: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  outlined: { borderWidth: 1 },
  pillText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
  badge: { alignSelf: 'flex-end', marginTop: -spacing.sm },
});
