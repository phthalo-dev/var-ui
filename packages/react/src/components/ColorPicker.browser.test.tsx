import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { at, drag } from '../test/pointer';
import { renderUI } from '../test/render';
import { ColorPicker, type ColorPickerProps } from './ColorPicker';

const area = () => page.getByRole('application', { name: 'Saturation and brightness' });
const hue = () => page.getByRole('slider', { name: 'Hue' });
const alpha = () => page.getByRole('slider', { name: 'Alpha' });
const hueNow = () => Number(hue().element().getAttribute('aria-valuenow'));

/** Saturation and brightness (0-100) and hue (0-360) of a `#rrggbb` color, for loose comparisons. */
function hsv(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d > 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  return { h: (h + 360) % 360, s: max === 0 ? 0 : (d / max) * 100, v: max * 100 };
}

function Picker(props: Partial<ColorPickerProps>) {
  return (
    <div style={{ width: 280, padding: 24 }}>
      <ColorPicker swatches={['#ff0000', '#00ff00']} {...props} />
    </div>
  );
}

function setup(props: Partial<ColorPickerProps> = {}) {
  const onValueChange = vi.fn<(hex: string) => void>();
  renderUI(<Picker defaultValue="#ff0000" onValueChange={onValueChange} {...props} />);
  const last = () => hsv(onValueChange.mock.lastCall![0]);
  return { onValueChange, last };
}

describe('ColorPicker pointer', () => {
  test('pressing the area picks saturation from x and brightness from y', async () => {
    const { last } = setup();
    await drag(at(area().element(), 0.25, 0.25));
    const c = last();
    expect(c.h).toBeCloseTo(0, 0);
    expect(c.s).toBeCloseTo(25, -1);
    expect(c.v).toBeCloseTo(75, -1);
  });

  test('dragging across the area follows the pointer and clamps outside it', async () => {
    const { onValueChange, last } = setup();
    const el = area().element();
    await drag(at(el, 0.1, 0.9), at(el, 0.5, 0.5), at(el, 1.5, -0.5));
    const seen = onValueChange.mock.calls.map(([hex]) => hsv(hex));
    expect(seen.some((c) => Math.abs(c.s - 50) <= 3 && Math.abs(c.v - 50) <= 3)).toBe(true);
    expect(last()).toMatchObject({ s: 100, v: 100 });
  });

  test('dragging the hue slider changes the hue and keeps saturation and brightness', async () => {
    const { last } = setup({ defaultValue: '#bf8f8f' });
    const before = hsv('#bf8f8f');
    const el = hue().element();
    await drag(at(el, 0.1), at(el, 0.5));
    expect(hueNow()).toBeCloseTo(180, -1);
    await expect.element(hue()).toHaveAttribute('aria-valuetext', `${hueNow()} degrees`);
    const c = last();
    expect(c.h).toBeCloseTo(180, -1);
    expect(c.s).toBeCloseTo(before.s, -1);
    expect(c.v).toBeCloseTo(before.v, -1);
  });

  test('the hue survives a trip through black', async () => {
    const { last } = setup({ defaultValue: '#228be6' });
    const before = hueNow();
    expect(before).toBeGreaterThan(200);
    await drag(at(area().element(), 0.5, 0.9), at(area().element(), 0.5, 1.5));
    expect(last().v).toBe(0);
    await drag(at(area().element(), 0.5, 0.5));
    expect(hueNow()).toBe(before);
    expect(last().h).toBeCloseTo(before, -1);
  });

  test('the hue survives a trip through grey', async () => {
    const { last } = setup({ defaultValue: '#228be6' });
    const before = hueNow();
    await drag(at(area().element(), 0.5, 0.5), at(area().element(), -0.5, 0.5));
    expect(last().s).toBe(0);
    await drag(at(area().element(), 0.5, 0.5));
    expect(hueNow()).toBe(before);
    expect(last().h).toBeCloseTo(before, -1);
  });

  test('a controlled picker keeps the hue through black', async () => {
    function Controlled() {
      const [value, setValue] = useState('#228be6');
      return <Picker value={value} onValueChange={setValue} />;
    }
    renderUI(<Controlled />);
    const before = hueNow();
    await drag(at(area().element(), 0.5, 0.9), at(area().element(), 0.5, 1.5));
    await drag(at(area().element(), 0.5, 0.5));
    expect(hueNow()).toBe(before);
  });

  test('a new value from outside the picker sets the hue again', async () => {
    function Controlled() {
      const [value, setValue] = useState('#228be6');
      return (
        <>
          <Picker value={value} onValueChange={setValue} />
          <button type="button" onClick={() => setValue('#00ff00')}>
            Green
          </button>
        </>
      );
    }
    renderUI(<Controlled />);
    await drag(at(area().element(), 0.5, 0.9), at(area().element(), 0.5, 1.5));
    await userEvent.click(page.getByRole('button', { name: 'Green' }));
    expect(hueNow()).toBe(120);
  });

  test('dragging the alpha slider sets the opacity in the 8-digit hex', async () => {
    const { onValueChange } = setup({ withAlpha: true, defaultValue: '#ff0000ff' });
    await drag(at(alpha().element(), 0.9), at(alpha().element(), 0.5));
    const now = Number(alpha().element().getAttribute('aria-valuenow'));
    expect(now).toBeCloseTo(50, -1);
    await expect.element(alpha()).toHaveAttribute('aria-valuetext', `${now}%`);
    const hex = onValueChange.mock.lastCall![0];
    expect(hex).toMatch(/^#ff0000[0-9a-f]{2}$/);
    expect(parseInt(hex.slice(7), 16) / 255).toBeCloseTo(0.5, 1);
  });
});

describe('ColorPicker keyboard', () => {
  test('the area is a tab stop; arrows move saturation and brightness, Shift by more', async () => {
    const { last } = setup();
    await userEvent.tab();
    await expect.element(area()).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(last().s).toBeCloseTo(98, 0);
    await userEvent.keyboard('{ArrowDown}');
    expect(last().v).toBeCloseTo(98, 0);
    await userEvent.keyboard('{Shift>}{ArrowLeft}{ArrowDown}{/Shift}');
    expect(last().s).toBeCloseTo(88, 0);
    expect(last().v).toBeCloseTo(88, 0);
    await userEvent.keyboard('{ArrowRight}{ArrowUp}');
    expect(last().s).toBeCloseTo(90, 0);
    expect(last().v).toBeCloseTo(90, 0);
  });

  test('the area clamps at its edges', async () => {
    const { last } = setup();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowUp}{ArrowLeft}');
    expect(last()).toMatchObject({ v: 100 });
    expect(last().s).toBeCloseTo(98, 0);
  });

  test('the hue slider: arrows, Shift, Page and Home/End', async () => {
    setup();
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(hue()).toHaveFocus();
    await expect.element(hue()).toHaveAttribute('aria-valuetext', '0 degrees');
    await userEvent.keyboard('{ArrowRight}');
    expect(hueNow()).toBe(1);
    await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
    expect(hueNow()).toBe(11);
    await userEvent.keyboard('{PageUp}{ArrowLeft}');
    expect(hueNow()).toBe(20);
    await userEvent.keyboard('{End}');
    expect(hueNow()).toBe(359);
    await userEvent.keyboard('{Home}');
    expect(hueNow()).toBe(0);
    await userEvent.keyboard('{ArrowLeft}');
    expect(hueNow()).toBe(0);
  });

  test('the alpha slider steps the opacity', async () => {
    setup({ withAlpha: true, defaultValue: '#ff0000ff' });
    alpha().element().focus();
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    await expect.element(alpha()).toHaveAttribute('aria-valuetext', '90%');
    await userEvent.keyboard('{Home}');
    await expect.element(alpha()).toHaveAttribute('aria-valuenow', '0');
  });
});

describe('ColorPicker swatches', () => {
  test('clicking a swatch selects it and reports its color', async () => {
    const { onValueChange } = setup({ defaultValue: '#000000' });
    const green = page.getByRole('option', { name: '#00ff00' });
    await expect.element(green).toHaveAttribute('aria-selected', 'false');
    await userEvent.click(green);
    expect(onValueChange).toHaveBeenLastCalledWith('#00ff00');
    await expect.element(green).toHaveAttribute('aria-selected', 'true');
    expect(hueNow()).toBe(120);
  });
});

test('ColorPicker is accessible', async () => {
  const { container } = renderUI(<Picker defaultValue="#ff0000" withAlpha />);
  await expectAccessible(page.elementLocator(container));
});
