import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';

const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 32;
const KNOB = 26;
const INSET = (TRACK_HEIGHT - KNOB) / 2;
const TRAVEL = TRACK_WIDTH - KNOB - INSET * 2;

/**
 * An on/off switch drawn in the app's colors: an accent track when on, the border color when off,
 * and a white knob that slides across (at once with Reduce Motion). It has a fixed size, so it
 * centers in a row like any other view; the native switch didn't (its size differs by platform
 * and iOS version). It is only the picture: put it in a row that is the button, with
 * `accessibilityRole="switch"` and the checked state, so the whole row flips it.
 */
export function Toggle({ value }: { value: boolean }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(value ? TRAVEL : 0);
  useEffect(() => {
    const to = value ? TRAVEL : 0;
    x.value = reduceMotion ? to : withTiming(to, { duration: 180, easing: Easing.out(Easing.cubic) });
  }, [value, reduceMotion, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      style={[styles.track, { backgroundColor: value ? colors.accent : colors.border }]}
      accessible={false}
      importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.knob, knob]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: TRACK_WIDTH, height: TRACK_HEIGHT, borderRadius: TRACK_HEIGHT / 2, padding: INSET },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
