import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { Table, type TableProps } from './Table';

type Row = { title: string; artist: string };
const rows: Row[] = Array.from({ length: 40 }, (_, i) => ({ title: `Song ${i}`, artist: 'Band' }));

/** A table inside a 200px scroller, as on a page whose content area scrolls. */
async function inScroller(props: Partial<TableProps<Row>>) {
  renderUI(
    <div role="region" aria-label="Library" style={{ height: 200, overflow: 'auto' }}>
      <Table<Row>
        aria-label="Songs"
        stickyHeader
        columns={[
          { key: 'title', header: 'Title' },
          { key: 'artist', header: 'Artist' },
        ]}
        data={rows}
        getRowId={(row) => row.title}
        {...props}
      />
    </div>,
  );
  const scroller = page.getByRole('region', { name: 'Library' });
  await expect.element(page.getByRole('table', { name: 'Songs' })).toBeVisible();
  return scroller.element();
}

const headerTop = () =>
  page.getByRole('columnheader', { name: 'Title' }).element().getBoundingClientRect().top;

// #70: the root's `overflow-x: auto` makes it a scrollport, which traps the sticky header.
describe('Table overflow', () => {
  test('overflow="visible": the sticky header pins to the scroller around the table', async () => {
    const scroller = await inScroller({ overflow: 'visible' });
    const top = scroller.getBoundingClientRect().top;
    scroller.scrollTop = 400;
    await expect.poll(() => Math.abs(headerTop() - top)).toBeLessThan(1);
  });

  test('default (auto): the root is the scroller, so the header scrolls away with it', async () => {
    const scroller = await inScroller({});
    const top = scroller.getBoundingClientRect().top;
    scroller.scrollTop = 400;
    await expect.poll(headerTop).toBeLessThan(top - 100);
  });
});
