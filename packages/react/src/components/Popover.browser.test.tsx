import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from '../overlays';
import { finishAll, holdMotion, raf } from '../test/browser';
import { renderUI } from '../test/render';
import { Dialog } from './Dialog';
import { Popover, type PopoverRootProps } from './Popover';

const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

const trigger = () => page.getByRole('button', { name: 'Open' });
const details = () => page.getByRole('dialog', { name: 'Details' });
const nameField = () => page.getByRole('textbox', { name: 'Name' });

function TestPopover(props: Partial<PopoverRootProps>) {
  return (
    <>
      <button type="button">outside</button>
      <Popover.Root {...props}>
        <Popover.Trigger>
          <button type="button" style={{ position: 'fixed', top: 200, left: 200 }}>
            Open
          </button>
        </Popover.Trigger>
        <Popover.Popup>
          <Popover.Title>Details</Popover.Title>
          <Popover.Content>
            <input aria-label="Name" />
            <Popover.Close>
              <button type="button">Done</button>
            </Popover.Close>
          </Popover.Content>
        </Popover.Popup>
      </Popover.Root>
    </>
  );
}

describe('open and close sync', () => {
  test('closed by default with no children mounted; a trigger click opens and a second closes (no double toggle)', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<TestPopover onOpenChange={onOpenChange} />);
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
    await expect.element(nameField()).not.toBeInTheDocument();
    await userEvent.click(trigger());
    await expect.element(details()).toBeVisible();
    await expect.element(nameField()).toBeVisible();
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(reasons(onOpenChange)).toEqual([[true, 'trigger-press']]);
    await userEvent.click(trigger());
    await expect.element(details()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([
      [true, 'trigger-press'],
      [false, 'trigger-press'],
    ]);
  });

  test('keeps its content mounted until the exit ends', async () => {
    holdMotion();
    renderUI(<TestPopover defaultOpen />);
    await expect.element(details()).toBeVisible();
    const popup = details().element();
    await finishAll(popup);
    await userEvent.click(page.getByRole('button', { name: 'Done' }));
    await raf();
    await expect.element(nameField()).toBeInTheDocument();
    await finishAll(popup);
    await expect.element(nameField()).not.toBeInTheDocument();
    await expect.element(details()).not.toBeInTheDocument();
  });

  test('is controlled by `open`; cancel() vetoes the change', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <TestPopover
          open={open}
          onOpenChange={(next, d) => {
            onOpenChange(next, d);
            if (!next) d.cancel();
            else setOpen(next);
          }}
        />
      );
    }
    renderUI(<Controlled />);
    await userEvent.click(trigger());
    await expect.element(details()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(reasons(onOpenChange)).toContainEqual([false, 'escape-key']));
    await raf();
    await expect.element(details()).toBeVisible();
  });
});

describe('reasons', () => {
  test('escape-key and outside-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<TestPopover onOpenChange={onOpenChange} />);
    await userEvent.click(trigger());
    await expect.element(details()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(details()).not.toBeInTheDocument();
    expect(reasons(onOpenChange).slice(-1)[0]).toEqual([false, 'escape-key']);

    await userEvent.click(trigger());
    await expect.element(details()).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'outside' }));
    await expect.element(details()).not.toBeInTheDocument();
    expect(reasons(onOpenChange).slice(-1)[0]).toEqual([false, 'outside-press']);
  });

  test('Popover.Close reports close-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<TestPopover defaultOpen onOpenChange={onOpenChange} />);
    await userEvent.click(page.getByRole('button', { name: 'Done' }));
    await expect.element(details()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'close-press']]);
  });

  test('a script toggle right after a press inside is imperative, not outside-press (#453)', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<TestPopover defaultOpen onOpenChange={onOpenChange} />);
    const popup = details().element() as HTMLElement;
    await userEvent.click(nameField());
    popup.hidePopover();
    await expect.element(details()).not.toBeInTheDocument();
    await userEvent.click(page.getByRole('button', { name: 'outside' }));
    popup.showPopover();
    await expect.element(details()).toBeVisible();
    expect(reasons(onOpenChange)).toEqual([
      [false, 'imperative'],
      [true, 'imperative'],
    ]);
  });
});

describe('focus and semantics', () => {
  test('opening does not move focus; closing returns it to the trigger', async () => {
    renderUI(<TestPopover />);
    await userEvent.click(trigger());
    await expect.element(details()).toBeVisible();
    await expect.element(trigger()).toHaveFocus();
    await userEvent.click(nameField());
    await expect.element(nameField()).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(trigger()).toHaveFocus();
  });

  test('a dialog named by its Title; ref, className and placement reach the popup', async () => {
    const ref = { current: null as HTMLDivElement | null };
    renderUI(
      <Popover.Root defaultOpen>
        <Popover.Trigger>
          <button type="button">Open</button>
        </Popover.Trigger>
        <Popover.Popup ref={ref} className="mine" placement="top end">
          <Popover.Title>Details</Popover.Title>
        </Popover.Popup>
      </Popover.Root>,
    );
    await expect.element(details()).toBeVisible();
    expect(ref.current).toBe(details().element());
    await expect.element(details()).toHaveClass('mine');
    await expect.element(details()).toHaveAttribute('data-placement', 'top end');
  });
});

describe('placement', () => {
  test('opens below the trigger by default', async () => {
    renderUI(<TestPopover defaultOpen />);
    await expect.element(details()).toBeVisible();
    await vi.waitFor(() =>
      expect(details().element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
        trigger().element().getBoundingClientRect().bottom - 1,
      ),
    );
  });

  test('placement="top" with an offset opens above the trigger, the offset away', async () => {
    renderUI(
      <Popover.Root defaultOpen>
        <Popover.Trigger>
          <button type="button" style={{ position: 'fixed', top: 200, left: 200 }}>
            Open
          </button>
        </Popover.Trigger>
        <Popover.Popup placement="top" offset={20} aria-label="Details">
          Body
        </Popover.Popup>
      </Popover.Root>,
    );
    await expect.element(details()).toBeVisible();
    await vi.waitFor(() =>
      expect(details().element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
        trigger().element().getBoundingClientRect().top - 19,
      ),
    );
  });
});

describe('inside a modal dialog and nesting', () => {
  test('a popover inside a modal <dialog> opens, is clickable, and Escape closes only the popover first', async () => {
    const dialogChange = vi.fn<OverlayOpenChangeHandler>();
    const popChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(
      <Dialog.Root defaultOpen onOpenChange={dialogChange}>
        <Dialog.Popup>
          <Dialog.Title>Modal</Dialog.Title>
          <Popover.Root onOpenChange={popChange}>
            <Popover.Trigger>
              <button type="button">Open</button>
            </Popover.Trigger>
            <Popover.Popup aria-label="Inner">
              <button type="button">Inner</button>
            </Popover.Popup>
          </Popover.Root>
        </Dialog.Popup>
      </Dialog.Root>,
    );
    const modal = page.getByRole('dialog', { name: 'Modal' });
    const inner = page.getByRole('button', { name: 'Inner' });
    await expect.element(modal).toBeVisible();
    await userEvent.click(trigger());
    await expect.element(inner).toBeVisible();
    await raf();
    const rect = inner.element().getBoundingClientRect();
    expect(document.elementFromPoint(rect.x + 2, rect.y + 2)).toBe(inner.element());
    await userEvent.click(inner);
    await expect.element(inner).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog', { name: 'Inner' })).not.toBeInTheDocument();
    await expect.element(modal).toBeVisible();
    expect(dialogChange).not.toHaveBeenCalled();
    expect(reasons(popChange).slice(-1)[0]).toEqual([false, 'escape-key']);
    await userEvent.keyboard('{Escape}');
    await expect.element(modal).not.toBeInTheDocument();
    expect(reasons(dialogChange)).toEqual([[false, 'escape-key']]);
  });

  test('two nested popovers: opening/closing the child does not dismiss the parent', async () => {
    const parentChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(
      <Popover.Root onOpenChange={parentChange}>
        <Popover.Trigger>
          <button type="button">Parent</button>
        </Popover.Trigger>
        <Popover.Popup aria-label="Parent">
          <Popover.Root>
            <Popover.Trigger>
              <button type="button">Child</button>
            </Popover.Trigger>
            <Popover.Popup aria-label="Child">
              <button type="button">x</button>
            </Popover.Popup>
          </Popover.Root>
        </Popover.Popup>
      </Popover.Root>,
    );
    const parent = page.getByRole('dialog', { name: 'Parent' });
    const child = page.getByRole('dialog', { name: 'Child' });
    await userEvent.click(page.getByRole('button', { name: 'Parent' }));
    await expect.element(parent).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'Child' }));
    await expect.element(child).toBeVisible();
    await expect.element(parent).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'x' }));
    await expect.element(parent).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(child).not.toBeInTheDocument();
    await expect.element(parent).toBeVisible();
    expect(reasons(parentChange)).toEqual([[true, 'trigger-press']]);
  });
});
