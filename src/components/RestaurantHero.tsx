import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { PhotoViewer } from '@/components/PhotoViewer';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { radius, spacing } from '@/theme/tokens';

/**
 * Big photo at the top of a restaurant page: the newest review photo. Tapping it opens every
 * photo from this restaurant's reviews. Renders nothing when nobody has posted a photo.
 */
export function RestaurantHero({ paths }: { paths: string[] }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  if (paths.length === 0 || failed) return null;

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
  image: { width: '100%', height: 220, borderRadius: radius.lg },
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
