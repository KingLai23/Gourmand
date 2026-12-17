import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useUpdateUsername } from '@/api/profiles';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { USERNAME_MAX, usernameError } from '@/utils/validation';

type Props = { username: string };

/** Shows the username with an edit button that opens a dimmed modal for changing it. */
export function UsernameEditor({ username }: Props) {
  const { colors } = useTheme();
  const update = useUpdateUsername();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(username);

  const trimmed = draft.trim();
  const formatError = usernameError(draft);
  const unchanged = trimmed === username;
  const canSave = !formatError && !unchanged && !update.isPending;

  const open = () => {
    setDraft(username);
    update.reset();
    setEditing(true);
  };

  // Don't let the modal close while a save is in flight.
  const close = () => {
    if (!update.isPending) setEditing(false);
  };

  const save = () => {
    if (!canSave) return;
    update.mutate(trimmed, {
      onSuccess: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setEditing(false);
      },
    });
  };

  // Show format hints once the user has typed something different; server errors always.
  const message = update.error?.message ?? (!unchanged ? formatError : null);

  return (
    <>
      <View style={styles.row}>
        <AppText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.shrink, styles.name]}>
          {username}
        </AppText>
        <Pressable
          onPress={open}
          hitSlop={9}
          accessibilityRole="button"
          accessibilityLabel="Edit username"
          style={({ pressed }) => [
            styles.editBadge,
            { backgroundColor: pressed ? colors.border : colors.surfaceRaised },
          ]}>
          <Ionicons name="pencil" size={13} color={colors.text} />
        </Pressable>
      </View>

      <Modal
        visible={editing}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={close} // Android back button
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.backdrop}>
          {/* Tapping the dimmed area cancels. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Cancel editing username"
          />

          <View
            accessibilityViewIsModal
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText variant="heading">Change username</AppText>
            <AppText variant="caption" color="textSecondary">
              This is the name shown on your reviews.
            </AppText>

            <TextInput
              value={draft}
              onChangeText={(text) => {
                setDraft(text);
                if (update.isError) update.reset();
              }}
              onSubmitEditing={save}
              autoFocus
              selectTextOnFocus
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              spellCheck={false}
              maxLength={USERNAME_MAX + 5} // a little over, so the "at most 20" hint can show
              returnKeyType="done"
              accessibilityLabel="Username"
              placeholder="username"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: message ? colors.danger : colors.border,
                },
              ]}
            />

            <View style={styles.metaRow}>
              <AppText
                variant="caption"
                color={message ? 'danger' : 'textMuted'}
                style={styles.shrink}
                accessibilityLiveRegion="polite">
                {message ?? 'Letters, numbers, "_" and "."'}
              </AppText>
              <AppText variant="caption" color={trimmed.length > USERNAME_MAX ? 'danger' : 'textMuted'}>
                {trimmed.length}/{USERNAME_MAX}
              </AppText>
            </View>

            <View style={styles.row}>
              <View style={styles.flex}>
                <Button label="Cancel" variant="secondary" onPress={close} disabled={update.isPending} />
              </View>
              <View style={styles.flex}>
                <Button label="Save" onPress={save} loading={update.isPending} disabled={!canSave} />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  // No Android font padding, so the profile header's column keeps to the picture's height.
  name: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 27, letterSpacing: -0.2, includeFontPadding: false },
  // 26 round, like the picture's pencil badge; the hit slop takes it to 44.
  editBadge: { width: 26, height: 26, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    // Lift the card off the dimmed background.
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  input: {
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 17,
  },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
});
