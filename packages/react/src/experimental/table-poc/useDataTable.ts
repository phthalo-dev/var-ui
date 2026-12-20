/**
 * Proof of concept for RFC 0461, use case 2: `useDataTable` with range loading and controlled
 * scrolling. Not exported from `@var-ui/react`. Scope is deliberately narrow: fixed row height
 * (measured once), sort, row selection with "all except", virtualization. No filter, tree,
 * grouping, pinning or cell selection.
 */
import type { ReactNode } from 'react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import type { SortDescriptor } from '../../hooks/useTableSort';
import type { TableColumnAlign } from '../../components/Table';
import {
  INITIAL_SCROLL_STATE,
  listTop,
  onContainerScroll,
  scrollGeometry,
  scrollToListPosition,
  visibleRows,
  type RowRange,
  type ScrollGeometry,
  type ScrollKind,
  type ScrollState,
} from './controlledScroll';

export type DataTableColumn<T> = {
  key: Extract<keyof T, string>;
  header: ReactNode;
  width: string;
  align?: TableColumnAlign;
  rowHeader?: boolean;
  allowsSorting?: boolean;
  cell?: (row: T) => ReactNode;
};

export type LoadRequest = {
  start: number;
  end: number;
  sort: SortDescriptor | undefined;
  signal: AbortSignal;
};

export type LoadResult<T> = { rows: T[]; rowCount?: number };

export type SelectionValue = string[] | { all: true; except: string[] };

export type UseDataTableOptions<T> = {
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  load: (request: LoadRequest) => Promise<LoadResult<T>>;
  /** Rows per request. @default 100 */
  blockSize?: number;
  /** Blocks kept in memory, least recently used dropped first. @default 50 */
  maxBlocks?: number;
  sort?: boolean | { defaultValue?: SortDescriptor };
  selection?: boolean | { selectAll?: 'all' | 'loaded' };
  virtualize: {
    /** Starting row height; the first rendered row is measured and replaces it. */
    estimateRowHeight: number;
    /** @default 8 */
    overscan?: number;
    /**
     * Content height above which the table controls the scroll (pages, proportional jumps).
     * Browsers cap element height at about 17.9M px (Firefox) and 33.5M px (Chromium).
     * @default 8_000_000
     */
    maxScrollHeight?: number;
    /** Wait this long after a jump (scrollbar drag, End) before loading, in ms. @default 120 */
    settleDelay?: number;
  };
};

export type TableRowEntry<T> = { index: number; id: string; data: T | undefined };

type Block<T> = {
  status: 'loading' | 'loaded' | 'error';
  rows?: T[];
  controller?: AbortController;
};

export type DataTableModel<T> = ReturnType<typeof useDataTable<T>>;

export function useDataTable<T>(options: UseDataTableOptions<T>) {
  const { columns, getRowId, load, blockSize = 100, maxBlocks = 50 } = options;
  const overscan = options.virtualize.overscan ?? 8;
  const maxScrollHeight = options.virtualize.maxScrollHeight ?? 8_000_000;
  const settleDelay = options.virtualize.settleDelay ?? 120;

  // ---- sort --------------------------------------------------------------------------------
  const sortOptions = typeof options.sort === 'object' ? options.sort : undefined;
  const [sortValue, setSortValue] = useState<SortDescriptor | undefined>(sortOptions?.defaultValue);

  // ---- data source -------------------------------------------------------------------------
  const blocks = useRef(new Map<number, Block<T>>());
  const generation = useRef(0);
  const [rowCount, setRowCount] = useState<number | null>(null);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const sortRef = useRef(sortValue);
  sortRef.current = sortValue;
  const rowCountRef = useRef(rowCount);
  rowCountRef.current = rowCount;
  const requests = useRef({ started: 0, aborted: 0 });

  const startBlock = useCallback(
    (b: number) => {
      const controller = new AbortController();
      const gen = generation.current;
      blocks.current.set(b, { status: 'loading', controller });
      requests.current.started++;
      const start = b * blockSize;
      const count = rowCountRef.current;
      const end = count == null ? start + blockSize : Math.min(count, start + blockSize);
      loadRef
        .current({ start, end, sort: sortRef.current, signal: controller.signal })
        .then((result) => {
          if (gen !== generation.current || controller.signal.aborted) return;
          blocks.current.set(b, { status: 'loaded', rows: result.rows });
          if (result.rowCount != null && result.rowCount !== rowCountRef.current) {
            rowCountRef.current = result.rowCount;
            setRowCount(result.rowCount);
          }
          bump();
        })
        .catch(() => {
          if (gen !== generation.current) return;
          if (controller.signal.aborted) return;
          blocks.current.set(b, { status: 'error' });
          bump();
        });
    },
    [blockSize],
  );

  /** Load every block in `range`; abort loads well outside it; drop old blocks over the cap. */
  const ensureRange = useCallback(
    (range: RowRange) => {
      const first = Math.floor(range.start / blockSize);
      const last = Math.floor(Math.max(range.start, range.end - 1) / blockSize);
      for (let b = first; b <= last; b++) {
        const block = blocks.current.get(b);
        if (block == null) startBlock(b);
        else {
          // Mark as recently used.
          blocks.current.delete(b);
          blocks.current.set(b, block);
        }
      }
      const keep = (b: number) => b >= first - 1 && b <= last + 1;
      for (const [b, block] of blocks.current) {
        if (block.status === 'loading' && !keep(b)) {
          block.controller?.abort();
          blocks.current.delete(b);
          requests.current.aborted++;
        }
      }
      for (const [b] of blocks.current) {
        if (blocks.current.size <= maxBlocks) break;
        if (!keep(b)) blocks.current.delete(b);
      }
    },
    [blockSize, maxBlocks, startBlock],
  );

  const getRow = useCallback(
    (index: number): TableRowEntry<T> => {
      const block = blocks.current.get(Math.floor(index / blockSize));
      const data = block?.rows?.[index % blockSize];
      return { index, id: data === undefined ? `#${index}` : getRowId(data), data };
    },
    [blockSize, getRowId],
  );

  // ---- virtualizer (controlled scroll) -----------------------------------------------------
  const [rowHeight, setRowHeight] = useState(options.virtualize.estimateRowHeight);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [scroll, setScroll] = useState<ScrollState>(INITIAL_SCROLL_STATE);
  const scrollRef = useRef(scroll);
  const lastKind = useRef<ScrollKind>('none');
  const scroller = useRef<HTMLElement | null>(null);
  const header = useRef<HTMLElement | null>(null);

  const geometry = useMemo(
    () =>
      scrollGeometry({
        rowCount: rowCount ?? 0,
        rowHeight,
        viewportHeight,
        maxHeight: maxScrollHeight,
      }),
    [rowCount, rowHeight, viewportHeight, maxScrollHeight],
  );
  const geometryRef = useRef(geometry);
  geometryRef.current = geometry;

  const applyScroll = useCallback((next: ScrollState) => {
    const el = scroller.current;
    if (el != null && el.scrollTop !== next.scrollTop) el.scrollTop = next.scrollTop;
    scrollRef.current = next;
    setScroll(next);
  }, []);

  // When the geometry changes (count known, row measured, resize), keep the same list position.
  useLayoutEffect(() => {
    const next = scrollToListPosition(geometry, listTop(scrollRef.current));
    const current = scrollRef.current;
    if (next.scrollTop !== current.scrollTop || next.offset !== current.offset) applyScroll(next);
  }, [geometry, applyScroll]);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (el == null) return;
    const { next, kind } = onContainerScroll(geometryRef.current, scrollRef.current, el.scrollTop);
    if (kind === 'none') return;
    lastKind.current = kind;
    // A step that crossed a page moves the container back by the page shift. The content height
    // does not change, so writing scrollTop now is safe; the scroll event it fires sees no move.
    if (next.scrollTop !== el.scrollTop) el.scrollTop = next.scrollTop;
    scrollRef.current = next;
    // Render the new rows in the same task as the scroll, before the browser paints.
    flushSync(() => setScroll(next));
  }, []);

  const measure = useCallback(() => {
    const el = scroller.current;
    if (el == null) return;
    const headerHeight = header.current?.getBoundingClientRect().height ?? 0;
    setViewportHeight(Math.max(0, el.clientHeight - headerHeight));
  }, []);

  const scrollerRef = useCallback(
    (el: HTMLElement | null) => {
      scroller.current?.removeEventListener('scroll', onScroll);
      scroller.current = el;
      if (el == null) return;
      el.addEventListener('scroll', onScroll, { passive: true });
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => {
        observer.disconnect();
        el.removeEventListener('scroll', onScroll);
        scroller.current = null;
      };
    },
    [onScroll, measure],
  );

  const headerRef = useCallback(
    (el: HTMLElement | null) => {
      header.current = el;
      measure();
    },
    [measure],
  );

  /** Called by the table with the first rendered body row, to measure the real row height. */
  const measureRow = useCallback((el: HTMLElement | null) => {
    if (el == null) return;
    const height = el.getBoundingClientRect().height;
    if (height > 0) setRowHeight((h) => (Math.abs(h - height) > 0.25 ? height : h));
  }, []);

  const scrollToIndex = useCallback(
    (index: number, align: 'start' | 'center' | 'end' = 'start') => {
      const g = geometryRef.current;
      const top = index * rowHeight;
      const y =
        align === 'start'
          ? top
          : align === 'end'
            ? top + rowHeight - g.viewportHeight
            : top - (g.viewportHeight - rowHeight) / 2;
      lastKind.current = 'step'; // programmatic: load at once
      applyScroll(scrollToListPosition(g, y));
    },
    [applyScroll, rowHeight],
  );

  const range = visibleRows(geometry, scroll, rowHeight, rowCount ?? 0, overscan);

  // Load the rendered range. After a jump, wait until scrolling settles so the blocks a fast drag
  // passes over are never requested; aborting stale loads happens at once either way.
  const loadStart = range.rendered.start;
  const loadEnd = rowCount == null ? blockSize : range.rendered.end;
  useEffect(() => {
    const target = { start: loadStart, end: loadEnd };
    if (lastKind.current === 'jump') {
      const timer = setTimeout(() => ensureRange(target), settleDelay);
      return () => clearTimeout(timer);
    }
    ensureRange(target);
    return undefined;
  }, [loadStart, loadEnd, ensureRange, settleDelay, sortValue]);

  // ---- sort changes reset the source --------------------------------------------------------
  const onSortChange = useCallback(
    (next: SortDescriptor) => {
      generation.current++;
      for (const block of blocks.current.values()) block.controller?.abort();
      blocks.current.clear();
      lastKind.current = 'step';
      setSortValue(next);
      applyScroll(scrollToListPosition(geometryRef.current, 0));
    },
    [applyScroll],
  );

  // ---- selection ---------------------------------------------------------------------------
  const selectionOptions = typeof options.selection === 'object' ? options.selection : {};
  const selectAllMode = selectionOptions.selectAll ?? 'loaded';
  const [selected, setSelected] = useState<{ all: boolean; ids: ReadonlySet<string> }>({
    all: false,
    ids: new Set(),
  });
  const selection = useMemo(() => {
    const total = rowCount ?? 0;
    const count = selected.all ? total - selected.ids.size : selected.ids.size;
    const value: SelectionValue = selected.all
      ? { all: true, except: [...selected.ids] }
      : [...selected.ids];
    return {
      value,
      count,
      allSelected: count > 0 && count === total,
      isSelected: (id: string) => (selected.all ? !selected.ids.has(id) : selected.ids.has(id)),
      toggle: (id: string) =>
        setSelected((s) => {
          const ids = new Set(s.ids);
          if (ids.has(id)) ids.delete(id);
          else ids.add(id);
          return { all: s.all, ids };
        }),
      selectAll: () => {
        if (selectAllMode === 'all') {
          setSelected({ all: true, ids: new Set() });
          return;
        }
        const ids = new Set<string>();
        for (const block of blocks.current.values())
          for (const row of block.rows ?? []) ids.add(getRowId(row));
        setSelected({ all: false, ids });
      },
      clear: () => setSelected({ all: false, ids: new Set() }),
    };
  }, [selected, rowCount, selectAllMode, getRowId]);

  return {
    columns,
    /** -1 until the first response says how many rows there are. */
    rowCount: rowCount ?? -1,
    getRow,
    rendered: range.rendered,
    visible: range.visible,
    sort: options.sort ? { value: sortValue, onValueChange: onSortChange } : undefined,
    selection: options.selection ? selection : undefined,
    virtualize: {
      rowHeight,
      geometry: geometry as ScrollGeometry,
      scroll,
      scrollToIndex,
      scrollerRef,
      headerRef,
      measureRow,
    },
    /** For the demo and tests: what the source has done. */
    debug: {
      requests: requests.current,
      cachedBlocks: () =>
        [...blocks.current.entries()].map(([b, block]) => ({ block: b, status: block.status })),
    },
  };
}
