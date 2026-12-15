import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoViewer } from '@/components/PhotoViewer';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  paths: string[];
  caption?: string;
  size?: number;
  /** Lay the photos down like prints on a table: a frame and a slight, alternating turn. */
  tilted?: boolean;
};

/** A row of square photo thumbnails; tapping one opens the full-screen viewer. */
export function PhotoStrip({ paths, caption, size = 76, tilted }: Props) {
  const { colors } = useTheme();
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
          <ReviewPhoto
            path={p}
            small
            style={[
              styles.thumb,
              { width: size, height: size },
              tilted && [
                styles.print,
                { borderColor: colors.surface, transform: [{ rotate: i % 2 ? '2deg' : '-2deg' }] },
              ],
            ]}
          />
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
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  thumb: { borderRadius: radius.md },
  print: {
    borderWidth: 3,
    borderRadius: radius.lg,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
});
