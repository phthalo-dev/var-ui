import { createRef, useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import type { Direction } from '../direction';
import type { OverlayOpenChangeHandler } from '../overlays';
import {
  animating,
  clickBackdrop,
  edgeInfo,
  finishAll,
  freezeAt,
  holdMotion,
  raf,
  settled,
  viewport,
} from '../test/browser';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { Drawer, type DrawerPopupProps, type DrawerRootProps } from './Drawer';

const drawer = () => page.getByRole('dialog', { name: 'Settings' });
const trigger = () => page.getByRole('button', { name: 'Open settings', includeHidden: true });
const done = () => page.getByRole('button', { name: 'Done' });
const nameField = () => page.getByRole('textbox', { name: 'Name', includeHidden: true });
/** The `<dialog>` element, open or closed (a closed one is hidden from the accessibility tree). */
const dialogElement = () =>
  page.getByRole('dialog', { includeHidden: true }).element() as HTMLDialogElement;
const isModal = () => dialogElement().matches(':modal');
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

function SettingsDrawer({
  popup,
  ...root
}: Partial<DrawerRootProps> & { popup?: Partial<DrawerPopupProps> }) {
  return (
    <Drawer.Root {...root}>
      <Drawer.Trigger>
        <button type="button">Open settings</button>
      </Drawer.Trigger>
      <Drawer.Popup {...popup}>
        <Drawer.Header>
          <Drawer.Title>Settings</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body>
          <input aria-label="Name" />
        </Drawer.Body>
        <Drawer.Close>
          <button type="button">Done</button>
        </Drawer.Close>
      </Drawer.Popup>
    </Drawer.Root>
  );
}

function Controlled({
  keepOpen = false,
  onOpenChange,
  ...rest
}: Partial<DrawerRootProps> & { keepOpen?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <SettingsDrawer
      {...rest}
      open={open}
      onOpenChange={(next, details) => {
        onOpenChange?.(next, details);
        if (!keepOpen) setOpen(next);
      }}
    />
  );
}

/** Renders an open drawer and waits for its slide-in to finish, so its rect is the docked one. */
async function docked(placement: DrawerPopupProps['placement'], direction?: Direction) {
  renderUI(<SettingsDrawer defaultOpen popup={{ placement }} />, { direction });
  await expect.element(drawer()).toBeVisible();
  await settled(dialogElement());
  return dialogElement();
}

describe('open and close sync', () => {
  test('closed by default with nothing mounted; the trigger opens a modal', async () => {
    renderUI(<SettingsDrawer />);
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
    await expect.element(nameField()).not.toBeInTheDocument();
    await userEvent.click(trigger());
    await expect.element(drawer()).toBeVisible();
    expect(isModal()).toBe(true);
    await expect.element(nameField()).toBeVisible();
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
  });

  test('defaultOpen in StrictMode shows a single drawer', async () => {
    renderUI(<SettingsDrawer defaultOpen />);
    await expect.element(drawer()).toBeVisible();
    expect(page.getByRole('dialog').elements()).toHaveLength(1);
  });

  test('controlled open follows the prop both ways without reporting', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { rerender } = renderUI(<SettingsDrawer open={false} onOpenChange={onOpenChange} />);
    rerender(<SettingsDrawer open onOpenChange={onOpenChange} />);
    await expect.element(drawer()).toBeVisible();
    expect(isModal()).toBe(true);
    rerender(<SettingsDrawer open={false} onOpenChange={onOpenChange} />);
    await expect.element(drawer()).not.toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('the drawer is named by its title; Close closes it', async () => {
    renderUI(<SettingsDrawer defaultOpen />);
    await expect.element(drawer()).toBeVisible();
    await userEvent.click(done());
    await expect.element(drawer()).not.toBeInTheDocument();
  });
});

describe('reasons, Escape, backdrop, veto', () => {
  test('Escape closes and reports escape-key', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDrawer defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(drawer()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(drawer()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
  });

  test('trigger press and Close report trigger-press and close-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDrawer onOpenChange={onOpenChange} />);
    await userEvent.click(trigger());
    await userEvent.click(done());
    await expect.element(drawer()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([
      [true, 'trigger-press'],
      [false, 'close-press'],
    ]);
  });

  test('a backdrop click closes and reports outside-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDrawer defaultOpen onOpenChange={onOpenChange} />);
    await clickBackdrop(dialogElement());
    await expect.element(drawer()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'outside-press']]);
  });

  test('dismissable={false}: a backdrop click does nothing', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDrawer defaultOpen dismissable={false} onOpenChange={onOpenChange} />);
    await clickBackdrop(dialogElement());
    await raf();
    expect(onOpenChange).not.toHaveBeenCalled();
    await expect.element(drawer()).toBeVisible();
    expect(isModal()).toBe(true);
  });

  test('a press inside the drawer is not an outside press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDrawer defaultOpen onOpenChange={onOpenChange} />);
    await userEvent.click(nameField());
    await raf();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('requestClose() from outside our code reports imperative', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDrawer defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(drawer()).toBeVisible();
    dialogElement().requestClose();
    await expect.poll(() => reasons(onOpenChange)).toEqual([[false, 'imperative']]);
  });

  test('details.cancel() vetoes Escape, backdrop and Close', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_o, d) => d.cancel());
    renderUI(<SettingsDrawer defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(drawer()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await clickBackdrop(dialogElement());
    await userEvent.click(done());
    await expect
      .poll(() => reasons(onOpenChange))
      .toEqual([
        [false, 'escape-key'],
        [false, 'outside-press'],
        [false, 'close-press'],
      ]);
    await raf();
    await expect.element(drawer()).toBeVisible();
    expect(isModal()).toBe(true);
  });

  test('controlled open that stays true: reported, stays modal', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Controlled keepOpen onOpenChange={onOpenChange} />);
    await expect.element(drawer()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
    await raf();
    await expect.element(drawer()).toBeVisible();
    expect(isModal()).toBe(true);
  });
});

describe('focus, inertness, scroll lock', () => {
  test('focus moves in on open and Escape returns it to the trigger', async () => {
    renderUI(<SettingsDrawer />);
    await userEvent.click(trigger());
    await expect.poll(() => drawer().element().contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.element(trigger()).toHaveFocus();
  });

  test('Tab is trapped inside the drawer', async () => {
    renderUI(
      <>
        <button type="button">Before</button>
        <SettingsDrawer defaultOpen />
        <button type="button">After</button>
      </>,
    );
    await expect.poll(() => drawer().element().contains(document.activeElement)).toBe(true);
    const outside = ['Before', 'After', 'Open settings'].map((name) =>
      page.getByRole('button', { name, includeHidden: true }).element(),
    );
    const seen = new Set<Element | null>();
    for (let i = 0; i < 8; i++) {
      await userEvent.tab();
      seen.add(document.activeElement);
    }
    for (const button of outside) expect(seen.has(button), button.textContent!).toBe(false);
  });

  test('scroll lock: the page cannot scroll while open, and can again after the exit', async () => {
    const overflow = () => getComputedStyle(document.documentElement).overflow;
    renderUI(<SettingsDrawer />);
    expect(overflow()).not.toBe('hidden');
    await userEvent.click(trigger());
    await expect.poll(overflow).toBe('hidden');
    await userEvent.keyboard('{Escape}');
    await expect.element(drawer()).not.toBeInTheDocument();
    await expect.poll(overflow).not.toBe('hidden');
  });
});

describe('slide animation', () => {
  test('the drawer stays visible and its children mounted until the exit ends', async () => {
    holdMotion();
    renderUI(<SettingsDrawer defaultOpen />);
    const dialog = dialogElement();
    await animating(dialog);
    await finishAll(dialog);
    await userEvent.click(done());
    await animating(dialog);
    expect(isModal()).toBe(false);
    await expect.element(dialog).toBeVisible();
    await expect.element(nameField()).toBeInTheDocument();
    await finishAll(dialog);
    await expect.element(dialog).not.toBeVisible();
    await expect.element(nameField()).not.toBeInTheDocument();
  });

  test('the drawer slides: translated off its edge mid-exit, at rest when open', async () => {
    holdMotion();
    renderUI(<SettingsDrawer defaultOpen />);
    const dialog = dialogElement();
    await animating(dialog);
    await finishAll(dialog);
    expect(dialog.getBoundingClientRect().right, edgeInfo(dialog)).toBeCloseTo(viewport().right, 0);
    await userEvent.keyboard('{Escape}');
    await animating(dialog);
    expect(freezeAt(dialog, 0.5)).toBeGreaterThan(0);
    expect(dialog.getBoundingClientRect().left).toBeGreaterThan(
      viewport().right - dialog.offsetWidth,
    );
  });
});

describe('placement', () => {
  test('bottom: data-placement="bottom", docked to the bottom edge', async () => {
    const dialog = await docked('bottom');
    await expect.element(dialog).toHaveAttribute('data-placement', 'bottom');
    expect(dialog.getBoundingClientRect().bottom, edgeInfo(dialog)).toBeCloseTo(
      viewport().bottom,
      0,
    );
  });

  test('LTR: start docks left', async () => {
    const dialog = await docked('start');
    expect(dialog.getBoundingClientRect().left, edgeInfo(dialog)).toBeCloseTo(viewport().left, 0);
  });

  test('LTR: end docks right', async () => {
    const dialog = await docked('end');
    expect(dialog.getBoundingClientRect().right, edgeInfo(dialog)).toBeCloseTo(viewport().right, 0);
  });

  test('RTL: start follows dir and docks right', async () => {
    const dialog = await docked('start', 'rtl');
    expect(dialog.getBoundingClientRect().right, edgeInfo(dialog)).toBeCloseTo(viewport().right, 0);
  });

  test('RTL: end docks left', async () => {
    const dialog = await docked('end', 'rtl');
    expect(dialog.getBoundingClientRect().left, edgeInfo(dialog)).toBeCloseTo(viewport().left, 0);
  });
});

describe('API surface', () => {
  test('native props and ref reach the <dialog>; Trigger merges onto a Button component', async () => {
    const ref = createRef<HTMLDialogElement>();
    renderUI(
      <Drawer.Root>
        <Drawer.Trigger>
          <Button>Open</Button>
        </Drawer.Trigger>
        <Drawer.Popup ref={ref} id="d" className="mine" data-x="1" aria-label="Panel">
          <Drawer.Body>x</Drawer.Body>
        </Drawer.Popup>
      </Drawer.Root>,
    );
    const dialog = dialogElement();
    expect(ref.current).toBe(dialog);
    await expect.element(dialog).toHaveAttribute('id', 'd');
    await expect.element(dialog).toHaveClass('mine');
    await expect.element(dialog).toHaveAttribute('data-x', '1');
    await userEvent.click(page.getByRole('button', { name: 'Open' }));
    await expect.element(page.getByRole('dialog', { name: 'Panel' })).toBeVisible();
    expect(isModal()).toBe(true);
  });
});
