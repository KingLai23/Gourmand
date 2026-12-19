import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { SnowCaps } from '@/components/Christmas';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  username: string;
  avatarUrl: string | null;
  avatarChoice?: string | null;
  subtitle?: string;
  onPress?: () => void;
  /** Hold: more about this person (also the screen reader's "More" action). */
  onLongPress?: () => void;
  /** Shown on the right, e.g. an Add button. Without one, a chevron shows when tappable. */
  accessory?: ReactNode;
  /** Inside a box of its own (a folded group): no card, only the pressed tint. */
  flat?: boolean;
};

/**
 * A person in a list: picture, username and an optional line under it. With an accessory, the
 * person and the accessory are two separate buttons, so screen readers can reach both (one
 * button around both would hide the accessory).
 */
export function PersonRow({ username, avatarUrl, avatarChoice, subtitle, onPress, onLongPress, accessory, flat }: Props) {
  const { colors } = useTheme();
  const [pressed, setPressed] = useState(false);
  return (
    <View
      style={[
        styles.row,
        flat
          ? { backgroundColor: pressed ? colors.surfaceRaised : 'transparent' }
          : [styles.card, { backgroundColor: pressed ? colors.surfaceRaised : colors.surface, borderColor: colors.border }],
      ]}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={subtitle ? `${username}, ${subtitle}` : username}
        accessibilityHint={onPress ? (onLongPress ? 'Opens their profile. Hold for more.' : 'Opens their profile') : undefined}
        accessibilityActions={onLongPress ? [{ name: 'longpress', label: 'More' }] : undefined}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && onLongPress?.()}
        style={styles.person}>
        <Avatar uri={avatarUrl} choice={avatarChoice} name={username} size={44} />
        <View style={styles.text}>
          <AppText variant="subheading" numberOfLines={1}>
            {username}
          </AppText>
          {subtitle && (
            <AppText variant="caption" color="textMuted" numberOfLines={1}>
              {subtitle}
            </AppText>
          )}
        </View>
        {!accessory && onPress && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
      </Pressable>
      {accessory}
      {/* Snow only: the right side holds buttons, so no Christmas friend here. */}
      {!flat && <SnowCaps id={username} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingRight: spacing.md,
  },
  card: { borderRadius: radius.lg, borderWidth: 1 },
  // The person part reaches the row's edges, so the whole left of the row is the button.
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, paddingRight: 0 },
  text: { flex: 1, gap: 2 },
});
