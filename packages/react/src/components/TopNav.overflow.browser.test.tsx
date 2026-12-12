import { describe, expect, test } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { TopNav } from './TopNav';

const SECTIONS = ['Home', 'Albums', 'Artists', 'Playlists', 'Mixes', 'All songs'];

/** The nearest ancestor that can scroll sideways: the box the items are clipped to. */
function horizontalScroller(el: Element): HTMLElement {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowX)) return node;
  }
  throw new Error('no horizontal scroller around the item');
}

/**
 * A bar item by its label. Chromium names the link by its label alone (the hidden width-reserving
 * `::after` copy has empty alt text), but the locator engine ignores CSS alt text and appends the
 * copy, so match the start of the name.
 */
const item = (label: string) => page.getByRole('link', { name: new RegExp(`^${label}`) });

function Bar({ selected }: { selected?: string }) {
  return (
    <TopNav label="Sections" endContent={<Button>New</Button>}>
      {SECTIONS.map((label) => (
        <TopNav.Item key={label} label={label} href="#" selected={label === selected} />
      ))}
    </TopNav>
  );
}

describe('TopNav on a narrow screen (#231)', () => {
  test('items scroll sideways instead of running under the end zone; selected is in view', async () => {
    await page.viewport(390, 800);
    renderUI(<Bar selected="All songs" />, { strict: false });
    const selected = item('All songs');
    await expect.element(selected).toHaveAttribute('aria-current', 'page');
    const zone = horizontalScroller(selected.element());
    const button = page.getByRole('button', { name: 'New' }).element().getBoundingClientRect();
    // The items stop where the end zone begins: nothing is drawn under the button.
    expect(zone.getBoundingClientRect().right).toBeLessThanOrEqual(button.left);
    expect(zone.scrollWidth).toBeGreaterThan(zone.clientWidth);
    // The selected (last) item was scrolled into the zone's visible box.
    await expect
      .poll(
        () => {
          const box = zone.getBoundingClientRect();
          const rect = selected.element().getBoundingClientRect();
          return Math.max(box.left - rect.left, rect.right - box.right);
        },
        { message: 'px of the selected item outside the visible zone' },
      )
      .toBeLessThanOrEqual(1);
  });

  test('a wide bar does not scroll', async () => {
    await page.viewport(1280, 800);
    renderUI(<Bar />, { strict: false });
    const home = item('Home');
    await expect.element(home).toBeVisible();
    const zone = horizontalScroller(home.element());
    expect(zone.scrollWidth).toBeLessThanOrEqual(zone.clientWidth);
  });

  test('an open mega panel is not clipped by the scrolling start zone', async () => {
    await page.viewport(390, 800);
    renderUI(
      <TopNav label="Sections">
        <TopNav.MegaMenu
          label="Solutions"
          items={[{ id: 's', title: 'For startups', href: '#' }]}
        />
      </TopNav>,
      { strict: false },
    );
    await userEvent.click(page.getByRole('button', { name: 'Solutions' }));
    const link = page.getByRole('link', { name: 'For startups' });
    await expect.element(link).toBeVisible();
    // Hit-testing reaches the panel's link: it is painted, not clipped away by the zone.
    const r = link.element().getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    expect(link.element().contains(hit)).toBe(true);
  });
});
