import { scrollFade } from '@var-ui/core/components/scrollFade';
import { defaultIcons } from '@var-ui/icons';
import { mergeProps } from 'typestyles';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { animating, finishAll, freezeAt, holdMotion, settled, viewport } from '../test/browser';
import { colorDistance, pixels, type Pixels } from '../test/pixels';
import { renderUI } from '../test/render';
import { Drawer } from '../components/Drawer';
import { Menu } from '../components/Menu';
import { ProgressBar } from '../components/ProgressBar';

const DIRECTIONS = ['ltr', 'rtl'] as const;
const WHITE = [255, 255, 255, 255];

/** Per column of `shot`, how far the darkest pixel in it is from white (0 = blank). */
function inkByColumn(shot: Pixels): number[] {
  return Array.from({ length: Math.floor(shot.width) }, (_, x) => {
    let ink = 0;
    for (let y = 0.5; y < shot.height; y += 1)
      ink = Math.max(ink, colorDistance(shot.at(x + 0.5, y), WHITE));
    return ink;
  });
}

/**
 * The middle of the strongly inked columns (the moving segment, not the faint track), as a share
 * of the width: 0 is the left edge, 1 the right. Undefined when no segment is on screen.
 */
function segmentCentre(columns: number[]): number | undefined {
  const xs = columns.flatMap((ink, x) => (ink > 100 ? [x + 0.5] : []));
  if (xs.length === 0) return undefined;
  return xs.reduce((a, b) => a + b, 0) / xs.length / columns.length;
}

describe('right-to-left', () => {
  test.each([
    ['start', 'ltr', 'left'],
    ['start', 'rtl', 'right'],
    ['bottom', 'rtl', 'bottom'],
  ] as const)(
    'a %s Drawer (%s) rests on the %s edge and slides out over it',
    async (placement, direction, edge) => {
      holdMotion();
      renderUI(
        <Drawer.Root defaultOpen>
          <Drawer.Popup placement={placement}>
            <Drawer.Title>Settings</Drawer.Title>
            <Drawer.Close>
              <button type="button">Done</button>
            </Drawer.Close>
          </Drawer.Popup>
        </Drawer.Root>,
        { direction },
      );
      const drawer = page.getByRole('dialog', { name: 'Settings' });
      await expect.element(drawer).toBeVisible();
      const el = drawer.element();
      await animating(el);
      await finishAll(el);
      const rest = el.getBoundingClientRect();
      expect(rest[edge]).toBeCloseTo(viewport()[edge], 0);

      await userEvent.click(page.getByRole('button', { name: 'Done' }));
      await animating(el);
      freezeAt(el, 0.5);
      const moving = el.getBoundingClientRect();
      // Mid-exit it has moved past that edge by a good share of its size.
      const shift = {
        left: rest.left - moving.left,
        right: moving.right - rest.right,
        bottom: moving.bottom - rest.bottom,
      }[edge];
      expect(shift).toBeGreaterThan(10);
    },
  );

  test.each(DIRECTIONS)(
    'the indeterminate ProgressBar segment travels toward the inline end (%s)',
    async (direction) => {
      renderUI(<ProgressBar aria-label="Working" indeterminate />, { direction });
      const bar = page.getByRole('progressbar', { name: 'Working' }).element();
      await expect.element(bar).toBeVisible();
      const at = async (fraction: number) => {
        for (const animation of bar.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = Number(animation.effect?.getComputedTiming().duration) * fraction;
        }
        const centre = segmentCentre(inkByColumn(await pixels(bar)));
        expect(centre, `the segment is on screen at ${fraction}`).toBeDefined();
        return centre!;
      };
      const early = await at(0.3);
      const late = await at(0.6);
      if (direction === 'ltr') expect(late).toBeGreaterThan(early + 0.1);
      else expect(late).toBeLessThan(early - 0.1);
    },
  );

  test.each(DIRECTIONS)(
    'a scroll fade hides the side with more content, not the side at rest (%s)',
    async (direction) => {
      renderUI(
        <div {...mergeProps(scrollFade())} role="region" aria-label="Row" style={{ width: 240 }}>
          <div style={{ width: 960, height: 40, background: 'rgb(0, 0, 255)' }} />
        </div>,
        { direction },
      );
      const row = page.getByRole('region', { name: 'Row' }).element();
      await settled(row);
      const shot = await pixels(row);
      const y = 20;
      const left = colorDistance(shot.at(1, y), WHITE);
      const right = colorDistance(shot.at(shot.width - 2, y), WHITE);
      // At the inline start the content is solid; toward the inline end it fades to the page.
      const [atStart, atEnd] = direction === 'ltr' ? [left, right] : [right, left];
      expect(atStart).toBeGreaterThan(200);
      expect(atEnd).toBeLessThan(atStart - 64);
    },
  );

  test.each(DIRECTIONS)(
    'a submenu chevron points toward the inline end (%s)',
    async (direction) => {
      renderUI(
        <Menu.Root defaultOpen>
          <Menu.Trigger>
            <button type="button">File</button>
          </Menu.Trigger>
          <Menu.Popup aria-label="File">
            <Menu.Submenu label="Export">
              <Menu.Item id="pdf">PDF</Menu.Item>
            </Menu.Submenu>
          </Menu.Popup>
        </Menu.Root>,
        { direction, icons: defaultIcons },
      );
      const item = page.getByRole('menuitem', { name: 'Export' });
      await expect.element(item).toBeVisible();
      await settled(item.element());
      // The chevron is the item's only graphic; it has no accessible identity of its own.
      const shot = await pixels(item.element().querySelector('svg')!);
      /** The ink-weighted mean x of one row of the glyph. */
      const inkX = (y: number) => {
        let sum = 0;
        let total = 0;
        for (let x = 0.5; x < shot.width; x += 1) {
          const ink = colorDistance(shot.at(x, y), WHITE);
          sum += ink * x;
          total += ink;
        }
        return sum / total;
      };
      // A chevron's tip is level with its middle row; its arms end at the top and bottom rows.
      const tip = inkX(shot.height / 2);
      const arm = inkX(shot.height * 0.3);
      if (direction === 'ltr') expect(tip, 'points right').toBeGreaterThan(arm + 1);
      else expect(tip, 'points left').toBeLessThan(arm - 1);
    },
  );
});
