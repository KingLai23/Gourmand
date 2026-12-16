import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { useUpdateAvatarChoice } from '@/api/profiles';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { AVATAR_CHOICES, findAvatarChoice, type AvatarChoice } from '@/utils/avatars';

type Props = {
  visible: boolean;
  onClose: () => void;
  profile: { username: string; avatar_url: string | null; avatar_choice: string | null };
};

const PICTURE = 64;
const RING = 3;
// One cell: the ringed picture, the gap, then a caption line. The grid shows three rows (the
// card's size with the original 8 pictures) and scrolls to the rest.
const CELL_HEIGHT = PICTURE + RING * 4 + spacing.xs + 17;
const VISIBLE_ROWS = 3;
const GRID_HEIGHT = CELL_HEIGHT * VISIBLE_ROWS + spacing.md * (VISIBLE_ROWS - 1);

/**
 * Choose your profile picture: your Google photo (or your initial, without one) or one of
 * Gourmand's food characters. Nothing is uploaded. The choice saves only on Save. A dialog card
 * like ConfirmDialog; Android back and a tap outside cancel.
 */
export function AvatarPicker({ visible, onClose, profile }: Props) {
  const { colors, scheme } = useTheme();
  const update = useUpdateAvatarChoice();
  const saved = findAvatarChoice(profile.avatar_choice)?.id ?? null;
  // What's ringed. Undefined until a picture is tapped, so the picker always opens on what's saved.
  const [touched, setTouched] = useState<AvatarChoice | null | undefined>(undefined);
  const draft = touched === undefined ? saved : touched;
  const cardColor = scheme === 'dark' ? colors.surfaceRaised : colors.surface;

  // Flash the scroll bar once the card has faded in, so it's clear more pictures are below.
  const scrollRef = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => scrollRef.current?.flashScrollIndicators(), 350);
    return () => clearTimeout(timer);
  }, [visible]);

  const finish = () => {
    setTouched(undefined);
    update.reset();
    onClose();
  };

  // Don't let it close while a save is in flight.
  const close = () => {
    if (!update.isPending) finish();
  };

  const pick = (choice: AvatarChoice | null) => {
    if (choice === draft) return;
    Haptics.selectionAsync().catch(() => {});
    setTouched(choice);
    if (update.isError) update.reset();
  };

  const save = () => {
    if (draft === saved) return finish();
    update.mutate(draft, {
      onSuccess: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        finish();
      },
    });
  };

  const ownLabel = profile.avatar_url ? 'Google photo' : 'Your initial';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close} // Android back button
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Cancel choosing a picture"
        />

        <View
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: cardColor, borderColor: colors.border }]}>
          <View style={styles.text}>
            <AppText variant="heading" accessibilityRole="header">
              Choose your picture
            </AppText>
            <AppText variant="caption" color="textSecondary">
              It shows on your profile and next to your reviews.
            </AppText>
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={styles.grid}
            persistentScrollbar // Android: keep the bar showing, as a hint there's more
            accessibilityRole="radiogroup">
            <Option
              label={ownLabel}
              selected={draft === null}
              onPress={() => pick(null)}
              picture={<Avatar uri={profile.avatar_url} name={profile.username} size={PICTURE} />}
            />
            {AVATAR_CHOICES.map((choice) => (
              <Option
                key={choice.id}
                label={choice.label}
                selected={draft === choice.id}
                onPress={() => pick(choice.id)}
                picture={<Avatar uri={null} choice={choice.id} name={choice.label} size={PICTURE} />}
              />
            ))}
          </ScrollView>

          {update.error && (
            <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
              {update.error.message}
            </AppText>
          )}

          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button label="Cancel" variant="secondary" onPress={close} disabled={update.isPending} />
            </View>
            <View style={styles.flex}>
              <Button label="Save" onPress={save} loading={update.isPending} disabled={draft === saved} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** One picture in the grid, ringed in the accent when chosen. */
function Option({
  label,
  selected,
  onPress,
  picture,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  picture: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <View style={[styles.ring, { borderColor: selected ? colors.accentText : 'transparent' }]}>
        {picture}
      </View>
      <AppText
        variant="caption"
        numberOfLines={1}
        style={{ color: selected ? colors.text : colors.textSecondary }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    alignSelf: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  text: { gap: spacing.xs },
  scroll: { flexGrow: 0, maxHeight: GRID_HEIGHT },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  // Three to a row; the whole cell is the touch target.
  option: { width: '33.333%', alignItems: 'center', gap: spacing.xs },
  pressed: { opacity: 0.7 },
  ring: {
    padding: RING,
    borderWidth: RING,
    borderRadius: (PICTURE + RING * 4) / 2,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
