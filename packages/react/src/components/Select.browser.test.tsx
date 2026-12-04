import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { animating, finishAll, freezeAt, holdMotion, raf, settled } from '../test/browser';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Dialog } from './Dialog';
import { Select } from './Select';

const OPTIONS = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'date', label: 'Date' },
];

const trigger = () => page.getByRole('button', { name: 'Fruit', exact: false });
const listbox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
/** The list's painted box: the native popover that holds the listbox. */
const box = () => listbox().element().closest<HTMLElement>('[popover]')!;
const rect = (el: Element) => el.getBoundingClientRect();

async function open() {
  await userEvent.click(trigger());
  await expect.element(listbox()).toBeVisible();
}

const pinned = (top: number) =>
  ({ position: 'fixed', left: 40, width: 220, top }) as React.CSSProperties;

function Basic(props: Partial<React.ComponentProps<typeof Select>> = {}) {
  return <Select label="Fruit" options={OPTIONS} {...(props as object)} />;
}

describe('Select on a native popover', () => {
  test('opens by click', async () => {
    renderUI(<Basic />);
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveAttribute('aria-haspopup', 'listbox');
    await open();
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
  });

  test('the label, trigger and open list have no axe violations', async () => {
    const { container } = renderUI(<Basic />);
    await userEvent.click(page.getByRole('button', { name: /Fruit/ }));
    await expect.element(page.getByRole('listbox')).toBeVisible();
    await expectAccessible(page.elementLocator(container));
  });

  test.each([['{ArrowDown}'], ['{Enter}'], [' ']])('opens by keyboard (%s)', async (key) => {
    renderUI(<Basic />);
    trigger().element().focus();
    await userEvent.keyboard(key);
    await expect.element(listbox()).toBeVisible();
    // The listbox (not the popup shell) holds focus, so arrows work immediately.
    await vi.waitFor(() => expect(listbox().element().contains(document.activeElement)).toBe(true));
  });

  test('selecting an option closes the list and returns focus to the trigger', async () => {
    const onValueChange = vi.fn();
    renderUI(<Basic onValueChange={onValueChange} />);
    await open();
    await userEvent.click(option('Banana'));
    expect(onValueChange).toHaveBeenCalledWith('banana');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
    await expect.element(trigger()).toHaveTextContent('Banana');
  });

  test('keyboard: arrows and Enter select', async () => {
    const onValueChange = vi.fn();
    renderUI(<Basic onValueChange={onValueChange} />);
    trigger().element().focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(listbox()).toBeVisible();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await expect.element(trigger()).toHaveFocus();
  });

  test('Escape closes the list and focus returns to the trigger', async () => {
    renderUI(<Basic />);
    await open();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  test('an outside click closes it (and the click lands on the target)', async () => {
    const onClick = vi.fn();
    renderUI(
      <>
        <button type="button" onClick={onClick}>
          outside
        </button>
        <Select label="Fruit" options={OPTIONS} />
      </>,
    );
    await open();
    await userEvent.click(page.getByRole('button', { name: 'outside' }));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('clicking the trigger again closes it', async () => {
    renderUI(<Basic />);
    await open();
    await userEvent.click(trigger());
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('Tab moves focus away and closes it', async () => {
    renderUI(
      <>
        <Select label="Fruit" options={OPTIONS} />
        <button type="button">next</button>
      </>,
    );
    await open();
    await userEvent.tab();
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('typeahead on the open list moves focus to the matching option', async () => {
    renderUI(<Basic />);
    await open();
    await userEvent.keyboard('ch');
    await expect.element(option('Cherry')).toHaveFocus();
  });

  test('typeahead on the closed trigger changes the value', async () => {
    const onValueChange = vi.fn();
    renderUI(<Basic onValueChange={onValueChange} />);
    trigger().element().focus();
    await userEvent.keyboard('d');
    await vi.waitFor(() => expect(onValueChange).toHaveBeenCalledWith('date'));
    await raf();
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('the list is as wide as the trigger, below it and aligned at its start', async () => {
    renderUI(
      <div style={pinned(40)}>
        <Select label="Fruit" options={OPTIONS} />
      </div>,
    );
    await open();
    await settled(box());
    const t = rect(trigger().element());
    const p = rect(box());
    expect(Math.round(p.width)).toBe(Math.round(t.width));
    expect(p.top).toBeGreaterThanOrEqual(t.bottom - 1);
    expect(Math.round(p.left)).toBe(Math.round(t.left));
  });

  test('flips above the trigger near the bottom of the viewport', async () => {
    renderUI(
      <div style={pinned(window.innerHeight - 80)}>
        <Select label="Fruit" options={OPTIONS} />
      </div>,
    );
    await open();
    await settled(box());
    expect(rect(box()).bottom).toBeLessThanOrEqual(rect(trigger().element()).top + 1);
  });

  test('enter and exit animate; the list stays mounted, fading, until the exit ends', async () => {
    holdMotion();
    renderUI(<Basic />);
    await open();
    const popup = box();
    await animating(popup);
    await finishAll(popup);
    expect(Number(getComputedStyle(popup).opacity)).toBe(1);

    await userEvent.keyboard('{Escape}');
    await animating(popup);
    // Closing started: the trigger reports closed, but the list is still there, fading out.
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(freezeAt(popup, 0.5)).toBeGreaterThan(0);
    await expect.element(listbox()).toBeInTheDocument();
    expect(Number(getComputedStyle(popup).opacity)).toBeLessThan(1);
    await finishAll(popup);
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(popup).not.toBeVisible();
  });

  test('controlled open: the list follows `open` and reports changes', async () => {
    const onOpenChange = vi.fn();
    function Controlled() {
      const [isOpen, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            ext
          </button>
          <Select
            label="Fruit"
            options={OPTIONS}
            open={isOpen}
            onOpenChange={(next) => {
              onOpenChange(next);
              setOpen(next);
            }}
          />
        </>
      );
    }
    renderUI(<Controlled />);
    await userEvent.click(page.getByRole('button', { name: 'ext' }));
    await expect.element(listbox()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onOpenChange.mock.calls.map((c) => c[0])).toEqual([false]);
  });

  test('multiple selection stays open and reports every toggle', async () => {
    const onValueChange = vi.fn();
    renderUI(<Basic multiple defaultValue={[]} onValueChange={onValueChange} />);
    await open();
    await userEvent.click(option('Apple'));
    await userEvent.click(option('Cherry'));
    await expect.element(option('Apple')).toHaveAttribute('aria-selected', 'true');
    await expect.element(option('Cherry')).toHaveAttribute('aria-selected', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith(['apple', 'cherry']);
    await expect.element(listbox()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('inside a <form> the value still submits (hidden select)', async () => {
    let submitted: FormData | null = null;
    renderUI(
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitted = new FormData(e.currentTarget);
        }}
      >
        <Select label="Fruit" name="fruit" options={OPTIONS} />
        <button type="submit">go</button>
      </form>,
    );
    await open();
    await userEvent.click(option('Cherry'));
    await expect.element(listbox()).not.toBeInTheDocument();
    await userEvent.click(page.getByRole('button', { name: 'go' }));
    expect(submitted).not.toBeNull();
    expect((submitted as unknown as FormData).get('fruit')).toBe('cherry');
  });

  test('opening the list does not submit the surrounding form', async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    renderUI(
      <form onSubmit={onSubmit}>
        <Select label="Fruit" name="fruit" options={OPTIONS} />
      </form>,
    );
    await open();
    await userEvent.click(option('Apple'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('themed ancestors reach the list without a portal (custom properties inherit)', async () => {
    renderUI(
      <div style={{ '--probe': 'rgb(1, 2, 3)' } as React.CSSProperties}>
        <Select label="Fruit" options={OPTIONS} />
      </div>,
    );
    await open();
    expect(getComputedStyle(listbox().element()).getPropertyValue('--probe').trim()).toBe(
      'rgb(1, 2, 3)',
    );
  });
});

describe('Select inside a modal Dialog (no shim)', () => {
  function InDialog({ onValueChange }: { onValueChange?: (v: string | null) => void }) {
    return (
      <Dialog.Root defaultOpen>
        <Dialog.Popup>
          <Dialog.Title>Pick</Dialog.Title>
          <Select label="Fruit" options={OPTIONS} onValueChange={onValueChange} />
          <Dialog.Close>
            <button type="button">Done</button>
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Root>
    );
  }
  const dialog = () => page.getByRole('dialog', { name: 'Pick' });

  async function openInDialog() {
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await open();
  }

  test('the list opens inside the dialog, is hit-testable and a trusted click selects', async () => {
    const onValueChange = vi.fn();
    renderUI(<InDialog onValueChange={onValueChange} />);
    await openInDialog();
    const r = rect(option('Cherry').element());
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    expect(option('Cherry').element().contains(hit)).toBe(true);
    // userEvent.click hit-tests: it fails on an inert or covered option.
    await userEvent.click(option('Cherry'));
    expect(onValueChange).toHaveBeenCalledWith('cherry');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
    await expect.element(trigger()).toHaveFocus();
  });

  test('Escape closes the list first; the dialog stays open, a second Escape closes it', async () => {
    renderUI(<InDialog />);
    await openInDialog();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
    trigger().element().focus();
    await userEvent.keyboard('{Escape}');
    await expect.element(dialog()).not.toBeInTheDocument();
  });

  test('an outside click on the dialog body closes the list, not the dialog', async () => {
    renderUI(<InDialog />);
    await openInDialog();
    await userEvent.click(page.getByRole('heading', { name: 'Pick' }));
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });
});
