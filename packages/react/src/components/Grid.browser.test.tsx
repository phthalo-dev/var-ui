import { page } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { Grid } from './Grid';

function Cells({ columns }: { columns: React.ComponentProps<typeof Grid>['columns'] }) {
  return (
    <Grid columns={columns} minColumnWidth="4rem" role="list" aria-label="Cells">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} role="listitem">
          {i}
        </div>
      ))}
    </Grid>
  );
}

/** Number of columns the cells were laid out in: distinct left edges. */
const columnCount = () =>
  new Set(
    page
      .getByRole('listitem')
      .elements()
      .map((cell) => Math.round(cell.getBoundingClientRect().left)),
  ).size;

/** Resize the viewport, then wait for the grid to lay out `expected` columns. */
async function at(width: number, expected: (count: number) => void) {
  await page.viewport(width, 800);
  await vi.waitFor(() => expected(columnCount()));
}

describe('Grid responsive columns (#196)', () => {
  test('a per-breakpoint map changes the column count at each breakpoint', async () => {
    await page.viewport(500, 800);
    renderUI(<Cells columns={{ base: 2, md: 4, xl: 6 }} />);
    await expect.element(page.getByRole('list', { name: 'Cells' })).toBeVisible();
    await at(500, (n) => expect(n).toBe(2));
    await at(900, (n) => expect(n).toBe(4)); // ≥ md (48rem), < lg: md applies
    await at(1100, (n) => expect(n).toBe(4)); // ≥ lg, < xl: still md
    await at(1300, (n) => expect(n).toBe(6)); // ≥ xl (80rem)
  });

  test('without base, the auto template holds until the first set breakpoint', async () => {
    await page.viewport(700, 800);
    renderUI(<Cells columns={{ lg: 3 }} />);
    await expect.element(page.getByRole('list', { name: 'Cells' })).toBeVisible();
    // auto-fill with a 4rem minimum: many columns.
    await at(700, (n) => expect(n).toBeGreaterThan(3));
    await at(1100, (n) => expect(n).toBe(3));
  });

  test('a count past eight lays out that many columns', async () => {
    await page.viewport(1100, 800);
    renderUI(<Cells columns={11} />);
    await expect.element(page.getByRole('list', { name: 'Cells' })).toBeVisible();
    expect(columnCount()).toBe(11);
  });
});
