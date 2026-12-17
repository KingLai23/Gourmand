import { StyleSheet, View } from 'react-native';

import { useAcceptFollower, useConnections, useFollow, useRemoveFollower } from '@/api/follows';
import { PillButton, PillStatus, RoundIconButton } from '@/components/PillButton';
import { useDialog } from '@/hooks/useDialog';
import { relationshipWith } from '@/utils/follows';

/**
 * Following someone, for the right of their row: Follow (or Follow back, when they follow you),
 * then Requested while they decide, then Following. Unfollowing and cancelling are on their profile
 * and in the Followers tab, behind a hold, so they can't happen by a stray tap in a list.
 */
export function FollowAction({ userId, username }: { userId: string; username: string }) {
  const connections = useConnections();
  const rel = connections.data ? relationshipWith(connections.data, userId) : undefined;
  const follow = useFollow();
  const [dialog, showDialog] = useDialog();

  if (rel?.outgoing === 'accepted') {
    return <PillStatus label="Following" icon="checkmark" accessibilityLabel={`You follow ${username}`} />;
  }
  if (rel?.outgoing === 'pending') {
    return (
      <PillStatus label="Requested" icon="time-outline" accessibilityLabel={`You asked to follow ${username}`} />
    );
  }
  const label = rel?.incoming === 'accepted' ? 'Follow back' : 'Follow';
  return (
    <>
      <PillButton
        label={label}
        icon="person-add"
        accessibilityLabel={`${label} ${username}`}
        // Until the follows load, it can't tell which this should be. If they fail to load, Follow
        // still works: asking again when you already have is harmless.
        loading={follow.isPending || connections.isLoading}
        onPress={() =>
          follow.mutate(userId, {
            onError: (e) => showDialog({ title: `Couldn’t follow ${username}`, message: e.message }),
          })
        }
      />
      {dialog}
    </>
  );
}

/** Accept or decline someone's request to follow you. */
export function RequestActions({ userId, username }: { userId: string; username: string }) {
  const accept = useAcceptFollower();
  const decline = useRemoveFollower();
  const [dialog, showDialog] = useDialog();
  const busy = accept.isPending || decline.isPending;
  const onError = (e: Error) => showDialog({ title: 'Something went wrong', message: e.message });

  return (
    <View style={styles.actions}>
      <PillButton
        label="Accept"
        accessibilityLabel={`Accept ${username}’s request to follow you`}
        loading={accept.isPending}
        onPress={() => !busy && accept.mutate(userId, { onError })}
      />
      <RoundIconButton
        icon="close"
        accessibilityLabel={`Decline ${username}’s request to follow you`}
        loading={decline.isPending}
        disabled={accept.isPending}
        onPress={() => decline.mutate(userId, { onError })}
      />
      {dialog}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
