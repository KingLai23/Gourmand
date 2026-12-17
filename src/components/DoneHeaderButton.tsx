import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';

/**
 * "Done" at the top right of a modal, for screens where each tap already takes effect (Find people,
 * Add to watchlist), so there's nothing to cancel.
 *
 * On iOS it is a native bar button: iOS 26 wraps header buttons in a Liquid Glass capsule, and only
 * a native item gets the capsule's own padding (a custom view's text sat flush against its edges).
 * Elsewhere it's the accent text, padded out to a 44 pt touch area.
 */
export function DoneHeaderButton() {
  const { colors } = useTheme();
  return (
    <Stack.Screen
      options={{
        unstable_headerRightItems: () => [
          {
            type: 'button',
            label: 'Done',
            labelStyle: { fontFamily: fonts.semibold, fontSize: 17 },
            tintColor: colors.accentText,
            onPress: () => router.back(),
          },
        ],
        headerRight: () => (
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" style={styles.button}>
            <AppText style={[styles.label, { color: colors.accentText }]}>Done</AppText>
          </Pressable>
        ),
      }}
    />
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  label: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22 },
});
