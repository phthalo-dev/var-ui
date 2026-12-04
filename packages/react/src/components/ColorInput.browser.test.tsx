import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { animating, finishAll, holdMotion, raf, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { ColorInput } from './ColorInput';
import { Dialog } from './Dialog';

function Picker({ name, onValueChange }: { name?: string; onValueChange?: (v: string) => void }) {
  const [value, setValue] = useState('#ff00aa');
  return (
    <ColorInput
      label="Brand"
      name={name}
      swatches={['#ff0000', '#00ff00']}
      value={value}
      onValueChange={(v) => {
        setValue(v);
        onValueChange?.(v);
      }}
    />
  );
}

const pinned = (top: number, rtl = false) =>
  ({
    position: 'fixed',
    top,
    width: 300,
    ...(rtl ? { right: 40 } : { left: 40 }),
  }) as React.CSSProperties;

const trigger = () => page.getByRole('button', { name: 'Open color picker' });
const picker = () => page.getByRole('dialog', { name: 'Open color picker' });
const hue = () => picker().getByRole('slider').first();
const hex = () => page.getByRole('textbox', { name: 'Brand' });
const rect = (el: Element) => el.getBoundingClientRect();

async function open() {
  await userEvent.click(trigger());
  await expect.element(picker()).toBeVisible();
}

describe('ColorInput on a native popover', () => {
  test('opens by click; focus moves into the picker dialog', async () => {
    renderUI(<Picker />);
    await expect.element(picker()).not.toBeInTheDocument();
    await open();
    await expect.element(hue()).toBeVisible();
    await vi.waitFor(() => expect(picker().element().contains(document.activeElement)).toBe(true));
  });

  test('opens by keyboard; Escape closes and focus returns to the swatch button', async () => {
    renderUI(<Picker />);
    trigger().element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(picker()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(picker()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  test('an outside click closes it and lands on the target', async () => {
    const onClick = vi.fn();
    renderUI(
      <>
        <button type="button" onClick={onClick}>
          outside
        </button>
        <Picker />
      </>,
    );
    await open();
    await userEvent.click(page.getByRole('button', { name: 'outside' }));
    await expect.element(picker()).not.toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('pressing the swatch button again closes it', async () => {
    renderUI(<Picker />);
    await open();
    await userEvent.click(trigger());
    await expect.element(picker()).not.toBeInTheDocument();
  });

  test('picking a swatch updates the value, the hex input and the form value; popup stays open', async () => {
    const onValueChange = vi.fn();
    let form: HTMLFormElement | null = null;
    renderUI(
      <form ref={(el) => void (form = el)}>
        <Picker name="brand" onValueChange={onValueChange} />
      </form>,
    );
    await open();
    await userEvent.click(picker().getByRole('option', { name: '#ff0000' }));
    await vi.waitFor(() => expect(onValueChange).toHaveBeenCalled());
    await expect.element(hex()).toHaveValue('#ff0000');
    await expect.element(picker()).toBeVisible();
    expect(new FormData(form!).get('brand')).toBe('#ff0000');
  });

  test('anchored below the swatch, not matched to its width', async () => {
    renderUI(
      <div style={pinned(40)}>
        <Picker />
      </div>,
    );
    await open();
    await settled(picker().element());
    const t = rect(trigger().element());
    const p = rect(picker().element());
    expect(p.top).toBeGreaterThanOrEqual(t.bottom - 1);
    expect(p.width).toBeGreaterThan(t.width * 2);
  });

  test('flips above near the bottom of the viewport', async () => {
    renderUI(
      <div style={pinned(window.innerHeight - 60)}>
        <Picker />
      </div>,
    );
    await open();
    await settled(picker().element());
    expect(rect(picker().element()).bottom).toBeLessThanOrEqual(rect(trigger().element()).top + 1);
  });

  test('RTL: opens aligned to the right (start) edge of the swatch', async () => {
    renderUI(
      <div style={pinned(40, true)}>
        <Picker />
      </div>,
      { direction: 'rtl' },
    );
    await open();
    await settled(picker().element());
    expect(Math.round(rect(picker().element()).right)).toBe(
      Math.round(rect(trigger().element()).right),
    );
  });

  test('exit keeps the picker mounted until the animation ends', async () => {
    holdMotion();
    renderUI(<Picker />);
    await open();
    const popup = picker().element();
    await animating(popup);
    await finishAll(popup);
    await userEvent.keyboard('{Escape}');
    await animating(popup);
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
    await expect
      .element(page.getByRole('slider', { includeHidden: true }).first())
      .toBeInTheDocument();
    await finishAll(popup);
    await expect
      .element(page.getByRole('slider', { includeHidden: true }).first())
      .not.toBeInTheDocument();
  });
});

describe('ColorInput inside a modal Dialog (no shim)', () => {
  const dialog = () => page.getByRole('dialog', { name: 'Pick' });
  const inDialog = (
    <Dialog.Root defaultOpen>
      <Dialog.Popup>
        <Dialog.Title>Pick</Dialog.Title>
        <Picker />
      </Dialog.Popup>
    </Dialog.Root>
  );

  test('opens inside the dialog and its controls are hit-testable', async () => {
    renderUI(inDialog);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await open();
    await raf();
    const s = rect(hue().element());
    const hit = document.elementFromPoint(s.x + s.width / 2, s.y + s.height / 2);
    expect(picker().element().contains(hit)).toBe(true);
    await expect.element(dialog()).toBeVisible();
  });

  test('Escape closes the picker first; the dialog stays open', async () => {
    renderUI(inDialog);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await open();
    await userEvent.keyboard('{Escape}');
    await expect.element(picker()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });
});
