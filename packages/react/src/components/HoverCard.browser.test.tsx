import { page, userEvent } from 'vite-plus/test/browser';
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from '../overlays';
import { emulateMedia, fakeClock, raf } from '../test/browser';
import { renderUI } from '../test/render';
import { HoverCard, type HoverCardRootProps } from './HoverCard';
import { Link } from './Link';

beforeEach(async () => {
  // No enter/exit motion: a closed card is gone as soon as it closes.
  await emulateMedia({ reducedMotion: 'reduce' });
});

const trigger = () => page.getByRole('link', { name: '@user' });
const card = () => page.getByRole('dialog', { name: 'User' });
/** Synchronous, for fake-clock tests: the card is rendered and visible right now. */
const showing = () => card().query() !== null;
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

function Fixture(props: Partial<HoverCardRootProps>) {
  return (
    <div style={{ padding: 160 }}>
      <HoverCard.Root openDelay={20} closeDelay={40} {...props}>
        <HoverCard.Trigger>
          <Link href="#profile">@user</Link>
        </HoverCard.Trigger>
        <HoverCard.Popup placement="bottom">
          <HoverCard.Title>User</HoverCard.Title>
          <HoverCard.Content>
            Preview <Link href="#more">more</Link>
          </HoverCard.Content>
        </HoverCard.Popup>
      </HoverCard.Root>
      {/* Well clear of the card, whatever the font or scrollbar metrics wrap into. */}
      <button type="button" style={{ display: 'block', marginTop: 320 }}>
        after
      </button>
    </div>
  );
}

describe('HoverCard (real browser)', () => {
  test('hover opens (reason hover) a dialog named by its title, linked by aria-details; leaving closes', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture onOpenChange={onOpenChange} />);
    await userEvent.hover(trigger());
    await expect.element(card()).toBeVisible();
    expect(reasons(onOpenChange)).toEqual([[true, 'hover']]);
    expect(trigger().element().getAttribute('aria-details')).toContain(card().element().id);
    await userEvent.unhover(trigger());
    await expect.element(card()).not.toBeInTheDocument();
    expect(reasons(onOpenChange).slice(-1)[0]).toEqual([false, 'hover']);
  });

  test('is anchored below the trigger', async () => {
    renderUI(<Fixture defaultOpen />);
    await expect.element(card()).toBeVisible();
    await raf();
    expect(card().element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
      trigger().element().getBoundingClientRect().bottom - 1,
    );
  });

  test('stays open when the pointer moves onto the card, closes after leaving it', async () => {
    renderUI(<Fixture closeDelay={60} />);
    const advance = fakeClock();
    await userEvent.hover(trigger());
    advance(20);
    expect(showing()).toBe(true);
    await userEvent.hover(card());
    // Far past the close delay: still open because the card is hovered.
    advance(1000);
    expect(showing()).toBe(true);
    await userEvent.unhover(card());
    advance(59);
    expect(showing()).toBe(true);
    advance(1);
    await raf();
    expect(showing()).toBe(false);
  });

  test('keyboard: Tab opens (focus), Tab into the card keeps it open, Escape closes', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture onOpenChange={onOpenChange} />);
    await userEvent.tab();
    await expect.element(trigger()).toHaveFocus();
    await expect.element(card()).toBeVisible();
    expect(reasons(onOpenChange)[0]).toEqual([true, 'focus']);
    // The card is rendered in place after the trigger, so Tab moves into its link.
    const advance = fakeClock();
    await userEvent.tab();
    expect(document.activeElement).toBe(page.getByRole('link', { name: 'more' }).element());
    // Far past the close delay: focus inside the card keeps it open.
    advance(1000);
    expect(showing()).toBe(true);
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(showing()).toBe(false);
    expect(reasons(onOpenChange).slice(-1)[0]).toEqual([false, 'escape-key']);
  });

  test('Escape with focus inside the card returns focus to the trigger, and it stays closed', async () => {
    renderUI(<Fixture />);
    await userEvent.tab();
    await expect.element(card()).toBeVisible();
    await userEvent.tab();
    await expect.element(page.getByRole('link', { name: 'more' })).toHaveFocus();
    const advance = fakeClock();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(showing()).toBe(false);
    expect(document.activeElement).toBe(trigger().element());
    // Far past the open delay: the focus that came back does not reopen it.
    advance(1000);
    await raf();
    expect(showing()).toBe(false);
  });

  test('a vetoed Escape leaves focus inside the card', async () => {
    renderUI(<Fixture defaultOpen onOpenChange={(open, d) => (open ? undefined : d.cancel())} />);
    const more = page.getByRole('link', { name: 'more' });
    (more.element() as HTMLElement).focus();
    await userEvent.keyboard('{Escape}');
    await raf();
    await expect.element(card()).toBeVisible();
    await expect.element(more).toHaveFocus();
  });

  test('focus leaving to an unrelated element closes it', async () => {
    renderUI(<Fixture />);
    await userEvent.tab();
    await expect.element(card()).toBeVisible();
    (page.getByRole('button', { name: 'after' }).element() as HTMLElement).focus();
    await expect.element(card()).not.toBeInTheDocument();
  });

  test('touch pointers do not open it', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture onOpenChange={onOpenChange} />);
    const advance = fakeClock();
    trigger()
      .element()
      .dispatchEvent(new PointerEvent('pointerover', { pointerType: 'touch', bubbles: true }));
    // Far past the open delay.
    advance(1000);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('reports nothing after unmount while an open or close delay is pending', () => {
    const advance = fakeClock();
    const pointer = (type: 'pointerover' | 'pointerout') =>
      trigger()
        .element()
        .dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', bubbles: true }));

    // Still mounted, each delay reports.
    const mounted = vi.fn<OverlayOpenChangeHandler>();
    const first = renderUI(<Fixture onOpenChange={mounted} />);
    pointer('pointerover');
    advance(1000);
    pointer('pointerout');
    advance(1000);
    expect(reasons(mounted)).toEqual([
      [true, 'hover'],
      [false, 'hover'],
    ]);
    first.unmount();

    const opening = vi.fn<OverlayOpenChangeHandler>();
    const second = renderUI(<Fixture onOpenChange={opening} />);
    pointer('pointerover');
    second.unmount();
    advance(1000);
    expect(opening).not.toHaveBeenCalled();

    const closing = vi.fn<OverlayOpenChangeHandler>();
    const third = renderUI(<Fixture defaultOpen onOpenChange={closing} />);
    pointer('pointerout');
    third.unmount();
    advance(1000);
    expect(closing).not.toHaveBeenCalled();
  });

  test('disabled: never opens', async () => {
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

  test('outside press closes with reason outside-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Fixture defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(card()).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'after' }));
    await expect.element(card()).not.toBeInTheDocument();
    expect(reasons(onOpenChange).slice(-1)[0]).toEqual([false, 'outside-press']);
  });

  test('details.cancel() on Escape keeps it open', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((open, d) => {
      if (!open) d.cancel();
    });
    renderUI(<Fixture defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(card()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() =>
      expect(reasons(onOpenChange).slice(-1)[0]).toEqual([false, 'escape-key']),
    );
    await raf();
    await expect.element(card()).toBeVisible();
  });
});
