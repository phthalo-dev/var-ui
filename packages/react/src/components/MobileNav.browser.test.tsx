import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from '../overlays';
import {
  animating,
  clickBackdrop,
  edgeInfo,
  finishAll,
  holdMotion,
  raf,
  settled,
  viewport,
} from '../test/browser';
import { renderUI } from '../test/render';
import { MobileNav, MobileNavProvider, type MobileNavProps } from './MobileNav';

const nav = () => page.getByRole('dialog', { name: 'Navigation' });
/** The `<dialog>` element, open or closed (a closed one is hidden from the accessibility tree). */
const dialogElement = () =>
  page.getByRole('dialog', { includeHidden: true }).element() as HTMLDialogElement;
const isModal = () => dialogElement().matches(':modal');
const link = () => page.getByRole('link', { name: 'Dashboard', includeHidden: true });
const closeButton = () => page.getByRole('button', { name: 'Close nav' });
const toggle = () => page.getByRole('button', { name: 'Open navigation', includeHidden: true });
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

function Nav(props: Partial<MobileNavProps>) {
  return (
    <MobileNav header="Menu" closeLabel="Close nav" {...props}>
      <a href="#a">Dashboard</a>
    </MobileNav>
  );
}

/** Renders an open nav and waits for its slide-in to finish, so its rect is the docked one. */
async function docked(ui: React.ReactNode, direction?: 'ltr' | 'rtl') {
  renderUI(ui, { direction });
  await expect.element(nav()).toBeVisible();
  await settled(dialogElement());
  return dialogElement();
}

describe('MobileNav on a native dialog', () => {
  test('the open prop shows and closes a modal; nothing is mounted while closed', async () => {
    const { rerender } = renderUI(<Nav open={false} />);
    await expect.element(nav()).not.toBeInTheDocument();
    await expect.element(link()).not.toBeInTheDocument();
    rerender(<Nav open />);
    await expect.element(nav()).toBeVisible();
    expect(isModal()).toBe(true);
    await expect.element(link()).toBeVisible();
    rerender(<Nav open={false} />);
    await expect.element(nav()).not.toBeInTheDocument();
  });

  test('Escape closes and reports escape-key', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Nav defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(nav()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(nav()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
  });

  test('the close button has a 32px hit box and a visible icon', async () => {
    const close = (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    );
    renderUI(<Nav defaultOpen />, { icons: { close } });
    await expect.element(closeButton()).toBeVisible();
    const button = closeButton().element();
    const box = button.getBoundingClientRect();
    expect(box.width).toBeGreaterThanOrEqual(32);
    expect(box.height).toBeGreaterThanOrEqual(32);
    const icon = button.querySelector('svg')!.getBoundingClientRect();
    expect(icon.width).toBeGreaterThan(8);
    expect(icon.height).toBeGreaterThan(8);
  });

  test('the close button closes and reports close-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Nav defaultOpen onOpenChange={onOpenChange} />);
    await userEvent.click(closeButton());
    await expect.element(nav()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'close-press']]);
  });

  test('a backdrop click closes and reports outside-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Nav defaultOpen onOpenChange={onOpenChange} />);
    await clickBackdrop(dialogElement());
    await expect.element(nav()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'outside-press']]);
  });

  test('dismissable={false}: a backdrop click does nothing', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Nav defaultOpen dismissable={false} onOpenChange={onOpenChange} />);
    await clickBackdrop(dialogElement());
    await raf();
    expect(onOpenChange).not.toHaveBeenCalled();
    await expect.element(nav()).toBeVisible();
    expect(isModal()).toBe(true);
  });

  test('details.cancel() vetoes Escape and the backdrop', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_o, d) => d.cancel());
    renderUI(<Nav defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(nav()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await clickBackdrop(dialogElement());
    await expect
      .poll(() => reasons(onOpenChange))
      .toEqual([
        [false, 'escape-key'],
        [false, 'outside-press'],
      ]);
    await raf();
    await expect.element(nav()).toBeVisible();
    expect(isModal()).toBe(true);
  });

  test('scroll lock: the page cannot scroll while open, and can again after the exit', async () => {
    const overflow = () => getComputedStyle(document.documentElement).overflow;
    const { rerender } = renderUI(<Nav open={false} />);
    expect(overflow()).not.toBe('hidden');
    rerender(<Nav open />);
    await expect.poll(overflow).toBe('hidden');
    rerender(<Nav open={false} />);
    await expect.element(nav()).not.toBeInTheDocument();
    await expect.poll(overflow).not.toBe('hidden');
  });

  test('the exit keeps the nav visible and its children mounted until the slide ends', async () => {
    holdMotion();
    const { rerender } = renderUI(<Nav open />);
    const dialog = dialogElement();
    await animating(dialog);
    await finishAll(dialog);
    rerender(<Nav open={false} />);
    await animating(dialog);
    await expect.element(dialog).toBeVisible();
    await expect.element(link()).toBeInTheDocument();
    await finishAll(dialog);
    await expect.element(dialog).not.toBeVisible();
    await expect.element(link()).not.toBeInTheDocument();
  });

  test('side="start" (the default) docks to the left edge in LTR', async () => {
    const dialog = await docked(<Nav open />);
    expect(dialog.getBoundingClientRect().left, edgeInfo(dialog)).toBeCloseTo(viewport().left, 0);
  });

  test('side="start" docks to the right edge in RTL', async () => {
    const dialog = await docked(<Nav open />, 'rtl');
    expect(dialog.getBoundingClientRect().right, edgeInfo(dialog)).toBeCloseTo(viewport().right, 0);
  });

  test('side="end" docks to the right edge in LTR', async () => {
    const dialog = await docked(<Nav open side="end" />);
    expect(dialog.getBoundingClientRect().right, edgeInfo(dialog)).toBeCloseTo(viewport().right, 0);
  });
});

describe('MobileNavProvider and Toggle', () => {
  function Demo({ onOpenChange }: { onOpenChange?: OverlayOpenChangeHandler }) {
    return (
      <MobileNavProvider onOpenChange={onOpenChange}>
        <MobileNav.Toggle />
        <Nav />
      </MobileNavProvider>
    );
  }

  test('the toggle opens the nav (trigger-press), focus moves in; Escape returns it to the toggle', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Demo onOpenChange={onOpenChange} />);
    await expect.element(toggle()).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle());
    await expect.element(nav()).toBeVisible();
    expect(isModal()).toBe(true);
    await expect.element(toggle()).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => nav().element().contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.element(toggle()).toHaveFocus();
    expect(reasons(onOpenChange)).toEqual([
      [true, 'trigger-press'],
      [false, 'escape-key'],
    ]);
  });

  test('controlled by an explicit open and onClick', async () => {
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <MobileNav.Toggle open={open} onClick={() => setOpen(true)} />
          <MobileNav open={open} onOpenChange={setOpen}>
            <p>content</p>
          </MobileNav>
        </>
      );
    }
    renderUI(<Controlled />);
    await userEvent.click(toggle());
    await expect.element(nav()).toBeVisible();
    expect(isModal()).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.element(nav()).not.toBeInTheDocument();
    await expect.element(toggle()).toHaveAttribute('aria-expanded', 'false');
  });
});
