import { useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** How tall the fade is, and how far you scroll before it is fully in. */
const FADE_HEIGHT = 20;

/**
 * Tracks how far a list has scrolled, for `ScrollFade`. Pass `onScroll` (with
 * `scrollEventThrottle={16}`) to the ScrollView or FlatList inside it.
 */
export function useScrollFade() {
  const [scrollY] = useState(() => new Animated.Value(0));
  const [onScroll] = useState(() =>
    Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false }),
  );
  return { scrollY, onScroll };
}

/**
 * Wraps a scrolling list so content fades into the page at its top edge instead of being cut off
 * sharply. The fade only shows once the list has scrolled, so nothing is washed out at rest.
 */
export function ScrollFade({ scrollY, children }: { scrollY: Animated.Value; children: ReactNode }) {
  const { colors } = useTheme();
  const opacity = scrollY.interpolate({
    inputRange: [0, FADE_HEIGHT],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  return (
    <View style={styles.fill}>
      {children}
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.fade,
          {
            opacity,
            backgroundImage: `linear-gradient(to bottom, ${colors.background}, ${colors.background}00)`,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fade: { position: 'absolute', top: 0, left: 0, right: 0, height: FADE_HEIGHT },
});
