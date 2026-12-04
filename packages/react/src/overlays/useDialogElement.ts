import {
  createElement,
  useEffect,
  useLayoutEffect,
  useRef,
  type MutableRefObject,
  type ReactElement,
  type RefCallback,
} from 'react';
import { flushSync } from 'react-dom';
import type { OverlayOpenChangeReason } from './changeEvent';
import type { OverlayRoot } from './useOverlayRoot';
import { useMountedWhileAnimating } from './useMountedWhileAnimating';

export type UseDialogElementOptions = {
  /**
   * Whether a press on the backdrop (a `pointerdown` and a `click`, both landing on the `<dialog>`
   * itself) requests a close with reason `outside-press`. Escape is native and always reported.
   * @default true
   */
  dismissable?: boolean;
};

export type DialogElement = {
  /** Put on the `<dialog>` (merge with the consumer's ref via `useMergedRef`). Stable. */
  ref: RefCallback<HTMLDialogElement>;
  /** The attached `<dialog>`. */
  element: HTMLDialogElement | null;
  /**
   * Render the dialog's children only while this is `true`: open plus the CSS exit
   * (`useMountedWhileAnimating`), and only once the `<dialog>` is attached.
   */
  mounted: boolean;
  /**
   * Render as the `<dialog>`'s first child, before the content. It calls `showModal()` in a layout
   * effect that React commits before the content's, so a React `autoFocus` (applied when the
   * content commits, not as an attribute) lands on a dialog that is already shown and wins over
   * `showModal()`'s own initial focus. Renders nothing.
   */
  opener: ReactElement;
};

/**
 * `open` -> `showModal()`, idempotent (StrictMode double effects, an already-open dialog). Records
 * where `showModal()` put focus in `shownFocus`.
 */
function showIfOpen(
  element: Element | null,
  open: boolean,
  shownFocus: MutableRefObject<Element | null | undefined>,
): void {
  if (open && element instanceof HTMLDialogElement && element.isConnected && !element.open) {
    element.showModal();
    shownFocus.current = document.activeElement;
  }
}

/**
 * Layout effects commit children first and siblings in order, so this one (the `<dialog>`'s first
 * child) runs before the content's: the content's `autoFocus` then focuses a shown dialog. Without
 * it, React's `.focus()` hits a closed (`display: none`) dialog and `showModal()` focuses the first
 * focusable (the header's close button) instead.
 */
function DialogOpener({
  dialog,
  open,
  shownFocus,
}: {
  dialog: Element | null;
  open: boolean;
  shownFocus: MutableRefObject<Element | null | undefined>;
}): null {
  useLayoutEffect(() => {
    showIfOpen(dialog, open, shownFocus);
  }, [dialog, open, shownFocus]);
  return null;
}

/** An Escape keydown more recent than this explains a `cancel` event (ms). */
const GESTURE_WINDOW = 500;

type Gesture = { event: Event; reason: OverlayOpenChangeReason };

/** An Escape keydown, with the nested overlays that were open when it arrived. */
type EscapeGesture = Gesture & { nested: Element[] };

/** Popovers and dialogs rendered inside `element` that are open right now. */
function openNested(element: HTMLElement): Element[] {
  try {
    return Array.from(element.querySelectorAll('[popover]:popover-open, dialog[open]'));
  } catch {
    return [];
  }
}

/** Still open (a `dialog[open]` or a showing popover)? */
function isOpenOverlay(el: Element): boolean {
  if (!el.isConnected) return false;
  try {
    return el.matches('[popover]:popover-open, dialog[open]');
  } catch {
    return true;
  }
}

/**
 * Drives a native modal `<dialog>` from an overlay root.
 *
 * - `root.open` -> `showModal()` / `close()` (layout effect; guarded, so StrictMode double effects
 *   and a dialog that is already open or closed are no-ops; nothing is closed on cleanup because
 *   an unmounted dialog leaves the top layer by itself).
 * - Native signals -> `root.setOpen(false, { reason, event })`, the reason read from the signal
 *   (never `'unknown'`):
 *   - `cancel` after an Escape keydown -> `escape-key`; `cancel` otherwise (`requestClose()`, a
 *     back gesture) -> `imperative`. We always `preventDefault()` the `cancel` and let `open` drive
 *     the close, so `details.cancel()` and a controlled `open={true}` simply keep the dialog open.
 *   - `pointerdown` then `click` both targeting the `<dialog>` (the backdrop; the recipe must not
 *     pad the `<dialog>` itself) -> `outside-press`, only when `dismissable`.
 *   - `close` without a request (`<form method="dialog">`, a non-cancelable Escape, `close()` called
 *     by someone else) -> `close-press` after a click inside the dialog, else `imperative`.
 *     If the consumer keeps `open` true, the dialog is re-shown with `showModal()`.
 *     `setOpen` is committed with `flushSync` before that `close` runs, so an accepted close
 *     (whose `open` is now false) is not re-shown on the stale pre-render value.
 * - Focus: native. `showModal()` moves focus to `[autofocus]`/the first focusable and `close()`
 *   returns it to the element that was focused before; nothing is written here. Render `opener`
 *   first inside the `<dialog>` so a React `autoFocus` in the content wins (see `opener`).
 * - Reasons that start at the trigger (`trigger-press`) come from `root.triggerPress`; prop changes
 *   and `root.setOpen(...)` default to `imperative`.
 *
 * Veto limit: Chromium lets a page cancel Escape once per user activation. A second Escape with no
 * activation in between fires a non-cancelable `cancel` and the dialog closes natively; the root
 * still reports it (`details.cancel()` is honored) and re-shows the dialog if `open` stays true,
 * so the state is right, but a focus return and a `close` event happen in between. Backdrop,
 * close-button and imperative requests never go through the native close, so their veto is exact.
 */
export function useDialogElement(
  root: OverlayRoot,
  { dismissable = true }: UseDialogElementOptions = {},
): DialogElement {
  const { open, popupRef, setPopupEl } = root;
  const element = root.popupEl as HTMLDialogElement | null;

  const latest = useRef({ root, open, dismissable });
  /** Where `showModal()` put focus in this commit; `undefined` when it did not run. */
  const shownFocus = useRef<Element | null | undefined>(undefined);
  useLayoutEffect(() => {
    latest.current = { root, open, dismissable };
  });

  // open -> native state. `opener` usually opened it already, before the content committed.
  useLayoutEffect(() => {
    if (!element?.isConnected) return;
    if (open) showIfOpen(element, open, shownFocus);
    else if (element.open) element.close();
    const focused = shownFocus.current;
    shownFocus.current = undefined;
    // An `autofocus` attribute set after `opener` ran (a ref callback in the content) still wins,
    // unless a React `autoFocus` already moved focus away from where `showModal()` put it.
    if (focused === undefined || document.activeElement !== focused) return;
    const target = element.querySelector('[autofocus]');
    if (target instanceof HTMLElement && target !== focused) target.focus();
  }, [element, open]);

  useEffect(() => {
    if (!element) return undefined;
    let escape: EscapeGesture | null = null;
    let click: Gesture | null = null;
    let pressedBackdrop = false;
    // A non-cancelable `cancel` already reported its request; its `close` must not report again.
    let reported = false;

    const reshowIfStillOpen = () => {
      if (latest.current.open && element.isConnected && !element.open) element.showModal();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        escape = { event, reason: 'escape-key', nested: openNested(element) };
      }
    };
    const onDocumentClick = (event: MouseEvent) => {
      if (event.target instanceof Node && element.contains(event.target)) {
        click = { event, reason: 'close-press' };
      }
    };

    const onCancel = (event: Event) => {
      const stash =
        escape && event.timeStamp - escape.event.timeStamp < GESTURE_WINDOW ? escape : null;
      escape = null;
      // Keep the dialog open; `open` decides. (Ignored when the browser made it non-cancelable.)
      event.preventDefault();
      reported = !event.cancelable;
      // The Escape already closed a nested popover/dialog: Chromium puts a close watcher that was
      // created without a user activation (a popover opened by a timer, a controlled `open`, or
      // `showPopover()` outside an input event) in the group of the previous one, so ONE Escape
      // closes both and fires this `cancel` after the nested overlay's hide. The key belonged to
      // the nested overlay: keep this dialog open and report nothing.
      if (stash && stash.nested.some((el) => !isOpenOverlay(el))) return;
      // Commit before the browser's non-cancelable close. Otherwise `onClose` still sees the
      // pre-render `open` and calls `showModal()` on a close the consumer just accepted.
      flushSync(() => {
        latest.current.root.setOpen(false, {
          reason: stash?.reason ?? 'imperative',
          event: stash?.event ?? event,
        });
      });
    };

    const onClose = (event: Event) => {
      // Reopened in the meantime (StrictMode, veto re-show), or closed by our own `close()`.
      if (element.open) return;
      const wasReported = reported;
      reported = false;
      if (!latest.current.open) return;
      if (!wasReported) {
        const stash =
          click && event.timeStamp - click.event.timeStamp < GESTURE_WINDOW ? click : null;
        click = null;
        // Commit first, so the re-show below reads the consumer's decision: an accepted close is
        // now `open` false, while a veto or a controlled parent that keeps `open={true}` is not.
        flushSync(() => {
          latest.current.root.setOpen(false, {
            reason: stash?.reason ?? 'imperative',
            event: stash?.event ?? event,
          });
        });
      }
      reshowIfStillOpen();
    };

    const onPointerDown = (event: PointerEvent) => {
      pressedBackdrop = event.target === element && !insideBox(element, event);
    };
    const onClick = (event: MouseEvent) => {
      const pressed = pressedBackdrop;
      pressedBackdrop = false;
      if (!pressed || event.target !== element || !latest.current.dismissable) return;
      latest.current.root.setOpen(false, { reason: 'outside-press', event });
    };

    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('click', onDocumentClick, true);
    element.addEventListener('cancel', onCancel);
    element.addEventListener('close', onClose);
    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('click', onDocumentClick, true);
      element.removeEventListener('cancel', onCancel);
      element.removeEventListener('close', onClose);
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('click', onClick);
    };
  }, [element]);

  const mountedWhileAnimating = useMountedWhileAnimating(popupRef, open);
  return {
    ref: setPopupEl,
    element,
    // Wait for the `<dialog>` to attach (an initially open dialog's first commit), so the content
    // mounts after `opener` can reach it.
    mounted: mountedWhileAnimating && element !== null,
    opener: createElement(DialogOpener, { dialog: element, open, shownFocus }),
  };
}

/** A press inside the dialog's own box (for example its padding) is content, not the backdrop. */
function insideBox(element: HTMLElement, event: PointerEvent): boolean {
  const rect = element.getBoundingClientRect();
  return (
    rect.width > 0 &&
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom
  );
}
