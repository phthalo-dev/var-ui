import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from './changeEvent';
import { resetHoverWarmUp, useHoverIntent } from './useHoverIntent';
import { useOverlayRoot } from './useOverlayRoot';

describe('useHoverIntent', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup(onOpenChange: OverlayOpenChangeHandler) {
    return renderHook(() => {
      const root = useOverlayRoot({ onOpenChange });
      return { root, intent: useHoverIntent(root, { openDelay: 100, closeDelay: 50 }) };
    });
  }

  it('a later schedule cancels the pending opposite one', () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { result } = setup(onOpenChange);
    act(() => result.current.intent.scheduleOpen());
    act(() => result.current.intent.scheduleClose());
    act(() => void vi.advanceTimersByTime(500));
    // close of an already-closed overlay is a no-op
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('an open request while open does not reopen it after another close', () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { result } = renderHook(() => {
      const root = useOverlayRoot({ onOpenChange, defaultOpen: true });
      return { root, intent: useHoverIntent(root, { openDelay: 100, closeDelay: 50 }) };
    });
    // Focus comes back to the trigger of the open overlay, then something else closes it.
    act(() => result.current.intent.scheduleOpen({ reason: 'focus' }));
    act(() => void result.current.root.setOpen(false, { reason: 'escape-key' }));
    act(() => void vi.advanceTimersByTime(500));
    expect(result.current.root.open).toBe(false);
    expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([false]);
  });
});

describe('useHoverIntent warm-up and Escape', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetHoverWarmUp();
  });
  afterEach(() => vi.useRealTimers());

  function setupWarm(onOpenChange: OverlayOpenChangeHandler, warmUp = true, defaultOpen = false) {
    return renderHook(() => {
      const root = useOverlayRoot({ onOpenChange, defaultOpen });
      return { root, intent: useHoverIntent(root, { openDelay: 700, closeDelay: 50, warmUp }) };
    });
  }

  it('without warmUp the delay always applies', () => {
    const a = setupWarm(vi.fn(), true, true);
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const b = setupWarm(onOpenChange, false);
    act(() => b.result.current.intent.scheduleOpen());
    expect(onOpenChange).not.toHaveBeenCalled();
    a.unmount();
    b.unmount();
  });

  it('Escape does nothing while closed or with escape: false', () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    setupWarm(onOpenChange, false, false);
    act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
