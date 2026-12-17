import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';

type Props = {
  onRetry: () => void;
  /** What couldn't load. Defaults to "Couldn’t load this". */
  title?: string;
  /** A second button, such as Go back on a screen that has nothing else to show. */
  secondary?: { label: string; onPress: () => void };
};

/** Something failed to load (usually no connection): says so and offers Try again. */
export function LoadError({ onRetry, title = 'Couldn’t load this', secondary }: Props) {
  return (
    <EmptyState
      icon="cloud-offline-outline"
      title={title}
      message="Check your connection and try again."
      action={
        <>
          <Button label="Try again" variant="secondary" onPress={onRetry} />
          {secondary && <Button label={secondary.label} variant="secondary" onPress={secondary.onPress} />}
        </>
      }
    />
  );
}
