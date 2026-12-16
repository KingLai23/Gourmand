import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useLocateArea, usePlaceSearch } from '@/api/places';
import { AppText } from '@/components/AppText';
import { SearchBar } from '@/components/SearchBar';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { setMapArea, useMapArea, useRecentAreas, type MapArea } from '@/hooks/useMapArea';
import { getCurrentPoint } from '@/lib/location';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { uuidv4 } from '@/utils/uuid';

type Props = { visible: boolean; onClose: () => void };

/**
 * "Search near": use where the phone is, or type part of an address, street or neighbourhood.
 *
 * The sheet hangs from just below the status bar down to the bottom of the screen, so its title,
 * close button and search box never move, whatever the keyboard does (Android pop-ups are edge
 * to edge, and whether the keyboard shrinks them varies). Only the list below changes size.
 * Dragging it down by anything above the results list closes it, like any bottom sheet.
 */
export function AreaSheet({ visible, onClose }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const area = useMapArea();
  const recents = useRecentAreas();
  const [query, setQuery] = useState('');
  const [sessionToken, setSessionToken] = useState(uuidv4);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const debounced = useDebouncedValue(query, 300);
  const search = usePlaceSearch(debounced, sessionToken, {
    kind: 'area',
    near: area,
  });
  const locate = useLocateArea();

  const close = () => {
    setQuery('');
    setMessage(null);
    onClose();
  };

  const { height: screenHeight } = useWindowDimensions();
  const { dragY, panHandlers } = useDragToClose(close, screenHeight);
  // Start each opening where the sheet belongs, not off screen where the last drag left it, and
  // before it's drawn, so it never opens invisible.
  useLayoutEffect(() => {
    if (!visible) return;
    dragY.stopAnimation();
    dragY.setValue(0);
  }, [visible, dragY]);

  const choose = (next: MapArea) => {
    setMapArea(next);
    close();
  };

  const useMyLocation = async () => {
    setLocating(true);
    setMessage(null);
    const result = await getCurrentPoint();
    setLocating(false);
    if (result.ok) choose({ kind: 'me', label: 'Near me', ...result.point });
    else setMessage(result.message);
  };

  const results = search.data ?? [];
  const typedEnough = debounced.trim().length >= 2;
  const error = message ?? locate.error?.message ?? search.error?.message;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent>
      <Animated.View
        style={[
          styles.scrim,
          // The dimming lifts as the sheet is dragged away.
          { opacity: dragY.interpolate({ inputRange: [0, screenHeight / 2], outputRange: [1, 0], extrapolate: 'clamp' }) },
        ]}>
        <Pressable
          style={[styles.scrim, { backgroundColor: 'rgba(0,0,0,0.4)' }]}
          onPress={close}
          accessibilityLabel="Close"
        />
      </Animated.View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
        style={[styles.anchor, { paddingTop: insets.top + spacing.xxl }]}>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              paddingBottom: keyboardHeight > 0 ? spacing.sm : insets.bottom + spacing.lg,
              transform: [{ translateY: dragY }],
            },
          ]}>
          <View {...panHandlers} style={styles.grab}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <View style={styles.titleRow}>
              <AppText variant="heading" accessibilityRole="header">
                Search near
              </AppText>
              <Pressable
                onPress={close}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={[styles.close, { backgroundColor: colors.surfaceRaised }]}>
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>
            <AppText variant="caption" color="textSecondary">
              Type part of an address, a street or a neighbourhood.
            </AppText>

            <View style={styles.searchRow}>
              <SearchBar value={query} onChangeText={setQuery} placeholder="Address or area" autoFocus />
            </View>

            <Pressable
              onPress={useMyLocation}
              disabled={locating}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.me,
                {
                  backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
                  borderColor: area?.kind === 'me' ? colors.accent : colors.border,
                },
              ]}>
              <View style={[styles.meIcon, { backgroundColor: colors.accent }]}>
                {locating ? (
                  <ActivityIndicator size="small" color={colors.onAccent} />
                ) : (
                  <Ionicons name="navigate" size={16} color={colors.onAccent} />
                )}
              </View>
              <View style={styles.flex}>
                <AppText variant="label">Use my current location</AppText>
                <AppText variant="caption" color="textSecondary">
                  Shows places around where you are
                </AppText>
              </View>
            </Pressable>

            {error && (
              <AppText variant="caption" color="danger" accessibilityRole="alert">
                {error}
              </AppText>
            )}
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            style={styles.list}
            // On Android the keyboard may cover the bottom of the sheet: leave room to scroll past it.
            contentContainerStyle={Platform.OS === 'android' ? { paddingBottom: keyboardHeight } : undefined}>
            {(search.isFetching || locate.isPending) && <ActivityIndicator color={colors.accentText} />}

            {typedEnough && !search.isFetching && !search.isError && results.length === 0 && (
              <AppText variant="caption" color="textMuted" style={styles.empty}>
                Nothing found. Try a street name, a neighbourhood or a postal code.
              </AppText>
            )}

            {results.map((r) => (
              <Pressable
                key={r.placeId}
                disabled={locate.isPending}
                onPress={() =>
                  locate.mutate(
                    { placeId: r.placeId, sessionToken },
                    {
                      onSuccess: (found) => {
                        setSessionToken(uuidv4()); // the lookup ends Google's billing session
                        choose({ kind: 'place', ...found, label: r.name });
                      },
                    },
                  )
                }
                accessibilityRole="button"
                accessibilityLabel={`${r.name}${r.secondary ? `, ${r.secondary}` : ''}`}
                style={({ pressed }) => [
                  styles.row,
                  {
                    borderTopColor: colors.border,
                    backgroundColor: pressed ? colors.surfaceRaised : 'transparent',
                  },
                ]}>
                <Ionicons name="location-outline" size={18} color={colors.textMuted} />
                <View style={styles.flex}>
                  <AppText variant="body" numberOfLines={1}>
                    {r.name}
                  </AppText>
                  {r.secondary && (
                    <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                      {r.secondary}
                    </AppText>
                  )}
                </View>
              </Pressable>
            ))}

            {!typedEnough && recents.length > 0 && (
              <>
                <AppText variant="overline" color="textSecondary" style={styles.overline}>
                  Recent
                </AppText>
                {recents.map((r) => (
                  <Pressable
                    key={r.label}
                    onPress={() => choose(r)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.row,
                      {
                        borderTopColor: colors.border,
                        backgroundColor: pressed ? colors.surfaceRaised : 'transparent',
                      },
                    ]}>
                    <Ionicons name="time-outline" size={18} color={colors.textMuted} />
                    <AppText variant="body" numberOfLines={1} style={styles.flex}>
                      {r.label}
                    </AppText>
                  </Pressable>
                ))}
              </>
            )}

            {results.length > 0 && (
              <AppText variant="caption" color="textMuted" style={styles.attribution}>
                Powered by Google
              </AppText>
            )}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: StyleSheet.absoluteFill,
  anchor: { flex: 1 },
  sheet: {
    flex: 1,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  // Everything above the list drags the sheet; its paddingTop moves here from the sheet so the
  // strip above the handle grabs too.
  grab: { gap: spacing.sm, paddingTop: spacing.sm, marginTop: -spacing.sm },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    marginBottom: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: { flexDirection: 'row', marginTop: spacing.xs },
  me: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  meIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  overline: { marginTop: spacing.md, marginBottom: spacing.xs },
  empty: { paddingVertical: spacing.md },
  attribution: { textAlign: 'right', paddingVertical: spacing.sm },
});

/** The open keyboard's height, or 0 while it's closed. */
function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/** Past this far down, or this fast (points per ms), letting go closes the sheet. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 0.8;

/**
 * Drag a sheet down to close it. Spread `panHandlers` on the part that grabs and move the sheet
 * by `dragY`. A short or slow drag springs back.
 */
function useDragToClose(onClose: () => void, travel: number) {
  // Driven from JavaScript, not the native driver: the sheet unmounts when it closes, and a native
  // value then sometimes misses the reset on the next opening, leaving the sheet off screen.
  const [dragY] = useState(() => new Animated.Value(0));
  // The React Compiler keeps onClose stable, so this isn't remade in the middle of a drag.
  const responder = useMemo(() => {
    const springBack = () =>
      Animated.spring(dragY, { toValue: 0, useNativeDriver: false, bounciness: 0, speed: 20 }).start();
    return PanResponder.create({
      // Take a touch that starts on the sheet itself at once. Buttons, rows and the search box
      // inside answer first, so they still get their taps.
      onStartShouldSetPanResponder: () => true,
      // A mostly-downward drag that started on one of those buttons or rows becomes a drag too.
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      // Once dragging, keep the touch until it's let go.
      onPanResponderTerminationRequest: () => false,
      // Pressing the sheet outside the search box puts the keyboard away, as a tap outside it would.
      onPanResponderGrant: () => Keyboard.dismiss(),
      onPanResponderMove: (_, g) => dragY.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > CLOSE_DISTANCE || g.vy > CLOSE_VELOCITY) {
          Animated.timing(dragY, { toValue: travel, duration: 180, useNativeDriver: false }).start(() => onClose());
        } else {
          springBack();
        }
      },
      onPanResponderTerminate: springBack,
    });
  }, [dragY, onClose, travel]);

  return { dragY, panHandlers: responder.panHandlers };
}
