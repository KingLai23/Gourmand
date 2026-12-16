import { BlurTargetView } from 'expo-blur';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { Platform, StyleSheet, type View } from 'react-native';

type TargetRef = RefObject<ComponentRef<typeof View> | null>;
type Registry = {
  targets: Record<string, TargetRef>;
  register: (routeKey: string, ref: TargetRef | null) => void;
};

const TabBlurTargetsContext = createContext<Registry | null>(null);

/**
 * Android can only blur content that sits inside a `BlurTargetView`. The tabs layout wraps each
 * tab screen in one (`TabBlurTarget`, via `screenLayout`) and this records them by route, so the
 * floating tab bar can blur whichever screen is showing. iOS blurs whatever is behind it, so
 * there this is a pass-through.
 */
export function TabBlurTargetsProvider({ children }: { children: ReactNode }) {
  const [targets, setTargets] = useState<Record<string, TargetRef>>({});
  const register = useCallback((routeKey: string, ref: TargetRef | null) => {
    setTargets((current) => {
      if (ref ? current[routeKey] === ref : !(routeKey in current)) return current;
      const next = { ...current };
      if (ref) next[routeKey] = ref;
      else delete next[routeKey];
      return next;
    });
  }, []);
  const value = useMemo(() => ({ targets, register }), [targets, register]);
  return <TabBlurTargetsContext.Provider value={value}>{children}</TabBlurTargetsContext.Provider>;
}

/** Wraps one tab screen so the tab bar can blur it on Android. */
export function TabBlurTarget({ routeKey, children }: { routeKey: string; children: ReactNode }) {
  const registry = useContext(TabBlurTargetsContext);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const register = registry?.register;
  useEffect(() => {
    if (!register) return;
    register(routeKey, ref);
    return () => register(routeKey, null);
  }, [register, routeKey]);

  if (Platform.OS !== 'android') return children;
  return (
    <BlurTargetView ref={ref} style={styles.fill}>
      {children}
    </BlurTargetView>
  );
}

/** The blur target for a tab screen, once it has mounted (Android only). */
export function useTabBlurTarget(routeKey: string): TargetRef | undefined {
  return useContext(TabBlurTargetsContext)?.targets[routeKey];
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
