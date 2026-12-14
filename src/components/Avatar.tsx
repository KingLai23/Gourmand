import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

type Props = { uri: string | null | undefined; name: string; size?: number };

/** A round profile picture, or the username's first letter on the accent when there isn't one. */
export function Avatar({ uri, name, size = 36 }: Props) {
  const { colors } = useTheme();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={shape}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[shape, styles.fallback, { backgroundColor: colors.accent }]}>
      <AppText
        style={[
          styles.initial,
          { color: colors.onAccent, fontSize: Math.round(size * 0.46), lineHeight: Math.round(size * 0.6) },
        ]}>
        {name.charAt(0).toUpperCase()}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.bold },
});
