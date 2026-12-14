import { Pressable, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Props = { showingMap: boolean; onToggle: () => void };

/** The round button beside a search bar that swaps between the list and the map. */
export function MapToggleButton({ showingMap, onToggle }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={showingMap ? 'Show the list' : 'Show the map'}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: showingMap ? colors.accent : pressed ? colors.surfaceRaised : colors.surface,
          borderColor: showingMap ? colors.accent : colors.border,
        },
      ]}>
      <Ionicons
        name={showingMap ? 'list' : 'map-outline'}
        size={19}
        color={showingMap ? colors.onAccent : colors.text}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
