import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { useDialog } from '@/hooks/useDialog';
import { PhotoPermissionError, choosePhotos, takePhoto } from '@/lib/reviewPhotos';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { REVIEW_PHOTOS_MAX, type DraftPhoto } from '@/utils/validation';

const TILE = 92;

type Props = {
  photos: DraftPhoto[];
  onChange: (photos: DraftPhoto[]) => void;
  disabled?: boolean;
};

/** Up to REVIEW_PHOTOS_MAX photos for a review: take one with the camera or pick from the library. */
export function PhotoPicker({ photos, onChange, disabled }: Props) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [dialog, showDialog] = useDialog();
  const remaining = REVIEW_PHOTOS_MAX - photos.length;

  const add = async (source: 'camera' | 'library') => {
    setBusy(true);
    try {
      const picked = source === 'camera' ? await takePhoto() : await choosePhotos(remaining);
      if (picked.length) onChange([...photos, ...picked].slice(0, REVIEW_PHOTOS_MAX));
    } catch (e) {
      if (e instanceof PhotoPermissionError) {
        showDialog({
          title: 'Camera access is off',
          message: e.message,
          cancelLabel: 'Not now',
          confirmLabel: 'Open Settings',
          onConfirm: () => Linking.openSettings(),
        });
      } else {
        showDialog({ title: 'Couldn’t add the photo', message: e instanceof Error ? e.message : 'Please try again.' });
      }
    } finally {
      setBusy(false);
    }
  };


  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {photos.map((p, i) => (
          <View key={p.key} style={styles.tile}>
            <ReviewPhoto
              path={p.kind === 'stored' ? p.path : undefined}
              localUri={p.kind === 'local' ? p.uri : undefined}
              small
              style={styles.image}
              accessibilityLabel={`Photo ${i + 1}`}
            />
            <Pressable
              onPress={() => onChange(photos.filter((x) => x.key !== p.key))}
              disabled={disabled}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Remove photo ${i + 1}`}
              style={styles.remove}>
              <Ionicons name="close" size={14} color="#FFFFFF" />
            </Pressable>
          </View>
        ))}

        {remaining > 0 && (
          <Pressable
            onPress={() => setChoosing(true)}
            disabled={busy || disabled}
            accessibilityRole="button"
            accessibilityLabel={`Add a photo, ${remaining} left`}
            style={({ pressed }) => [
              styles.tile,
              styles.add,
              { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceRaised : colors.surface },
            ]}>
            {busy ? (
              <ActivityIndicator color={colors.accentText} />
            ) : (
              <>
                <Ionicons name="camera-outline" size={26} color={colors.accentText} />
                <AppText variant="caption" color="textSecondary">
                  Add photo
                </AppText>
              </>
            )}
          </Pressable>
        )}
      </View>
      <AppText variant="caption" color="textMuted">
        Optional · up to {REVIEW_PHOTOS_MAX} photos
      </AppText>

      <ActionSheet
        visible={choosing}
        title="Add a photo"
        options={[
          { label: 'Take photo', icon: 'camera-outline', onPress: () => add('camera') },
          { label: 'Choose from library', icon: 'images-outline', onPress: () => add('library') },
        ]}
        onClose={() => setChoosing(false)}
      />
      {dialog}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { width: TILE, height: TILE },
  image: { width: TILE, height: TILE, borderRadius: radius.md },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
});
