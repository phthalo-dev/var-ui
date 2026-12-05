import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { contrast, settled } from '../test/browser';
import { colorDistance, pixels, type Rgba } from '../test/pixels';
import { renderUI } from '../test/render';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Menu } from '../components/Menu';
import { Surface } from '../components/Surface';
import { DesignSystemProvider } from '../DesignSystemProvider';

const css = ([r, g, b]: Rgba) => `rgb(${r}, ${g}, ${b})`;
/** WCAG contrast against white: about 1 for a light surface, above 10 for a dark one. */
const darkness = (color: Rgba) => contrast(css(color), 'white');

/** The fill of a panel, read in its end padding, clear of its text, border and corners. */
async function fill(el: Element): Promise<Rgba> {
  const shot = await pixels(el);
  return shot.at(shot.width - 8, shot.height / 2);
}

const region = (name: string) => page.getByRole('region', { name, exact: true }).element();

describe('color mode on nested surfaces', () => {
  test('a dark surface inside a light page is dark, and a light one inside it is light again', async () => {
    renderUI(
      <Surface role="region" aria-label="Page">
        Page
        <DesignSystemProvider colorMode="dark">
          <Surface role="region" aria-label="Dark">
            Dark
            <DesignSystemProvider colorMode="light">
              <Surface role="region" aria-label="Light again">
                Light again
              </Surface>
            </DesignSystemProvider>
          </Surface>
        </DesignSystemProvider>
      </Surface>,
      { colorMode: 'light' },
    );
    await expect.element(page.getByText('Light again')).toBeVisible();

    expect(darkness(await fill(region('Page')))).toBeLessThan(1.5);
    expect(darkness(await fill(region('Dark')))).toBeGreaterThan(10);
    expect(darkness(await fill(region('Light again')))).toBeLessThan(1.5);
    // Text stays readable on each surface.
    for (const name of ['Page', 'Dark', 'Light again']) {
      const el = region(name);
      const text = getComputedStyle(el).color;
      expect(contrast(text, css(await fill(el)))).toBeGreaterThan(4.5);
    }
  });

  test('a nested theme surface with no mode of its own follows a dark page', async () => {
    renderUI(
      <DesignSystemProvider>
        <Surface role="region" aria-label="Nested">
          Nested
        </Surface>
      </DesignSystemProvider>,
      { colorMode: 'dark' },
    );
    await expect.element(page.getByText('Nested')).toBeVisible();
    expect(darkness(await fill(region('Nested')))).toBeGreaterThan(10);
  });
});

describe('portaled popups', () => {
  test('an open menu is opaque and takes the page color mode', async () => {
    renderUI(
      <div style={{ position: 'fixed', inset: 0, background: 'rgb(255, 0, 0)' }}>
        <Menu.Root>
          <Menu.Trigger>
            <button type="button">Song</button>
          </Menu.Trigger>
          <Menu.Popup aria-label="Song actions">
            <Menu.Item id="lib">Add to Library</Menu.Item>
            <Menu.Item id="queue">Add to Queue</Menu.Item>
          </Menu.Popup>
        </Menu.Root>
      </div>,
      { colorMode: 'dark' },
    );
    await userEvent.click(page.getByRole('button', { name: 'Song' }));
    const menu = page.getByRole('menu');
    await expect.element(menu).toBeVisible();
    const popover = menu.element().closest('[popover]')!;
    await settled(popover);

    const color = await fill(popover);
    expect(colorDistance(color, [255, 0, 0, 255])).toBeGreaterThan(128);
    expect(darkness(color)).toBeGreaterThan(10);
  });
});

describe('appearance', () => {
  test('a neutral ghost button shows a fill on hover', async () => {
    renderUI(
      // Away from the corner where the pointer rests between tests.
      <div style={{ padding: 40 }}>
        <Button tone="neutral" appearance="ghost">
          More
        </Button>
      </div>,
    );
    const button = page.getByRole('button', { name: 'More' });
    const at = async () => {
      await settled(button.element());
      const shot = await pixels(button.element());
      return shot.at(4, shot.height / 2);
    };
    const rest = await at();
    await userEvent.hover(button);
    expect(colorDistance(await at(), rest)).toBeGreaterThan(6);
  });

  test('the color axis paints each hue differently, and is off by default', async () => {
    renderUI(
      <>
        <Badge>Plain</Badge>
        <Badge color="violet">Violet</Badge>
        <Badge color="sage">Sage</Badge>
      </>,
    );
    /** The badge's fill: the colour most of its pixels show (text and edges are the minority). */
    const paint = async (name: string) => {
      const shot = await pixels(page.getByText(name).element());
      const counts = new Map<string, number>();
      for (let y = 0.5; y < shot.height; y += 1)
        for (let x = 0.5; x < shot.width; x += 1) {
          const key = shot.at(x, y).join();
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      const [top] = [...counts].sort((a, b) => b[1] - a[1]);
      return top![0].split(',').map(Number);
    };
    const [plain, violet, sage] = [
      await paint('Plain'),
      await paint('Violet'),
      await paint('Sage'),
    ];
    // The hue tints are quiet by design, so a few levels apart is a different paint.
    expect(colorDistance(violet, plain)).toBeGreaterThan(6);
    expect(colorDistance(sage, plain)).toBeGreaterThan(6);
    expect(colorDistance(violet, sage)).toBeGreaterThan(6);
  });
});
