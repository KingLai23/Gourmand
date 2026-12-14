import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  /** Font size; line height follows. Defaults to the wordmark style (26). */
  size?: number;
  style?: StyleProp<TextStyle>;
};

/** "gourmand." in Fraunces italic, with the full stop in the accent color. */
export function Wordmark({ size, style }: Props) {
  const { colors } = useTheme();
  const sized = size ? { fontSize: size, lineHeight: Math.round(size * 1.25) } : null;
  return (
    <AppText
      variant="wordmark"
      accessibilityRole="header"
      accessibilityLabel="Gourmand"
      style={[styles.text, sized, style]}>
      gourmand<AppText variant="wordmark" style={[sized, { color: colors.accentText }]}>.</AppText>
    </AppText>
  );
}

const styles = StyleSheet.create({
  text: { letterSpacing: -0.3 },
});
