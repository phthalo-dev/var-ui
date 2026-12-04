import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import type { HiddenMap } from '@var-ui/core';
import { renderUI } from '../test/render';
import { Hidden } from './Hidden';

/** The default theme's breakpoints (`sm` 40rem, `md` 48rem, `lg` 64rem, `xl` 80rem) in px. */
const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const;

const content = () => page.getByRole('button', { name: 'Filters', includeHidden: true });

async function shownAt(width: number): Promise<boolean> {
  await page.viewport(width, 600);
  return content().element().checkVisibility();
}

function Ui({ hide }: { hide: boolean | HiddenMap }) {
  return (
    <Hidden hide={hide}>
      <button type="button">Filters</button>
    </Hidden>
  );
}

describe('Hidden', () => {
  test.each(Object.entries(BREAKPOINTS))(
    'hide={{ %s: true }} shows the content below %ipx and hides it from there up',
    async (name, px) => {
      renderUI(<Ui hide={{ [name]: true }} />);
      expect(await shownAt(px - 1)).toBe(true);
      expect(await shownAt(px)).toBe(false);
      await expect.element(page.getByRole('button', { name: 'Filters' })).not.toBeInTheDocument();
      expect(await shownAt(px - 1)).toBe(true);
      await expect.element(page.getByRole('button', { name: 'Filters' })).toBeVisible();
    },
  );

  test('a map hides and shows across several breakpoints', async () => {
    // Mobile only: hidden from md, then shown again from xl.
    renderUI(<Ui hide={{ base: false, md: true, xl: false }} />);
    expect(await shownAt(500)).toBe(true);
    expect(await shownAt(BREAKPOINTS.md)).toBe(false);
    expect(await shownAt(BREAKPOINTS.lg)).toBe(false);
    expect(await shownAt(BREAKPOINTS.xl)).toBe(true);
  });

  test('base: true hides at every width until a breakpoint shows it', async () => {
    renderUI(<Ui hide={{ base: true, lg: false }} />);
    expect(await shownAt(BREAKPOINTS.lg - 1)).toBe(false);
    expect(await shownAt(BREAKPOINTS.lg)).toBe(true);
  });

  test('hide={true} hides at every width; without hide the content shows', async () => {
    const { rerender } = renderUI(<Ui hide />);
    expect(await shownAt(400)).toBe(false);
    expect(await shownAt(1400)).toBe(false);
    rerender(<Ui hide={false} />);
    expect(await shownAt(400)).toBe(true);
    expect(await shownAt(1400)).toBe(true);
  });

  test('the wrapper adds no box of its own, so the content lays out as a child of the parent', async () => {
    // Below xl, so the content shows.
    await page.viewport(800, 600);
    renderUI(
      <div style={{ display: 'flex', gap: 10 }}>
        <span>First</span>
        <Hidden hide={{ xl: true }}>
          <span>Second</span>
        </Hidden>
      </div>,
    );
    await expect.element(page.getByText('Second')).toBeVisible();
    const first = page.getByText('First').element().getBoundingClientRect();
    const second = page.getByText('Second').element().getBoundingClientRect();
    // A flex item of the row: on the same line, one gap after the first.
    expect(Math.round(second.left - first.right)).toBe(10);
    expect(second.top).toBe(first.top);
  });
});
