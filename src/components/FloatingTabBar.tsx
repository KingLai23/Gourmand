import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';

type IconName = keyof typeof Ionicons.glyphMap;

/** Icons per tab route: [unselected, selected]. */
const icons: Record<string, [IconName, IconName]> = {
  index: ['home-outline', 'home'],
  restaurants: ['restaurant-outline', 'restaurant'],
  profile: ['person-circle-outline', 'person-circle'],
  friends: ['people-outline', 'people'],
  settings: ['settings-outline', 'settings'],
};

// 56 leaves each tab 48 tall inside the padding: the Android 48 dp touch floor.
const BAR_HEIGHT = 56;
const BAR_PADDING = 4;
// Each tab's width. The bar is only as wide as its tabs, centred, not edge to edge.
const TAB_WIDTH = 60;
// The chosen tab's capsule. Its corners sit concentric with the tray's.
const PILL_WIDTH = 52;
const PILL_HEIGHT = 40;
// Wide enough for the longest tab name at large text sizes; the name centres inside it.
const BUBBLE_SLOT = 200;

// Real Liquid Glass on iOS 26+; elsewhere a see-through tray over the page.
const GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/**
 * Space to leave under scrolling content on tab screens, so the last item can scroll clear of
 * the floating tab bar.
 */
export function useTabBarInset(): number {
  const insets = useSafeAreaInsets();
  return BAR_HEIGHT + Math.max(insets.bottom, spacing.md) + spacing.lg;
}

/**
 * The tab bar: a rounded glass tray floating over the bottom of the page, so content scrolls
 * behind it. Tabs are icons only. VoiceOver and TalkBack read each tab's name, and holding a
 * tab shows its name in a bubble above it. The current tab sits in a filled accent capsule.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const keyboardOpen = useKeyboardOpen();
  // The tab being held, whose name shows above the bar.
  const [peek, setPeek] = useState<number | null>(null);

  // On Android the window shrinks for the keyboard, which would lift the bar above it.
  if (keyboardOpen) return null;

  const bottom = Math.max(insets.bottom, spacing.md);
  // Shrinks to fit on very narrow screens.
  const barWidth = Math.min(
    state.routes.length * TAB_WIDTH + BAR_PADDING * 2,
    width - spacing.md * 2,
  );
  const tabWidth = (barWidth - BAR_PADDING * 2) / state.routes.length;
  const labelOf = (index: number) => {
    const route = state.routes[index];
    const { title } = descriptors[route.key].options;
    return typeof title === 'string' ? title : route.name;
  };

  const items = state.routes.map((route, index) => {
    const label = labelOf(index);
    const focused = state.index === index;
    const [idle, active] = icons[route.name] ?? ['ellipse-outline', 'ellipse'];

    // Tapping the current tab too emits tabPress: its screen scrolls back to the top.
    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) {
        Haptics.selectionAsync().catch(() => {});
        navigateToTab(route.key);
      }
    };

    // Holding only shows the name; letting go doesn't switch tabs.
    const onLongPress = () => {
      emitter.emit({ type: 'tabLongPress', target: route.key });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setPeek(index);
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressOut={() => setPeek(null)}
        style={styles.item}>
        <View style={[styles.pill, focused && { backgroundColor: colors.accent }]}>
          <Ionicons
            name={focused ? active : idle}
            size={23}
            color={focused ? colors.onAccent : colors.text}
          />
        </View>
      </Pressable>
    );
  });

  const trayStyle = [styles.bar, { width: barWidth, borderColor: colors.border }];

  return (
    <View pointerEvents="box-none" style={[styles.outer, { paddingBottom: bottom }]}>
      {peek !== null && (
        <NameBubble
          key={peek}
          label={labelOf(peek)}
          centerX={(width - barWidth) / 2 + BAR_PADDING + tabWidth * (peek + 0.5)}
          bottom={bottom + BAR_HEIGHT + spacing.sm}
        />
      )}
      {GLASS ? (
        <GlassView
          accessibilityRole="tablist"
          glassEffectStyle="regular"
          colorScheme={scheme}
          style={trayStyle}>
          {items}
        </GlassView>
      ) : (
        <View
          accessibilityRole="tablist"
          style={[
            trayStyle,
            styles.shadow,
            // Frosted: the tray color at ~88%, so the page shows faintly through.
            { backgroundColor: `${colors.tabBar}E0` },
          ]}>
          {items}
        </View>
      )}
    </View>
  );
}

/**
 * A held tab's name, in inverted ink above the tab. It follows the system text size, so it also
 * stands in for the labels people with large text would otherwise lose. Screen readers already
 * hear the name, so they skip it.
 */
function NameBubble({ label, centerX, bottom }: { label: string; centerX: number; bottom: number }) {
  const { colors } = useTheme();
  const [rise] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(rise, {
      toValue: 1,
      duration: 160,
      easing: Easing.out(Easing.exp),
      useNativeDriver: true,
    }).start();
  }, [rise]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.bubbleSlot,
        {
          left: centerX - BUBBLE_SLOT / 2,
          bottom,
          opacity: rise,
          transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
        },
      ]}>
      <View style={[styles.bubble, styles.shadow, { backgroundColor: colors.text }]}>
        <AppText numberOfLines={1} style={[styles.bubbleText, { color: colors.background }]}>
          {label}
        </AppText>
      </View>
    </Animated.View>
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
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    padding: BAR_PADDING,
    borderRadius: BAR_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  shadow: {
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  // The whole tab is the touch target; the capsule inside is only the marker.
  item: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  pill: {
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleSlot: { position: 'absolute', width: BUBBLE_SLOT, alignItems: 'center' },
  bubble: {
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  bubbleText: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17 },
});
