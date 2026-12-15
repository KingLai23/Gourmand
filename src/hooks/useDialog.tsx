import { useCallback, useState, type ReactElement } from 'react';

import { ConfirmDialog } from '@/components/ConfirmDialog';

export type DialogOptions = {
  title: string;
  message?: string;
  /** Defaults to "OK". */
  confirmLabel?: string;
  /** Leave out for a message with only an OK button. */
  cancelLabel?: string;
  destructive?: boolean;
  /** Runs after the dialog has started to close. Cancel, back and a tap outside only close it. */
  onConfirm?: () => void;
};

/**
 * The app's replacement for Alert.alert: `show({ title, message, ... })` opens a ConfirmDialog.
 * Render the returned element in the same screen. A screen shown as a modal (the review form) must
 * present its own dialog, because iOS presents a modal only from the screen on top.
 */
export function useDialog(): [ReactElement, (options: DialogOptions) => void] {
  // Kept after closing, so the card's text doesn't vanish while it fades out.
  const [options, setOptions] = useState<DialogOptions | null>(null);
  const [visible, setVisible] = useState(false);

  const show = useCallback((next: DialogOptions) => {
    setOptions(next);
    setVisible(true);
  }, []);

  const element = (
    <ConfirmDialog
      visible={visible}
      title={options?.title ?? ''}
      message={options?.message}
      confirmLabel={options?.confirmLabel ?? 'OK'}
      cancelLabel={options?.cancelLabel ?? null}
      destructive={options?.destructive}
      onCancel={() => setVisible(false)}
      onConfirm={() => {
        setVisible(false);
        options?.onConfirm?.();
      }}
    />
  );
  return [element, show];
}
