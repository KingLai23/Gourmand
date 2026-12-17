import { Pressable, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

type Props = { showingMap: boolean; onToggle: () => void };

/**
 * The "Map" toggle beside a search bar. It always says Map with the map icon; while the map is
 * showing it is filled with the accent, and tapping it again goes back to the list.
 */
export function MapToggleButton({ showingMap, onToggle }: Props) {
  const { colors } = useTheme();
  const on = showingMap;
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="togglebutton"
      accessibilityLabel="Map"
      accessibilityState={{ checked: on }}
      hitSlop={{ top: 2, bottom: 2 }}
      style={({ pressed }) => [
        styles.button,
        on
          ? { backgroundColor: colors.accent, borderColor: colors.accent, opacity: pressed ? 0.85 : 1 }
          : { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
      ]}>
      <Ionicons name="map-outline" size={17} color={on ? colors.onAccent : colors.accentText} />
      <AppText style={[styles.label, { color: on ? colors.onAccent : colors.text }]}>Map</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44, // the search bar's height, so the row lines up (48 with the hit slop)
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
});
