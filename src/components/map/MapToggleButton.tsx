import { Pressable, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

type Props = { showingMap: boolean; onToggle: () => void };

/**
 * The pill beside a search bar that swaps between the list and the map. It names where it goes
 * ("Map" on the list, "List" on the map), so it reads the same on Android and iOS.
 */
export function MapToggleButton({ showingMap, onToggle }: Props) {
  const { colors } = useTheme();
  const label = showingMap ? 'List' : 'Map';
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={showingMap ? 'Show the list' : 'Show the map'}
      hitSlop={{ top: 2, bottom: 2 }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border },
      ]}>
      <Ionicons name={showingMap ? 'list' : 'map-outline'} size={17} color={colors.accentText} />
      <AppText style={[styles.label, { color: colors.text }]}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: 80, // "Map" and "List" take the same room, so the search bar doesn't shift
    height: 42, // the search bar's height, so the row lines up
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
});
