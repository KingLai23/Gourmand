import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { FilterChip } from '@/components/FilterChip';
import { AreaSheet } from '@/components/map/AreaSheet';
import { setMapArea, useMapArea } from '@/hooks/useMapArea';
import { useAuth } from '@/lib/auth';
import { getCurrentPoint } from '@/lib/location';
import { spacing } from '@/theme/tokens';

type Props = {
  /** Text at the end of the row, like "7 places". */
  trailing?: string;
  /** "Near" before the chips (the review picker). */
  prefix?: string;
};

/**
 * "Near me" and "Area or address": where the map is looking. Opens the Search near sheet. Without an
 * account only "Near me": typing an area searches Google, which is for signed-in people (2026-12-18).
 */
export function AreaChips({ trailing, prefix }: Props) {
  const area = useMapArea();
  const signedIn = useAuth().session !== null;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const nearMe = async () => {
    setLocating(true);
    setMessage(null);
    const result = await getCurrentPoint();
    setLocating(false);
    if (result.ok) setMapArea({ kind: 'me', label: 'Near me', ...result.point });
    else setMessage(result.message);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {prefix && (
          <AppText variant="caption" color="textMuted">
            {prefix}
          </AppText>
        )}
        <FilterChip
          label={locating ? 'Finding you…' : 'Near me'}
          icon="navigate"
          selected={area?.kind === 'me'}
          onPress={nearMe}
        />
        {signedIn && (
          <FilterChip
            label={area?.kind === 'place' ? shorten(area.label) : 'Area or address'}
            icon={area?.kind === 'place' ? 'location' : 'search'}
            selected={area?.kind === 'place'}
            onPress={() => setSheetOpen(true)}
          />
        )}
        {trailing && (
          <AppText variant="caption" color="textMuted" style={styles.trailing} numberOfLines={1}>
            {trailing}
          </AppText>
        )}
      </View>
      {message && (
        <AppText variant="caption" color="danger" accessibilityRole="alert">
          {message}
        </AppText>
      )}
      {signedIn && <AreaSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  trailing: { marginLeft: 'auto', flexShrink: 1 },
});

/** Keep a long place name from pushing the chips off screen. */
function shorten(label: string, max = 20): string {
  return label.length > max ? `${label.slice(0, max - 1).trimEnd()}…` : label;
}
