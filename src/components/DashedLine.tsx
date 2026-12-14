import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

type Props = { vertical?: boolean; style?: StyleProp<ViewStyle> };

const DASHES = Array.from({ length: 60 }, (_, i) => i);

/**
 * A dashed rule, like a tear line on a ticket. Drawn from short segments because dashed borders
 * on a single side don't render reliably on both platforms. Stretches to fill its container.
 */
export function DashedLine({ vertical, style }: Props) {
  const { colors } = useTheme();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[vertical ? styles.vertical : styles.horizontal, style]}>
      {/* Absolutely placed, so the dashes never make the line longer than its container. */}
      <View style={vertical ? styles.vRun : styles.hRun}>
        {DASHES.map((i) => (
          <View
            key={i}
            style={[vertical ? styles.vDash : styles.hDash, { backgroundColor: colors.border }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  horizontal: { height: 1, overflow: 'hidden', alignSelf: 'stretch' },
  vertical: { width: 1, overflow: 'hidden', alignSelf: 'stretch' },
  hRun: { position: 'absolute', top: 0, left: 0, flexDirection: 'row', gap: 4 },
  vRun: { position: 'absolute', top: 0, left: 0, gap: 4 },
  hDash: { width: 5, height: 1 },
  vDash: { width: 1, height: 5 },
});
