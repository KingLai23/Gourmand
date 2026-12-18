import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';

/**
 * "Done" at the top right of a modal, for screens where each tap already takes effect (Find people,
 * Add to watchlist), so there's nothing to cancel.
 */
export function DoneHeaderButton() {
  return <ModalHeaderButton label="Done" side="right" />;
}

/**
 * A text button in a modal's header that closes it: Done on the right, Cancel on the left (Filters).
 *
 * On iOS it is a native bar button: iOS 26 wraps header buttons in a Liquid Glass capsule, and only
 * a native item gets the capsule's own padding (a custom view's text sat flush against its edges;
 * user reports 2026-12-17 for Done, 2026-12-18 for Cancel). Elsewhere it's the accent text, padded
 * out to a 44 pt touch area. Done is semibold, as the way out; Cancel is medium.
 */
export function ModalHeaderButton({ label, side }: { label: string; side: 'left' | 'right' }) {
  const { colors } = useTheme();
  const fontFamily = side === 'right' ? fonts.semibold : fonts.medium;
  const items = () => [
    {
      type: 'button' as const,
      label,
      labelStyle: { fontFamily, fontSize: 17 },
      tintColor: colors.accentText,
      onPress: () => router.back(),
    },
  ];
  const custom = () => (
    <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" style={styles.button}>
      <AppText style={[styles.label, { fontFamily, color: colors.accentText }]}>{label}</AppText>
    </Pressable>
  );
  return (
    <Stack.Screen
      options={
        side === 'right'
          ? { unstable_headerRightItems: items, headerRight: custom }
          : { unstable_headerLeftItems: items, headerLeft: custom }
      }
    />
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  label: { fontSize: 17, lineHeight: 22 },
});
