import { Image, type ImageContentFit, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

import { useAuth } from '@/lib/auth';
import { reviewPhotoSource } from '@/lib/reviewPhotos';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  /** Storage path in the review-photos bucket, or a local file URI for a photo not yet uploaded. */
  path?: string;
  localUri?: string;
  style?: StyleProp<ImageStyle>;
  contentFit?: ImageContentFit;
  accessibilityLabel?: string;
  onError?: () => void;
};

/** A review photo: downloads from the private bucket with the signed-in user's token. */
export function ReviewPhoto({ path, localUri, style, contentFit = 'cover', accessibilityLabel, onError }: Props) {
  const { colors } = useTheme();
  const { session } = useAuth();
  const source = localUri ? { uri: localUri } : path ? reviewPhotoSource(path, session?.access_token) : null;
  if (!source) return null;

  return (
    <Image
      source={source}
      style={[{ backgroundColor: colors.surfaceRaised }, style]}
      contentFit={contentFit}
      transition={150}
      recyclingKey={path ?? localUri}
      onError={onError}
      accessibilityLabel={accessibilityLabel ?? 'Review photo'}
      accessibilityIgnoresInvertColors
    />
  );
}
