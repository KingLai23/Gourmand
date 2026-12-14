import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { formatVisitDate, fromISODate, toISODate } from '@/utils/date';

type Props = {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  error?: string;
};

/** "When did you go?" Defaults to today; future dates can't be picked. */
export function VisitDatePicker({ value, onChange, error }: Props) {
  const { colors, scheme } = useTheme();
  const date = fromISODate(value);
  const today = new Date();

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <AppText variant="label">Visited on</AppText>
        {Platform.OS === 'ios' ? (
          // Compact iOS picker: shows the date as a button and opens a calendar popover.
          <DateTimePicker
            value={date}
            mode="date"
            display="compact"
            maximumDate={today}
            themeVariant={scheme}
            accentColor={colors.accentText}
            onChange={(_event, picked) => picked && onChange(toISODate(picked))}
          />
        ) : (
          <Pressable
            onPress={() =>
              DateTimePickerAndroid.open({
                value: date,
                mode: 'date',
                maximumDate: today,
                onChange: (event, picked) => {
                  if (event.type === 'set' && picked) onChange(toISODate(picked));
                },
              })
            }
            accessibilityRole="button"
            accessibilityLabel={`Visited on ${formatVisitDate(value)}. Change date`}
            style={[styles.androidButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="calendar-outline" size={16} color={colors.text} />
            <AppText variant="label">{formatVisitDate(value)}</AppText>
          </Pressable>
        )}
      </View>
      {error && (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  androidButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
