import { Image, type ImageContentFit, type ImageStyle } from 'expo-image';
import { useState } from 'react';
import type { StyleProp } from 'react-native';

import { useAuth } from '@/lib/auth';
import { reviewPhotoSource } from '@/lib/reviewPhotos';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  /** Storage path in the review-photos bucket, or a local file URI for a photo not yet uploaded. */
  path?: string;
  localUri?: string;
  /**
   * Load the photo's small copy (about 800 px) instead of the full one: for cards, strips and
   * thumbnails, never for a photo shown across the screen. Photos uploaded before small copies
   * existed fall back to the full photo.
   */
  small?: boolean;
  style?: StyleProp<ImageStyle>;
  contentFit?: ImageContentFit;
  accessibilityLabel?: string;
  onError?: () => void;
};

/** A review photo: downloads from the private bucket with the signed-in user's token. */
export function ReviewPhoto({
  path,
  localUri,
  small = false,
  style,
  contentFit = 'cover',
  accessibilityLabel,
  onError,
}: Props) {
  const { colors } = useTheme();
  const { session } = useAuth();
  // Set when the small copy is missing; the full photo is tried next.
  const [noSmallCopy, setNoSmallCopy] = useState<string | null>(null);
  const useSmall = small && !!path && noSmallCopy !== path;
  const source = localUri ? { uri: localUri } : path ? reviewPhotoSource(path, session?.access_token, useSmall) : null;
  if (!source) return null;

  return (
    <Image
      source={source}
      style={[{ backgroundColor: colors.surfaceRaised }, style]}
      contentFit={contentFit}
      transition={150}
      cachePolicy="memory-disk"
      recyclingKey={path ?? localUri}
      onError={() => {
        if (useSmall && path) setNoSmallCopy(path);
        else onError?.();
      }}
      accessibilityLabel={accessibilityLabel ?? 'Review photo'}
      accessibilityIgnoresInvertColors
    />
  );
}
