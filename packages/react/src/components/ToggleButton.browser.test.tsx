import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { contrast, parkPointer, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { ToggleButton } from './SegmentedControl';

const states = [
  { state: 'selected at rest', selected: true, hover: false },
  { state: 'selected + hover', selected: true, hover: true },
  { state: 'unselected + hover', selected: false, hover: true },
];

describe.each(['light', 'dark'] as const)('ToggleButton in %s mode (real browser)', (mode) => {
  test.each(states)('$state keeps a readable label', async ({ selected, hover }) => {
    // Padded off the origin, where `parkPointer()` rests the pointer.
    renderUI(
      <div style={{ padding: 40 }}>
        <ToggleButton defaultSelected={selected}>Bold</ToggleButton>
      </div>,
      { colorMode: mode },
    );
    // The page really renders in `mode`: a dark-mode case that silently ran light hid #371.
    expect(getComputedStyle(document.documentElement).colorScheme).toBe(mode);
    const button = page.getByRole('button', { name: 'Bold' }).element();
    await (hover ? userEvent.hover(button) : parkPointer());
    await settled(button);
    const { color, backgroundColor } = getComputedStyle(button);
    expect(contrast(color, backgroundColor)).toBeGreaterThanOrEqual(4.5);
  });
});
