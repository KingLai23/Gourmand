import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';
import { deepen, readableTextOn } from '@/utils/color';

type Props = {
  hex: string;
  name: string;
  selected: boolean;
  onPress: () => void;
  /** Width of the whole cell (circle and name). */
  width: number;
};

/** A round color with its name underneath. The chosen one gets a ring and a check. */
export function ColorSwatch({ hex, name, selected, onPress, width }: Props) {
  const { colors } = useTheme();
  const size = Math.min(48, width - 6);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.cell, { width, opacity: pressed ? 0.75 : 1 }]}>
      <View
        style={[
          styles.ring,
          { width: size + 6, height: size + 6, borderColor: selected ? colors.text : 'transparent' },
        ]}>
        <View
          style={[
            styles.swatch,
            {
              width: size,
              height: size,
              backgroundColor: hex,
              borderBottomColor: deepen(hex, 0.2),
            },
          ]}>
          {selected && <Ionicons name="checkmark" size={size * 0.45} color={readableTextOn(hex)} />}
        </View>
      </View>
      <AppText
        numberOfLines={1}
        style={[styles.name, { color: selected ? colors.text : colors.textSecondary }]}>
        {name}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { alignItems: 'center', gap: 4 },
  ring: { borderRadius: radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  swatch: {
    borderRadius: radius.pill,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
});
