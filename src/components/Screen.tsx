import { useScrollToTop } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { ScrollFade, useScrollFade } from '@/components/ScrollFade';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

type Props = {
  children: ReactNode;
  /** Wrap content in a ScrollView. Leave false for screens that render their own FlatList. */
  scroll?: boolean;
  /** Safe-area edges to pad. Tab screens pad the top only; the tab bar handles the bottom. */
  edges?: Edge[];
  contentStyle?: ViewStyle;
  /** Called with the scroll position as a scrolling screen moves. */
  onScrollY?: (y: number) => void;
  /** Drawn over the whole screen, above the content and not scrolling with it (Settings' snow). */
  overlay?: ReactNode;
};

/** Themed full-screen container with safe-area padding. */
export function Screen({ children, scroll = false, edges = ['top'], contentStyle, onScrollY, overlay }: Props) {
  const { colors } = useTheme();
  // On a tab, tapping that tab again scrolls back to the top. Elsewhere it never fires.
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);
  const fade = useScrollFade();
  const content = scroll ? (
    <ScrollFade scrollY={fade.scrollY}>
      <ScrollView
        ref={scrollRef}
        onScroll={(e) => {
          fade.onScroll(e);
          onScrollY?.(e.nativeEvent.contentOffset.y);
        }}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        // iOS 26 headers and tab bars are translucent: start content below them and let it scroll under.
        contentInsetAdjustmentBehavior="automatic">
        {children}
      </ScrollView>
    </ScrollFade>
  ) : (
    <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: colors.background }]}>
      {content}
      {overlay}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
});
