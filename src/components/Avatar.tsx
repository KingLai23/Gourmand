import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { findAvatarChoice } from '@/utils/avatars';

type Props = {
  /** The Google photo (`profiles.avatar_url`). */
  uri: string | null | undefined;
  /** One of Gourmand's own pictures (`profiles.avatar_choice`); wins over the Google photo. */
  choice?: string | null;
  name: string;
  size?: number;
};

/**
 * A round profile picture: the Gourmand picture the person chose, else their Google photo, else
 * the username's first letter on the accent.
 */
export function Avatar({ uri, choice, name, size = 36 }: Props) {
  const { colors } = useTheme();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  const picked = findAvatarChoice(choice);
  if (picked || uri) {
    return (
      <Image
        source={picked ? picked.source : { uri }}
        style={shape}
        contentFit="cover"
        transition={picked ? 0 : 150}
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
