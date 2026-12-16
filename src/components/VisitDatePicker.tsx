import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { formatVisitDate, formatVisitDay, fromISODate, toISODate } from '@/utils/date';

type Props = {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  error?: string;
};

/**
 * "When did you go?" Defaults to today; future dates can't be picked. A quiet row, since it's
 * nearly always today: the label, then the day ("Today", "Yesterday", "Sat, Dec 12") as accent
 * text. Tapping it opens Android's calendar dialog, or on iOS a small sheet with the inline
 * calendar (Apple's compact date button can't be restyled to match).
 */
export function VisitDatePicker({ value, onChange, error }: Props) {
  const { colors } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const date = fromISODate(value);

  const open = () => {
    if (Platform.OS === 'ios') {
      setSheetOpen(true);
      return;
    }
    DateTimePickerAndroid.open({
      value: date,
      mode: 'date',
      maximumDate: new Date(),
      onChange: (event, picked) => {
        if (event.type === 'set' && picked) onChange(toISODate(picked));
      },
    });
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`Visited on ${formatVisitDate(value)}`}
        accessibilityHint="Change the date"
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
        <AppText variant="label" color="textSecondary">
          Visited on
        </AppText>
        <View style={styles.value}>
          <AppText variant="label" color="accentText">
            {formatVisitDay(value)}
          </AppText>
          <Ionicons name="chevron-down" size={14} color={colors.accentText} />
        </View>
      </Pressable>
      {error && (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      )}
      {Platform.OS === 'ios' && (
        <CalendarSheet
          visible={sheetOpen}
          value={date}
          onChange={(picked) => onChange(toISODate(picked))}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </View>
  );
}

/** iOS: the inline calendar in a card near the bottom, like ActionSheet. Picks apply at once. */
function CalendarSheet({
  visible,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: Date;
  onChange: (date: Date) => void;
  onClose: () => void;
}) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const cardColor = scheme === 'dark' ? colors.surfaceRaised : colors.surface;

  // The card rises a little as the backdrop fades in (as in ActionSheet).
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
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.card,
            { backgroundColor: cardColor, borderColor: colors.border, transform: [{ translateY }] },
          ]}>
          <AppText variant="heading" accessibilityRole="header">
            Visited on
          </AppText>
          <DateTimePicker
            value={value}
            mode="date"
            display="inline"
            maximumDate={new Date()}
            themeVariant={scheme}
            accentColor={colors.accentText}
            onChange={(_event, picked) => picked && onChange(picked)}
          />
          <Button label="Done" onPress={onClose} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  value: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.md,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  card: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
});
