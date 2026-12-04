import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { animating, contrast, settled, srgba } from '../test/browser';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { SegmentedControl } from './SegmentedControl';
import { SideNavItem, SideNavSection } from './SideNav';
import { TopNav, TopNavItem } from './TopNav';

/**
 * App-header chrome regressions found on the docs site: nav items rendered outside a `SideNav`
 * (mobile drawers), segmented-control shape/focus, and top-nav item metrics.
 */

const transparent = (color: string) => srgba(color)[3] === 0;
const rect = (el: Element) => el.getBoundingClientRect();

/** What `el`'s text is painted on: its own background, or the nearest opaque one behind it. */
function backdrop(el: Element): string {
  for (let node: Element | null = el; node; node = node.parentElement) {
    const bg = getComputedStyle(node).backgroundColor;
    if (srgba(bg)[3] === 255) return bg;
  }
  return getComputedStyle(document.documentElement).backgroundColor;
}

/** A segment's box: the label the radio sits in, which is what the user sees and clicks. */
const segments = () =>
  page
    .getByRole('radio')
    .elements()
    .map((radio) => radio.closest('label')!);

/**
 * A top-bar item by its label. Chromium names the link by its label alone (the hidden
 * width-reserving `::after` copy has empty alt text), but the locator engine ignores CSS alt text
 * and appends the copy, so match the start of the name.
 */
const topItem = (label: string) => page.getByRole('link', { name: new RegExp(`^${label}`) });

/** The nearest ancestor that can scroll sideways: the bar's item zone, which paints the pill. */
function itemZone(el: Element): HTMLElement {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowX)) return node;
  }
  throw new Error('no scrolling item zone around the item');
}

describe('SideNav parts outside a SideNav root', () => {
  test('section items stay readable (e.g. inside a MobileNav)', async () => {
    renderUI(
      <SideNavSection title="Pages">
        <SideNavItem label="Docs" href="#docs" selected />
        <SideNavItem label="Components" href="#components" />
      </SideNavSection>,
    );
    const rest = page.getByRole('link', { name: 'Components' });
    const selected = page.getByRole('link', { name: 'Docs' });
    await expect.element(selected).toHaveAttribute('aria-current', 'page');
    for (const link of [rest.element(), selected.element()]) {
      const { color } = getComputedStyle(link);
      expect(contrast(color, backdrop(link))).toBeGreaterThanOrEqual(4.5);
    }
    // The current page is marked by a fill, not by colour alone.
    expect(transparent(getComputedStyle(selected.element()).backgroundColor)).toBe(false);
  });
});

describe('SideNav.Section selectionStyle', () => {
  test('"text" marks the current item by colour only: no fill, no leading bar', async () => {
    renderUI(
      <>
        <SideNavSection selectionStyle="text">
          <SideNavItem label="Components" href="#c" selected />
        </SideNavSection>
        <SideNavSection>
          <SideNavItem label="Button" href="#b" selected />
        </SideNavSection>
      </>,
    );
    const quiet = page.getByRole('link', { name: 'Components' });
    const filled = page.getByRole('link', { name: 'Button' });
    await expect.element(quiet).toHaveAttribute('aria-current', 'page');
    expect(transparent(getComputedStyle(quiet.element()).backgroundColor)).toBe(true);
    expect(getComputedStyle(quiet.element(), '::before').display).toBe('none');
    expect(getComputedStyle(quiet.element()).color).toBe(getComputedStyle(filled.element()).color);
    expect(transparent(getComputedStyle(filled.element()).backgroundColor)).toBe(false);
  });
});

describe('SegmentedControl header metrics', () => {
  const options = [
    { value: 'react', label: 'R', 'aria-label': 'React' },
    { value: 'astro', label: 'A', 'aria-label': 'Astro' },
    { value: 'html', label: 'H', 'aria-label': 'HTML' },
  ];

  test('fullWidth fills the container with equal segments', async () => {
    renderUI(
      <div role="group" aria-label="Toolbar" style={{ width: 300 }}>
        <SegmentedControl
          aria-label="Framework"
          fullWidth
          options={[
            { value: 'react', label: 'React' },
            { value: 'astro', label: 'Astro' },
            { value: 'html', label: 'HyperText' },
          ]}
        />
      </div>,
    );
    const group = page.getByRole('radiogroup', { name: 'Framework' });
    await expect.element(group).toBeVisible();
    expect(rect(group.element()).width).toBe(
      rect(page.getByRole('group', { name: 'Toolbar' }).element()).width,
    );
    const widths = segments().map((el) => rect(el).width);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(0.5);
  });

  test('layout="icon" segments are square and the track matches the control height', async () => {
    renderUI(
      <>
        <SegmentedControl aria-label="Framework" layout="icon" options={options} />
        <Button>Same size</Button>
      </>,
    );
    const group = page.getByRole('radiogroup', { name: 'Framework' });
    await expect.element(group).toBeVisible();
    const segment = rect(segments()[0]!);
    expect(Math.abs(segment.width - segment.height)).toBeLessThan(0.5);
    expect(rect(group.element()).height).toBe(
      rect(page.getByRole('button', { name: 'Same size' }).element()).height,
    );
  });

  test('the segment (focus ring) radius equals the indicator radius', async () => {
    renderUI(<SegmentedControl aria-label="Framework" layout="icon" options={options} />);
    const group = page.getByRole('radiogroup', { name: 'Framework' });
    await expect.element(group).toBeVisible();
    const indicatorRadius = getComputedStyle(group.element(), '::after').borderTopLeftRadius;
    expect(getComputedStyle(segments()[0]!).borderTopLeftRadius).toBe(indicatorRadius);
    // Not a pill: the nested radius is smaller than the track's.
    expect(parseFloat(indicatorRadius)).toBeLessThan(
      parseFloat(getComputedStyle(group.element()).borderTopLeftRadius),
    );
  });

  test('is one tab stop: Tab lands on the checked segment', async () => {
    renderUI(
      <>
        <button type="button">before</button>
        <SegmentedControl
          aria-label="Framework"
          layout="icon"
          options={options}
          defaultValue="astro"
        />
        <button type="button">after</button>
      </>,
    );
    await userEvent.click(page.getByRole('button', { name: 'before' }));
    await userEvent.tab();
    await expect.element(page.getByRole('radio', { name: 'Astro' })).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'after' })).toHaveFocus();
  });
});

describe('TopNav item metrics', () => {
  // A font with a real bold face (Playwright's Linux dependencies install Liberation), so the
  // selected weight is wider than the regular one. A fallback font without one would make the
  // "no width shift" check pass whatever the bar does.
  const font = { fontFamily: '"Liberation Sans", Arial, sans-serif' };
  function Bar({ selected }: { selected: boolean }) {
    return (
      <div style={font}>
        <TopNav label="Sections" endContent={<Button>Search</Button>}>
          <TopNavItem label="Components" href="#c" selected={selected} />
        </TopNav>
      </div>
    );
  }

  test("items match the bar's control height and selecting one does not shift its width", async () => {
    const { rerender } = renderUI(<Bar selected={false} />);
    const item = topItem('Components');
    await expect.element(item).toBeVisible();
    const before = rect(item.element());
    expect(before.height).toBe(rect(page.getByRole('button', { name: 'Search' }).element()).height);

    rerender(<Bar selected />);
    await expect.element(item).toHaveAttribute('aria-current', 'page');
    expect(rect(item.element()).width).toBe(before.width);
  });
});

describe('TopNav sliding selected pill', () => {
  function Bar({ selected }: { selected: string }) {
    return (
      <TopNav label="Sections">
        {['Docs', 'Components', 'Theming'].map((label) => (
          <TopNavItem key={label} label={label} href={`#${label}`} selected={selected === label} />
        ))}
      </TopNav>
    );
  }

  /** Where the pill is painted: the zone's `::before`, placed by its transform. */
  const pill = (zone: HTMLElement) => {
    const cs = getComputedStyle(zone, '::before');
    const x = new DOMMatrixReadOnly(cs.transform).m41;
    return { left: rect(zone).left + x, width: parseFloat(cs.width), opacity: cs.opacity };
  };

  /** Resolves once the pill covers `item`. */
  const pillCovers = async (zone: HTMLElement, item: Element) => {
    await expect
      .poll(() => {
        const p = pill(zone);
        const r = rect(item);
        return Math.abs(p.left - r.left) < 0.5 && Math.abs(p.width - r.width) < 0.5;
      })
      .toBe(true);
  };

  test('one pill sits under the selected item and the item paints no fill of its own', async () => {
    renderUI(<Bar selected="Components" />);
    const item = topItem('Components');
    await expect.element(item).toHaveAttribute('aria-current', 'page');
    const zone = itemZone(item.element());
    await pillCovers(zone, item.element());
    expect(pill(zone).opacity).toBe('1');
    await settled(item.element());
    expect(transparent(getComputedStyle(item.element()).backgroundColor)).toBe(true);
    expect(transparent(getComputedStyle(zone, '::before').backgroundColor)).toBe(false);
  });

  test('moving the selection slides the pill to the new item', async () => {
    const { rerender } = renderUI(<Bar selected="Docs" />);
    const docs = topItem('Docs');
    await expect.element(docs).toHaveAttribute('aria-current', 'page');
    const zone = itemZone(docs.element());
    await pillCovers(zone, docs.element());

    rerender(<Bar selected="Theming" />);
    const theming = topItem('Theming').element();
    // It slides (a running transition), rather than jumping.
    await animating(zone);
    await settled(zone);
    await pillCovers(zone, theming);
  });

  test('hides when nothing is selected', async () => {
    renderUI(<Bar selected="" />);
    const docs = topItem('Docs');
    await expect.element(docs).toBeVisible();
    expect(getComputedStyle(itemZone(docs.element()), '::before').opacity).toBe('0');
  });
});
