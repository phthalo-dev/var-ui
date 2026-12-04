import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { contrast, parkPointer, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { Chip } from './Chip';

const states = [
  { state: 'selected at rest', selected: true, hover: false },
  { state: 'selected + hover', selected: true, hover: true },
  { state: 'unselected + hover', selected: false, hover: true },
];

describe.each(['light', 'dark'] as const)('toggle Chip in %s mode (real browser)', (mode) => {
  test.each(states)('$state keeps a readable label', async ({ selected, hover }) => {
    renderUI(
      <div style={{ padding: 40 }}>
        <Chip tone="accent" appearance="solid" defaultSelected={selected}>
          React
        </Chip>
      </div>,
      { colorMode: mode },
    );
    expect(getComputedStyle(document.documentElement).colorScheme).toBe(mode);
    const chip = page.getByRole('button', { name: 'React' }).element();
    await (hover ? userEvent.hover(chip) : parkPointer());
    await settled(chip);
    const { color, backgroundColor } = getComputedStyle(chip);
    expect(contrast(color, backgroundColor)).toBeGreaterThanOrEqual(4.5);
  });
});
