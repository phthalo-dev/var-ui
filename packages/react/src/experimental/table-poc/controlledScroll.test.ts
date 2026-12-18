import { describe, expect, test } from 'vite-plus/test';
import {
  INITIAL_SCROLL_STATE,
  listTop,
  onContainerScroll,
  scrollGeometry,
  scrollToListPosition,
  visibleRows,
  type ScrollState,
} from './controlledScroll';

const ROW = 36;
const VIEWPORT = 540; // 15 rows
const million = scrollGeometry({
  rowCount: 1_000_000,
  rowHeight: ROW,
  viewportHeight: VIEWPORT,
  maxHeight: 8_000_000,
});

describe('scrollGeometry', () => {
  test('a list under the cap scrolls one to one', () => {
    const g = scrollGeometry({
      rowCount: 10_000,
      rowHeight: ROW,
      viewportHeight: VIEWPORT,
      maxHeight: 8_000_000,
    });
    expect(g.scaled).toBe(false);
    expect(g.height).toBe(360_000);
    const { next } = onContainerScroll(g, INITIAL_SCROLL_STATE, 123_456);
    expect(listTop(next)).toBe(123_456);
  });

  test('a million rows is capped and paged', () => {
    expect(million.listHeight).toBe(36_000_000);
    expect(million.scaled).toBe(true);
    expect(million.height).toBe(8_000_000);
    // The last page lines the end of the container up with the end of the list.
    expect(Math.round((million.pageCount - 1) * million.pageShift)).toBe(36_000_000 - 8_000_000);
  });
});

describe('jumps (scrollbar drag, Home, End)', () => {
  test('the top of the track is the first row', () => {
    const { next } = onContainerScroll(million, { scrollTop: 4_000_000, page: 50, offset: 0 }, 0);
    expect(listTop(next)).toBe(0);
  });

  test('the middle of the track is the middle of the list', () => {
    const middle = (million.height - VIEWPORT) / 2;
    const { next, kind } = onContainerScroll(million, INITIAL_SCROLL_STATE, middle);
    expect(kind).toBe('jump');
    const row = listTop(next) / ROW;
    // Proportional to within one page.
    expect(Math.abs(row - 500_000)).toBeLessThan(
      million.pageHeight / ROW + million.pageShift / ROW,
    );
  });

  test('the end of the track is the last row', () => {
    const { next } = onContainerScroll(million, INITIAL_SCROLL_STATE, million.height - VIEWPORT);
    expect(listTop(next)).toBe(million.listHeight - VIEWPORT);
    const { visible } = visibleRows(million, next, ROW, 1_000_000, 0);
    expect(visible.end).toBe(1_000_000);
  });
});

describe('steps (wheel, touch, arrows, Page Down)', () => {
  test('move the list by exactly the distance scrolled, across page boundaries', () => {
    let state: ScrollState = scrollToListPosition(million, 12_345_678);
    // Walk 4,000 small steps of 3 rows: well past several page boundaries.
    let corrections = 0;
    for (let i = 0; i < 4_000; i++) {
      const before = listTop(state);
      const { next, kind } = onContainerScroll(million, state, state.scrollTop + 3 * ROW);
      expect(kind).toBe('step');
      expect(listTop(next)).toBe(before + 3 * ROW);
      if (next.page !== state.page) corrections++;
      state = next;
    }
    expect(corrections).toBeGreaterThan(0);
  });

  test('upward steps are continuous too', () => {
    let state: ScrollState = scrollToListPosition(million, 20_000_000);
    for (let i = 0; i < 2_000; i++) {
      const before = listTop(state);
      const { next } = onContainerScroll(million, state, state.scrollTop - 5 * ROW);
      expect(listTop(next)).toBe(before - 5 * ROW);
      state = next;
    }
  });

  test('the container never leaves its own range', () => {
    for (let y = 0; y < million.listHeight; y += 997_331) {
      const s = scrollToListPosition(million, y);
      expect(s.scrollTop).toBeGreaterThanOrEqual(0);
      expect(s.scrollTop).toBeLessThanOrEqual(million.height - VIEWPORT);
      expect(listTop(s)).toBe(Math.min(y, million.listHeight - VIEWPORT));
    }
  });
});

test('visibleRows adds overscan and clamps to the list', () => {
  const s = scrollToListPosition(million, 0);
  const { visible, rendered } = visibleRows(million, s, ROW, 1_000_000, 8);
  expect(visible).toEqual({ start: 0, end: 15 });
  expect(rendered).toEqual({ start: 0, end: 23 });
});
