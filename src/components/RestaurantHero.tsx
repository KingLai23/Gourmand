import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { PhotoCover } from '@/components/PhotoCover';
import { PhotoViewer } from '@/components/PhotoViewer';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { radius, spacing } from '@/theme/tokens';

const PHOTO_HEIGHT = 220;
// Shorter without a photo: the monogram is a placeholder, not a picture to look at.
const MONOGRAM_HEIGHT = 140;

/**
 * The top of a restaurant page: the newest review photo, which opens every photo from this
 * restaurant's reviews. With no photo it shows the place's monogram tile, like every card in the
 * app does, so the page never starts bare. A photo that won't load becomes the monogram at the
 * photo's height, so nothing below moves.
 */
export function RestaurantHero({ paths, name }: { paths: string[]; name: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  if (paths.length === 0 || failed) {
    return (
      <PhotoCover
        path={null}
        name={name}
        letterSize={56}
        style={[styles.image, { height: failed ? PHOTO_HEIGHT : MONOGRAM_HEIGHT }]}
      />
    );
  }

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={`See all ${paths.length} ${paths.length === 1 ? 'photo' : 'photos'}`}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <ReviewPhoto path={paths[0]} style={styles.image} onError={() => setFailed(true)} />
        <View style={styles.count}>
          <Ionicons name="images-outline" size={14} color="#FFFFFF" />
          <AppText variant="caption" style={styles.countText}>
            {paths.length} {paths.length === 1 ? 'photo' : 'photos'}
          </AppText>
        </View>
      </Pressable>
      <PhotoViewer paths={open ? paths : null} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: PHOTO_HEIGHT, borderRadius: radius.lg, overflow: 'hidden' },
  count: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  countText: { color: '#FFFFFF' },
});
