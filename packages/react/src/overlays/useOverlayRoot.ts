import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type RefCallback,
} from 'react';
import {
  createOverlayChangeDetails,
  inferOverlayCloseReason,
  type OverlayChangeEventDetails,
  type OverlayOpenChangeHandler,
  type OverlayOpenChangeReason,
} from './changeEvent';

export type UseOverlayRootOptions = {
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state when uncontrolled. @default false */
  defaultOpen?: boolean;
  /** Called when the overlay requests to open or close. `details.cancel()` vetoes the change. */
  onOpenChange?: OverlayOpenChangeHandler;
};

/** Optional explicit cause of a change; wins over anything observed from the DOM. */
export type OverlayRequestOptions = {
  reason?: OverlayOpenChangeReason;
  event?: Event | null;
};

export type OverlayRoot = {
  /** The requested open state (flips immediately on open and close). */
  open: boolean;
  /**
   * A stable, unique id for the popup element (`useId`). Native popover shells put it on the
   * popup so triggers can reference it (`popovertarget`, `aria-describedby`, `aria-details`).
   */
  popupId: string;
  /**
   * Trigger `onClick`/`onPress` handler for native shells: toggles with reason `trigger-press`
   * and the press event (`details.cancel()` vetoes it).
   */
  triggerPress: (event?: { nativeEvent?: Event } | Event | null) => boolean;
  /**
   * Requests a change with an explicit cause (`'imperative'` unless given). Returns `false` when
   * the handler vetoed it with `details.cancel()` or nothing would change.
   */
  setOpen: (next: boolean, options?: OverlayRequestOptions) => boolean;
  /**
   * Change handler for react-aria state that drives the root (the Menu's react-aria menu state,
   * RAC `Select` / `ComboBox` popups): the reason is derived from the observed DOM event, not
   * forced to `'imperative'`.
   */
  onStateChange: (next: boolean) => void;
  /** `setOpen(false, options)`; this is what `OverlayCloseContext` carries. */
  close: (options?: OverlayRequestOptions) => boolean;
  /** Stable callback refs: pass to the element (or merge with `useMergedRef`). */
  setPopupEl: RefCallback<HTMLElement>;
  setTriggerEl: RefCallback<HTMLElement>;
  /** Elements, as state: they re-render the root when they attach, so layout can read them. */
  popupEl: HTMLElement | null;
  triggerEl: HTMLElement | null;
  /** Ref objects mirroring the elements, for APIs that want a `RefObject`. */
  popupRef: MutableRefObject<HTMLElement | null>;
  triggerRef: MutableRefObject<HTMLElement | null>;
};

type Stash = {
  event: Event | null;
  reason?: OverlayOpenChangeReason;
  at?: number;
  /** For a focus loss: the pointerdown/keydown it happened during, if any. */
  gesture?: Event | null;
};

const TRIGGER_KEYS = new Set(['Enter', ' ', 'ArrowDown', 'ArrowUp']);

function contains(el: Element | null, target: EventTarget | null): boolean {
  return el !== null && target instanceof Node && el.contains(target);
}

function useElementState() {
  const ref = useRef<HTMLElement | null>(null);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const set = useCallback<RefCallback<HTMLElement>>((node) => {
    ref.current = node;
    // Detach keeps the last element in state on purpose: setting `null` here would re-render
    // (null then node) whenever a merged callback ref is re-created, and listeners on a detached
    // element are harmless. The ref object is exact.
    if (node) setEl((current) => (current === node ? current : node));
  }, []);
  return [el, ref, set] as const;
}

/**
 * The shared root of every overlay: controllable `open`, a details-aware `onOpenChange`, element
 * tracking, and close-reason derivation. Enter and exit are CSS (`@starting-style`), so the root has
 * no presence state; shells keep children mounted through the exit with `useMountedWhileAnimating`.
 *
 * A close with reason `escape-key` while focus is inside the popup returns focus to the trigger.
 * Other closes leave focus alone, as native light dismiss does.
 *
 * The reason of a change comes from, in order: an explicit `setOpen(next, {reason})`; the last
 * DOM event the hook observed with native listeners (document `keydown` Escape, `pointerdown`
 * outside the popup and trigger, `focusout` leaving them; on the trigger `pointerdown`, `click`,
 * Enter/Space/Arrow keys, `pointerenter/leave`, `focusin/out`; on the popup `pointerleave`);
 * otherwise `'imperative'`. No wrapper element is needed. The observed event is consumed by the
 * change it caused.
 */
export function useOverlayRoot({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
}: UseOverlayRootOptions = {}): OverlayRoot {
  const popupId = useId();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = openProp !== undefined;
  const open = openProp ?? uncontrolledOpen;

  const [popupEl, popupRef, setPopupEl] = useElementState();
  const [triggerEl, triggerRef, setTriggerEl] = useElementState();

  const latest = useRef({ open, isControlled, onOpenChange });
  useLayoutEffect(() => {
    latest.current = { open, isControlled, onOpenChange };
  });
  const stashRef = useRef<Stash | null>(null);
  /** The latest pointerdown/keydown seen while open, and the one the last request came from. */
  const gestureRef = useRef<Event | null>(null);
  const answeredRef = useRef<Event | null>(null);

  /** Focus the trigger when focus is inside the popup (closing would drop it to `<body>`). */
  const returnFocusToTrigger = () => {
    const trigger = triggerRef.current;
    if (trigger && contains(popupRef.current, document.activeElement)) {
      trigger.focus({ preventScroll: true });
    }
  };

  const setOpen = useCallback((next: boolean, options?: OverlayRequestOptions): boolean => {
    const stash = stashRef.current;
    stashRef.current = null;
    const { open: current, isControlled: controlled, onOpenChange: handler } = latest.current;
    if (next === current) return false;
    // One gesture, one request: focus leaving as part of a press that already asked to close
    // (and was declined, or the parent kept `open`) does not ask again (#451).
    if (
      !next &&
      !options?.reason &&
      stash?.reason === 'focus' &&
      stash.gesture &&
      stash.gesture === answeredRef.current
    ) {
      return false;
    }
    answeredRef.current = gestureRef.current;
    const event = options?.event ?? stash?.event ?? null;
    const details: OverlayChangeEventDetails = createOverlayChangeDetails({
      reason:
        options?.reason ?? stash?.reason ?? (event ? inferOverlayCloseReason(event) : 'imperative'),
      event,
    });
    handler?.(next, details);
    if (details.isCanceled) return false;
    // Escape returns focus to the trigger, as it does for a native popover or dialog. Moved
    // before the close commits, so hover intent sees an open overlay and schedules no reopen.
    if (!next && details.reason === 'escape-key') returnFocusToTrigger();
    if (!controlled) setUncontrolledOpen(next);
    return true;
  }, []);

  // Calls from our own code are programmatic unless they say otherwise; react-aria's go through `onStateChange`.
  const setOpenPublic = useCallback(
    (next: boolean, options?: OverlayRequestOptions) =>
      setOpen(next, { reason: 'imperative', ...options }),
    [setOpen],
  );
  const close = useCallback(
    (options?: OverlayRequestOptions) => setOpenPublic(false, options),
    [setOpenPublic],
  );
  const triggerPress = useCallback(
    (event?: { nativeEvent?: Event } | Event | null): boolean => {
      const source = event && 'nativeEvent' in event ? event.nativeEvent : (event as Event | null);
      return setOpen(!latest.current.open, { reason: 'trigger-press', event: source ?? null });
    },
    [setOpen],
  );
  const onStateChange = useCallback((next: boolean) => void setOpen(next), [setOpen]);

  // Trigger and popup listeners: native, so they work for react-aria children that drop DOM props.
  useEffect(() => {
    const stash = (event: Event, reason: OverlayOpenChangeReason) => {
      // A press moves focus to the trigger as part of the same gesture (react-aria's menu trigger
      // opens on pointerdown and focuses itself): the press stays the cause.
      const current = stashRef.current;
      if (
        reason === 'focus' &&
        current?.reason === 'trigger-press' &&
        event.timeStamp - (current.at ?? 0) < 100
      ) {
        return;
      }
      stashRef.current = { event, reason, at: event.timeStamp };
    };
    const cleanups: Array<() => void> = [];
    const on = <E extends Event>(
      el: HTMLElement | null,
      type: string,
      handler: (event: E) => void,
    ) => {
      if (!el) return;
      el.addEventListener(type, handler as EventListener);
      cleanups.push(() => el.removeEventListener(type, handler as EventListener));
    };
    on(triggerEl, 'pointerdown', (e) => stash(e, 'trigger-press'));
    on(triggerEl, 'click', (e) => stash(e, 'trigger-press'));
    on<KeyboardEvent>(triggerEl, 'keydown', (e) => {
      if (TRIGGER_KEYS.has(e.key)) stash(e, 'trigger-press');
    });
    on(triggerEl, 'pointerenter', (e) => stash(e, 'hover'));
    on(triggerEl, 'pointerleave', (e) => stash(e, 'hover'));
    on(triggerEl, 'focusin', (e) => stash(e, 'focus'));
    on<FocusEvent>(triggerEl, 'focusout', (e) => {
      // Focus moving from the trigger into its own popup is not a cause (#452).
      if (!contains(popupEl, e.relatedTarget)) stash(e, 'focus');
    });
    on(popupEl, 'pointerleave', (e) => stash(e, 'hover'));
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [triggerEl, popupEl]);

  // Document listeners while the overlay is in the tree.
  useEffect(() => {
    if (!open) return;
    gestureRef.current = null;
    const outside = (target: EventTarget | null) =>
      !contains(popupRef.current, target) && !contains(triggerRef.current, target);
    // A new gesture starts: a cause stashed by an earlier one that changed nothing is stale (#452).
    // The trigger's own listeners run after these (window capture), so they still record it.
    const onKeyDown = (event: KeyboardEvent) => {
      gestureRef.current = event;
      stashRef.current = event.key === 'Escape' ? { event, reason: 'escape-key' } : null;
    };
    const onPointerDown = (event: PointerEvent) => {
      gestureRef.current = event;
      stashRef.current = outside(event.target) ? { event, reason: 'outside-press' } : null;
    };
    const onFocusOut = (event: FocusEvent) => {
      const from = event.target;
      const to = event.relatedTarget;
      const leaving = !outside(from) && outside(to);
      if (leaving && to !== null) {
        stashRef.current = { event, reason: 'focus', gesture: gestureRef.current };
      }
    };
    // `window`, not `document`: window capture runs before every document capture listener, so the
    // cause is recorded before another hook's listener (react-aria shells in `NativePopover` close
    // from their own document listener) requests the change.
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('focusout', onFocusOut, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('focusout', onFocusOut, true);
    };
  }, [open, popupRef, triggerRef]);

  return useMemo<OverlayRoot>(
    () => ({
      open,
      popupId,
      triggerPress,
      setOpen: setOpenPublic,
      onStateChange,
      close,
      setPopupEl,
      setTriggerEl,
      popupEl,
      triggerEl,
      popupRef,
      triggerRef,
    }),
    [
      open,
      popupId,
      triggerPress,
      setOpenPublic,
      onStateChange,
      close,
      setPopupEl,
      setTriggerEl,
      popupEl,
      triggerEl,
      popupRef,
      triggerRef,
    ],
  );
}
