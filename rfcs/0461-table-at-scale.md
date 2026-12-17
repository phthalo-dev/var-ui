# RFC 0461: Table at scale

- **Issue:** #461, part of epic #457
- **Status:** Draft, for discussion
- **Packages:** `@var-ui/react` (hooks, `Table` parts), `@var-ui/core` (table recipe), docs
- **Scope:** API and developer experience. Implementation details appear only where they constrain the API.

## Summary

`Table` stays a plain, semantic `<table>`, and its state stays in hooks. This RFC adds:

1. **A `features` prop.** Each `useTable*` hook result can be passed to `<Table features={[…]}>`, and the table parts wire it up themselves: ARIA, focus, sticky offsets, spacer rows, the checkbox column. Today the caller does that by hand for every hook. You can still spread a hook's prop getters yourself.
2. **The capabilities** from the issue, each one a hook or a part:

   | Capability                       | API                                                     |
   | -------------------------------- | ------------------------------------------------------- |
   | Row (then column) virtualization | `useTableVirtualizer`                                   |
   | 1,000,000 lazily loaded rows     | `useTableDataSource`                                    |
   | Pinned columns, RTL-aware        | `pinned` on a column, `useColumnPinning`                |
   | Row expansion and tree data      | `useTableRowExpansion`, `useTableTree`                  |
   | Row grouping                     | `useTableGrouping` (built on the tree)                  |
   | Spreadsheet-style cell selection | `useTableCellSelection` with `onCopy`                   |
   | Selection toolbar                | `<TableSelectionToolbar>`                               |
   | Custom column headers            | `renderHeader`, `<Table.ColumnMenu>`                    |
   | Load more, infinite, pagination  | `useTableLoadMore`, `useTablePagination` with no `data` |

3. **Two small, compatible changes to existing hooks.** `data` becomes optional so state can drive a server query. `useTableSelection` gains an "all rows, except these" value, so "select all 1,000,000" works without a million ids.

Most of this document is the developer experience: what you write for each use case in the issue. The API reference, accessibility model, phasing and open questions follow.

## Motivation

`Table` plus `useTableSort`, `useTableSelection`, `useTableFilter`, `useTablePagination` and `useColumnResize` works well for a page of data. Admin and dashboard apps outgrow it fast: thousands of rows, wide tables, nested rows, bulk actions.

The hooks-first design is right: state you own, no hidden grid engine, works with any data layer. But the wiring is already verbose. Here is sort and selection from `examples/vite-app/src/App.tsx` today:

```tsx
const { sortedData, sortDescriptor, onSortChange } = useTableSort({ data: servers });
const { pageData, page, totalPages, setPage } = useTablePagination({ data: sortedData, pageSize: 4 });
const selection = useTableSelection({ data: pageData, getRowId: (row) => row.id, multiple: true });

const columnSort = (column: string) => ({
  allowsSorting: true as const,
  sortDirection: sortDescriptor?.column === column ? sortDescriptor.direction : ('none' as const),
  onSort: () =>
    onSortChange({
      column,
      direction:
        sortDescriptor?.column === column && sortDescriptor.direction === 'ascending'
          ? 'descending'
          : 'ascending',
    }),
});
const allOnPageSelected = pageData.length > 0 && pageData.every((row) => selection.isSelected(row.id));

<Table.Column width="2.5rem">
  <Checkbox
    aria-label="Select all rows on this page"
    checked={allOnPageSelected}
    onCheckedChange={() => (allOnPageSelected ? selection.clear() : selection.selectAll())}
  />
</Table.Column>
<Table.Column rowHeader {...columnSort('name')}>Name</Table.Column>
// …and a Checkbox cell, `selected` and an aria-label on every row
```

Virtualization, pinning, tree rows and grid keyboard handling would each add more of this, and it is the kind of code that is easy to get subtly wrong: a missing `aria-rowindex`, a pinned offset that ignores RTL, focus lost when a row scrolls away. The design has to keep state in hooks while moving that wiring into the parts.

## Design principles

1. **A real `<table>` by default.** A table becomes `role="grid"` or `role="treegrid"` only when a feature needs grid keyboard handling (cell selection) or you opt in with `interactive="grid"`. Tree rows, groups and detail rows work in a plain table through disclosure buttons. A static report never pays for a grid's interaction model.
2. **State in hooks, wiring in parts.** A hook owns its state (controlled or uncontrolled, the same `value` / `defaultValue` / `onValueChange` naming as today) and returns a feature. The parts apply it. Prop getters stay public as the escape hatch.
3. **Data-agnostic.** Every hook works on local arrays and on server data. Server mode means passing a count instead of an array.
4. **Identity by id, position by index.** Selection, expansion and focus are keyed by row id, so they survive sorting, filtering and virtualization. Only the virtualizer and the data source deal in indexes.
5. **Logical CSS only.** Pinning, indentation and the selection toolbar use `inset-inline-*` and `padding-inline-*`, so RTL needs no code.
6. **Each feature has a docs demo and a browser test** (keyboard, focus, screen-reader state, geometry), as the issue requires.

## Core concept: features

A feature is the object a `useTable*` hook returns. It holds the hook's state and methods, as today, and a private contract that the table parts read from context:

```ts
// Internal shape. Not exported; listed here to explain the API.
type TableFeature = {
  /** Props for the root, the <table>, a row, a header cell or a cell. */
  rootProps?(): HTMLAttributes;
  tableProps?(): TableHTMLAttributes;
  rowProps?(row: { index: number; id: string }): HTMLAttributes;
  columnProps?(column: string): ThHTMLAttributes;
  cellProps?(cell: { index: number; id: string; column: string }): TdHTMLAttributes;
  /** Rows to render in place of `data` (virtualizer, tree, grouping). */
  rows?: …;
  /** Needs grid keyboard handling (role="grid" / "treegrid", roving focus). */
  grid?: boolean | 'tree';
};
```

`Table` merges the features in array order with `mergeProps`. Order matters only when two features change the rows, and then it follows the pipeline: **data → filter → sort → tree / grouping → pagination or virtualization**.

In data mode (`columns` + `data`) you need nothing else. In compound mode, a part needs to know where it is, so `Table.Row` takes `index` and `id`, and `Table.Cell` and `Table.Column` take `column`:

```tsx
<Table.Row index={index} id={row.id}>
  <Table.Cell column="name">{row.name}</Table.Cell>
</Table.Row>
```

Both are optional. Without them a part renders exactly as it does today.

Existing hooks become features too, without a breaking change: `useTableSort`'s result gains the contract, so `<Table features={[sort]}>` sets `aria-sort` and the sort button on every `Table.Column` with a `column` and `allowsSorting`. The `columnSort` helper above goes away.

## Developer experience by use case

Every example uses the same data and imports:

```tsx
import {
  Badge,
  Button,
  Menu,
  Skeleton,
  Table,
  TableSelectionToolbar,
  formatTSV,
  useColumnPinning,
  useColumnResize,
  useTableCellSelection,
  useTableDataSource,
  useTableFilter,
  useTableGrouping,
  useTableLoadMore,
  useTableSelection,
  useTableSort,
  useTableTree,
  useTableVirtualizer,
} from '@var-ui/react';

type User = {
  id: string;
  name: string;
  email: string;
  team: string;
  role: string;
  lastSeen: string;
};
```

### 1. Ten thousand users: virtualized, sortable, selectable, with bulk actions

The use case behind most admin screens. All rows are in memory.

```tsx
const columns: TableColumnDef<User>[] = [
  { key: 'name', header: 'Name', rowHeader: true, allowsSorting: true, width: '14rem' },
  { key: 'email', header: 'Email', allowsSorting: true, width: '18rem' },
  { key: 'team', header: 'Team', allowsSorting: true, width: '10rem' },
  { key: 'lastSeen', header: 'Last seen', allowsSorting: true, align: 'end', width: '9rem' },
];

function Users({ users }: { users: User[] }) {
  const filter = useTableFilter({ data: users, searchKeys: ['name', 'email'] });
  const sort = useTableSort({ data: filter.filteredData });
  const selection = useTableSelection({
    data: sort.sortedData,
    getRowId: (u) => u.id,
    multiple: true,
    checkboxColumn: true, // data mode adds the checkbox column and select-all header
  });
  const virtual = useTableVirtualizer({ count: sort.sortedData.length, estimateRowHeight: 40 });

  return (
    <Stack gap="sm">
      <SearchInput label="Search users" value={filter.query} onValueChange={filter.onQueryChange} />

      <TableSelectionToolbar selection={selection} totalCount={sort.sortedData.length}>
        <Button onClick={() => archive(selection.value)}>Archive</Button>
        <Button tone="critical" onClick={() => remove(selection.value)}>
          Delete
        </Button>
      </TableSelectionToolbar>

      <Table
        aria-label="Users"
        columns={columns}
        data={sort.sortedData}
        getRowId={(u) => u.id}
        features={[sort, selection, virtual]}
        layout="fixed"
        stickyHeader
        style={{ blockSize: '36rem' }} // the root is the scroller
      />
    </Stack>
  );
}
```

What you get without writing it:

- The `<table>` gets `aria-rowcount={10001}` (rows plus the header row). Each rendered `<tr>` gets its `aria-rowindex`, so a screen reader says "row 4,012 of 10,001".
- Only the visible rows plus `overscan` are in the DOM, between two spacer rows. `stickyHeader` keeps working because the header is still the table's own `<thead>`.
- The row that has focus stays mounted while it is scrolled out of view, so focus is never dropped to `<body>`.
- Selection is keyed by id, so it survives sort, filter and scroll.
- `TableSelectionToolbar` appears when `selection.value` is not empty. It shows "3 selected", "Select all 10,000" and "Clear", and announces count changes politely.

The same table in compound mode, for custom cells:

```tsx
<Table
  aria-label="Users"
  features={[sort, selection, virtual]}
  layout="fixed"
  stickyHeader
  style={{ blockSize: '36rem' }}
>
  <Table.Header>
    <Table.Row>
      <Table.SelectAllColumn />
      <Table.Column column="name" rowHeader allowsSorting>
        Name
      </Table.Column>
      <Table.Column column="team" allowsSorting>
        Team
      </Table.Column>
    </Table.Row>
  </Table.Header>
  <Table.Body>
    {virtual.items.map(({ index }) => {
      const user = sort.sortedData[index];
      return (
        <Table.Row key={user.id} index={index} id={user.id}>
          <Table.SelectCell />
          <Table.Cell column="name" rowHeader>
            <HStack gap="xs">
              <Avatar name={user.name} size="sm" />
              {user.name}
            </HStack>
          </Table.Cell>
          <Table.Cell column="team">
            <Badge>{user.team}</Badge>
          </Table.Cell>
        </Table.Row>
      );
    })}
  </Table.Body>
</Table>
```

`Table.Body` inserts the spacer rows. `Table.Row` reads `index` for `aria-rowindex` and for measuring, and `id` for `selected` and the checkbox's accessible name (from the row header cell: "Select Ada Lovelace").

### 2. One million audit-log rows, loaded on demand

The row count is known up front. Rows are fetched in blocks as the user scrolls, sorted on the server.

```tsx
function AuditLog() {
  const sort = useTableSort({ defaultSort: { column: 'time', direction: 'descending' } }); // no data: server mode

  const source = useTableDataSource<AuditEvent>({
    key: [sort.sortDescriptor], // a new key clears the cache and starts again at the top
    blockSize: 100,
    load: async ({ start, end, signal }) => {
      const res = await api.audit(
        { offset: start, limit: end - start, sort: sort.sortDescriptor },
        { signal },
      );
      return { rows: res.items, rowCount: res.total }; // rowCount can come from the first block
    },
    getRowId: (e) => e.id,
  });

  const virtual = useTableVirtualizer({
    count: source.rowCount, // 1_000_000
    estimateRowHeight: 36,
    onRangeChange: source.ensureRange, // fetch the visible blocks, abort ones scrolled past
  });

  return (
    <Table
      aria-label="Audit log"
      columns={auditColumns}
      data={source} // a data source in place of an array
      renderLoadingCell={() => <Skeleton inline />}
      features={[sort, virtual]}
      layout="fixed"
      stickyHeader
      style={{ blockSize: '100%' }}
    />
  );
}
```

- `source.getRow(index)` returns the row or `undefined`. Data mode renders `renderLoadingCell` for a row that is not loaded yet and sets `aria-busy` on it. Rows are keyed by index until they load.
- The source keeps a bounded block cache (LRU, `maxBlocks`, default 50), so memory stays flat however far you scroll.
- **One million rows is taller than browsers can scroll.** At 36 px a row, the list is 36,000,000 px high, and browsers cap an element's height at tens of millions of pixels (roughly 17.9 million in Firefox and 33.5 million in Chromium, to be confirmed in the spike). Above a threshold the virtualizer scales the scroll height down and maps the scroll position to a row index. Astryx's lab avoids the limit with custom, labelled scrollbars instead. Either way it is invisible in the API, and it is the main implementation risk (see [Risks](#risks-and-open-questions)).
- "Select all 1,000,000" uses the new selection value, `{ all: true, except: [...] }`, so the bulk-action handler receives a query, not a list of ids (see [Selection at scale](#selection-at-scale)).

### 3. A wide table with pinned columns, in either direction

Selection and name stay at the start edge, actions at the end, and the middle scrolls horizontally.

```tsx
const columns: TableColumnDef<User>[] = [
  { key: 'name', header: 'Name', rowHeader: true, pinned: 'start', width: '14rem' },
  { key: 'email', header: 'Email', width: '18rem' },
  // …twelve more columns…
  {
    id: 'actions',
    header: <VisuallyHidden>Actions</VisuallyHidden>,
    pinned: 'end',
    width: '4rem',
    cell: (u) => <RowActionsMenu user={u} />,
  },
];

const resize = useColumnResize({ columns: columns.map(columnId) });

<Table
  aria-label="Users"
  columns={columns}
  data={users}
  features={[selection, resize]} // the checkbox column pins itself when the first column is pinned
  layout="fixed"
  minWidth="max-content"
/>;
```

- Pinned cells use `position: sticky` with `inset-inline-start` or `inset-inline-end` and an offset equal to the widths of the pinned columns before them. In RTL, "start" is on the right with no code.
- Offsets come from `columnWidths` / `useColumnResize` when present, and are measured from the header cells otherwise. Resizing a pinned column moves the ones after it.
- The edge of the last start-pinned column and of the first end-pinned column draws a separator only while content is scrolled under it (`data-pinned-edge`, `data-scrolled`).
- Pinned cells get an opaque background that follows the row's striped, hover and selected states.

In compound mode, or to let users pin from a menu, use the hook:

```tsx
const pinning = useColumnPinning({
  columns: ['select', 'name', 'email', /* … */ 'actions'],
  defaultValue: { start: ['select', 'name'], end: ['actions'] },
  widths: resize.columnWidths,
});

<Table features={[pinning, resize]}>
  {/* Table.Column and Table.Cell with column="…" are pinned automatically */}
</Table>;

pinning.pin('email', 'start'); // e.g. from a column menu
```

### 4. Tree data: a file browser with lazy folders

Rows with children: expand and collapse, with `aria-level`, `aria-expanded`, `aria-setsize` and `aria-posinset`.

```tsx
const tree = useTableTree<FileEntry>({
  data: rootEntries,
  getRowId: (f) => f.path,
  getChildren: (f) => f.children, // sync children
  loadChildren: (f) => api.listDir(f.path), // or async, fetched on first expand
  hasChildren: (f) => f.kind === 'folder',
  treeColumn: 'name', // where the chevron and indentation go
  defaultExpanded: ['/src'],
});

<Table
  aria-label="Files"
  columns={fileColumns}
  data={tree.rows} // the visible rows, flattened in display order
  getRowId={(f) => f.path}
  features={[tree]}
/>;
```

- By default the table stays a `<table>`. Each parent row's chevron is a disclosure button with `aria-expanded` and `aria-controls` (the ids of its child rows), and its accessible name comes from the row header ("Expand src"). Indentation uses `padding-inline-start`, and depth is in the row header's name for screen readers ("src, level 2"). Astryx makes the same choice: on a row, `aria-level` and `aria-expanded` only mean something in a treegrid, and a treegrid promises keyboard navigation.
- With `interactive="grid"`, the table becomes `role="treegrid"` with roving focus and the APG keys: ↑/↓ move between rows, → expands or moves to the first child, ← collapses or moves to the parent, Home/End. Rows then carry `aria-level`, `aria-expanded`, `aria-setsize` and `aria-posinset`.
- A loading folder shows a spinner row with `aria-busy`. A failed load shows a retry row.
- `tree.expanded`, `tree.toggle(id)`, `tree.expandAll()` and `tree.collapseAll()` are the state, controlled or uncontrolled like `useTableSelection`.
- It composes with the virtualizer: pass `tree.rows.length` as the virtualizer's `count`.

**Row expansion is a different thing.** A row that reveals a detail panel, such as an order's line items, is not tree data. `useTableRowExpansion` keeps a plain `<table>`: it adds a disclosure button with `aria-expanded` and `aria-controls`, and renders the detail as the next row with one cell spanning every column.

```tsx
const expansion = useTableRowExpansion({ getRowId: (o) => o.id });

<Table
  columns={orderColumns}
  data={orders}
  features={[expansion]}
  renderExpandedRow={(order) => <OrderLines order={order} />}
/>;
```

### 5. Grouping: orders by region, with subtotals

Grouping is tree data whose parents are made up: one group row per distinct value.

```tsx
const groups = useTableGrouping({
  data: orders,
  getRowId: (o) => o.id,
  groupBy: ['region', 'status'], // nested groups
  aggregate: { total: sum, items: count }, // shown in the group row, in those columns
  defaultExpanded: true,
});

<Table
  aria-label="Orders"
  columns={orderColumns}
  data={groups.rows} // group rows and order rows, flattened
  features={[groups, virtual]}
  renderGroupLabel={(group) => (
    <>
      {group.value} <Badge>{group.count}</Badge>
    </>
  )}
/>;
```

- A group row's label is a row header that spans up to the first aggregated column, with a disclosure button to collapse the group. A screen reader says "EMEA, 412 orders, total 1.2M, collapse, button, expanded". With `interactive="grid"` it is a treegrid row, as in use case 4.
- `isTableGroup(row)` tells group rows from data rows in compound mode.
- Sort applies inside groups. Sorting by the grouped column orders the groups.

### 6. Spreadsheet-style selection and copy

Select a cell range, whole rows or whole columns, press ⌘C / Ctrl+C, and your handler gets the data. You decide the format and write it to the clipboard.

```tsx
const cells = useTableCellSelection({
  rowCount: rows.length,
  columns: ['name', 'email', 'team', 'lastSeen'],
  onCopy: (copy) => {
    // copy.kind: 'cells' | 'rows' | 'columns'
    // copy.rows: number[] (row indexes), copy.columns: string[] (column keys), in display order
    const matrix = copy.rows.map((i) => copy.columns.map((key) => String(rows[i][key] ?? '')));
    copy.setData('text/plain', formatTSV(matrix));
    copy.setData('text/html', toHtmlTable(matrix)); // optional, for rich paste into Sheets or Docs
  },
});

<Table aria-label="Users" columns={columns} data={rows} features={[cells, virtual]} />;
```

- The table becomes `role="grid"` with `aria-multiselectable`. Selected cells get `aria-selected`.
- Pointer: click a cell; Shift+click or drag to extend. Keyboard: arrows move, Shift+arrows extend, Shift+Space selects the row, Ctrl+Space selects the column, Ctrl/⌘+A selects all, Escape clears.
- `onCopy` runs inside the browser's `copy` event, so it also fires from the Edit menu and context menu. `copy.setData` writes to that event's `clipboardData`, which needs no clipboard permission. It has to be called before `onCopy` returns.
- For a lazy source where some rows are not loaded, return a promise. The hook then calls `navigator.clipboard.write` when it resolves, which can prompt for permission:

  ```tsx
  onCopy: async (copy) => {
    const data = await source.loadRows(copy.rows);
    return { 'text/plain': formatTSV(toMatrix(data, copy.columns)) };
  },
  ```

- What gets copied follows MUI X's order: the selected cells if there are any, otherwise the selected rows (from `useTableSelection`), otherwise the focused cell. `copy.kind` says which.
- Cell selection is separate from row selection. A table can have row checkboxes and cell ranges at the same time; Shift+Space selects a range of cells, not the row's checkbox.

### 7. The selection toolbar

`TableSelectionToolbar` is a part, not a mode. It takes the selection hook and shows nothing while nothing is selected.

```tsx
<TableSelectionToolbar
  selection={selection}
  totalCount={source.rowCount} // enables "Select all 1,000,000"
  label="User actions"
  placement="top" // or "floating": sticky to the bottom of the scroller
>
  <Button onClick={() => archive(selection.value)}>Archive</Button>
  <Menu trigger={<Button>More</Button>}>
    <Menu.Item onAction={() => exportUsers(selection.value)}>Export CSV</Menu.Item>
  </Menu>
</TableSelectionToolbar>
```

- Like Astryx's `TableSelectionToolbar`, it is a sibling of the table that takes the selection state, so it can sit above the table or float. It renders a `Toolbar` (`role="toolbar"`, labelled) with the count ("3 selected"), select-all and clear controls, and your actions.
- The count is announced through a polite live region, debounced while a range is being extended.
- When clear removes the toolbar, focus goes back to the select-all checkbox, never to `<body>`.
- With `placement="top"` it takes the place of the area above the table, so the layout does not jump. Whatever it covers is made `inert` by the toolbar, not by you. Carbon leaves the `tabIndex` and `aria-hidden` swapping to the consumer, which is easy to get wrong.

### 8. Custom column headers

Header content is already any `ReactNode`. Two additions cover the common cases.

```tsx
const columns: TableColumnDef<User>[] = [
  {
    key: 'team',
    header: 'Team',
    allowsSorting: true,
    // Replace the header content; the sort button, pinning and resize handle stay.
    renderHeader: ({ header, sortDirection }) => (
      <HStack gap="2xs">
        {header}
        <InfoTip>Teams sync from the directory nightly.</InfoTip>
      </HStack>
    ),
    // A column menu: sort, pin and hide come built in; add your own items.
    menu: (column) => (
      <>
        <Table.ColumnMenu.Sort />
        <Table.ColumnMenu.Pin />
        <Table.ColumnMenu.Hide />
        <Menu.Separator />
        <Menu.Item onAction={() => openTeamFilter()}>Filter by team…</Menu.Item>
      </>
    ),
  },
];
```

In compound mode, `<Table.ColumnMenu>` goes inside a `Table.Column`. In grid mode, a header with more than one control follows the APG rule for widgets in cells: Enter or F2 moves focus into the cell, Escape moves it back.

### 9. Load more, infinite scroll, or pages

For data without a known total (feeds, cursor APIs), one hook covers both "Load more" and infinite scroll.

```tsx
const feed = useInfiniteQuery(/* your data layer */);
const more = useTableLoadMore({
  hasMore: feed.hasNextPage,
  isLoading: feed.isFetchingNextPage,
  onLoadMore: feed.fetchNextPage,
  mode: 'auto', // 'button' (default): a "Load more" row; 'auto': also loads as it nears the end
});

<Table aria-label="Activity" columns={columns} data={feed.rows} features={[more, virtual]} />;
```

- While `hasMore` is true the table's `aria-rowcount` is `-1` (unknown), as the ARIA spec allows.
- Both modes render a last row with a real "Load more" button, so keyboard and screen-reader users can always get more rows. `auto` adds an observer (with the virtualizer, `onRangeChange`) that loads before the end comes into view.
- When rows arrive, "50 more rows loaded" is announced, and focus stays where it was.
- `isLoading` shows skeleton rows. An error from `onLoadMore` turns the row into a retry button.

Pages are what we have today, plus a server mode: `useTablePagination({ rowCount: 12_340, pageSize: 50 })` takes a count instead of `data`, and its result plugs into the existing `Pagination` component. Switching a screen between the three is a matter of swapping one hook.

## API reference (proposed)

The signatures cover what the examples need. Names follow existing conventions: `value` / `defaultValue` / `onValueChange` for state, `getRowId` for identity.

### `Table` and part additions

| Prop                                           | On                           | Notes                                                                                 |
| ---------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------- |
| `features`                                     | `Table`                      | `TableFeature[]`, merged in order.                                                    |
| `data`                                         | `Table`                      | Also accepts a `TableDataSource<T>`.                                                  |
| `renderLoadingCell`                            | `Table`                      | Cell content for a row that has not loaded.                                           |
| `renderExpandedRow`, `renderGroupLabel`        | `Table`                      | Used with row expansion and grouping.                                                 |
| `interactive`                                  | `Table`                      | `'grid'` opts in to `role="grid"` with no feature that needs it.                      |
| `index`, `id`                                  | `Table.Row`                  | Position and identity, for features.                                                  |
| `column`                                       | `Table.Column`, `Table.Cell` | Column key, for features.                                                             |
| `id`, `pinned`, `cell`, `renderHeader`, `menu` | `TableColumnDef`             | `id` for display-only columns that are not a key of `T`.                              |
| New parts                                      |                              | `Table.SelectAllColumn`, `Table.SelectCell`, `Table.ColumnMenu`, `Table.LoadMoreRow`. |

### New hooks

```ts
useTableVirtualizer(options: {
  count: number;
  estimateRowHeight: number | ((index: number) => number);
  overscan?: number;                                   // @default 8
  scrollElement?: 'root' | 'window' | RefObject<HTMLElement>; // @default 'root'
  onRangeChange?: (range: { start: number; end: number }) => void;
  columns?: { count: number; getWidth: (index: number) => number }; // phase 2: column virtualization
}): TableFeature & {
  items: { index: number; start: number; size: number }[];
  scrollToIndex(index: number, options?: { align?: 'start' | 'center' | 'end' | 'auto' }): void;
};

useTableDataSource<T>(options: {
  load(range: { start: number; end: number; signal: AbortSignal }): Promise<{ rows: T[]; rowCount?: number }>;
  getRowId(row: T): string;
  rowCount?: number;
  blockSize?: number;      // @default 100
  maxBlocks?: number;      // @default 50
  key?: unknown[];         // a change clears the cache
}): TableDataSource<T> & {
  rowCount: number;
  getRow(index: number): T | undefined;
  ensureRange(range: { start: number; end: number }): void;
  loadRows(indexes: number[]): Promise<T[]>;
  refresh(): void;
};

useColumnPinning(options: {
  columns: string[];
  value?: { start: string[]; end: string[] };
  defaultValue?: { start: string[]; end: string[] };
  onValueChange?(value: { start: string[]; end: string[] }): void;
  widths?: Record<string, number>;
}): TableFeature & { pin(column: string, side: 'start' | 'end' | false): void };

useTableTree<T>(options: {
  data: T[];
  getRowId(row: T): string;
  getChildren?(row: T): T[] | undefined;
  loadChildren?(row: T): Promise<T[]>;
  hasChildren?(row: T): boolean;
  treeColumn: string;
  value?: string[]; defaultExpanded?: string[] | true; onValueChange?(expanded: string[]): void;
}): TableFeature & { rows: T[]; expanded: string[]; toggle(id: string): void; expandAll(): void; collapseAll(): void };

useTableRowExpansion<T>(options: {
  getRowId(row: T): string;
  multiple?: boolean;      // @default true
  value?: string[]; defaultValue?: string[]; onValueChange?(value: string[]): void;
}): TableFeature & { isExpanded(id: string): boolean; toggle(id: string): void };

useTableGrouping<T>(options: {
  data: T[];
  getRowId(row: T): string;
  groupBy: (keyof T & string)[];
  aggregate?: Partial<Record<keyof T & string, (rows: T[]) => ReactNode>>;
  value?: string[]; defaultExpanded?: string[] | true; onValueChange?(expanded: string[]): void;
}): TableFeature & { rows: (T | TableGroup<T>)[] };

useTableCellSelection(options: {
  rowCount: number;
  columns: string[];
  value?: CellRange[]; defaultValue?: CellRange[]; onValueChange?(value: CellRange[]): void;
  onCopy?(copy: TableCopyEvent): void | Promise<Record<string, string> | void>;
}): TableFeature & { value: CellRange[]; clear(): void };

type TableCopyEvent = {
  kind: 'cells' | 'rows' | 'columns';
  rows: number[];
  columns: string[];
  ranges: CellRange[];
  setData(type: string, data: string): void;
  nativeEvent: ClipboardEvent;
};

useTableLoadMore(options: {
  hasMore: boolean;
  isLoading: boolean;
  onLoadMore(): void | Promise<void>;
  mode?: 'button' | 'auto'; // @default 'button'
}): TableFeature;

formatTSV(matrix: string[][]): string; // escapes tabs, newlines and quotes the way spreadsheets expect
```

### Changes to existing hooks (compatible)

- `useTableSort`, `useTableFilter`, `useTablePagination`: `data` becomes optional. Without it the hook only holds state (server mode). `useTablePagination` takes `rowCount` instead.
- `useTableSort`, `useTableSelection`, `useColumnResize`: the results become features.
- `useTableSelection` gains `checkboxColumn` (data mode) and the select-all value below.

### Selection at scale

Today `value` is `string[]`. Selecting all of a million rows cannot be a list of ids, so `useTableSelection` gains an opt-in:

```ts
const selection = useTableSelection({ getRowId, multiple: true, selectAll: 'all' }); // default 'loaded'

selection.value; // string[] | { all: true; except: string[] }
selection.count(totalCount); // number, for the toolbar
selection.isSelected(id);
```

With `selectAll: 'loaded'` (the default) nothing changes. Code that opts in to `'all'` has to handle the object form, typically by sending it to the server with the current filter.

## Accessibility model

| Situation                                       | Role             | Row and cell ARIA                                                                                                                                           |
| ----------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static, sorted, row selection                   | `table` (native) | `aria-sort` on headers; the checkbox carries selection (as today)                                                                                           |
| Virtualized or lazy                             | `table`          | `aria-rowcount` on the table, `aria-rowindex` on each row; `aria-colcount` / `aria-colindex` with column virtualization; `aria-busy` on rows not yet loaded |
| Row expansion, tree data, grouping              | `table`          | Disclosure button with `aria-expanded` and `aria-controls`; depth in the row header's name                                                                  |
| Tree data or grouping with `interactive="grid"` | `treegrid`       | `aria-level`, `aria-expanded` (parents only), `aria-setsize`, `aria-posinset` on rows                                                                       |
| Unknown row count (load more)                   | `table`          | `aria-rowcount="-1"`, `aria-rowindex` on rows                                                                                                               |
| Cell selection, `interactive="grid"`            | `grid`           | `aria-multiselectable`, `aria-selected` on cells, one roving `tabindex="0"`                                                                                 |

Rules that apply throughout:

- **Focus survives virtualization.** The focused row (and cell) is always rendered, even out of view. Keyboard moves that leave the rendered range call `scrollToIndex` first.
- **No interactive role without keyboard support.** The parts switch to `grid` or `treegrid` only together with roving focus and the APG key map. The APG notes that End and Ctrl+End in a windowed grid may stop at the last row in the DOM; ours call `scrollToIndex` and go to the real last row.
- **Announcements are polite and debounced:** selection counts, "loaded N more rows", group and tree expansion only where the native state change is not announced.
- **Known trade-off:** the browser's find-in-page and printing only see rendered rows. The docs will say so and advise virtualizing only above a few hundred rows.

Keyboard in grid and treegrid mode follows the APG grid and treegrid patterns: arrows, Home/End, Ctrl+Home/End, Page Up/Down, Enter/F2 into a cell's widgets and Escape out, plus the selection keys in use case 6.

## Prior art

Astryx was read from its source on GitHub (`meta/astryx`), because its docs site is rendered with JavaScript. The others are from their published docs and component source.

### Astryx (Meta)

The closest match to VarUI: a semantic `<table>`, consumer-owned state, one hook per feature. `Table` takes `plugins={{ selection, tree, sticky }}`, and virtualization is a separate `virtualization` prop. Where a feature has state there is a pair of hooks: `useTableXState` derives the data and `useTableX` renders. Twenty-one hooks are exported, including `useTableRowsVirtualization`, `useTableColumnsVirtualization`, `useTableStickyColumns`, `useTableTreeData` / `useTableTreeState`, `useTableGroupedRows`, `useTableRowExpansion`, `useTableInfiniteScroll` and `useTableSelection` / `useTableSelectionState`, plus a `TableSelectionToolbar` component.

```tsx
// Astryx: tree data
const { visibleData, treeConfig } = useTableTreeState<FileNode>({ data: fileTree, idKey: 'id', defaultExpandedIds: ['src'] });
const tree = useTableTreeData({ ...treeConfig, hasExpandAllControl: true });
<Table data={visibleData} columns={columns} idKey="id" plugins={{ tree }} />

// Astryx: selection toolbar
const { selectionConfig, selectionState } = useTableSelectionState<User>({ data: users, idKey: 'id', selectedKeys, setSelectedKeys });
const selection = useTableSelection<User>(selectionConfig);
<TableSelectionToolbar selection={selectionState} startContent={<Button label="Export" />} />
<Table data={users} columns={columns} idKey="id" plugins={{ selection }} />
```

What we take from it:

- A feature object passed to the table (our `features`) instead of prop getters.
- The tree as a disclosure pattern in a plain table, not a treegrid without keyboard support.
- Sticky columns with logical `inset-inline-*` offsets, and pinned columns always rendered under column virtualization.
- `aria-rowcount` on the table, `-1` while more rows may load.
- The selection toolbar as a sibling that takes the selection state and announces the count.

What we do differently:

- One hook per feature, not a State + render pair, and no plugin map keyed by name. The pairs are the main source of ceremony in Astryx's examples.
- Variable row heights. Astryx's row virtualization needs a fixed row height outside its lab package.
- Cell selection and copy, which Astryx does not have.
- A known-count data source in the core package. Astryx's index-based billion-row virtualizer is still in its lab.

### Others

| System                                      | Model                                                          | Relevant to this RFC                                                                                                                                                                                                                                                                          |
| ------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **TanStack Table v8 + Virtual**             | Headless; you write all markup                                 | Pinning state is `{ left, right }` with physical offsets (`column.getStart('left')`), so RTL is on you. The virtual table example uses `display: grid` and absolutely positioned rows, which gives up native table layout and adds no `aria-rowindex`.                                        |
| **React Aria Components**                   | Collection components                                          | Best keyboard and selection model; trees through nested `Collection` and `treeColumn`; `TableLoadMoreItem` for append-only loading; `Virtualizer` + `TableLayout`. Always `role="grid"`. No pinned columns, range loading or clipboard.                                                       |
| **MUI X DataGrid**                          | Config object, `role="grid"`                                   | Pinned columns, tree data, grouping (paid tiers). Copy picks selected cells, then selected rows, then the focused cell, with `onClipboardCopy`. A `dataSource.getRows({ start, end })` with a known `rowCount` gives skeleton rows fetched by range; an unknown count gives infinite loading. |
| **AG Grid**                                 | Imperative grid API                                            | The reference for block caches: `cacheBlockSize` (100) and `maxBlocksInCache`. Range copy with `processCellForClipboard`.                                                                                                                                                                     |
| **Shopify Polaris IndexTable**              | Config arrays for bulk actions                                 | `selectedItemsCount: 'All'` models "everything on the server", the idea behind our `{ all: true, except }`.                                                                                                                                                                                   |
| **Carbon DataTable**                        | Render prop with prop getters                                  | Batch actions toolbar replaces the table toolbar, but the consumer manages `tabIndex` and `aria-hidden` by hand.                                                                                                                                                                              |
| **Primer DataTable**                        | Config, semantic `<table>`                                     | Same starting point as our `Table`; no selection, expansion, pinning or virtualization yet.                                                                                                                                                                                                   |
| **Mantine React Table, Fluent UI DataGrid** | Config (TanStack inside) / render functions with `role="grid"` | Feature flags (`enableColumnPinning`, `enableRowVirtualization`); Fluent's virtualization lives in a separate contrib package.                                                                                                                                                                |

### What the survey says

- **API style.** Config objects are the fastest start and the hardest to escape. Pure prop getters (TanStack, Carbon) leave all the ARIA to the consumer. Hooks that return feature objects (Astryx) fit VarUI best.
- **A million rows.** The systems that do it (MUI X, AG Grid, Astryx's lab) all fetch by index range with a known count, cache blocks, and show placeholder rows. Append-only "load more" is a different feature for unknown counts. We keep both, as two hooks.
- **Clipboard.** Only the commercial grids have it. Taking the data in an `onCopy` and leaving the formatting to the consumer, as the issue asks, is simpler than their per-cell processing callbacks, and `formatTSV` covers the common case.
- **Selection toolbars** work best as a sibling that takes the selection state, announces the count, and offers "select all N" for server data.

## Alternatives considered

1. **Prop getters only, no `features`.** Every hook returns `getRowProps`, `getCellProps` and so on, and you spread them all, like TanStack Table. It is fully explicit, but with five features each cell becomes `mergeProps(pinning.cell(key), grid.cell(i, key), cells.cell(i, key))`. It is easy to forget one, and that bug is an accessibility bug. We keep prop getters as the escape hatch instead.
2. **Rebuild `Table` on React Aria Components' `Table`.** Most of our components use React Aria, and its Table has grid keyboard handling, selection, tree rows, virtualization and load-more. But it is always `role="grid"`, so every static report table would become an interactive widget. It has no pinned columns, grouping or cell-range copy. And it uses a collection API instead of plain JSX parts. We may still use React Aria's lower-level focus and keyboard utilities inside `useTableGrid`.
3. **Adopt TanStack Table as the engine.** Mature, headless and well documented, with pinning, grouping and expansion. But it is a second state model alongside our hooks, its row model does not map onto our `value` / `onValueChange` conventions, and it has no opinion on ARIA, focus or virtualization, which is most of the work here. Our hooks stay small because each does one thing.
4. **A separate `DataGrid` component.** A config-driven grid in the style of MUI X or AG Grid would be quicker for full spreadsheet screens, but it would split the docs, the styling and the mental model in two. The `features` design lets a table grow into a grid one feature at a time. We can revisit a preset (`useDataTable`) that bundles common features once the parts exist.

**Virtualization engine:** wrap `@tanstack/virtual-core` (headless, framework-agnostic, a few kB) inside `useTableVirtualizer` and never expose its types, so we can replace it. Writing our own is possible but variable row heights, scroll anchoring and scroll-height scaling are where the bugs are.

## Delivery plan

Each step is its own PR with a docs demo and browser tests. The order follows the issue, with the shared foundation first.

| #   | PR                                                                                                                                              | Browser tests prove                                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Foundation: `features`, `index` / `id` / `column` on parts, existing hooks as features, `data` optional, `Table.SelectAllColumn` / `SelectCell` | Today's demos unchanged; sort and select wire themselves                                                                                                                   |
| 2   | `useTableVirtualizer` (rows), 10,000-row demo                                                                                                   | Header stays pinned while scrolling; `aria-rowcount` / `aria-rowindex`; focus and selection survive scrolling away and back; rendered rows stay within the overscan budget |
| 3   | `useTableDataSource`, scroll scaling, `selectAll: 'all'`, 1,000,000-row demo                                                                    | Scrolling to the end loads the last block; stale blocks abort; loading rows are `aria-busy`; End key reaches row 1,000,000                                                 |
| 4   | Pinned columns (`pinned`, `useColumnPinning`)                                                                                                   | Pinned cells keep their position relative to the scroller in LTR and RTL; offsets follow resize; separators only when scrolled                                             |
| 5   | `useTableRowExpansion`, `useTableTree` (disclosure pattern)                                                                                     | Disclosure buttons' names and `aria-expanded` / `aria-controls`; lazy children with loading and retry rows; focus stays on the button after collapse                       |
| 5b  | Grid foundation (`interactive="grid"`, roving focus), treegrid mode                                                                             | APG grid and treegrid keys; `aria-level` / `aria-expanded` / `aria-setsize` / `aria-posinset`; focus survives virtualization                                               |
| 6   | `useTableGrouping`                                                                                                                              | Group rows, aggregates, nested groups, sort within groups                                                                                                                  |
| 7   | `useTableCellSelection`, `formatTSV`                                                                                                            | Ranges by pointer and keyboard; a real Ctrl/⌘+C fires `onCopy` with the right rows and columns and the clipboard holds the TSV                                             |
| 8   | `TableSelectionToolbar`                                                                                                                         | Appears and disappears with selection; count announced; focus returns to select-all after clear                                                                            |
| 9   | Column headers: `renderHeader`, `Table.ColumnMenu`                                                                                              | Menu actions sort, pin and hide; Enter/F2 and Escape in grid mode                                                                                                          |
| 10  | `useTableLoadMore`, server-mode pagination                                                                                                      | Button and auto modes; "loaded" announcement; focus kept; retry on error                                                                                                   |
| 11  | Column virtualization                                                                                                                           | `aria-colcount` / `aria-colindex`; pinned columns always rendered                                                                                                          |

"Scrolls smoothly" is hard to assert directly, so step 2's test checks what makes it smooth: the number of rendered rows stays bounded while scrolling, and no row re-renders when its data did not change. The docs demo lets a person judge the rest.

The Astro `Table` stays static. Pinned columns are CSS, so they may come to Astro later as a follow-up.

## Risks and open questions

1. **Scroll height for a million rows.** Scaled scrolling is the riskiest piece. A spike before PR 3 should confirm it works with scrollbar dragging, keyboard End, `scrollToIndex` and screen-reader virtual cursors in Chrome, Firefox and Safari.
2. **`features` naming and contract.** Is `features` the right name (`plugins`, `with`)? Should the contract be public so apps can write their own features?
3. **`selection.value` as a union.** The opt-in keeps old code working, but a union is awkward in TypeScript. Alternative: a separate `selection.allSelected` flag plus `except`.
4. **`TableColumnDef.key` versus `id`.** Display columns (actions, select) are not keys of `T`. Adding `id` is the smallest change; making `key` accept any string loses type safety.
5. **Pinned-column offsets without widths.** Measuring header cells with a `ResizeObserver` adds a layout read. Should pinning require `layout="fixed"`, as virtualization does?
6. **Grid mode and React Aria.** Do we build `useTableGrid` on React Aria's `useGridSelection` / focus utilities, or write our own roving focus? The answer affects bundle size and keyboard parity with `Tree` and `Menu`.
7. **Bundle size.** All hooks are tree-shakeable, but `Table` itself grows. We should measure the static-table cost after PR 1 and keep it within a small budget.
