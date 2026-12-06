import { describe, expect, it, vi } from 'vite-plus/test';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ResizeHandle } from './ResizeHandle';

// jsdom has no PointerEvent; without it `fireEvent.pointer*` drops pointerId/clientX.
if (typeof window.PointerEvent === 'undefined') {
  class PointerEventShim extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? 'mouse';
    }
  }
  window.PointerEvent = PointerEventShim as unknown as typeof PointerEvent;
}

describe('ResizeHandle', () => {
  it('ignores a second pointerdown while a drag is active', () => {
    const onChange = vi.fn();
    render(
      <ResizeHandle
        value={260}
        minValue={180}
        maxValue={480}
        onValueChange={onChange}
        aria-label="Resize"
      />,
    );
    const handle = screen.getByRole('separator', { name: 'Resize' });
    fireEvent.pointerDown(handle, { pointerId: 1, pointerType: 'touch', clientX: 100 });
    fireEvent.pointerDown(handle, { pointerId: 2, pointerType: 'touch', clientX: 300 });
    fireEvent.pointerMove(handle, { pointerId: 2, pointerType: 'touch', clientX: 340 });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(handle, { pointerId: 1, pointerType: 'touch', clientX: 140 });
    expect(onChange).toHaveBeenLastCalledWith(300);
    fireEvent.pointerUp(handle, { pointerId: 1, pointerType: 'touch' });
  });

  it('ignores moves from a different pointer and non-primary mouse buttons', () => {
    const onChange = vi.fn();
    render(
      <ResizeHandle
        value={260}
        minValue={180}
        maxValue={480}
        onValueChange={onChange}
        aria-label="Resize"
      />,
    );
    const handle = screen.getByRole('separator', { name: 'Resize' });
    fireEvent.pointerDown(handle, { pointerId: 1, pointerType: 'mouse', button: 2, clientX: 100 });
    fireEvent.pointerMove(handle, { pointerId: 1, pointerType: 'mouse', clientX: 140 });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerDown(handle, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 100 });
    fireEvent.pointerMove(handle, { pointerId: 2, pointerType: 'touch', clientX: 140 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not start a drag while collapsed', () => {
    const onChange = vi.fn();
    render(
      <ResizeHandle
        value={260}
        minValue={180}
        maxValue={480}
        onValueChange={onChange}
        collapsed
        aria-label="Resize"
      />,
    );
    const handle = screen.getByRole('separator', { name: 'Resize' });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100, clientY: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 140, clientY: 0 });
    expect(onChange).not.toHaveBeenCalled();
    expect(handle.getAttribute('data-collapsed')).toBe('');
  });

  it('calls onCollapse on double click', async () => {
    const onCollapse = vi.fn();
    render(
      <ResizeHandle
        value={260}
        minValue={180}
        maxValue={480}
        onValueChange={() => {}}
        onCollapse={onCollapse}
        aria-label="Resize"
      />,
    );
    const handle = screen.getByRole('separator', { name: 'Resize' });
    await userEvent.dblClick(handle);
    expect(onCollapse).toHaveBeenCalledTimes(1);
  });
});
