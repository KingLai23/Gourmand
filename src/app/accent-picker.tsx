import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ColorPicker, { BrightnessSlider, Panel3, Preview } from 'reanimated-color-picker';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { normalizeHex } from '@/utils/color';

/** Color wheel sheet for choosing any accent color. */
export default function AccentPickerScreen() {
  const { colors, accent, setAccent } = useTheme();
  // `wheelValue` drives the picker; `picked` is what the user has chosen so far.
  const [wheelValue, setWheelValue] = useState(accent);
  const [picked, setPicked] = useState(accent);
  const [hexText, setHexText] = useState(accent);
  const [hexFocused, setHexFocused] = useState(false);
  // The field always holds the latest choice: the wheel writes its colour there, and so does typing.
  const typedHex = normalizeHex(hexText);
  const hexValid = typedHex !== null;
  // Say what's wrong once a whole code is typed, or the field is left, not at every keystroke.
  const showHexError = !hexValid && (hexText.trim().length >= 7 || !hexFocused);
  // The wheel sizes itself from its width (it's square), so give it a definite pixel width.
  const { width: screenWidth } = useWindowDimensions();
  const wheelSize = Math.min(screenWidth - spacing.lg * 2, 340);

  const applyTypedHex = () => {
    const hex = normalizeHex(hexText);
    if (!hex) return;
    setWheelValue(hex);
    setPicked(hex);
    setHexText(hex);
  };

  return (
    // The sheet is a separate native screen, so gestures need their own root view here.
    <GestureHandlerRootView style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="automatic">

        <ColorPicker
          value={wheelValue}
          onCompleteJS={({ hex }) => {
            const normalized = normalizeHex(hex.slice(0, 7)) ?? picked;
            setPicked(normalized);
            setHexText(normalized);
          }}
          style={styles.picker}>
          <Preview style={styles.preview} hideInitialColor />
          <Panel3
            style={[styles.wheel, { width: wheelSize, height: wheelSize }]}
            centerChannel="saturation"
            thumbSize={28}
          />
          <AppText variant="label" color="textSecondary">
            Brightness
          </AppText>
          <BrightnessSlider style={styles.slider} />
        </ColorPicker>

        <View style={styles.hexRow}>
          <AppText variant="label">Hex</AppText>
          <TextInput
            value={hexText}
            onChangeText={setHexText}
            onSubmitEditing={applyTypedHex}
            onFocus={() => setHexFocused(true)}
            onBlur={() => {
              setHexFocused(false);
              applyTypedHex();
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={7}
            accessibilityLabel="Hex color code"
            accessibilityHint={showHexError ? 'Not a valid code. Use one like #D33C24.' : undefined}
            style={[
              styles.hexInput,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: showHexError ? colors.danger : colors.border,
              },
            ]}
          />
        </View>
        {showHexError && (
          <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
            That isn’t a color code. Use one like #D33C24.
          </AppText>
        )}

        <Button
          label="Use this color"
          icon="checkmark"
          disabled={!hexValid}
          onPress={() => {
            // What's in the field, even if it was typed and never confirmed with return.
            setAccent(typedHex ?? picked);
            router.back();
          }}
        />
      </ScrollView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
  picker: { gap: spacing.lg },
  preview: { height: 48, borderRadius: radius.md },
  wheel: { alignSelf: 'center' },
  slider: { borderRadius: radius.pill },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hexInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
});
