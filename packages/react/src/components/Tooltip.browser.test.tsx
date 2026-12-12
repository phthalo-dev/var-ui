import { page, userEvent } from 'vite-plus/test/browser';
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import { resetHoverWarmUp, type OverlayOpenChangeHandler } from '../overlays';
import { emulateMedia, fakeClock, raf } from '../test/browser';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { Tooltip, type TooltipRootProps } from './Tooltip';

beforeEach(async () => {
  resetHoverWarmUp();
  // No enter/exit motion: a closed tooltip is gone as soon as it closes.
  await emulateMedia({ reducedMotion: 'reduce' });
});

const trigger = () => page.getByRole('button', { name: 'Save' });
const other = () => page.getByRole('button', { name: 'Other' });
const tip = (name = 'Save changes') => page.getByRole('tooltip', { name });
/** Synchronous, for fake-clock tests: the tooltip is rendered and visible right now. */
const showing = (name = 'Save changes') => tip(name).query() !== null;
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

function Fixture(props: Partial<TooltipRootProps> & { disabledButton?: boolean }) {
  const { disabledButton, ...root } = props;
  return (
    <div style={{ padding: 120 }}>
      <Tooltip.Root openDelay={20} closeDelay={20} {...root}>
        <Tooltip.Trigger>
          <Button disabled={disabledButton}>Save</Button>
        </Tooltip.Trigger>
        <Tooltip.Popup placement="bottom">Save changes</Tooltip.Popup>
      </Tooltip.Root>
      <Tooltip.Root openDelay={20} closeDelay={20}>
        <Tooltip.Trigger>
          <button type="button" style={{ marginInlineStart: 200 }}>
            Other
          </button>
        </Tooltip.Trigger>
        <Tooltip.Popup>Other tip</Tooltip.Popup>
      </Tooltip.Root>
    </div>
  );
}

describe('Tooltip (real browser)', () => {
  test('hover opens after the delay with reason hover, describes the trigger, and leaving closes', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture onOpenChange={onOpenChange} />);
    await expect.element(tip()).not.toBeInTheDocument();
    await userEvent.hover(trigger());
    await expect.element(tip()).toBeVisible();
    expect(reasons(onOpenChange)).toEqual([[true, 'hover']]);
    await expect.element(trigger()).toHaveAccessibleDescription('Save changes');
    await userEvent.unhover(trigger());
    await expect.element(tip()).not.toBeInTheDocument();
    expect(reasons(onOpenChange).slice(-1)[0]).toEqual([false, 'hover']);
    await expect.element(trigger()).not.toHaveAccessibleDescription();
  });

  test('is anchored below the trigger, centred on it', async () => {
    renderUI(<Fixture defaultOpen />);
    await expect.element(tip()).toBeVisible();
    await raf();
    const t = trigger().element().getBoundingClientRect();
    const p = tip().element().getBoundingClientRect();
    expect(p.top).toBeGreaterThanOrEqual(t.bottom - 1);
    expect(Math.abs(p.left + p.width / 2 - (t.left + t.width / 2))).toBeLessThan(2);
  });

  test('keyboard Tab focus opens (reason focus); Tab away closes', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture onOpenChange={onOpenChange} />);
    await userEvent.tab();
    await expect.element(trigger()).toHaveFocus();
    await expect.element(tip()).toBeVisible();
    expect(reasons(onOpenChange)[0]).toEqual([true, 'focus']);
    await userEvent.tab();
    await expect.element(tip()).not.toBeInTheDocument();
  });

  test('Escape closes while open and reports escape-key', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture onOpenChange={onOpenChange} />);
    await userEvent.hover(trigger());
    await expect.element(tip()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(tip()).not.toBeInTheDocument();
    expect(reasons(onOpenChange).slice(-1)[0]).toEqual([false, 'escape-key']);
  });

  test('stays open while the pointer is over the popup (hoverable) and closes after leaving it', async () => {
    renderUI(<Fixture closeDelay={60} />);
    const advance = fakeClock();
    await userEvent.hover(trigger());
    advance(20);
    expect(showing()).toBe(true);
    await userEvent.hover(tip());
    // Far past the close delay: still open because the popup is hovered.
    advance(1000);
    expect(showing()).toBe(true);
    await userEvent.unhover(tip());
    advance(59);
    expect(showing()).toBe(true);
    advance(1);
    await raf();
    expect(showing()).toBe(false);
  });

  test('warm-up: a second tooltip opens with no delay right after the first closed', async () => {
    renderUI(<Fixture />);
    const advance = fakeClock();
    await userEvent.hover(other());
    advance(20);
    expect(showing('Other tip')).toBe(true);
    await userEvent.unhover(other());
    advance(20);
    await raf();
    expect(showing('Other tip')).toBe(false);
    // The clock never reaches the open delay (20ms): it opens only if the warm-up skipped it.
    await userEvent.hover(trigger());
    advance(0);
    expect(showing()).toBe(true);
  });

  test('touch pointers do not open it', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture onOpenChange={onOpenChange} />);
    const advance = fakeClock();
    const el = trigger().element();
    el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch', bubbles: false }));
    // React listens to `pointerover`/`pointerout` for enter/leave.
    el.dispatchEvent(new PointerEvent('pointerover', { pointerType: 'touch', bubbles: true }));
    // Far past the open delay.
    advance(1000);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(showing()).toBe(false);
  });

  test('disabled: no tooltip on hover or focus', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture disabled onOpenChange={onOpenChange} />);
    const advance = fakeClock();
    await userEvent.hover(trigger());
    await userEvent.tab();
    // Far past the open delay.
    advance(1000);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(showing()).toBe(false);
  });

  test('details.cancel() vetoes opening', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_n, d) => d.cancel());
    renderUI(<Fixture onOpenChange={onOpenChange} />);
    await userEvent.hover(trigger());
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalled());
    await raf();
    await expect.element(tip()).not.toBeInTheDocument();
  });

  test('controlled open is the source of truth', async () => {
    const { rerender } = renderUI(<Fixture open />);
    await expect.element(tip()).toBeVisible();
    rerender(<Fixture open={false} />);
    await expect.element(tip()).not.toBeInTheDocument();
  });

  test('RTL: placement end sits on the left of the trigger', async () => {
    renderUI(
      <div style={{ padding: 200 }}>
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>
            <button type="button">T</button>
          </Tooltip.Trigger>
          <Tooltip.Popup placement="end">Hi</Tooltip.Popup>
        </Tooltip.Root>
      </div>,
      { direction: 'rtl' },
    );
    await expect.element(tip('Hi')).toBeVisible();
    await raf();
    expect(tip('Hi').element().getBoundingClientRect().right).toBeLessThanOrEqual(
      page.getByRole('button', { name: 'T' }).element().getBoundingClientRect().left + 1,
    );
  });
});
