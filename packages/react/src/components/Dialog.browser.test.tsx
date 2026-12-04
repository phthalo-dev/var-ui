import { render } from '@testing-library/react';
import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { beforeAll, describe, expect, test, vi } from 'vite-plus/test';
import { DesignSystemProvider } from '../DesignSystemProvider';
import { IconProvider } from '../icons';
import type { OverlayOpenChangeHandler } from '../overlays';
import {
  animating,
  clickBackdrop as sharedClickBackdrop,
  finishAll,
  holdMotion,
  raf,
  settled,
} from '../test/browser';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { Dialog, type DialogRootProps } from './Dialog';
import { Select } from './Select';
import { TextField } from './TextField';

// The core recipes inject their CSS when first called; register the default theme so tokens
// (spacing, colours, durations) resolve, and slow the motion token so the exit is observable.
beforeAll(() => {
  const slow = document.createElement('style');
  slow.textContent = ':root, :root[class] { --var-ui-duration-slow: 150ms; }';
  document.head.append(slow);
});

const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const dlg = () => document.querySelector('dialog') as HTMLDialogElement;
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);
const modal = () => dlg().matches(':modal');

function TestDialog(props: Partial<DialogRootProps> & { children?: React.ReactNode }) {
  const { children, ...root } = props;
  return (
    <DesignSystemProvider applyToDocument>
      <IconProvider icons={{}}>
        <button data-testid="before">before</button>
        <Dialog.Root {...root}>
          <Dialog.Trigger>
            <button type="button" data-testid="trigger">
              Open
            </button>
          </Dialog.Trigger>
          <Dialog.Popup data-testid="popup">
            <Dialog.Header>
              <Dialog.Title>Settings</Dialog.Title>
            </Dialog.Header>
            <Dialog.Description>Body text</Dialog.Description>
            <input data-testid="input" aria-label="Name" />
            {children}
            <Dialog.Actions>
              <Dialog.Close>
                <button type="button" data-testid="close">
                  Done
                </button>
              </Dialog.Close>
            </Dialog.Actions>
          </Dialog.Popup>
        </Dialog.Root>
        <button data-testid="after">after</button>
      </IconProvider>
    </DesignSystemProvider>
  );
}

function Controlled({
  keepOpen = false,
  onOpenChange,
  ...rest
}: Partial<DialogRootProps> & { keepOpen?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <TestDialog
      {...rest}
      open={open}
      onOpenChange={(next, details) => {
        onOpenChange?.(next, details);
        if (!keepOpen) setOpen(next);
      }}
    />
  );
}

/** A point on the backdrop: just above the centered dialog box. */
const clickBackdrop = () => sharedClickBackdrop(dlg());

/**
 * The worked example of the canonical browser test (AGENTS.md, "Writing a browser test"): providers
 * from `renderUI`, queries by role and name, `expect.element` waits for the outcome.
 */
function SettingsDialog(props: Partial<DialogRootProps>) {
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
const openSettings = () => page.getByRole('button', { name: 'Open settings' });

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
  test('Escape (trusted keyboard): escape-key', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
    expect(dlg().open).toBe(false);
  });

  test('trigger press and Close report trigger-press and close-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog onOpenChange={onOpenChange} />);
    await userEvent.click(q('trigger'));
    await raf();
    await userEvent.click(q('close'));
    await raf();
    expect(reasons(onOpenChange)).toEqual([
      [true, 'trigger-press'],
      [false, 'close-press'],
    ]);
  });

  test('backdrop click: outside-press only when dismissable', async () => {
    const a = vi.fn<OverlayOpenChangeHandler>();
    const first = render(<TestDialog defaultOpen onOpenChange={a} />);
    await raf();
    await clickBackdrop();
    await raf();
    expect(reasons(a)).toEqual([[false, 'outside-press']]);
    expect(dlg().open).toBe(false);
    first.unmount();

    const b = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen dismissable={false} onOpenChange={b} />);
    await raf();
    await clickBackdrop();
    await raf();
    expect(b).not.toHaveBeenCalled();
    expect(modal()).toBe(true);
  });

  test('a press inside the dialog is not an outside press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    await userEvent.click(q('input'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('imperative: requestClose() from outside our code', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    dlg().requestClose();
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'imperative']]);
  });

  test('details.cancel() vetoes Escape, backdrop and Close', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_o, d) => d.cancel());
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    await userEvent.keyboard('{Escape}');
    await clickBackdrop();
    await userEvent.click(q('close'));
    await raf();
    expect(reasons(onOpenChange)).toEqual([
      [false, 'escape-key'],
      [false, 'outside-press'],
      [false, 'close-press'],
    ]);
    expect(modal()).toBe(true);
  });

  test('controlled open that stays true: reported, stays modal', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<Controlled keepOpen onOpenChange={onOpenChange} />);
    await raf();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
    expect(modal()).toBe(true);
  });
});

describe('focus, inertness, scroll lock', () => {
  test('focus moves into the dialog on open and returns to the trigger on close', async () => {
    render(<TestDialog />);
    await userEvent.click(q('trigger'));
    await raf();
    expect(dlg().contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(document.activeElement).toBe(q('trigger'));
  });

  // #322: React applies `autoFocus` with `.focus()` while the content commits, not as an attribute.
  // The dialog must already be shown by then, or `showModal()` focuses the first focusable.
  test('a React autoFocus in the content wins over showModal() initial focus', async () => {
    render(
      <TestDialog>
        <input data-testid="auto" aria-label="Rename" autoFocus />
      </TestDialog>,
    );
    await userEvent.click(q('trigger'));
    await raf();
    expect(document.activeElement).toBe(q('auto'));
  });

  test('autoFocus also wins in an initially open dialog', async () => {
    render(
      <TestDialog defaultOpen>
        <input data-testid="auto" aria-label="Rename" autoFocus />
      </TestDialog>,
    );
    await raf();
    expect(modal()).toBe(true);
    expect(document.activeElement).toBe(q('auto'));
  });

  test('autoFocus on a TextField in the title shorthand beats the header close button', async () => {
    render(
      <DesignSystemProvider>
        <IconProvider icons={{}}>
          <Dialog title="Rename" defaultOpen>
            <TextField label="Name" autoFocus />
          </Dialog>
        </IconProvider>
      </DesignSystemProvider>,
    );
    await raf();
    expect(document.activeElement).toBe(document.querySelector('dialog input'));
  });

  test('without autoFocus, showModal() still focuses the first focusable', async () => {
    render(<TestDialog defaultOpen />);
    await raf();
    expect(document.activeElement).toBe(q('input'));
  });

  test('Tab is trapped: the page outside is inert', async () => {
    render(<TestDialog defaultOpen />);
    await raf();
    const seen = new Set<Element | null>();
    for (let i = 0; i < 8; i++) {
      await userEvent.tab();
      seen.add(document.activeElement);
    }
    expect(seen.has(q('before'))).toBe(false);
    expect(seen.has(q('after'))).toBe(false);
    expect(seen.has(q('trigger'))).toBe(false);
    expect(q('before').matches(':modal ~ *, :not(:modal) *')).toBe(true);
    // Not hit-testable either: the topmost element at the button's centre is the dialog or its
    // backdrop, never the page button.
    const r = q('after').getBoundingClientRect();
    expect(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)).not.toBe(q('after'));
  });

  test('scroll lock: html overflow is hidden while open, restored after the exit', async () => {
    render(<TestDialog />);
    expect(getComputedStyle(document.documentElement).overflow).not.toBe('hidden');
    await userEvent.click(q('trigger'));
    await raf();
    expect(getComputedStyle(document.documentElement).overflow).toBe('hidden');
    await userEvent.keyboard('{Escape}');
    await raf();
    await settled(dlg());
    expect(getComputedStyle(document.documentElement).overflow).not.toBe('hidden');
  });
});

describe('enter and exit animation', () => {
  test('children stay mounted and the element stays rendered until the exit ends', async () => {
    holdMotion();
    render(<TestDialog defaultOpen />);
    await raf();
    await animating(dlg());
    await finishAll(dlg());
    await userEvent.click(q('close'));
    await raf();
    expect(dlg().open).toBe(false);
    expect(getComputedStyle(dlg()).display).not.toBe('none');
    expect(q('input')).toBeTruthy(); // still mounted mid-exit
    await animating(dlg());
    await finishAll(dlg());
    await raf();
    expect(getComputedStyle(dlg()).display).toBe('none');
    expect(q('input')).toBeNull(); // unmounted after the exit
  });

  test('reopening during the exit keeps the content', async () => {
    holdMotion();
    render(<TestDialog defaultOpen />);
    await animating(dlg());
    await finishAll(dlg());
    await userEvent.keyboard('{Escape}');
    await animating(dlg());
    expect(dlg().open).toBe(false);
    expect(q('input')).toBeTruthy();
    await userEvent.click(q('trigger')); // the exit is still running
    expect(dlg().open).toBe(true);
    await finishAll(dlg());
    await raf();
    expect(q('input')).toBeTruthy();
    expect(dlg().matches(':modal')).toBe(true);
  });
});

describe('popups inside a dialog (Select on NativePopover, no shim)', () => {
  test('a Select inside a Dialog opens, is hit-testable and selects with a real click', async () => {
    const onChange = vi.fn();
    render(
      <TestDialog defaultOpen>
        <Select
          label="Fruit"
          options={[
            { value: 'apple', label: 'Apple' },
            { value: 'pear', label: 'Pear' },
          ]}
          onValueChange={onChange}
        />
      </TestDialog>,
    );
    await raf();
    const trigger = dlg().querySelector('button[aria-haspopup="listbox"]') as HTMLElement;
    expect(trigger).toBeTruthy();
    await userEvent.click(trigger);
    await raf();
    const listbox = document.querySelector('[role="listbox"]') as HTMLElement;
    expect(listbox).toBeTruthy();
    expect(dlg().contains(listbox)).toBe(true);
    const pear = [...document.querySelectorAll('[role="option"]')].find(
      (o) => o.textContent === 'Pear',
    ) as HTMLElement;
    // userEvent.click hit-tests: it would time out on an inert, obscured option.
    await userEvent.click(pear);
    await raf();
    expect(onChange).toHaveBeenCalledWith('pear');
    expect(modal()).toBe(true); // the Dialog itself did not close
  });

  test('Escape in an open Select closes the listbox first, the dialog stays', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(
      <TestDialog defaultOpen onOpenChange={onOpenChange}>
        <Select label="Fruit" options={[{ value: 'apple', label: 'Apple' }]} />
      </TestDialog>,
    );
    await raf();
    await userEvent.click(dlg().querySelector('button[aria-haspopup="listbox"]') as HTMLElement);
    await raf();
    expect(document.querySelector('[role="listbox"]')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await raf();
    await finishAll(document.querySelector('[popover]') as HTMLElement);
    await raf();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(modal()).toBe(true);
  });
});

describe('API surface', () => {
  test('native props and ref reach the <dialog>; Trigger merges onto a Button component', async () => {
    const ref = { current: null as HTMLDialogElement | null };
    // Tokens live on the theme surface (`theme-var-ui-default`), not `:root`: without it the
    // Button has no size and Playwright will not click it.
    render(
      <DesignSystemProvider>
        <Dialog.Root>
          <Dialog.Trigger>
            <Button>Open</Button>
          </Dialog.Trigger>
          <Dialog.Popup ref={ref} id="d" className="mine" data-x="1">
            <Dialog.Title>T</Dialog.Title>
          </Dialog.Popup>
        </Dialog.Root>
      </DesignSystemProvider>,
    );
    expect(ref.current).toBe(dlg());
    expect(dlg().id).toBe('d');
    expect(dlg().classList.contains('mine')).toBe(true);
    expect(dlg().getAttribute('data-x')).toBe('1');
    await userEvent.click(document.querySelector('button')!);
    await raf();
    expect(modal()).toBe(true);
  });
});

describe('layout', () => {
  const within = (inner: DOMRect, outer: DOMRect) =>
    inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5;

  // #321: the content grid's column is the popup's width, not its widest child's.
  test('a field in a narrow dialog stays inside the popup, header and actions too', async () => {
    await page.viewport(360, 640);
    render(
      <DesignSystemProvider>
        <IconProvider icons={{}}>
          <Dialog title="Rename" size="sm" defaultOpen>
            <TextField
              label="Name"
              style={{ ['--var-ui-size-field-minWidth' as string]: '30rem' }}
            />
            <Dialog.Actions>
              <Button data-testid="primary">Save</Button>
            </Dialog.Actions>
          </Dialog>
        </IconProvider>
      </DesignSystemProvider>,
    );
    await raf();
    const popup = dlg().getBoundingClientRect();
    const close = dlg().querySelector('button[aria-label="Close"]')!.getBoundingClientRect();
    const field = dlg().querySelector('input')!.getBoundingClientRect();
    expect(within(close, popup)).toBe(true);
    expect(within(field, popup)).toBe(true);
    expect(within(q('primary').getBoundingClientRect(), popup)).toBe(true);
  });

  // #293: the field minimum never exceeds the container.
  test('a field in a sized wrapper shrinks to the wrapper', async () => {
    render(
      <DesignSystemProvider>
        <div style={{ width: 160 }} data-testid="cell">
          <TextField label="Code" />
        </div>
      </DesignSystemProvider>,
    );
    await raf();
    const field = q('cell').firstElementChild!.getBoundingClientRect();
    expect(field.width).toBeLessThanOrEqual(160.5);
  });
});
