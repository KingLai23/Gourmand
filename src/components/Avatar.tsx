import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { uri: string | null | undefined; name: string; size?: number };

/** A round profile picture, or the first letter of the username when there isn't one. */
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
    <View style={[shape, styles.fallback, { backgroundColor: colors.surfaceRaised }]}>
      <AppText
        variant={size >= 56 ? 'title' : 'label'}
        color="textSecondary"
        style={size >= 56 ? { fontSize: size * 0.42, lineHeight: size * 0.5 } : undefined}>
        {name.charAt(0).toUpperCase()}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
});
