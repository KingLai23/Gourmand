import type { ImageStyle } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';

import { AppText } from '@/components/AppText';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { monogram } from '@/utils/monogram';

type Props = {
  /** A reviewer's photo, or null when there is none. */
  path: string | null | undefined;
  /** The restaurant's name: its monogram stands in for a missing photo. */
  name: string;
  letterSize: number;
  style: StyleProp<ImageStyle>;
  /** Read out for the photo. Defaults to "Photo of <name>". */
  accessibilityLabel?: string;
  /** Load the small copy (see ReviewPhoto): for covers on cards, not across the screen. */
  small?: boolean;
};

/**
 * A place's photo, or its monogram on a plain tile when nobody has posted one or it won't load,
 * so cards with and without photos line up. Give it a `key` of the path so a new path retries.
 */
export function PhotoCover({ path, name, letterSize, style, accessibilityLabel, small }: Props) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  if (path && !failed) {
    return (
      <ReviewPhoto
        path={path}
        small={small}
        style={style}
        accessibilityLabel={accessibilityLabel ?? `Photo of ${name}`}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <View
      style={[style, styles.tile, { backgroundColor: colors.surfaceRaised }]}
      // The name is already on the card; the monogram is decoration.
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden>
      <AppText
        style={{
          fontFamily: fonts.bold,
          fontSize: letterSize,
          lineHeight: Math.round(letterSize * 1.2),
          color: colors.accentText,
        }}>
        {monogram(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
});
