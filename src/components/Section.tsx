import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

type Props = {
  title: string;
  /** A small text action on the right of the heading, e.g. "See all". */
  action?: { label: string; onPress: () => void; accessibilityLabel?: string };
  /** Something else on the right of the heading, e.g. a button. */
  trailing?: ReactNode;
  children: ReactNode;
};

/**
 * A titled block of a screen. The heading sits close to its own content; screens put more space
 * between sections (spacing.xl) than inside them, so each heading clearly belongs to what follows.
 */
export function Section({ title, action, trailing, children }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <AppText variant="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        {action && (
          <Pressable
            onPress={action.onPress}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={action.accessibilityLabel ?? action.label}>
            <AppText variant="label" style={{ color: colors.accentText }}>
              {action.label}
            </AppText>
          </Pressable>
        )}
        {trailing}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  // Above what follows, so a sideways row reaching up for its Christmas snow never covers the links here.
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, zIndex: 1 },
  title: { flexShrink: 1 },
});
