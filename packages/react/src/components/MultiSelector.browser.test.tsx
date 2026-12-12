import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { animating, finishAll, freezeAt, holdMotion, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { Dialog } from './Dialog';
import { MultiSelector } from './MultiSelector';

const OPTIONS = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'date', label: 'Date', disabled: true },
];

function Controlled({
  onValueChange,
  name,
}: {
  onValueChange?: (v: string[]) => void;
  name?: string;
}) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <MultiSelector
      label="Fruit"
      name={name}
      options={OPTIONS}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
    />
  );
}

const pinned = (top: number, rtl = false) =>
  ({
    position: 'fixed',
    top,
    width: 240,
    ...(rtl ? { right: 40 } : { left: 40 }),
  }) as React.CSSProperties;

const trigger = () => page.getByRole('button', { name: 'Fruit', exact: false });
const listbox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: false });
/** The list's painted box: the native popover that holds the listbox. */
const box = () => listbox().element().closest<HTMLElement>('[popover]')!;
const rect = (el: Element) => el.getBoundingClientRect();

async function open() {
  await userEvent.click(trigger());
  await expect.element(listbox()).toBeVisible();
}

describe('MultiSelector on a native popover', () => {
  test('opens by click; options toggle and the list stays open', async () => {
    const onValueChange = vi.fn();
    renderUI(<Controlled onValueChange={onValueChange} />);
    await expect.element(listbox()).not.toBeInTheDocument();
    await open();
    await userEvent.click(option('Apple'));
    await userEvent.click(option('Cherry'));
    expect(onValueChange).toHaveBeenLastCalledWith(['apple', 'cherry']);
    await expect.element(option('Apple')).toHaveAttribute('aria-selected', 'true');
    await expect.element(listbox()).toBeVisible();
    await userEvent.click(option('Apple'));
    expect(onValueChange).toHaveBeenLastCalledWith(['cherry']);
    await expect.element(option('Apple')).toHaveAttribute('aria-selected', 'false');
  });

  test.each([['{Enter}'], [' ']])('opens by keyboard (%s)', async (key) => {
    renderUI(<Controlled />);
    trigger().element().focus();
    await userEvent.keyboard(key);
    await expect.element(listbox()).toBeVisible();
    await vi.waitFor(() => expect(listbox().element().contains(document.activeElement)).toBe(true));
  });

  test('Escape closes and focus returns to the trigger', async () => {
    renderUI(<Controlled />);
    await open();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  test('an outside click closes it and lands on the target', async () => {
    const onClick = vi.fn();
    renderUI(
      <>
        <button type="button" onClick={onClick}>
          outside
        </button>
        <Controlled />
      </>,
    );
    await open();
    await userEvent.click(page.getByRole('button', { name: 'outside' }));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('clicking the trigger again closes it (toggle, no close-then-reopen)', async () => {
    renderUI(<Controlled />);
    await open();
    await userEvent.click(trigger());
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('Tab moves focus away and closes it', async () => {
    renderUI(
      <>
        <Controlled />
        <button type="button">next</button>
      </>,
    );
    await open();
    await userEvent.tab();
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('the list is as wide as the trigger, below it and aligned at the start', async () => {
    renderUI(
      <div style={pinned(40)}>
        <Controlled />
      </div>,
    );
    await open();
    await settled(box());
    const p = rect(box());
    const t = rect(trigger().element());
    expect(Math.round(p.width)).toBe(Math.round(t.width));
    expect(p.top).toBeGreaterThanOrEqual(t.bottom - 1);
    expect(Math.round(p.left)).toBe(Math.round(t.left));
  });

  test('flips above the trigger near the bottom of the viewport', async () => {
    renderUI(
      <div style={pinned(window.innerHeight - 80)}>
        <Controlled />
      </div>,
    );
    await open();
    await settled(box());
    expect(rect(box()).bottom).toBeLessThanOrEqual(rect(trigger().element()).top + 1);
  });

  test('RTL: aligns to the right (start) edge of the trigger', async () => {
    renderUI(
      <div style={pinned(40, true)}>
        <Controlled />
      </div>,
      { direction: 'rtl' },
    );
    await open();
    await settled(box());
    expect(Math.round(rect(box()).right)).toBe(Math.round(rect(trigger().element()).right));
  });

  test('enter and exit animate; the list stays mounted until the exit ends', async () => {
    holdMotion();
    renderUI(<Controlled />);
    await open();
    const popup = box();
    await animating(popup);
    await finishAll(popup);
    await userEvent.keyboard('{Escape}');
    await animating(popup);
    expect(freezeAt(popup, 0.5)).toBeGreaterThan(0);
    await expect.element(listbox()).toBeInTheDocument();
    await finishAll(popup);
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('inside a <form> every selected value submits; opening does not submit', async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    let form: HTMLFormElement | null = null;
    renderUI(
      <form ref={(el) => void (form = el)} onSubmit={onSubmit}>
        <Controlled name="fruit" />
      </form>,
    );
    await open();
    await userEvent.click(option('Apple'));
    await userEvent.click(option('Banana'));
    await expect.element(option('Banana')).toHaveAttribute('aria-selected', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(new FormData(form!).getAll('fruit')).toEqual(['apple', 'banana']);
  });
});

describe('MultiSelector inside a modal Dialog (no shim)', () => {
  const dialog = () => page.getByRole('dialog', { name: 'Pick' });
  const inDialog = (
    <Dialog.Root defaultOpen>
      <Dialog.Popup>
        <Dialog.Title>Pick</Dialog.Title>
        <Controlled />
      </Dialog.Popup>
    </Dialog.Root>
  );

  test('opens inside the dialog, is hit-testable and a trusted click selects', async () => {
    renderUI(inDialog);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await open();
    // userEvent.click hit-tests: it fails on an inert or covered option.
    await userEvent.click(option('Banana'));
    await expect.element(option('Banana')).toHaveAttribute('aria-selected', 'true');
    await expect.element(dialog()).toBeVisible();
  });

  test('Escape closes the list first; the dialog stays open', async () => {
    renderUI(inDialog);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await open();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });
});
