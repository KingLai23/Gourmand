import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { spacing } from '@/theme/tokens';

type Props = {
  /** Storage paths to show; null closes the viewer. */
  paths: string[] | null;
  startIndex?: number;
  onClose: () => void;
  /** Optional caption, e.g. "maya_eats · Saffron & Stone". */
  caption?: string;
};

/** Full-screen photo viewer: swipe between photos, tap ✕ (or Android back) to close. */
export function PhotoViewer({ paths, startIndex = 0, onClose, caption }: Props) {
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(startIndex);
  const open = !!paths && paths.length > 0;

  return (
    <Modal
      visible={open}
      animationType="fade"
      presentationStyle="overFullScreen"
      transparent
      statusBarTranslucent
      onShow={() => setIndex(startIndex)}
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {open && (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: startIndex * width, y: 0 }}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}>
            {paths.map((p, i) => (
              <ReviewPhoto
                key={p}
                path={p}
                contentFit="contain"
                style={{ width, height, backgroundColor: 'transparent' }}
                accessibilityLabel={`Photo ${i + 1} of ${paths.length}`}
              />
            ))}
          </ScrollView>
        )}

        <SafeAreaView style={styles.overlay} pointerEvents="box-none">
          <View style={styles.topBar}>
            <AppText variant="label" style={styles.light}>
              {open && paths.length > 1 ? `${index + 1} / ${paths.length}` : ''}
            </AppText>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close photo"
              style={styles.close}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
          {caption && (
            <AppText variant="caption" style={[styles.light, styles.caption]} numberOfLines={2}>
              {caption}
            </AppText>
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000000' },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  light: { color: '#FFFFFF' },
  caption: { padding: spacing.lg, textAlign: 'center' },
});
