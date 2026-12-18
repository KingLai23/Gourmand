import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTabBlurTarget } from '@/components/TabBlurTargets';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';
import { deepen, mixColors } from '@/utils/color';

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
  followers: [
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
// Sizes (user requests 2026-12-17). The capsule keeps the width a tab had when the bar held only
// the four tabs: a tray with 40 of page each side, at most 360 wide, split four ways. The tray is
// that, plus REVIEW_ALLOWANCE for Review (366 on a 390 phone), down to MIN_SIDE_MARGIN of page each
// side. Inside it the five slots, Review included, are all the same width, so the icons are evenly
// spaced; a slot is a little narrower than the capsule, which overlaps its neighbours by a couple
// of points, clear of their icons.
const FOUR_TAB_MARGIN = 40;
const FOUR_TAB_MAX_WIDTH = 360;
const REVIEW_ALLOWANCE = 58;
const MIN_SIDE_MARGIN = 12;
// How strongly the accent tints the chosen tab's capsule over the tray.
const CAPSULE_TINT = { light: 0.16, dark: 0.28 };

// Review sits in the middle as a fifth slot, after this many tabs (user decision 2026-12-17). It
// isn't a tab: it opens the new-review modal over whatever tab you're on, so the capsule never
// moves to it.
const REVIEW_SLOT = 2;
// Its round sticker rises out of the tray. The tray clips what's inside it (for the blur), so the
// sticker is drawn over the tray rather than in it, lined up with the slot, which holds the name.
const STICKER_SIZE = 44;
// A ring of the chosen tab's capsule tint round the sticker (user choice 2026-12-17). The page and
// tray colours both read as a black outline in dark mode.
const STICKER_RING = 3;
const STICKER_OUTER = STICKER_SIZE + STICKER_RING * 2;
const ICON_SLOT = 22;
/** About as wide as the widest icon draws (people, at ICON_HEIGHT tall): the badge's anchor. */
const ICON_BOX = 24;
/** A tab's count badge, 17 round; it overlaps the icon's top right corner by BADGE_OVERLAP. */
const BADGE = 17;
const BADGE_OVERLAP = 7;
// The sticker, ring included, ends where the other tabs' icons end, just above the names.
const ICON_SLOT_BOTTOM = BAR_PADDING + (CAPSULE_HEIGHT - (ICON_SLOT + LABEL_GAP + LABEL_LINE)) / 2 + ICON_SLOT;
// How far the sticker stands above the tray's top edge.
const STICKER_RISE = STICKER_OUTER - ICON_SLOT_BOTTOM;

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
  return BAR_HEIGHT + STICKER_RISE + barBottom(insets) + spacing.lg;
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
  // Without an account there's no Review: the bar is just Home and Restaurants (2026-12-18).
  const review = useAuth().session !== null;

  const tabs = state.routes.length;
  // Each tab keeps its four-tab width, however many there are, so a guest's two-tab bar is a
  // smaller tray rather than two stretched tabs.
  const capsuleWidth = (Math.min(width - FOUR_TAB_MARGIN * 2, FOUR_TAB_MAX_WIDTH) - BAR_PADDING * 2) / 4;
  const barWidth = Math.min(
    capsuleWidth * tabs + (review ? REVIEW_ALLOWANCE : 0) + BAR_PADDING * 2,
    width - MIN_SIDE_MARGIN * 2,
  );
  // Equal slots: the tabs, with Review in the middle when there is one.
  const slotWidth = (barWidth - BAR_PADDING * 2) / (tabs + (review ? 1 : 0));
  const slotOf = (index: number) => (review && index >= REVIEW_SLOT ? index + 1 : index);
  // The capsule is centred on its tab, but never closer than BAR_PADDING to the tray's ends, so its
  // corners stay concentric with the tray's.
  const capsuleX = Math.min(
    Math.max(BAR_PADDING + (slotOf(state.index) + 0.5) * slotWidth - capsuleWidth / 2, BAR_PADDING),
    barWidth - BAR_PADDING - capsuleWidth,
  );
  // Where the sticker's left edge falls on screen: centred on the Review slot.
  const stickerLeft = (width - barWidth) / 2 + BAR_PADDING + (REVIEW_SLOT + 0.5) * slotWidth - STICKER_OUTER / 2;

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
    const { title, tabBarBadge: badge, tabBarAccessibilityLabel } = descriptors[route.key].options;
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
        accessibilityLabel={tabBarAccessibilityLabel ?? label}
        onPress={onPress}
        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
        style={[styles.item, { width: slotWidth }]}>
        <View style={styles.iconSlot}>
          {/* A box the size of the drawn icon, so the badge is placed against what you see (the
              font's own box is taller, which pushed the badge off the top of the bar). */}
          <View style={styles.iconBox}>
            <Ionicons
              name={icon.name}
              size={Math.round((ICON_HEIGHT / icon.height) * 2) / 2}
              color={focused ? colors.accentText : colors.textMuted}
            />
            {/* A count (such as follow requests) on the icon's top right corner, ringed in the
                tray's colour (user request 2026-12-17). */}
            {badge != null && (
              <View style={[styles.badge, { backgroundColor: colors.accent, borderColor: colors.tabBar }]}>
                <AppText maxFontSizeMultiplier={1.2} style={[styles.badgeText, { color: colors.onAccent }]}>
                  {typeof badge === 'number' && badge > 9 ? '9+' : badge}
                </AppText>
              </View>
            )}
          </View>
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

  // The chosen tab's capsule, and the ring round the Review sticker.
  const tint = mixColors(colors.tabBar, colors.accent, CAPSULE_TINT[scheme]);

  const writeReview = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push('/review/new');
  };

  // The Review slot: room for the sticker (drawn over the tray, below) above its name, which lines
  // up with the tabs' names. This is what screen readers find; the sticker is hidden from them.
  if (review) items.splice(
    REVIEW_SLOT,
    0,
    <Pressable
      key="review"
      accessibilityRole="button"
      accessibilityLabel="Write a review"
      onPress={writeReview}
      style={[styles.item, { width: slotWidth }]}>
      <View style={styles.iconSlot} />
      <AppText
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        style={[styles.label, { color: colors.accentText, fontFamily: fonts.semibold }]}>
        Review
      </AppText>
    </Pressable>,
  );

  // A filled sticker like the app's other filled buttons: it sits on a darker edge and presses
  // down into it.
  const sticker = (
    <View
      pointerEvents="box-none"
      style={[styles.stickerLayer, { bottom: barBottom(insets) + BAR_HEIGHT - ICON_SLOT_BOTTOM, left: stickerLeft }]}>
      <Pressable
        onPress={writeReview}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[styles.stickerRing, { backgroundColor: tint }]}>
        {({ pressed }) => (
          <View
            style={[
              styles.sticker,
              {
                backgroundColor: colors.accent,
                borderBottomColor: deepen(colors.accent, 0.3),
                borderBottomWidth: pressed ? 1 : 3,
                transform: [{ translateY: pressed ? 2 : 0 }],
              },
            ]}>
            <Ionicons name="add" size={26} color={colors.onAccent} />
          </View>
        )}
      </Pressable>
    </View>
  );

  const capsule = (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.capsule,
        { width: capsuleWidth, backgroundColor: tint },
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
      {review && sticker}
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
  item: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  iconSlot: { height: ICON_SLOT, alignItems: 'center', justifyContent: 'center' },
  iconBox: { width: ICON_BOX, height: ICON_SLOT, alignItems: 'center', justifyContent: 'center' },
  // Just clipping the icon's top right corner (user request 2026-12-17): its left edge BADGE_OVERLAP
  // back over the icon, its bottom BADGE_OVERLAP down into it, so a wider "9+" grows outward, and
  // it stays well inside the bar.
  badge: {
    position: 'absolute',
    top: (ICON_SLOT - ICON_HEIGHT) / 2 + BADGE_OVERLAP - BADGE,
    left: '100%',
    marginLeft: -BADGE_OVERLAP,
    minWidth: BADGE,
    height: BADGE,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 12 },
  stickerLayer: { position: 'absolute', width: STICKER_OUTER, height: STICKER_OUTER },
  // A light shadow, so it lifts off the tray without a dark halo.
  stickerRing: {
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: -2 },
    // Android draws by elevation, so it must top the tray's 8 or the tray covers its lower half.
    elevation: 9,
    width: STICKER_OUTER,
    height: STICKER_OUTER,
    borderRadius: STICKER_OUTER / 2,
    padding: STICKER_RING,
  },
  sticker: {
    width: STICKER_SIZE,
    height: STICKER_SIZE,
    borderRadius: STICKER_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fonts.medium, fontSize: 8, lineHeight: LABEL_LINE, marginTop: LABEL_GAP },
});
