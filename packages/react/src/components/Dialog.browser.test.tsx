import { createRef, useState, type ReactNode } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from '../overlays';
import { animating, clickBackdrop, finishAll, holdMotion, raf } from '../test/browser';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { Dialog, type DialogRootProps } from './Dialog';
import { Select } from './Select';
import { TextField } from './TextField';

/**
 * The worked example of the canonical browser test (AGENTS.md, "Writing a browser test"): providers
 * from `renderUI`, queries by role and name, `expect.element` waits for the outcome.
 */
function SettingsDialog({
  children,
  ...props
}: Partial<DialogRootProps> & { children?: ReactNode }) {
  return (
    <Dialog.Root {...props}>
      <Dialog.Trigger>
        <button type="button">Open settings</button>
      </Dialog.Trigger>
      <Dialog.Popup>
        <Dialog.Header>
          <Dialog.Title>Settings</Dialog.Title>
        </Dialog.Header>
        <Dialog.Description>Body text</Dialog.Description>
        <input aria-label="Name" />
        {children}
        <Dialog.Actions>
          <Dialog.Close>
            <button type="button">Done</button>
          </Dialog.Close>
        </Dialog.Actions>
      </Dialog.Popup>
    </Dialog.Root>
  );
}

const settings = () => page.getByRole('dialog', { name: 'Settings' });
const openSettings = () => page.getByRole('button', { name: 'Open settings', includeHidden: true });
const done = () => page.getByRole('button', { name: 'Done' });
const nameField = () => page.getByRole('textbox', { name: 'Name', includeHidden: true });
/**
 * The `<dialog>` element, open or closed (a closed one is hidden from the accessibility tree). It
 * comes first: a Select's popover inside it is also a `dialog`.
 */
const dialogElement = () =>
  page.getByRole('dialog', { includeHidden: true }).first().element() as HTMLDialogElement;
const isModal = () => dialogElement().matches(':modal');
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

function Controlled({
  keepOpen = false,
  onOpenChange,
  ...rest
}: Partial<DialogRootProps> & { keepOpen?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <SettingsDialog
      {...rest}
      open={open}
      onOpenChange={(next, details) => {
        onOpenChange?.(next, details);
        if (!keepOpen) setOpen(next);
      }}
    />
  );
}

describe('open and close sync', () => {
  test('closed by default with nothing mounted; the trigger opens a modal dialog', async () => {
    renderUI(<SettingsDialog />);
    await expect.element(openSettings()).toHaveAttribute('aria-expanded', 'false');
    await expect
      .element(page.getByRole('textbox', { name: 'Name', includeHidden: true }))
      .not.toBeInTheDocument();
    await userEvent.click(openSettings());
    await expect.element(settings()).toBeVisible();
    expect(settings().element().matches(':modal')).toBe(true);
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect.element(openSettings()).toHaveAttribute('aria-expanded', 'true');
  });

  test('defaultOpen in StrictMode shows a single dialog', async () => {
    renderUI(<SettingsDialog defaultOpen />);
    await expect.element(settings()).toBeVisible();
    expect(page.getByRole('dialog').elements()).toHaveLength(1);
  });

  test('controlled open follows the prop both ways without reporting', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { rerender } = renderUI(<SettingsDialog open={false} onOpenChange={onOpenChange} />);
    rerender(<SettingsDialog open onOpenChange={onOpenChange} />);
    await expect.element(settings()).toBeVisible();
    rerender(<SettingsDialog open={false} onOpenChange={onOpenChange} />);
    await expect.element(settings()).not.toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('Close closes the dialog and returns focus to the trigger', async () => {
    renderUI(<SettingsDialog />);
    await userEvent.click(openSettings());
    await expect.element(settings()).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'Done' }));
    await expect.element(settings()).not.toBeInTheDocument();
    await expect.element(openSettings()).toHaveFocus();
    await expect.element(openSettings()).toHaveAttribute('aria-expanded', 'false');
  });

  test('the dialog is named by its title and described by its description', async () => {
    renderUI(<SettingsDialog defaultOpen />);
    await expect.element(settings()).toHaveAccessibleDescription('Body text');
  });

  test('the open dialog has no axe violations', async () => {
    renderUI(<SettingsDialog defaultOpen />);
    await expectAccessible(page.getByRole('dialog'));
  });
});

describe('reasons, Escape, backdrop, veto', () => {
  test('Escape (trusted keyboard) closes and reports escape-key', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDialog defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(settings()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(settings()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
  });

  test('trigger press and Close report trigger-press and close-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDialog onOpenChange={onOpenChange} />);
    await userEvent.click(openSettings());
    await userEvent.click(done());
    await expect.element(settings()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([
      [true, 'trigger-press'],
      [false, 'close-press'],
    ]);
  });

  test('a backdrop click closes and reports outside-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDialog defaultOpen onOpenChange={onOpenChange} />);
    await clickBackdrop(dialogElement());
    await expect.element(settings()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'outside-press']]);
  });

  test('dismissable={false}: a backdrop click does nothing', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDialog defaultOpen dismissable={false} onOpenChange={onOpenChange} />);
    await clickBackdrop(dialogElement());
    await raf();
    expect(onOpenChange).not.toHaveBeenCalled();
    await expect.element(settings()).toBeVisible();
    expect(isModal()).toBe(true);
  });

  test('a press inside the dialog is not an outside press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDialog defaultOpen onOpenChange={onOpenChange} />);
    await userEvent.click(nameField());
    await raf();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('requestClose() from outside our code reports imperative', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<SettingsDialog defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(settings()).toBeVisible();
    dialogElement().requestClose();
    await expect.poll(() => reasons(onOpenChange)).toEqual([[false, 'imperative']]);
  });

  test('details.cancel() vetoes Escape, backdrop and Close', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_o, d) => d.cancel());
    renderUI(<SettingsDialog defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(settings()).toBeVisible();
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
    await expect.element(settings()).toBeVisible();
    expect(isModal()).toBe(true);
  });

  test('controlled open that stays true: reported, stays modal', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Controlled keepOpen onOpenChange={onOpenChange} />);
    await expect.element(settings()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
    await raf();
    await expect.element(settings()).toBeVisible();
    expect(isModal()).toBe(true);
  });
});

describe('focus, inertness, scroll lock', () => {
  test('focus moves into the dialog on open and Escape returns it to the trigger', async () => {
    renderUI(<SettingsDialog />);
    await userEvent.click(openSettings());
    await expect.poll(() => settings().element().contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.element(openSettings()).toHaveFocus();
  });

  // #322: React applies `autoFocus` with `.focus()` while the content commits, not as an attribute.
  // The dialog must already be shown by then, or `showModal()` focuses the first focusable.
  test('a React autoFocus in the content wins over showModal() initial focus', async () => {
    renderUI(
      <SettingsDialog>
        <input aria-label="Rename" autoFocus />
      </SettingsDialog>,
    );
    await userEvent.click(openSettings());
    await expect.element(page.getByRole('textbox', { name: 'Rename' })).toHaveFocus();
  });

  test('autoFocus also wins in an initially open dialog', async () => {
    renderUI(
      <SettingsDialog defaultOpen>
        <input aria-label="Rename" autoFocus />
      </SettingsDialog>,
    );
    await expect.element(page.getByRole('textbox', { name: 'Rename' })).toHaveFocus();
    expect(isModal()).toBe(true);
  });

  test('autoFocus on a TextField in the title shorthand beats the header close button', async () => {
    renderUI(
      <Dialog title="Rename" defaultOpen>
        <TextField label="Name" autoFocus />
      </Dialog>,
    );
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });

  test('without autoFocus, showModal() still focuses the first focusable', async () => {
    renderUI(<SettingsDialog defaultOpen />);
    await expect.element(nameField()).toHaveFocus();
  });

  test('Tab is trapped and the page outside is not hit-testable', async () => {
    renderUI(
      <>
        <button type="button">Before</button>
        <SettingsDialog defaultOpen />
        <button type="button">After</button>
      </>,
    );
    await expect.element(nameField()).toHaveFocus();
    const outside = ['Before', 'After', 'Open settings'].map((name) =>
      page.getByRole('button', { name, includeHidden: true }).element(),
    );
    const seen = new Set<Element | null>();
    for (let i = 0; i < 8; i++) {
      await userEvent.tab();
      seen.add(document.activeElement);
    }
    for (const button of outside) expect(seen.has(button), button.textContent!).toBe(false);
    // The topmost element at the page button's centre is the dialog or its backdrop.
    const after = outside[1]!.getBoundingClientRect();
    expect(
      document.elementFromPoint(after.x + after.width / 2, after.y + after.height / 2),
    ).not.toBe(outside[1]);
  });

  test('scroll lock: the page cannot scroll while open, and can again after the exit', async () => {
    const overflow = () => getComputedStyle(document.documentElement).overflow;
    renderUI(<SettingsDialog />);
    expect(overflow()).not.toBe('hidden');
    await userEvent.click(openSettings());
    await expect.poll(overflow).toBe('hidden');
    await userEvent.keyboard('{Escape}');
    await expect.element(settings()).not.toBeInTheDocument();
    await expect.poll(overflow).not.toBe('hidden');
  });
});

describe('enter and exit animation', () => {
  test('children stay mounted and the dialog stays visible until the exit ends', async () => {
    holdMotion();
    renderUI(<SettingsDialog defaultOpen />);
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

  test('reopening during the exit keeps the content', async () => {
    holdMotion();
    renderUI(<SettingsDialog defaultOpen />);
    const dialog = dialogElement();
    await animating(dialog);
    await finishAll(dialog);
    await userEvent.keyboard('{Escape}');
    await animating(dialog);
    expect(isModal()).toBe(false);
    await expect.element(nameField()).toBeInTheDocument();
    await userEvent.click(openSettings()); // the exit is still running
    await expect.poll(isModal).toBe(true);
    await finishAll(dialog);
    await expect.element(settings()).toBeVisible();
    await expect.element(nameField()).toBeVisible();
    expect(isModal()).toBe(true);
  });
});

describe('popups inside a dialog (Select on NativePopover, no shim)', () => {
  const fruit = () => page.getByRole('button', { name: /Fruit/ });

  test('a Select inside a Dialog opens, is hit-testable and selects with a real click', async () => {
    const onChange = vi.fn();
    renderUI(
      <SettingsDialog defaultOpen>
        <Select
          label="Fruit"
          options={[
            { value: 'apple', label: 'Apple' },
            { value: 'pear', label: 'Pear' },
          ]}
          onValueChange={onChange}
        />
      </SettingsDialog>,
    );
    await userEvent.click(fruit());
    await expect.element(page.getByRole('listbox')).toBeVisible();
    // userEvent.click hit-tests: it would time out on an inert, obscured option.
    await userEvent.click(page.getByRole('option', { name: 'Pear' }));
    expect(onChange).toHaveBeenCalledWith('pear');
    await expect.element(settings()).toBeVisible();
    expect(isModal()).toBe(true);
  });

  test('Escape in an open Select closes the listbox first, the dialog stays', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(
      <SettingsDialog defaultOpen onOpenChange={onOpenChange}>
        <Select label="Fruit" options={[{ value: 'apple', label: 'Apple' }]} />
      </SettingsDialog>,
    );
    await userEvent.click(fruit());
    await expect.element(page.getByRole('listbox')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
    await raf();
    expect(onOpenChange).not.toHaveBeenCalled();
    await expect.element(settings()).toBeVisible();
    expect(isModal()).toBe(true);
  });
});

describe('API surface', () => {
  test('native props and ref reach the <dialog>; Trigger merges onto a Button component', async () => {
    const ref = createRef<HTMLDialogElement>();
    renderUI(
      <Dialog.Root>
        <Dialog.Trigger>
          <Button>Open</Button>
        </Dialog.Trigger>
        <Dialog.Popup ref={ref} id="d" className="mine" data-x="1">
          <Dialog.Title>T</Dialog.Title>
        </Dialog.Popup>
      </Dialog.Root>,
    );
    const dialog = dialogElement();
    expect(ref.current).toBe(dialog);
    await expect.element(dialog).toHaveAttribute('id', 'd');
    await expect.element(dialog).toHaveClass('mine');
    await expect.element(dialog).toHaveAttribute('data-x', '1');
    await userEvent.click(page.getByRole('button', { name: 'Open' }));
    await expect.element(page.getByRole('dialog', { name: 'T' })).toBeVisible();
    expect(isModal()).toBe(true);
  });
});

describe('layout', () => {
  const within = (inner: DOMRect, outer: DOMRect) =>
    inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5;

  // #321: the content grid's column is the popup's width, not its widest child's.
  test('a field in a narrow dialog stays inside the popup, header and actions too', async () => {
    await page.viewport(360, 640);
    renderUI(
      <Dialog title="Rename" size="sm" defaultOpen>
        <TextField label="Name" style={{ ['--var-ui-size-field-minWidth' as string]: '30rem' }} />
        <Dialog.Actions>
          <Button>Save</Button>
        </Dialog.Actions>
      </Dialog>,
    );
    const popup = page.getByRole('dialog', { name: 'Rename' });
    await expect.element(popup).toBeVisible();
    const box = popup.element().getBoundingClientRect();
    const parts = {
      close: page.getByRole('button', { name: 'Close' }),
      field: page.getByRole('textbox', { name: 'Name' }),
      save: page.getByRole('button', { name: 'Save' }),
    };
    for (const [name, part] of Object.entries(parts))
      expect(within(part.element().getBoundingClientRect(), box), name).toBe(true);
  });

  // #293: the field minimum never exceeds the container. The input itself still overflows a
  // container narrower than its intrinsic width (~160-200px by font): #382.
  test.fails('a field in a sized wrapper shrinks to the wrapper (#382)', async () => {
    renderUI(
      <div role="group" aria-label="Cell" style={{ width: 100 }}>
        <TextField label="Code" />
      </div>,
    );
    const input = page.getByRole('textbox', { name: 'Code' });
    await expect.element(input).toBeVisible();
    const cell = page.getByRole('group', { name: 'Cell' }).element().getBoundingClientRect();
    const field = input.element().getBoundingClientRect();
    expect(within(field, cell), JSON.stringify({ cell, field })).toBe(true);
  });
});
