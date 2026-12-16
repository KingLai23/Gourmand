import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { Animated, ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/** Eased in and out, so the page sets off gently and settles. */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * A slower, visible scroll than ScrollView's own `animated` jump, for taking you to a section:
 * the page glides there over 450–900 ms, longer for longer trips. Touching the page should call
 * `stop` (pass it to onScrollBeginDrag); with Reduce Motion on it moves there at once.
 * `scrollY` follows the scroll offset (useScrollFade's), so a glide starts from where the page is.
 */
export function useScrollGlide(scrollRef: RefObject<ScrollViewInstance | null>, scrollY: Animated.Value) {
  const reduceMotion = useReducedMotion();
  const offset = useRef(0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const id = scrollY.addListener(({ value }) => {
      offset.current = value;
    });
    return () => scrollY.removeListener(id);
  }, [scrollY]);

  const stop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const glideTo = useCallback(
    (y: number) => {
      stop();
      const from = offset.current;
      const distance = y - from;
      if (reduceMotion || Math.abs(distance) < 2) {
        scrollRef.current?.scrollTo({ y, animated: false });
        return;
      }
      const duration = Math.min(900, Math.max(450, 350 + Math.abs(distance) * 0.4));
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min((now - start) / duration, 1);
        scrollRef.current?.scrollTo({ y: from + distance * easeInOutCubic(t), animated: false });
        frame.current = t < 1 ? requestAnimationFrame(step) : null;
      };
      frame.current = requestAnimationFrame(step);
    },
    [reduceMotion, scrollRef, stop],
  );

  return { glideTo, stop };
}
