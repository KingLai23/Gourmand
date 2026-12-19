import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { christmasFriendFor, christmasLightsFor, lightBulbs, rightSnowFor } from '@/utils/christmas';

/*
 * The Christmas theme (user request 2026-12-18; mockups at
 * https://claude.ai/artifact/JN3cyNt3JyaMFXPZCfDQte). On by default, off in Settings. Everything
 * here is decoration: none of it can be tapped or is read out, and none of it moves the layout.
 * The drawings are SVG files shown by expo-image, like the food avatars, so no new native module.
 */

const SNOW_CAP = require('../../assets/christmas/snow-cap.svg');
const SNOWMAN = require('../../assets/christmas/snowman.svg');
const REINDEER = require('../../assets/christmas/reindeer.svg');
const LIGHT_BULB = require('../../assets/christmas/light-bulb.svg');
const LIGHT_WIRE = require('../../assets/christmas/light-wire.svg');

/** Bulb colours, in order along a string: fixed, not the accent, so they read as Christmas lights. */
const BULB_COLORS = ['#E0402A', '#2FA84F', '#F2B630', '#3E7BE0'];

/** How far a snowman or reindeer stands above the top edge of its box. */
export const FRIEND_RISE = 26;

/**
 * How far Christmas things reach above a box. Sideways rows (which clip their content) pad their
 * tops by this and pull themselves up by the same amount, so a friend standing on a card shows and
 * nothing moves. The pull reaches into what's above the row, so a heading there sits over the row
 * (Section's header has a zIndex) to keep its links tappable.
 */
export const SNOW_ROOM = FRIEND_RISE + 2;

const hidden = {
  accessible: false,
  importantForAccessibility: 'no-hide-descendants',
  accessibilityElementsHidden: true,
} as const;

/**
 * Snow piled on a box's top corners, or, on about one box in three with an `id`, a string of
 * Christmas lights along its top edge instead. Put it last inside a box that doesn't clip its
 * children (or beside the box, in a wrapper the box's size). `size` 1 suits 20 pt corners;
 * smaller corners take a smaller pile. `right` adds a smaller pile on the top-right corner; with
 * `id` instead, about half the boxes get one (never with a friend). Leave it off where a score sits
 * on that corner.
 */
export function SnowCaps({
  size = 0.8,
  right,
  rightSize = 0.7,
  id,
  always,
}: {
  size?: number;
  right?: boolean;
  rightSize?: number;
  id?: string | null;
  /** Show it even with the theme off: the Settings switch keeps its snow as a preview. */
  always?: boolean;
}) {
  const { christmas, scheme } = useTheme();
  if (!christmas && !always) return null;
  if (id && christmasLightsFor(id)) return <ChristmasLights id={id} />;
  const withRight = right ?? rightSnowFor(id);
  const vars =
    scheme === 'dark' ? { '--edge': '#9FB2C4', '--shade': '#D3DEE8' } : { '--edge': '#BCCCDA', '--shade': '#DCE6EF' };
  const cap = (s: number, side: 'left' | 'right') => (
    <Image
      source={SNOW_CAP}
      svgVariables={vars}
      contentFit="contain"
      style={[
        styles.overlay,
        { top: -10 * s, width: 64 * s, height: 30 * s },
        side === 'left' ? { left: -3 * s } : { right: -3 * s, transform: [{ scaleX: -1 }] },
      ]}
      {...hidden}
    />
  );
  return (
    <>
      {cap(size, 'left')}
      {withRight && cap(size * rightSize, 'right')}
    </>
  );
}

/**
 * A string of lights along a box's top edge (user decision 2026-12-18: option B of the mockups,
 * steady, not twinkling): bulbs standing up on the edge, leaning a little left or right, on a wire
 * that dips into the box between them. Fewer bulbs, spaced at random (`lightBulbs`, from the id,
 * so the string stays the same). Red, green, gold and blue; in dark mode each has a soft glow. The
 * wire is drawn piece by piece between the bulbs, each piece stretched to its gap.
 */
function ChristmasLights({ id }: { id: string }) {
  const { scheme } = useTheme();
  const [width, setWidth] = useState(0);
  const dark = scheme === 'dark';
  const wire = dark ? '#5E7F5C' : '#2F4A34';
  const bulbs = lightBulbs(width, id);
  // The wire runs from 8 pt in at each end, through every bulb.
  const stops = bulbs.length
    ? [Math.min(8, bulbs[0].x), ...bulbs.map((b) => b.x), Math.max(width - 8, bulbs[bulbs.length - 1].x)]
    : [];
  return (
    <View style={styles.lights} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...hidden}>
      {stops.slice(1).map((to, i) => (
        <Image
          key={`w${i}`}
          source={LIGHT_WIRE}
          svgVariables={{ '--wire': wire }}
          contentFit="fill"
          style={[styles.wire, { left: stops[i], width: to - stops[i] }]}
        />
      ))}
      {bulbs.map((b, i) => (
        <Image
          key={`b${i}`}
          source={LIGHT_BULB}
          svgVariables={{
            '--bulb': BULB_COLORS[b.color],
            '--wire': wire,
            '--halo': dark ? 0.28 : 0,
            '--tilt': Math.round(b.tilt),
          }}
          contentFit="contain"
          style={[styles.bulb, { left: b.x - 8 }]}
        />
      ))}
    </View>
  );
}

/**
 * A snowman or a reindeer standing on the top edge of about one box in six, chosen from `id` so it
 * stays put. Its feet sink into the box, like the snow piles, and it rises `FRIEND_RISE` above it
 * (user request 2026-12-18: bigger, on top of the boxes; never changing any spacing). `right`
 * places it along the edge, clear of a score below. The snowman's scarf and hat band follow the
 * accent (user decision 2026-12-18).
 */
export function ChristmasFriend({
  id,
  right,
  tilt = 4,
}: {
  id: string | null | undefined;
  right: number;
  tilt?: number;
}) {
  const { christmas, accent } = useTheme();
  const friend = christmasFriendFor(id);
  if (!christmas || !friend) return null;
  const size = friend === 'snowman' ? styles.snowman : styles.reindeer;
  return (
    <Image
      source={friend === 'snowman' ? SNOWMAN : REINDEER}
      svgVariables={friend === 'snowman' ? { '--scarf': accent } : undefined}
      contentFit="contain"
      style={[styles.overlay, size, { top: -FRIEND_RISE, right, transform: [{ rotate: `${tilt}deg` }] }]}
      {...hidden}
    />
  );
}

const FLAKES = 28;

type FlakeSpec = {
  x: number;
  size: number;
  duration: number;
  start: number;
  sway: number;
  phase: number;
};

/** Small seeded generator, so the flakes are laid out the same way every time. */
function makeFlakes(): FlakeSpec[] {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: FLAKES }, () => {
    const size = Math.round(3 + rnd() * 4);
    return {
      x: rnd(),
      size,
      duration: 10000 + rnd() * 9000,
      start: rnd(),
      sway: 4 + rnd() * 6,
      phase: rnd() * Math.PI * 2,
    };
  });
}

/** The same flakes for every screen. */
const FLAKE_SPECS = makeFlakes();

/**
 * Snow falling over a screen: about 30 flakes drifting down slowly. Fill a screen with it, over the
 * content and under the tab bar. Can't be tapped. Nothing falls with Reduce Motion on, and it stops
 * while `active` is false (a tab that isn't showing).
 */
export function Snowfall({ active = true }: { active?: boolean }) {
  const { christmas, scheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const flakes = FLAKE_SPECS;
  if (!christmas || reduceMotion) return null;
  // On cream, white flakes need a faint blue-grey ring to show.
  const ring = scheme === 'light' ? styles.ring : null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} {...hidden}>
      {flakes.map((f, i) => (
        <Flake key={i} spec={f} width={width} height={height} active={active} ring={ring} />
      ))}
    </View>
  );
}

function Flake({
  spec,
  width,
  height,
  active,
  ring,
}: {
  spec: FlakeSpec;
  width: number;
  height: number;
  active: boolean;
  ring: ViewStyle | null;
}) {
  const progress = useSharedValue(spec.start);
  useEffect(() => {
    if (!active) {
      cancelAnimation(progress);
      return;
    }
    fall(progress, spec.duration);
    return () => cancelAnimation(progress);
  }, [active, progress, spec.duration]);

  const fallDistance = height + 24;
  const animated = useAnimatedStyle(() => ({
    transform: [
      { translateY: -12 + progress.value * fallDistance },
      {
        translateX: Math.sin(progress.value * Math.PI * 4 + spec.phase) * spec.sway,
      },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.flake,
        ring,
        {
          left: spec.x * (width - spec.size),
          width: spec.size,
          height: spec.size,
          opacity: 0.55 + spec.size * 0.06,
        },
        animated,
      ]}
    />
  );
}

/** Finish the current fall from wherever the flake is, then fall from the top again, forever. */
function fall(progress: SharedValue<number>, duration: number) {
  const linear = { easing: Easing.linear };
  progress.value = withSequence(
    withTiming(1, { duration: (1 - progress.value) * duration, ...linear }),
    withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration, ...linear })), -1),
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', zIndex: 5, pointerEvents: 'none' },
  // The box's top edge is 18 pt down this strip: the bulbs stand on it, the wire dips below it.
  lights: { position: 'absolute', left: 0, right: 0, top: -18, height: 24, zIndex: 5, pointerEvents: 'none' },
  wire: { position: 'absolute', top: 17, height: 6 },
  bulb: { position: 'absolute', top: 0, width: 16, height: 20 },
  snowman: { width: 31.5, height: 42 },
  reindeer: { width: 42, height: 40 },
  flake: {
    position: 'absolute',
    top: 0,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  ring: { borderWidth: 0.75, borderColor: 'rgba(120,150,180,0.5)' },
});
