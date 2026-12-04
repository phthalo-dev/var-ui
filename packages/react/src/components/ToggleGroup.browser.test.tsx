import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { ToggleGroup } from './ToggleGroup';
import { Toolbar } from './Toolbar';
import { renderUI } from '../test/render';

function Group(props: Partial<React.ComponentProps<typeof ToggleGroup>> = {}) {
  return (
    <ToggleGroup aria-label="Style" {...(props as object)}>
      <ToggleGroup.Item value="bold">Bold</ToggleGroup.Item>
      <ToggleGroup.Item value="italic" disabled>
        Italic
      </ToggleGroup.Item>
      <ToggleGroup.Item value="underline">Underline</ToggleGroup.Item>
      <ToggleGroup.Item value="strike">Strike</ToggleGroup.Item>
    </ToggleGroup>
  );
}

const btn = (name: string) => page.getByRole('button', { name, exact: true });
const focus = (name: string) => (btn(name).element() as HTMLElement).focus();

describe('ToggleGroup (real browser)', () => {
  test('Tab enters the group once; arrows rove and skip disabled items', async () => {
    renderUI(
      <>
        <button type="button">before</button>
        <Group />
        <button type="button">after</button>
      </>,
    );
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(btn('Bold')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(btn('Underline')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(btn('Strike')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(btn('Strike')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(btn('Underline')).toHaveFocus();
    await userEvent.tab();
    await expect.element(btn('after')).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(btn('Underline')).toHaveFocus();
  });

  test('Home and End jump to the first and last enabled item', async () => {
    renderUI(<Group />);
    focus('Underline');
    await userEvent.keyboard('{End}');
    await expect.element(btn('Strike')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(btn('Bold')).toHaveFocus();
  });

  test('vertical groups use Up/Down and ignore Left/Right', async () => {
    renderUI(<Group orientation="vertical" />);
    focus('Bold');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(btn('Bold')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(btn('Underline')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(btn('Bold')).toHaveFocus();
  });

  test('RTL mirrors the arrow keys', async () => {
    renderUI(
      <div dir="rtl">
        <Group />
      </div>,
    );
    focus('Bold');
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(btn('Underline')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(btn('Bold')).toHaveFocus();
    // Visually, the first item sits at the inline start (right edge in RTL).
    expect(btn('Bold').element().getBoundingClientRect().left).toBeGreaterThan(
      btn('Strike').element().getBoundingClientRect().left,
    );
  });

  test('Space and Enter toggle the focused item', async () => {
    const onValueChange = vi.fn();
    renderUI(<Group multiple onValueChange={onValueChange} />);
    focus('Bold');
    await userEvent.keyboard(' ');
    await expect.element(btn('Bold')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await expect.element(btn('Underline')).toHaveAttribute('aria-pressed', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith(['bold', 'underline']);
    await userEvent.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith(['bold']);
  });

  test('single mode swaps the pressed item; the roving stop follows focus', async () => {
    function Controlled() {
      const [v, setV] = useState<string | null>(null);
      return <Group value={v} onValueChange={setV} />;
    }
    renderUI(<Controlled />);
    await userEvent.click(btn('Underline'));
    await userEvent.click(btn('Strike'));
    await expect.element(btn('Underline')).toHaveAttribute('aria-pressed', 'false');
    await expect.element(btn('Strike')).toHaveAttribute('aria-pressed', 'true');
    await expect.element(btn('Strike')).toHaveAttribute('tabindex', '0');
    await expect.element(btn('Bold')).toHaveAttribute('tabindex', '-1');
  });

  test('pressed state is visible (distinct from unpressed)', () => {
    renderUI(<Group defaultValue="bold" />);
    const on = getComputedStyle(btn('Bold').element());
    const off = getComputedStyle(btn('Underline').element());
    expect(on.backgroundColor).not.toBe(off.backgroundColor);
  });

  test('inside a Toolbar the group handles its own arrow keys', async () => {
    renderUI(<Toolbar label="Editor" startContent={<Group />} />);
    focus('Bold');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(btn('Underline')).toHaveFocus();
  });
});
