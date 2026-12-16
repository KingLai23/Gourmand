import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTabBlurTarget } from '@/components/TabBlurTargets';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';
import { mixColors } from '@/utils/color';

type IconName = keyof typeof Ionicons.glyphMap;

type TabIcon = { name: IconName; /** Drawn height as a share of the font size, measured from Ionicons.ttf. */ height: number };

/**
 * Icons per tab route: [unselected, selected]. Ionicons draw at very different heights for the
 * same size (people fills 69% of it, restaurant 96%), so each is sized to draw ICON_HEIGHT tall.
 */
const icons: Record<string, [TabIcon, TabIcon]> = {
  index: [
    { name: 'home-outline', height: 0.883 },
    { name: 'home', height: 0.877 },
  ],
  restaurants: [
    { name: 'restaurant-outline', height: 0.943 },
    { name: 'restaurant', height: 0.957 },
  ],
  profile: [
    { name: 'person-circle-outline', height: 0.84 },
    { name: 'person-circle', height: 0.82 },
  ],
  friends: [
    { name: 'people-outline', height: 0.691 },
    { name: 'people', height: 0.688 },
  ],
};
const FALLBACK_ICONS: [TabIcon, TabIcon] = [
  { name: 'ellipse-outline', height: 0.814 },
  { name: 'ellipse', height: 0.82 },
];
// Every tab icon draws this many points tall.
const ICON_HEIGHT = 19;

const BAR_HEIGHT = 58;
const BAR_PADDING = 4;
// The chosen tab's capsule covers its whole tab, icon and name (user decision 2026-12-15), so it
// sits BAR_PADDING in from the tray's edge all the way round, with corners concentric with the
// tray's. Names are 8 pt so "Restaurants" fits inside it.
const CAPSULE_HEIGHT = BAR_HEIGHT - BAR_PADDING * 2;
const LABEL_GAP = 2;
const LABEL_LINE = 10;
// The tray leaves this much page on each side, and is never wider than MAX_BAR_WIDTH.
const SIDE_MARGIN = 40;
const MAX_BAR_WIDTH = 360;
// How strongly the accent tints the chosen tab's capsule over the tray.
const CAPSULE_TINT = { light: 0.16, dark: 0.28 };

// Real Liquid Glass on iOS 26+. Elsewhere a frosted blur: native on iOS; on Android 12+ through
// expo-blur's RenderNode blur of the screen behind; older Android gets a near-solid tray.
const GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
const ANDROID_BLUR = Platform.OS === 'android' && Platform.Version >= 31;

/**
 * The gap under the tray: low, but clear of the system's swipe-home area. On iPhone it may reach
 * 8 pt into the bottom safe area (above the home indicator itself); on Android it stays fully
 * above the gesture strip or the button bar.
 */
function barBottom(insets: EdgeInsets): number {
  if (Platform.OS === 'ios') return Math.max(insets.bottom - 8, spacing.sm);
  return Math.max(insets.bottom + spacing.xs, spacing.sm);
}

/**
 * Space to leave under scrolling content on tab screens, so the last item can scroll clear of
 * the floating tab bar.
 */
export function useTabBarInset(): number {
  const insets = useSafeAreaInsets();
  return BAR_HEIGHT + barBottom(insets) + spacing.lg;
}

/**
 * The tab bar: a frosted rounded tray floating low over the bottom of the page, so content
 * scrolls behind it. Each tab is an icon over its name. The chosen tab sits in a capsule tinted
 * with the accent, covering its icon and name, which slides from tab to tab; the other tabs are
 * dimmed.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const keyboardOpen = useKeyboardOpen();
  const blurTarget = useTabBlurTarget(state.routes[state.index].key);

  const barWidth = Math.min(width - SIDE_MARGIN * 2, MAX_BAR_WIDTH);
  const tabWidth = (barWidth - BAR_PADDING * 2) / state.routes.length;
  const capsuleX = BAR_PADDING + state.index * tabWidth;

  // The capsule slides to the chosen tab; with Reduce Motion on it moves there at once. A cubic
  // ease-out keeps even a one-tab move visible: an exponential curve covers most of a short hop
  // in the first few frames, so it looked like a jump.
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(capsuleX);
  useEffect(() => {
    x.set(reduceMotion ? capsuleX : withTiming(capsuleX, { duration: 300, easing: Easing.out(Easing.cubic) }));
  }, [capsuleX, reduceMotion, x]);
  const capsuleStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  // On Android the window shrinks for the keyboard, which would lift the bar above it.
  if (keyboardOpen) return null;

  const items = state.routes.map((route, index) => {
    const { title } = descriptors[route.key].options;
    const label = typeof title === 'string' ? title : route.name;
    const focused = state.index === index;
    const [idle, active] = icons[route.name] ?? FALLBACK_ICONS;
    const icon = focused ? active : idle;

    // Tapping the current tab too emits tabPress: its screen scrolls back to the top.
    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) {
        Haptics.selectionAsync().catch(() => {});
        navigateToTab(route.key);
      }
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        onPress={onPress}
        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
        style={styles.item}>
        <View style={styles.iconSlot}>
          <Ionicons
            name={icon.name}
            size={Math.round((ICON_HEIGHT / icon.height) * 2) / 2}
            color={focused ? colors.accentText : colors.textMuted}
          />
        </View>
        <AppText
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          // Shrinks a little rather than cut "Restaurants" short on narrow phones or with large text.
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={[styles.label, focused ? { color: colors.text, fontFamily: fonts.semibold } : { color: colors.textMuted }]}>
          {label}
        </AppText>
      </Pressable>
    );
  });

  const capsule = (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.capsule,
        { width: tabWidth, backgroundColor: mixColors(colors.tabBar, colors.accent, CAPSULE_TINT[scheme]) },
        capsuleStyle,
      ]}
    />
  );

  const row = (
    <>
      {capsule}
      {items}
    </>
  );

  return (
    <View pointerEvents="box-none" style={[styles.outer, { paddingBottom: barBottom(insets) }]}>
      {GLASS ? (
        <GlassView
          accessibilityRole="tablist"
          glassEffectStyle="regular"
          colorScheme={scheme}
          style={[styles.bar, { width: barWidth, borderColor: colors.border }]}>
          {row}
        </GlassView>
      ) : (
        // The shadow sits on an outer shell, because the frosted layers inside are clipped to the
        // tray's rounded shape. Android needs the shell filled to cast it (its blur reads the screen
        // itself, so the fill doesn't show); on iOS a fill would be all the blur could see.
        <View
          style={[
            styles.shell,
            styles.shadow,
            { width: barWidth, backgroundColor: Platform.OS === 'android' ? colors.tabBar : 'transparent' },
          ]}>
          <View
            accessibilityRole="tablist"
            style={[styles.bar, styles.clip, { width: barWidth, borderColor: colors.border }]}>
            {Platform.OS === 'ios' || (ANDROID_BLUR && blurTarget) ? (
              <>
                <BlurView
                  intensity={40}
                  tint={scheme === 'dark' ? 'dark' : 'light'}
                  blurMethod="dimezisBlurViewSdk31Plus"
                  blurTarget={blurTarget}
                  style={StyleSheet.absoluteFill}
                />
                {/* The tray's own colour over the blur keeps the paper tone and the names legible. */}
                <View style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.tabBar}B8` }]} />
              </>
            ) : (
              // No blur available: a near-solid tray, so busy photos don't show through the names.
              <View style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.tabBar}F5` }]} />
            )}
            {row}
          </View>
        </View>
      )}
    </View>
  );
}

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  shell: { height: BAR_HEIGHT, borderRadius: BAR_HEIGHT / 2 },
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    padding: BAR_PADDING,
    borderRadius: BAR_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  clip: { overflow: 'hidden' },
  shadow: {
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  capsule: {
    position: 'absolute',
    left: 0,
    top: BAR_PADDING,
    height: CAPSULE_HEIGHT,
    borderRadius: CAPSULE_HEIGHT / 2,
  },
  // The whole tab is the touch target; the capsule is only the marker.
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  iconSlot: { height: 22, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.medium, fontSize: 8, lineHeight: LABEL_LINE, marginTop: LABEL_GAP },
});
