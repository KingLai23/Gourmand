import * as Haptics from 'expo-haptics';
import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import {
  RATING_MAX,
  RATING_MIN,
  RATING_STEP,
  formatRating,
  normalizeRating,
  parseRatingInput,
  ratingColor,
} from '@/utils/rating';

type Props = {
  label: string;
  /** null = not rated yet. */
  value: number | null;
  onChange: (value: number) => void;
  /** "lg" for the overall rating, "md" for the three sub-ratings. */
  size?: 'lg' | 'md';
  error?: string;
};

/**
 * 0.0–10.0 rating with one decimal. Three ways in: drag the slider, nudge with −/+,
 * or tap the number and type it (e.g. "8.3").
 */
export function RatingInput({ label, value, onChange, size = 'md', error }: Props) {
  const { colors } = useTheme();
  const [typing, setTyping] = useState<string | null>(null);
  const big = size === 'lg';
  const rated = value !== null;
  const tint = rated ? ratingColor(value) : colors.textMuted;

  const nudge = (delta: number) => {
    Haptics.selectionAsync().catch(() => {}); // a light tick per step
    onChange(normalizeRating((value ?? 5) + delta));
  };

  const commitTyping = () => {
    if (typing !== null) {
      const parsed = parseRatingInput(typing);
      if (parsed !== null) onChange(parsed);
    }
    setTyping(null);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, big ? styles.headerLg : styles.headerMd]}>
        <AppText variant={big ? 'heading' : 'label'}>{label}</AppText>
        <View style={styles.valueRow}>
          <TextInput
            value={typing ?? (rated ? formatRating(value) : '–')}
            onFocus={() => setTyping(rated ? formatRating(value) : '')}
            onChangeText={setTyping}
            onEndEditing={commitTyping}
            onSubmitEditing={commitTyping}
            keyboardType="decimal-pad"
            returnKeyType="done"
            selectTextOnFocus
            maxLength={4}
            accessibilityLabel={`${label} rating, ${rated ? formatRating(value) : 'not rated'} out of 10`}
            accessibilityHint="Type a rating from 0 to 10"
            style={[styles.valueText, big ? styles.valueLg : styles.valueMd, { color: tint }]}
          />
          <AppText variant="caption" color="textMuted">
            /10
          </AppText>
        </View>
      </View>

      <View style={styles.sliderRow}>
        <StepButton icon="remove" label={`Lower ${label} by 0.1`} onPress={() => nudge(-RATING_STEP)} />
        <Slider
          style={styles.slider}
          minimumValue={RATING_MIN}
          maximumValue={RATING_MAX}
          step={RATING_STEP}
          value={value ?? 5}
          onValueChange={(v) => onChange(normalizeRating(v))}
          minimumTrackTintColor={rated ? tint : colors.border}
          maximumTrackTintColor={colors.border}
          thumbTintColor={rated ? tint : colors.textMuted}
          accessibilityLabel={`${label} slider`}
        />
        <StepButton icon="add" label={`Raise ${label} by 0.1`} onPress={() => nudge(RATING_STEP)} />
      </View>

      {error && (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      )}
    </View>
  );
}

function StepButton({
  icon,
  label,
  onPress,
}: {
  icon: 'add' | 'remove';
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.6 : 1 },
      ]}>
      <Ionicons name={icon} size={18} color={colors.text} />
    </Pressable>
  );
}

const VALUE_LG = 40;
const VALUE_MD = 22;
const DIGIT_HEADROOM = 0.992 - 0.712;

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // DM Sans Bold's line box rises 0.992 em above the baseline but its digits only 0.712 em, so the
  // number carries empty space over it (~11 px at 40 pt, ~6 px at 22 pt). Pulling the header up by
  // that much makes the gap above the number match the card's padding below the slider, and the
  // gap between stacked ratings match the card's gap.
  headerLg: { marginTop: -Math.round(VALUE_LG * DIGIT_HEADROOM) },
  headerMd: { marginTop: -Math.round(VALUE_MD * DIGIT_HEADROOM) },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  valueText: { fontFamily: fonts.bold, fontVariant: ['tabular-nums'], textAlign: 'right', padding: 0 },
  valueLg: { fontSize: VALUE_LG, minWidth: 80 },
  valueMd: { fontSize: VALUE_MD, minWidth: 48 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  slider: { flex: 1, height: 40 },
  step: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
