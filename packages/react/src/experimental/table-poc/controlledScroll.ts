/**
 * Controlled scrolling for lists taller than a browser can lay out (RFC 0461, use case 2).
 *
 * Browsers cap an element's height (about 17.9 million px in Firefox, 33.5 million in Chromium).
 * Above `maxHeight` the scroll container gets a capped height and the list is split into pages,
 * as SlickGrid does:
 *
 * - The container scrolls through `height` px; the list is `listHeight` px.
 * - The list is cut into `pageCount` pages of `pageHeight` px of *container* scroll. Each page
 *   shifts the list up by `offset = page * pageShift`, so container position `scrollTop` shows list
 *   position `scrollTop + offset`.
 * - A small scroll (wheel, touch, arrow keys, Page Down: less than a viewport) moves the list by
 *   the same number of pixels. When that crosses into another page, the container's `scrollTop` is
 *   moved back or forward by the page shift so the list position stays continuous.
 * - A large scroll (dragging the scrollbar, Home/End) is a jump: the thumb's position maps to a
 *   list position proportionally, so the middle of the track is the middle of the list.
 *
 * Everything here is pure, so it can be tested without a browser.
 */

export type ScrollGeometry = {
  /** Height of the whole list in px (rows × row height). */
  listHeight: number;
  /** Height the scroll container's content actually gets: `min(listHeight, maxHeight)`. */
  height: number;
  /** Height of the visible part of the list (the scroller's client height minus the header). */
  viewportHeight: number;
  /** Whether the list is taller than `maxHeight`, so paging is on. */
  scaled: boolean;
  /** Container scroll covered by one page. */
  pageHeight: number;
  pageCount: number;
  /** How far the list moves up for each page. */
  pageShift: number;
};

export type ScrollState = {
  /** The container's `scrollTop`, as last set or seen. */
  scrollTop: number;
  page: number;
  /** `page * pageShift`, rounded: list position = scrollTop + offset. */
  offset: number;
};

export const INITIAL_SCROLL_STATE: ScrollState = { scrollTop: 0, page: 0, offset: 0 };

/** Pages per container height. More pages means smaller corrections on each page change. */
const PAGES_PER_HEIGHT = 100;

export function scrollGeometry(options: {
  rowCount: number;
  rowHeight: number;
  viewportHeight: number;
  maxHeight: number;
}): ScrollGeometry {
  const { rowCount, rowHeight, viewportHeight, maxHeight } = options;
  const listHeight = Math.max(0, rowCount * rowHeight);
  const scaled = listHeight > maxHeight;
  const height = scaled ? maxHeight : listHeight;
  if (!scaled) {
    return {
      listHeight,
      height,
      viewportHeight,
      scaled,
      pageHeight: height,
      pageCount: 1,
      pageShift: 0,
    };
  }
  const pageHeight = height / PAGES_PER_HEIGHT;
  const pageCount = Math.ceil(listHeight / pageHeight);
  const pageShift = (listHeight - height) / (pageCount - 1);
  return { listHeight, height, viewportHeight, scaled, pageHeight, pageCount, pageShift };
}

/** The list position (px from the top of the list) at the top of the viewport. */
export function listTop(state: ScrollState): number {
  return state.scrollTop + state.offset;
}

function maxListTop(g: ScrollGeometry): number {
  return Math.max(0, g.listHeight - g.viewportHeight);
}

function maxScrollTop(g: ScrollGeometry): number {
  return Math.max(0, g.height - g.viewportHeight);
}

/**
 * Show list position `y` at the top of the viewport. Returns the state to apply; the caller writes
 * `scrollTop` to the container when it differs from the container's current value.
 */
export function scrollToListPosition(g: ScrollGeometry, y: number): ScrollState {
  const clamped = Math.min(Math.max(0, y), maxListTop(g));
  if (!g.scaled) return { scrollTop: clamped, page: 0, offset: 0 };
  const page = Math.min(g.pageCount - 1, Math.floor(clamped / g.pageHeight));
  const offset = Math.round(page * g.pageShift);
  // Keep the container inside its own range; at the bottom the last page lines up exactly.
  const scrollTop = Math.min(Math.max(0, clamped - offset), maxScrollTop(g));
  return { scrollTop, page, offset };
}

export type ScrollKind = 'none' | 'step' | 'jump';

/**
 * The container scrolled to `scrollTop` (a `scroll` event). Classifies the move and returns the
 * next state. For a step that crosses a page, `next.scrollTop` differs from `scrollTop`: the
 * caller writes it back to the container.
 */
export function onContainerScroll(
  g: ScrollGeometry,
  previous: ScrollState,
  scrollTop: number,
): { next: ScrollState; kind: ScrollKind } {
  const distance = Math.abs(scrollTop - previous.scrollTop);
  if (distance === 0) return { next: previous, kind: 'none' };
  if (!g.scaled) return { next: { scrollTop, page: 0, offset: 0 }, kind: 'step' };

  if (distance < g.viewportHeight) {
    // A step: move the list by the same distance.
    return { next: scrollToListPosition(g, scrollTop + previous.offset), kind: 'step' };
  }

  // A jump: map the container position to the list proportionally.
  const range = maxScrollTop(g);
  const ratio = range === 0 ? 0 : maxListTop(g) / range;
  const page = Math.min(g.pageCount - 1, Math.floor((scrollTop * ratio) / g.pageHeight));
  const offset = Math.round(page * g.pageShift);
  return { next: { scrollTop, page, offset }, kind: 'jump' };
}

export type RowRange = { start: number; end: number };

/** Rows that intersect the viewport, plus `overscan` on each side. `end` is exclusive. */
export function visibleRows(
  g: ScrollGeometry,
  state: ScrollState,
  rowHeight: number,
  rowCount: number,
  overscan: number,
): { visible: RowRange; rendered: RowRange } {
  if (rowCount === 0 || rowHeight <= 0) {
    return { visible: { start: 0, end: 0 }, rendered: { start: 0, end: 0 } };
  }
  const top = listTop(state);
  const start = Math.min(rowCount - 1, Math.max(0, Math.floor(top / rowHeight)));
  const end = Math.min(
    rowCount,
    Math.max(start + 1, Math.ceil((top + g.viewportHeight) / rowHeight)),
  );
  return {
    visible: { start, end },
    rendered: { start: Math.max(0, start - overscan), end: Math.min(rowCount, end + overscan) },
  };
}

/** Where row `index` starts inside the scroll container's content (list position − offset). */
export function rowContainerTop(index: number, rowHeight: number, state: ScrollState): number {
  return index * rowHeight - state.offset;
}
