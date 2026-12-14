import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { fonts, loadingColors } from '@/theme/tokens';

/**
 * Shown while the app starts up (reading saved settings, and later the sign-in session).
 * Always the dark dining-room colors, and doesn't use the theme context, so it works before the theme
 * loads. The root layout loads the fonts before showing it.
 */
export function LoadingScreen() {
  return (
    <View style={styles.container} accessibilityLabel="Loading Gourmand">
      <Text style={styles.title}>Gourmand</Text>
      <ActivityIndicator color={loadingColors.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    backgroundColor: loadingColors.background,
  },
  title: {
    color: loadingColors.text,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 42,
  },
});
