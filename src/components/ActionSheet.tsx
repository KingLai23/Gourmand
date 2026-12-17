import type { ComponentProps } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { ensureContrast } from '@/utils/color';

export type ActionSheetOption = {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  /** For a choice of one (like a sort): true on the current one, which gets a check. */
  selected?: boolean;
};

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  options: ActionSheetOption[];
  cancelLabel?: string;
  /** Called to hide the sheet: on Cancel, Android back, a tap outside, and before any option runs. */
  onClose: () => void;
};

/**
 * A choice between a few actions, in place of a system alert with several buttons. A floating card
 * near the bottom of the screen, like the tab bar, with the same colors as ConfirmDialog.
 *
 * A chosen option runs only once the sheet has gone: iOS can't present the photo picker or the
 * camera while this modal is still on screen.
 */
export function ActionSheet({ visible, title, message, options, cancelLabel = 'Cancel', onClose }: Props) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const cardColor = scheme === 'dark' ? colors.surfaceRaised : colors.surface;
  const chipColor = scheme === 'dark' ? colors.surface : colors.surfaceRaised;
  const iconColor = ensureContrast(colors.accent, chipColor, 3);

  // The option waiting for the sheet to close (see above).
  const pending = useRef<(() => void) | null>(null);
  const runPending = () => {
    const action = pending.current;
    pending.current = null;
    action?.();
  };
  const choose = (option: ActionSheetOption) => {
    pending.current = option.onPress;
    onClose();
    // Android draws no system sheet on top of ours, so it can go straight away.
    if (Platform.OS !== 'ios') runPending();
  };

  // The card rises a little as the backdrop fades in.
  const [rise] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!visible) return;
    rise.setValue(0);
    Animated.timing(rise, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, rise]);
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [32, 0] });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose} // Android back button
      onDismiss={runPending} // iOS: the modal is fully gone
    >
      <View
        style={[
          styles.backdrop,
          { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md },
        ]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
        />

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.card,
            { backgroundColor: cardColor, borderColor: colors.border, transform: [{ translateY }] },
          ]}>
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

          {/* Scrolls when there are more options than fit (a long sort list on a small phone). */}
          <ScrollView style={styles.scroll} contentContainerStyle={styles.options} bounces={false}>
            {options.map((option) => (
              <Pressable
                key={option.label}
                onPress={() => choose(option)}
                accessibilityRole={option.selected === undefined ? 'button' : 'radio'}
                accessibilityState={option.selected === undefined ? undefined : { selected: option.selected }}
                accessibilityLabel={option.label}
                style={({ pressed }) => [styles.option, pressed && { backgroundColor: chipColor }]}>
                <View style={[styles.chip, { backgroundColor: chipColor }]}>
                  <Ionicons name={option.icon} size={20} color={iconColor} />
                </View>
                <AppText style={styles.optionLabel}>{option.label}</AppText>
                {option.selected && <Ionicons name="checkmark" size={22} color={colors.accentText} />}
              </Pressable>
            ))}
          </ScrollView>

          <Button label={cancelLabel} variant="secondary" onPress={onClose} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.md,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  card: {
    width: '100%',
    maxHeight: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    // Lift the card off the dimmed background, like ConfirmDialog.
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  text: { gap: spacing.xs },
  scroll: { flexShrink: 1, marginHorizontal: -spacing.sm },
  options: { gap: spacing.xs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
  },
  chip: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  optionLabel: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21 },
});
