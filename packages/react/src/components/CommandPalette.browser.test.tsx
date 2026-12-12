import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from '../overlays';
import { animating, clickBackdrop, finishAll, holdMotion, raf } from '../test/browser';
import { renderUI } from '../test/render';
import { CommandPalette } from './CommandPalette';
import { createCommandPalette } from '../internal/commandPaletteController';

const items = [
  { id: 'settings', title: 'Open settings', keywords: ['prefs'] },
  { id: 'profile', title: 'Edit profile' },
  { id: 'out', title: 'Sign out' },
];

const apple = /mac|iphone|ipad/i.test(navigator.platform);
const pressModK = () => userEvent.keyboard(apple ? '{Meta>}k{/Meta}' : '{Control>}k{/Control}');

const palette = () => page.getByRole('dialog', { name: 'Search…' });
/** The `<dialog>` element, open or closed (a closed one is hidden from the accessibility tree). */
const paletteElement = () =>
  page.getByRole('dialog', { includeHidden: true }).element() as HTMLDialogElement;
const search = () => page.getByRole('textbox', { name: 'Search…', includeHidden: true });
const options = () => page.getByRole('option').elements();
/** The highlighted row: React Aria keeps DOM focus in the input and points at the row with aria-activedescendant. */
const activeOption = () => {
  const id = search().element().getAttribute('aria-activedescendant');
  return id ? document.getElementById(id) : null;
};
const transparent = 'rgba(0, 0, 0, 0)';
/** A row looks highlighted when it or anything in it paints a background. */
const highlighted = (row: Element) =>
  [row, ...row.querySelectorAll('*')].some(
    (el) => getComputedStyle(el).backgroundColor !== transparent,
  );
type Handler = ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>;
const closeReasons = (fn: Handler) =>
  fn.mock.calls.filter(([open]) => !open).map(([, d]) => d.reason);
const lastReason = (fn: Handler) => fn.mock.calls[fn.mock.calls.length - 1]?.[1].reason;

function Controlled({
  onOpenChange,
  initial = true,
}: {
  onOpenChange?: OverlayOpenChangeHandler;
  initial?: boolean;
}) {
  const [open, setOpen] = useState(initial);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open palette
      </button>
      <CommandPalette
        open={open}
        items={items}
        onAction={() => {}}
        onOpenChange={(next, details) => {
          onOpenChange?.(next, details);
          setOpen(next);
        }}
      />
    </>
  );
}

describe('CommandPalette (browser)', () => {
  test('the hotkey opens it with focus in the search field, and toggles it closed', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<CommandPalette items={items} onOpenChange={onOpenChange} />);
    await expect.element(palette()).not.toBeInTheDocument();
    await pressModK();
    await expect.element(palette()).toBeVisible();
    expect(paletteElement().matches(':modal')).toBe(true);
    await expect.element(search()).toHaveFocus();
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'imperative' }),
    );
    await pressModK();
    await expect.element(palette()).not.toBeInTheDocument();
  });

  test('opens from a controller and closes it on Escape', async () => {
    const controller = createCommandPalette();
    renderUI(<CommandPalette controller={controller} hotkey={false} items={items} />);
    controller.open();
    await expect.element(palette()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(palette()).not.toBeInTheDocument();
    expect(controller.getSnapshot()).toBe(false);
  });

  test('Escape reports escape-key once and focus returns to the trigger', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Controlled onOpenChange={onOpenChange} initial={false} />);
    const trigger = page.getByRole('button', { name: 'Open palette', includeHidden: true });
    await userEvent.click(trigger);
    await expect.element(palette()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(palette()).not.toBeInTheDocument();
    expect(closeReasons(onOpenChange)).toEqual(['escape-key']);
    await expect.element(trigger).toHaveFocus();
  });

  test('details.cancel() keeps it open on Escape and stays controlled', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_n, d) => d.cancel());
    renderUI(<CommandPalette open hotkey={false} items={items} onOpenChange={onOpenChange} />);
    await expect.element(search()).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => lastReason(onOpenChange)).toBe('escape-key');
    await raf();
    await expect.element(palette()).toBeVisible();
    expect(paletteElement().matches(':modal')).toBe(true);
  });

  test('a backdrop click closes with outside-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Controlled onOpenChange={onOpenChange} />);
    await clickBackdrop(paletteElement());
    await expect.element(palette()).not.toBeInTheDocument();
    expect(closeReasons(onOpenChange)).toEqual(['outside-press']);
  });

  test('choosing an item reports trigger-press, calls onAction and closes once', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const onAction = vi.fn();
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <CommandPalette
          open={open}
          items={items}
          onAction={onAction}
          onOpenChange={(next, d) => {
            onOpenChange(next, d);
            setOpen(next);
          }}
        />
      );
    }
    renderUI(<Harness />);
    await userEvent.click(page.getByRole('option', { name: 'Edit profile' }));
    await expect.element(palette()).not.toBeInTheDocument();
    expect(onAction).toHaveBeenCalledWith('profile');
    expect(closeReasons(onOpenChange)).toEqual(['trigger-press']);
  });

  test('typing filters and arrow keys move the highlight', async () => {
    renderUI(<CommandPalette open hotkey={false} items={items} onOpenChange={() => {}} />);
    await expect.element(search()).toHaveFocus();
    expect(options()).toHaveLength(3);
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(() => activeOption()?.textContent).toContain('Edit profile');
    await userEvent.keyboard('{ArrowUp}');
    await expect.poll(() => activeOption()?.textContent).toContain('Open settings');
    await userEvent.type(search(), 'prefs');
    await expect
      .poll(() => options().map((o) => o.textContent))
      .toEqual([expect.stringContaining('Open settings')]);
  });

  test('keeps the element through the exit animation, then unmounts the contents', async () => {
    holdMotion();
    const { rerender } = renderUI(
      <CommandPalette open hotkey={false} items={items} onOpenChange={() => {}} />,
    );
    const dialog = paletteElement();
    await animating(dialog);
    await finishAll(dialog);
    expect(getComputedStyle(dialog).opacity).toBe('1');
    rerender(<CommandPalette open={false} hotkey={false} items={items} onOpenChange={() => {}} />);
    await animating(dialog);
    // Mid-exit: no longer modal, but still visible with its contents.
    expect(dialog.matches(':modal')).toBe(false);
    await expect.element(dialog).toBeVisible();
    await expect.element(search()).toBeInTheDocument();
    await finishAll(dialog);
    await expect.element(dialog).not.toBeVisible();
    await expect.element(search()).not.toBeInTheDocument();
  });

  test('the pointer moves the one highlighted row (no second hover highlight)', async () => {
    renderUI(<CommandPalette defaultOpen items={items} onAction={() => {}} />);
    await expect.element(search()).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(activeOption).toBe(options()[0]);
    await expect.poll(() => options().filter(highlighted)).toEqual([options()[0]]);
    const signOut = page.getByRole('option', { name: 'Sign out' });
    await userEvent.hover(signOut);
    await expect.poll(activeOption).toBe(signOut.element());
    await expect.poll(() => options().filter(highlighted)).toEqual([signOut.element()]);
  });
});
