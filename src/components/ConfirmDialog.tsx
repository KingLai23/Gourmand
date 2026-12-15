import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  /** `null` leaves only the confirm button, for a message that just needs an OK. */
  cancelLabel?: string | null;
  /** Paints the confirm button in the danger color, for actions that lose or delete something. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * A yes/no question in the app's own look, in place of the system alert. Built like the username
 * dialog, but lifted further: in the dark theme the card is `surfaceRaised`, because `surface`
 * barely differs from the dimmed screen, and the outlined Cancel pill then reads as a button.
 * Android back and a tap outside the card both cancel. Screens usually show it through useDialog.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: Props) {
  const { colors, scheme } = useTheme();
  const cardColor = scheme === 'dark' ? colors.surfaceRaised : colors.surface;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel} // Android back button
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel={cancelLabel ?? confirmLabel}
        />

        <View
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: cardColor, borderColor: colors.border }]}>
          <View style={styles.text}>
            <AppText variant="heading" accessibilityRole="header">
              {title}
            </AppText>
            {message ? (
              <AppText variant="body" color="textSecondary">
                {message}
              </AppText>
            ) : null}
          </View>

          <View style={styles.actions}>
            {cancelLabel !== null && (
              <View style={styles.flex}>
                <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
              </View>
            )}
            <View style={styles.flex}>
              <Button label={confirmLabel} variant={destructive ? 'danger' : 'primary'} onPress={onConfirm} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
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
    alignSelf: 'center',
    gap: spacing.xl,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    // Lift the card off the dimmed background, like the username dialog.
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  text: { gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
