import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Wordmark } from '@/components/Wordmark';

/** The wordmark at the top of a tab, with an optional control on the right. */
export function TopBar({ trailing }: { trailing?: ReactNode }) {
  return (
    <View style={styles.bar}>
      <Wordmark />
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
});
