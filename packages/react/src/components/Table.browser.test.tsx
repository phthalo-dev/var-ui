import { render } from '@testing-library/react';
import { describe, expect, test } from 'vite-plus/test';
import '../../../core/src/theme/base-styles';
import '../../../core/src/theme/register-default';
import { DesignSystemProvider } from '../DesignSystemProvider';
import { raf } from '../test/browser';
import { Table, type TableProps } from './Table';

type Row = { title: string; artist: string };
const rows: Row[] = Array.from({ length: 40 }, (_, i) => ({ title: `Song ${i}`, artist: 'Band' }));

/** A table inside a 200px scroller, as on a page whose content area scrolls. */
function inScroller(props: Partial<TableProps<Row>>) {
  render(
    <DesignSystemProvider>
      <div data-testid="scroller" style={{ height: 200, overflow: 'auto' }}>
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
      </div>
    </DesignSystemProvider>,
  );
  return document.querySelector<HTMLElement>('[data-testid="scroller"]')!;
}

const headerTop = () => document.querySelector('th')!.getBoundingClientRect().top;

// #70: the root's `overflow-x: auto` makes it a scrollport, which traps the sticky header.
describe('Table overflow', () => {
  test('overflow="visible": the sticky header pins to the scroller around the table', async () => {
    const scroller = inScroller({ overflow: 'visible' });
    const top = scroller.getBoundingClientRect().top;
    scroller.scrollTop = 400;
    await raf();
    expect(Math.abs(headerTop() - top)).toBeLessThan(1);
  });

  test('default (auto): the root is the scroller, so the header scrolls away with it', async () => {
    const scroller = inScroller({});
    const top = scroller.getBoundingClientRect().top;
    scroller.scrollTop = 400;
    await raf();
    expect(headerTop()).toBeLessThan(top - 100);
  });
});
