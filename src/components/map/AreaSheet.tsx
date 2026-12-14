import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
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

/** "Search near": use where the phone is, or type part of an address, street or neighbourhood. */
export function AreaSheet({ visible, onClose }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <Pressable
        style={[styles.scrim, { backgroundColor: 'rgba(0,0,0,0.4)' }]}
        onPress={close}
        accessibilityLabel="Close"
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.anchor}>
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              paddingBottom: insets.bottom + spacing.lg,
            },
          ]}>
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

          <ScrollView keyboardShouldPersistTaps="handled" style={styles.list}>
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
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: StyleSheet.absoluteFill,
  anchor: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '88%',
    minHeight: '62%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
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
  list: { flexGrow: 0 },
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
