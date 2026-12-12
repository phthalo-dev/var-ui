import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { animating, finishAll, holdMotion, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { Dialog } from './Dialog';
import { Tokenizer } from './Tokenizer';

const pinned = (top: number, rtl = false) =>
  ({
    position: 'fixed',
    top,
    width: 300,
    ...(rtl ? { right: 40 } : { left: 40 }),
  }) as React.CSSProperties;

const OPTIONS = [
  { value: 'apple', label: 'Apple' },
  { value: 'apricot', label: 'Apricot' },
  { value: 'plum', label: 'Plum' },
  { value: 'pear', label: 'Pear' },
];

function Controlled({
  onValueChange,
  name,
  initial = [],
}: {
  onValueChange?: (v: string[]) => void;
  name?: string;
  initial?: string[];
}) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <Tokenizer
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

const input = () => page.getByRole('combobox', { name: 'Fruit' });
const listbox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
/** The list's painted box: the native popover that holds the listbox. */
const box = () => listbox().element().closest<HTMLElement>('[popover]')!;
const rect = (el: Element) => el.getBoundingClientRect();

async function openByTyping(text = 'p') {
  await userEvent.click(input());
  await userEvent.keyboard(text);
  await expect.element(listbox()).toBeVisible();
}

describe('Tokenizer on a native popover', () => {
  test('typing opens the filtered list; the input keeps focus', async () => {
    renderUI(<Controlled />);
    await expect.element(listbox()).not.toBeInTheDocument();
    await openByTyping('ap');
    await expect.element(input()).toHaveFocus();
    await vi.waitFor(() =>
      expect(
        page
          .getByRole('option')
          .elements()
          .map((o) => o.textContent),
      ).toEqual(['Apple', 'Apricot']),
    );
  });

  test('clicking an option adds a token, closes the list and keeps focus in the input', async () => {
    const onValueChange = vi.fn();
    renderUI(<Controlled onValueChange={onValueChange} />);
    await openByTyping('pl');
    await userEvent.click(option('Plum'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onValueChange).toHaveBeenCalledWith(['plum']);
    await expect.element(input()).toHaveFocus();
  });

  test('arrows + Enter add a token while the input keeps focus (aria-activedescendant)', async () => {
    const onValueChange = vi.fn();
    renderUI(<Controlled onValueChange={onValueChange} />);
    await openByTyping('ap');
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(input()).toHaveFocus();
    await vi.waitFor(() => {
      const active = input().element().getAttribute('aria-activedescendant');
      expect(
        page
          .getByRole('option')
          .elements()
          .map((o) => o.id),
      ).toContain(active);
    });
    await userEvent.keyboard('{Enter}');
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onValueChange).toHaveBeenCalledWith(['apple']);
  });

  test('Escape closes the list; focus stays in the input', async () => {
    renderUI(<Controlled />);
    await openByTyping();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(input()).toHaveFocus();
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
    await openByTyping();
    await userEvent.click(page.getByText('outside'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('the list is at least as wide as the input and sits below it', async () => {
    renderUI(
      <div style={pinned(40)}>
        <Controlled />
      </div>,
    );
    await openByTyping();
    await settled(box());
    const p = rect(box());
    const i = rect(input().element());
    expect(p.width).toBeGreaterThanOrEqual(i.width - 1);
    expect(p.top).toBeGreaterThanOrEqual(i.bottom - 1);
  });

  test('flips above near the bottom of the viewport', async () => {
    renderUI(
      <div style={pinned(window.innerHeight - 70)}>
        <Controlled />
      </div>,
    );
    await openByTyping();
    await settled(box());
    expect(rect(box()).bottom).toBeLessThanOrEqual(rect(input().element()).top + 1);
  });

  test('RTL: the list aligns to the right (start) edge of the input', async () => {
    renderUI(
      <div style={pinned(40, true)}>
        <Controlled />
      </div>,
      { direction: 'rtl' },
    );
    await openByTyping();
    await settled(box());
    expect(Math.round(rect(box()).right)).toBe(Math.round(rect(input().element()).right));
  });

  test('exit keeps the list mounted until the animation ends', async () => {
    holdMotion();
    renderUI(<Controlled />);
    await openByTyping();
    const popup = box();
    await animating(popup);
    await finishAll(popup);
    await userEvent.keyboard('{Escape}');
    await animating(popup);
    await expect.element(input()).toHaveAttribute('aria-expanded', 'false');
    await expect.element(listbox()).toBeInTheDocument();
    await finishAll(popup);
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('inside a <form> every token submits; opening does not submit', async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    let form: HTMLFormElement | null = null;
    renderUI(
      <form ref={(el) => void (form = el)} onSubmit={onSubmit}>
        <Controlled name="fruit" initial={['apple']} />
      </form>,
    );
    await openByTyping('pl');
    await userEvent.click(option('Plum'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(new FormData(form!).getAll('fruit')).toEqual(['apple', 'plum']);
  });
});

describe('Tokenizer inside a modal Dialog (no shim)', () => {
  const dialog = () => page.getByRole('dialog', { name: 'Pick' });
  async function dialogShown() {
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
  }
  const inDialog = (
    <Dialog.Root defaultOpen>
      <Dialog.Popup>
        <Dialog.Title>Pick</Dialog.Title>
        <Controlled />
      </Dialog.Popup>
    </Dialog.Root>
  );

  test('opens inside the dialog and a trusted click adds a token', async () => {
    const onChange = vi.fn();
    renderUI(
      <Dialog.Root defaultOpen>
        <Dialog.Popup>
          <Dialog.Title>Pick</Dialog.Title>
          <Controlled onValueChange={onChange} />
        </Dialog.Popup>
      </Dialog.Root>,
    );
    await dialogShown();
    await openByTyping('pe');
    // userEvent.click hit-tests: it fails on an inert or covered option.
    await userEvent.click(option('Pear'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith(['pear']);
    await expect.element(dialog()).toBeVisible();
  });

  test('Escape closes the list first; the dialog stays open', async () => {
    renderUI(inDialog);
    await dialogShown();
    await openByTyping();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });
});
