import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  username: string;
  avatarUrl: string | null;
  avatarChoice?: string | null;
  subtitle?: string;
  onPress?: () => void;
  /** Shown on the right, e.g. an Add button. Without one, a chevron shows when tappable. */
  accessory?: ReactNode;
};

/** A person in a list: picture, username and an optional line under it. */
export function PersonRow({ username, avatarUrl, avatarChoice, subtitle, onPress, accessory }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={subtitle ? `${username}, ${subtitle}` : username}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
          borderColor: colors.border,
        },
      ]}>
      <Avatar uri={avatarUrl} choice={avatarChoice} name={username} size={44} />
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1}>
          {username}
        </AppText>
        {subtitle && (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {subtitle}
          </AppText>
        )}
      </View>
      {accessory ?? (onPress && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 2 },
});
