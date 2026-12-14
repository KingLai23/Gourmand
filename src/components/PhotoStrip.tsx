import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoViewer } from '@/components/PhotoViewer';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { radius, spacing } from '@/theme/tokens';

type Props = { paths: string[]; caption?: string; size?: number };

/** A row of square photo thumbnails; tapping one opens the full-screen viewer. */
export function PhotoStrip({ paths, caption, size = 76 }: Props) {
  const [openAt, setOpenAt] = useState<number | null>(null);
  if (paths.length === 0) return null;

  return (
    <View style={styles.row}>
      {paths.map((p, i) => (
        <Pressable
          key={p}
          onPress={() => setOpenAt(i)}
          accessibilityRole="imagebutton"
          accessibilityLabel={`Open photo ${i + 1} of ${paths.length}`}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
          <ReviewPhoto path={p} style={[styles.thumb, { width: size, height: size }]} />
        </Pressable>
      ))}
      <PhotoViewer
        paths={openAt === null ? null : paths}
        startIndex={openAt ?? 0}
        caption={caption}
        onClose={() => setOpenAt(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  thumb: { borderRadius: radius.sm },
});
