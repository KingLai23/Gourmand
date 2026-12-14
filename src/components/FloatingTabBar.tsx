import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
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

const BAR_HEIGHT = 62;
const BAR_PADDING = 4;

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
 * behind it. The current tab sits in a filled accent pill.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();

  // On Android the window shrinks for the keyboard, which would lift the bar above it.
  if (keyboardOpen) return null;

  const items = state.routes.map((route, index) => {
    const { options } = descriptors[route.key];
    const label = typeof options.title === 'string' ? options.title : route.name;
    const focused = state.index === index;
    const [idle, active] = icons[route.name] ?? ['ellipse-outline', 'ellipse'];
    const fg = focused ? colors.onAccent : colors.text;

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
        <View style={[styles.pill, focused && { backgroundColor: colors.accent }]}>
          <Ionicons name={focused ? active : idle} size={20} color={fg} />
          <AppText
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[styles.label, { color: fg }]}>
            {label}
          </AppText>
        </View>
      </Pressable>
    );
  });

  const trayStyle = [styles.bar, { borderColor: colors.border }];

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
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
  outer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.md },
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
  item: { flex: 1, alignSelf: 'stretch' },
  // Stretches to the tab's full width, so even "Restaurants" fits inside it.
  pill: {
    flex: 1,
    marginHorizontal: 1,
    borderRadius: (BAR_HEIGHT - BAR_PADDING * 2) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingHorizontal: 4,
  },
  label: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 13 },
});
