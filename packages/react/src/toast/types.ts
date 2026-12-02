import type { Tone } from '@var-ui/core';

/** The one button a toast can carry besides dismiss, e.g. Undo. */
export type ToastAction = {
  /** Button text. */
  label: string;
  /** Runs on press. A toast in a `ToastRegion` is dismissed right after. */
  onAction: () => void;
};

export type ToastContentData = {
  title: string;
  description?: string;
  tone?: Tone;
  /** An action button (Undo, Retry) shown before dismiss. */
  action?: ToastAction;
  /**
   * Announce assertively (`role="alert"`, interrupts a screen reader) instead of politely
   * (`role="status"`). @default true for `tone: 'danger'`, false otherwise
   */
  urgent?: boolean;
};
