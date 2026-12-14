import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { DEFAULT_ACCENT, fonts, loadingColors } from '@/theme/tokens';

/**
 * Shown while the app starts up (reading saved settings, and later the sign-in session).
 * Always the dark page colors, and doesn't use the theme context, so it works before the theme
 * loads. The root layout loads the fonts before showing it.
 */
export function LoadingScreen() {
  return (
    <View style={styles.container} accessibilityLabel="Loading Gourmand">
      <Text style={styles.title}>
        gourmand<Text style={styles.dot}>.</Text>
      </Text>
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
    fontFamily: fonts.wordmark,
    fontSize: 40,
    lineHeight: 50,
  },
  dot: { color: DEFAULT_ACCENT },
});
