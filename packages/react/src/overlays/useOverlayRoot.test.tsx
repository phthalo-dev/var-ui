import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from './changeEvent';
import { useOverlayRoot } from './useOverlayRoot';

/** Last `(open, details.reason)` the handler saw. */
function last(handler: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) {
  const call = handler.mock.calls[handler.mock.calls.length - 1]!;
  return [call[0], call[1].reason] as const;
}

describe('useOverlayRoot', () => {
  it('is uncontrolled with defaultOpen and reports imperative changes', () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { result } = renderHook(() => useOverlayRoot({ defaultOpen: true, onOpenChange }));
    expect(result.current.open).toBe(true);
    act(() => void result.current.close());
    expect(result.current.open).toBe(false);
    expect(last(onOpenChange)).toEqual([false, 'imperative']);
  });

  it('an explicit reason and event win', () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { result } = renderHook(() => useOverlayRoot({ onOpenChange }));
    const event = new Event('click');
    act(() => void result.current.setOpen(true, { reason: 'close-press', event }));
    expect(onOpenChange.mock.calls[0]![1].event).toBe(event);
    expect(last(onOpenChange)).toEqual([true, 'close-press']);
  });

  it('cancel() vetoes the uncontrolled update', () => {
    const { result } = renderHook(() =>
      useOverlayRoot({ onOpenChange: (_open, details) => details.cancel() }),
    );
    let applied = true;
    act(() => {
      applied = result.current.setOpen(true);
    });
    expect(applied).toBe(false);
    expect(result.current.open).toBe(false);
  });

  it('controlled: reports the request but only the parent changes `open`', () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { result, rerender } = renderHook(({ open }) => useOverlayRoot({ open, onOpenChange }), {
      initialProps: { open: false },
    });
    act(() => void result.current.setOpen(true));
    expect(last(onOpenChange)).toEqual([true, 'imperative']);
    expect(result.current.open).toBe(false);
    rerender({ open: true });
    expect(result.current.open).toBe(true);
  });

  it('ignores a request that would not change anything', () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { result } = renderHook(() => useOverlayRoot({ onOpenChange }));
    act(() => void result.current.close());
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
