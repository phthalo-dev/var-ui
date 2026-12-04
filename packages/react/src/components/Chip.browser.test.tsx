import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { defaultIcons } from '@var-ui/icons';
import { contrast, parkPointer, settled, srgba } from '../test/browser';
import { renderUI } from '../test/render';
import { Chip } from './Chip';

const modes = ['light', 'dark'] as const;
const appearances = ['solid', 'subtle', 'outline'] as const;
const tones = ['neutral', 'accent'] as const;

const states = [
  { state: 'selected at rest', selected: true, hover: false },
  { state: 'selected + hover', selected: true, hover: true },
  { state: 'unselected + hover', selected: false, hover: true },
];

/** The colour a fill paints over what is behind it, the page by default (a transparent fill shows it). */
function painted(fill: string, behind = getComputedStyle(document.body).backgroundColor): string {
  const [r, g, b, a] = srgba(fill);
  const [pr, pg, pb] = srgba(behind);
  const mix = (top: number, under: number) => Math.round((top * a! + under * (255 - a!)) / 255);
  return `rgb(${mix(r!, pr!)} ${mix(g!, pg!)} ${mix(b!, pb!)})`;
}

describe.each(modes)('toggle Chip in %s mode (real browser)', (mode) => {
  test.each(appearances.flatMap((appearance) => states.map((state) => ({ appearance, ...state }))))(
    '$appearance, $state keeps a readable label',
    async ({ appearance, selected, hover }) => {
      renderUI(
        <div style={{ padding: 40 }}>
          <Chip tone="accent" appearance={appearance} defaultSelected={selected}>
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
      expect(contrast(color, painted(backgroundColor))).toBeGreaterThanOrEqual(4.5);
    },
  );

  test.each(appearances.flatMap((appearance) => tones.map((tone) => ({ appearance, tone }))))(
    'a selected $tone $appearance chip looks different from an unselected one',
    async ({ appearance, tone }) => {
      renderUI(
        <div style={{ padding: 40, display: 'flex', gap: 8 }}>
          <Chip tone={tone} appearance={appearance} selected onSelectedChange={() => {}}>
            On
          </Chip>
          <Chip tone={tone} appearance={appearance} selected={false} onSelectedChange={() => {}}>
            Off
          </Chip>
        </div>,
        { colorMode: mode },
      );
      expect(getComputedStyle(document.documentElement).colorScheme).toBe(mode);
      const on = page.getByRole('button', { name: 'On' });
      const off = page.getByRole('button', { name: 'Off' });
      await expect.element(on).toHaveAttribute('aria-pressed', 'true');
      await expect.element(off).toHaveAttribute('aria-pressed', 'false');
      await parkPointer();
      await settled(on.element());
      const onStyle = getComputedStyle(on.element());
      const offStyle = getComputedStyle(off.element());
      const onFill = painted(onStyle.backgroundColor);
      const offFill = painted(offStyle.backgroundColor);
      const onEdge = painted(onStyle.borderTopColor);
      const offEdge = painted(offStyle.borderTopColor);
      // The fill or the edge changes enough to tell apart at a glance, not by a rounding step.
      // A solid chip is already filled, so it keeps its fill and rings it with a label-coloured edge.
      const fillChange = contrast(onFill, offFill);
      const edgeChange = Math.min(contrast(onEdge, offEdge), contrast(onEdge, onFill));
      expect(Math.max(fillChange, edgeChange)).toBeGreaterThanOrEqual(1.5);
      expect(contrast(onStyle.color, onFill)).toBeGreaterThanOrEqual(4.5);
    },
  );
});

describe.each(modes)('removable toggle Chip in %s mode (real browser)', (mode) => {
  test.each(
    appearances.flatMap((appearance) =>
      [true, false].flatMap((selected) =>
        [false, true].map((hover) => ({ appearance, selected, hover })),
      ),
    ),
  )(
    'the remove icon stays visible on a $appearance chip (selected: $selected, hover: $hover)',
    async ({ appearance, selected, hover }) => {
      renderUI(
        <div style={{ padding: 40 }}>
          <Chip
            tone="accent"
            appearance={appearance}
            selected={selected}
            onSelectedChange={() => {}}
            onRemove={() => {}}
          >
            React
          </Chip>
        </div>,
        { colorMode: mode, icons: defaultIcons },
      );
      const chip = page.getByRole('button', { name: 'React' }).element();
      const remove = page.getByRole('button', { name: 'Remove' }).element();
      await (hover ? userEvent.hover(remove) : parkPointer());
      await settled(chip);
      const fill = painted(getComputedStyle(chip).backgroundColor);
      const behindIcon = painted(getComputedStyle(remove).backgroundColor, fill);
      const glyph = remove.querySelector('svg')!;
      // A graphic needs 3:1 against what is behind it (WCAG 1.4.11).
      expect(contrast(getComputedStyle(glyph).color, behindIcon)).toBeGreaterThanOrEqual(3);
    },
  );
});
