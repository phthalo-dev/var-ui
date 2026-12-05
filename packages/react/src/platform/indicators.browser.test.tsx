import type { ReactNode } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { settled } from '../test/browser';
import { colorDistance, pixels } from '../test/pixels';
import { renderUI } from '../test/render';
import { SegmentedControl } from '../components/SegmentedControl';
import { Tabs } from '../components/Tabs';
import { Toc } from '../components/Toc';
import { TopNav, TopNavItem } from '../components/TopNav';

type Span = { start: number; end: number };

/**
 * The painted extent of an indicator along one axis, in viewport pixels: from `seed` (a point the
 * indicator covers inside the selected item), walk both ways along `axis` while the screen shows
 * the seed's colour. `host` is the element whose box contains the whole indicator.
 */
async function paintedSpan(
  host: Element,
  seed: { x: number; y: number },
  axis: 'x' | 'y',
): Promise<Span> {
  const box = host.getBoundingClientRect();
  const shot = await pixels(host);
  const local = { x: seed.x - box.left, y: seed.y - box.top };
  const color = shot.at(local.x, local.y);
  const at = (d: number) =>
    axis === 'x' ? shot.at(local.x + d, local.y) : shot.at(local.x, local.y + d);
  const limit = axis === 'x' ? shot.width : shot.height;
  const origin = axis === 'x' ? local.x : local.y;
  let lo = 0;
  while (origin + lo - 1 >= 0 && colorDistance(at(lo - 1), color) < 12) lo--;
  let hi = 0;
  while (origin + hi + 1 < limit && colorDistance(at(hi + 1), color) < 12) hi++;
  const base = axis === 'x' ? box.left : box.top;
  return { start: base + origin + lo, end: base + origin + hi + 1 };
}

/** The selected item's extent along `axis`. */
const itemSpan = (el: Element, axis: 'x' | 'y'): Span => {
  const r = el.getBoundingClientRect();
  return axis === 'x' ? { start: r.left, end: r.right } : { start: r.top, end: r.bottom };
};

/**
 * The indicator is centred on the selected item and as wide (or tall) as it, give or take its
 * antialiased edges and the hairline ring some indicators draw.
 */
async function expectIndicatorOn(
  host: Element,
  item: Element,
  seed: { x: number; y: number },
  axis: 'x' | 'y',
) {
  await vi.waitFor(async () => {
    await settled(host);
    const painted = await paintedSpan(host, seed, axis);
    const want = itemSpan(item, axis);
    const centre = (s: Span) => (s.start + s.end) / 2;
    const size = (s: Span) => s.end - s.start;
    expect(Math.abs(centre(painted) - centre(want)), 'centre').toBeLessThanOrEqual(1.5);
    expect(Math.abs(size(painted) - size(want)), 'size').toBeLessThanOrEqual(4);
  });
}

const DIRECTIONS = ['ltr', 'rtl'] as const;

const TABS = [
  { value: 'one', label: 'One', content: <p>Panel one</p> },
  { value: 'two', label: 'Second tab', content: <p>Panel two</p> },
  { value: 'three', label: 'Three', content: <p>Panel three</p> },
];

/** Seed for the tabs underline: the bottom row of the list, under the tab's middle. */
function underline(tab: Element) {
  const r = tab.getBoundingClientRect();
  const list = tab.closest('[role="tablist"]')!.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: list.bottom - 1 };
}

function Frame({ children }: { children: ReactNode }) {
  // Room on both sides, so the indicator is measured against the item, not the viewport edge.
  return <div style={{ padding: 24 }}>{children}</div>;
}

describe.each(DIRECTIONS)('indicators follow the selected item (%s)', (direction) => {
  // In RTL the horizontal indicators are drawn from the wrong edge (#417).
  const horizontal = direction === 'rtl' ? test.fails : test;
  const known = direction === 'rtl' ? ' (#417)' : '';

  test.fails('Tabs: the underline spans the selected tab on first paint (#416)', async () => {
    renderUI(
      <Frame>
        <Tabs defaultValue="two" tabs={TABS} />
      </Frame>,
      { direction },
    );
    const tab = page.getByRole('tab', { name: 'Second tab' });
    await expect.element(tab).toHaveAttribute('aria-selected', 'true');
    const list = page.getByRole('tablist').element();
    await expectIndicatorOn(list, tab.element(), underline(tab.element()), 'x');
  });

  horizontal(`Tabs: choosing a tab moves the underline to it${known}`, async () => {
    renderUI(
      <Frame>
        <Tabs defaultValue="two" tabs={TABS} />
      </Frame>,
      { direction },
    );
    const tab = page.getByRole('tab', { name: 'Three' });
    await userEvent.click(tab);
    await expect.element(tab).toHaveAttribute('aria-selected', 'true');
    const list = page.getByRole('tablist').element();
    await expectIndicatorOn(list, tab.element(), underline(tab.element()), 'x');
  });

  horizontal(`SegmentedControl: the pill spans the selected segment${known}`, async () => {
    renderUI(
      <Frame>
        <SegmentedControl
          aria-label="View"
          defaultValue="board"
          options={[
            { value: 'list', label: 'List' },
            { value: 'board', label: 'Board view' },
            { value: 'table', label: 'Table' },
          ]}
        />
      </Frame>,
      { direction },
    );
    const radio = page.getByRole('radio', { name: 'Board view' });
    await expect.element(radio).toBeChecked();
    const group = page.getByRole('radiogroup', { name: 'View' }).element();
    // The painted segment is the group's child that holds the radio.
    let segment = radio.element();
    while (segment.parentElement !== group) segment = segment.parentElement!;
    const r = segment.getBoundingClientRect();
    await expectIndicatorOn(group, segment, { x: r.left + r.width / 2, y: r.top + 4 }, 'x');
  });

  horizontal(`TopNav: the pill spans the selected item${known}`, async () => {
    renderUI(
      <TopNav label="Sections">
        {['Docs', 'Components', 'Theming'].map((label) => (
          <TopNavItem
            key={label}
            label={label}
            href={`#${label}`}
            selected={label === 'Components'}
          />
        ))}
      </TopNav>,
      { direction },
    );
    const item = page.getByRole('link', { name: 'Components', exact: false });
    await expect.element(item).toHaveAttribute('aria-current', 'page');
    const nav = page.getByRole('navigation', { name: 'Sections' }).element();
    const r = item.element().getBoundingClientRect();
    await expectIndicatorOn(nav, item.element(), { x: r.left + r.width / 2, y: r.top + 3 }, 'x');
  });

  test('Toc: the rail marker spans the active entry', async () => {
    renderUI(
      <Frame>
        <Toc
          activeId="usage"
          items={[
            { id: 'intro', text: 'Introduction', level: 2 },
            { id: 'usage', text: 'Usage', level: 2 },
            { id: 'api', text: 'API', level: 2 },
          ]}
        />
      </Frame>,
      { direction },
    );
    const link = page.getByRole('link', { name: 'Usage' });
    await expect.element(link).toHaveAttribute('aria-current', 'location');
    const list = page.getByRole('list').element();
    const l = list.getBoundingClientRect();
    const entry = link.element().closest('li')!;
    const r = entry.getBoundingClientRect();
    const railX = direction === 'rtl' ? l.right - 1 : l.left + 1;
    await expectIndicatorOn(list, entry, { x: railX, y: r.top + r.height / 2 }, 'y');
  });
});
