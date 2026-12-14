import { Pressable, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { readableTextOn } from '@/utils/color';

type Props = {
  hex: string;
  name: string;
  selected: boolean;
  onPress: () => void;
  size?: number;
};

export function ColorSwatch({ hex, name, selected, onPress, size = 48 }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.swatch,
        {
          width: size,
          height: size,
          backgroundColor: hex,
          borderColor: selected ? colors.text : 'transparent',
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      {selected && <Ionicons name="checkmark" size={size * 0.5} color={readableTextOn(hex)} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  swatch: {
    borderRadius: radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
