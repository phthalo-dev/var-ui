# RFC 0461: Table at scale

- **Issue:** #461, part of epic #457
- **Status:** Draft, for discussion
- **Packages:** `@var-ui/react` (hooks, `Table` parts), `@var-ui/core` (table recipe), docs
- **Scope:** API and developer experience. Implementation details appear only where they constrain the API.

## Summary

`Table` stays a plain, semantic `<table>`, and its state stays in hooks. This RFC adds:

1. **Two composite hooks, `useTable` and `useDataTable`.** Most screens need one hook call: turn features on by option (`sort: true`, `virtualize: { estimateRowHeight: 40 }`) and pass the result to `<Table table={table}>`. `useTable` works on rows in memory. `useDataTable` loads rows from a server and passes sort, filter and range to your `load` function.
2. **A fixed row pipeline.** The table derives the rows to render in one order, whatever order you write options or hooks in: **filter → sort → tree or grouping → expansion → pagination or virtualization**. No hook's output is another hook's input, so there is no order to get wrong.
3. **Feature hooks underneath.** Each option of the composite hooks is a hook of its own (`useTableSort`, `useTableVirtualizer`, `useColumnPinning`, …) with the same options. Use them directly in `<Table features={[…]}>` to add a feature to a table without the composite, or to hold one feature's state somewhere else. They hold state only and take no data.
4. **The capabilities from the issue**, each an option, a hook and, where needed, a part:

   | Capability                       | `useTable` option        | Hook                                     |
   | -------------------------------- | ------------------------ | ---------------------------------------- |
   | Row (then column) virtualization | `virtualize`             | `useTableVirtualizer`                    |
   | 1,000,000 lazily loaded rows     | `useDataTable({ load })` | `useTableDataSource`                     |
   | Pinned columns, RTL-aware        | `pinned` on a column     | `useColumnPinning`                       |
   | Row expansion and tree data      | `expansion`, `tree`      | `useTableRowExpansion`, `useTableTree`   |
   | Row grouping                     | `grouping`               | `useTableGrouping`                       |
   | Spreadsheet-style cell selection | `cellSelection`          | `useTableCellSelection` (with `onCopy`)  |
   | Selection toolbar                | (part)                   | `<TableSelectionToolbar>`                |
   | Custom column headers            | `renderHeader`, `menu`   | `<Table.ColumnMenu>`                     |
   | Load more, infinite, pagination  | `loadMore`, `pagination` | `useTableLoadMore`, `useTablePagination` |

5. **Compatible changes to existing hooks.** `useTableSort`, `useTableFilter`, `useTablePagination` and `useTableSelection` keep working as they do (data in, data out). Called without `data`, they hold state only and become features. `useTableSelection` gains an "all rows, except these" value, so "select all 1,000,000" works without a million ids.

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

Virtualization, pinning, tree rows and grid keyboard handling would each add more of this, and it is the kind of code that is easy to get subtly wrong: a missing `aria-rowindex`, a pinned offset that ignores RTL, focus lost when a row scrolls away. The design has to keep state in hooks while moving that wiring into the parts, and keep the number of names you need to learn small.

## Design principles

1. **One hook for the common case.** A screen with sorting, selection and virtualization is one `useTable` call with three options, not three hooks you import, name and wire together.
2. **No ordering to get right.** The table owns the row pipeline. Options and features say _what_ is on, never _when_ it runs.
3. **A real `<table>` by default.** A table becomes `role="grid"` or `role="treegrid"` only when a feature needs grid keyboard handling (cell selection) or you opt in with `interactive="grid"`. Tree rows, groups and detail rows work in a plain table through disclosure buttons. A static report never pays for a grid's interaction model.
4. **State you can own.** Every feature's state is uncontrolled by default and controlled on request, with the same `value` / `defaultValue` / `onValueChange` names as today. Prop getters stay public as the escape hatch.
5. **Identity by id, position by index.** Selection, expansion and focus are keyed by row id, so they survive sorting, filtering and virtualization. Only the virtualizer and the data source deal in indexes.
6. **Logical CSS only.** Pinning, indentation and the selection toolbar use `inset-inline-*` and `padding-inline-*`, so RTL needs no code.
7. **Each feature has a docs demo and a browser test** (keyboard, focus, screen-reader state, geometry), as the issue requires.

## Core concepts

### `useTable`: one hook, features by option

```tsx
const table = useTable({
  data: users,
  columns,
  getRowId: (u) => u.id,
  filter: { searchKeys: ['name', 'email'] },
  sort: true,
  selection: { multiple: true },
  virtualize: { estimateRowHeight: 40 },
});

<Table table={table} aria-label="Users" stickyHeader />;
```

- **An option turns a feature on.** `true` uses the defaults. An object passes options, which are exactly the options of the matching feature hook, so each feature is documented once. Passing `value` and `onValueChange` makes that feature controlled: `sort: { value: sort, onValueChange: setSort }`.
- **The result holds each feature's state under its option name:** `table.sort.value`, `table.selection.value`, `table.selection.clear()`, `table.filter.query`, `table.virtualize.scrollToIndex(0)`. Autocomplete on `table.` shows what is on.
- **`table.rows` is what to render now:** the visible window when virtualized, the current page when paginated, with tree and group rows flattened in. Each entry is `{ id, index, data, depth, kind }`, where `kind` is `'row'` or `'group'`.
- **`table.rowCount` and `table.totalCount`** are the count after filtering and before it. The selection toolbar uses them for "Select all 10,000".

### `useDataTable`: the same, for server data

`useDataTable` takes the same options, but `load` in place of `data`. Sort, filter and the requested range go to `load` instead of being applied in the browser:

```tsx
const table = useDataTable({
  columns,
  getRowId: (e) => e.id,
  load: ({ start, end, sort, filter, signal }) =>
    api.events({ start, end, sort, filter }, { signal }),
  sort: true,
  virtualize: { estimateRowHeight: 36 },
});
```

Changing the sort or filter clears the row cache and loads again from the top, so there is no cache key to keep in step. `load` returns `{ rows, rowCount }` for a known count (fetched by range) or `{ rows, nextCursor }` for an unknown one (loaded in order, see use case 9).

### The row pipeline is fixed

The table derives `table.rows` in one order:

**data or `load` → filter → sort → tree or grouping → row expansion → pagination or virtualization**

The order of options, of hooks and of the `features` array does not matter. Sort always applies before the virtualizer counts rows, and filtering always applies before "select all". This removes the footgun in the first draft of this RFC, where each hook took the previous hook's output and the order of the calls was the pipeline.

If a screen really needs a different order (say, filtering group rows after grouping), the existing data-in, data-out hooks stay as they are: transform the array yourself and pass the result as `data`.

### Feature hooks: the parts `useTable` is made of

Each option is a hook of its own. A feature hook holds state and takes no data:

```tsx
const sort = useTableSort({ defaultValue: { column: 'name', direction: 'ascending' } });
const selection = useTableSelection({ multiple: true });
const virtual = useTableVirtualizer({ estimateRowHeight: 40 });

<Table
  data={users}
  columns={columns}
  getRowId={(u) => u.id}
  features={[virtual, selection, sort]} // any order
/>;
```

Reach for them when:

- An existing table needs one feature, and adding it to `features` is a smaller change than moving to `useTable`.
- One feature's state lives elsewhere, such as a sort that belongs in the URL.
- You are building your own composite for an app (an `useOrdersTable`), from the same pieces.

`useTable({ sort: true })` and `features={[sort]}` with `const sort = useTableSort()` produce the same table. Composite and feature hooks call the same internals.

### Compound mode

For custom cells, keep `columns` in `useTable` (it still needs the keys for sorting, pinning and copy) and render rows through a function in `Table.Body`:

```tsx
<Table table={table}>
  <Table.Header>
    <Table.Row>
      <Table.SelectAllColumn />
      <Table.Column column="name" rowHeader>
        Name
      </Table.Column>
    </Table.Row>
  </Table.Header>
  <Table.Body>
    {(row) => (
      <Table.Row row={row}>
        <Table.SelectCell />
        <Table.Cell column="name" rowHeader>
          {row.data.name}
        </Table.Cell>
      </Table.Row>
    )}
  </Table.Body>
</Table>
```

`Table.Body` calls the function for each entry in `table.rows` and adds the spacer rows. `Table.Row` takes the entry (`row`), which carries its index and id. `Table.Column` and `Table.Cell` take `column`. Those three props are all the parts need to apply ARIA, pinning and selection. Without them, and without `table` or `features`, every part renders exactly as it does today.

## Developer experience by use case

The examples share this data:

```tsx
import {
  Button,
  Skeleton,
  Table,
  TableSelectionToolbar,
  useDataTable,
  useTable,
  formatTSV,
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
  const table = useTable({
    data: users,
    columns,
    getRowId: (u) => u.id,
    filter: { searchKeys: ['name', 'email'] },
    sort: true,
    selection: { multiple: true }, // adds the checkbox column and select-all header
    virtualize: { estimateRowHeight: 40 },
  });

  return (
    <Stack gap="sm">
      <SearchInput
        label="Search users"
        value={table.filter.query}
        onValueChange={table.filter.onQueryChange}
      />

      <TableSelectionToolbar table={table}>
        <Button onClick={() => archive(table.selection.value)}>Archive</Button>
        <Button tone="critical" onClick={() => remove(table.selection.value)}>
          Delete
        </Button>
      </TableSelectionToolbar>

      <Table
        table={table}
        aria-label="Users"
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
- Typing in the search box filters, the sort still applies, and the virtualizer's row count follows. There is nothing to chain.
- `TableSelectionToolbar` appears when something is selected. It shows "3 selected", "Select all 10,000" and "Clear", and announces count changes politely.

The same table in compound mode, for custom cells:

```tsx
<Table table={table} aria-label="Users" layout="fixed" stickyHeader style={{ blockSize: '36rem' }}>
  <Table.Header>
    <Table.Row>
      <Table.SelectAllColumn />
      <Table.Column column="name" rowHeader>
        Name
      </Table.Column>
      <Table.Column column="team">Team</Table.Column>
    </Table.Row>
  </Table.Header>
  <Table.Body>
    {(row) => (
      <Table.Row row={row}>
        <Table.SelectCell />
        <Table.Cell column="name" rowHeader>
          <HStack gap="xs">
            <Avatar name={row.data.name} size="sm" />
            {row.data.name}
          </HStack>
        </Table.Cell>
        <Table.Cell column="team">
          <Badge>{row.data.team}</Badge>
        </Table.Cell>
      </Table.Row>
    )}
  </Table.Body>
</Table>
```

Sorting comes from `allowsSorting` in `columns`, so `Table.Column column="name"` gets the sort button and `aria-sort` itself. The checkbox's accessible name comes from the row header cell: "Select Ada Lovelace".

### 2. One million audit-log rows, loaded on demand

The row count is known up front. Rows are fetched in blocks as the user scrolls, sorted on the server.

```tsx
function AuditLog() {
  const table = useDataTable({
    columns: auditColumns,
    getRowId: (e) => e.id,
    load: async ({ start, end, sort, signal }) => {
      const res = await api.audit({ offset: start, limit: end - start, sort }, { signal });
      return { rows: res.items, rowCount: res.total }; // the first response sets the count
    },
    sort: { defaultValue: { column: 'time', direction: 'descending' } },
    selection: { multiple: true, selectAll: 'all' },
    virtualize: { estimateRowHeight: 36 },
  });

  return (
    <Table
      table={table}
      aria-label="Audit log"
      renderLoadingCell={() => <Skeleton inline />}
      layout="fixed"
      stickyHeader
      style={{ blockSize: '100%' }}
    />
  );
}
```

- Rows load in blocks of 100 (`blockSize`). A row that is not loaded yet renders `renderLoadingCell` and has `aria-busy`. Rows are keyed by index until they load.
- The cache is bounded (`maxBlocks`, default 50, least recently used goes first), so memory stays flat however far you scroll.
- A request for blocks that scroll out of view before they arrive is aborted through `signal`.
- **The table controls the scroll for large row counts.** At 36 px a row, a million rows is 36,000,000 px. That is more than browsers allow for one element (roughly 17.9 million pixels in Firefox and 33.5 million in Chromium), and a spacer that tall gets cut short. So above a threshold of a few million pixels the virtualizer takes over the scroll:
  - The scroll container has a capped height.
  - Dragging the scrollbar maps the thumb's position to a row index, so dragging it to the middle shows row 500,000 and to the end shows row 1,000,000.
  - The wheel, touch, keyboard and `scrollToIndex` still move by real pixels from the current row, so ordinary scrolling feels the same as in a short table.
  - During a fast drag, block requests wait until the thumb settles, so the rows skipped over are never fetched.

  It changes nothing in the API, and it is the main implementation risk (see [Risks](#risks-and-open-questions)).

  A working proof of concept of this use case, with the API above, is in [`packages/react/src/experimental/table-poc`](../packages/react/src/experimental/table-poc/README.md). Run `vp dev` in `examples/vite-app` and open `/million-rows.html`. In Chromium, dragging the real scrollbar thumb lands on the matching row (middle → row ~500,000, end → row 1,000,000), and small scrolls move one to one across page boundaries. Its README lists what is still unchecked: Firefox, WebKit, macOS trackpads and screen readers.

- With `selectAll: 'all'`, "Select all 1,000,000" sets the selection to `{ all: true, except: [...] }`. The bulk-action handler then sends a query to the server, not a list of ids (see [Selection at scale](#selection-at-scale)).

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

const table = useTable({
  data: users,
  columns,
  getRowId: (u) => u.id,
  selection: { multiple: true }, // the checkbox column pins itself when the first column is pinned
  resize: true,
  pinning: true, // only needed to change pinning at run time
});

<Table table={table} aria-label="Users" layout="fixed" minWidth="max-content" />;

table.pinning.pin('email', 'start'); // e.g. from a column menu
```

- `pinned` in a column definition is enough for pinning that never changes. Add `pinning` to change it at run time, from code or from `Table.ColumnMenu`.
- Pinned cells use `position: sticky` with `inset-inline-start` or `inset-inline-end` and an offset equal to the widths of the pinned columns before them. In RTL, "start" is on the right with no code.
- Offsets come from the column widths (`resize`, or `width` in the definition) and are measured from the header cells otherwise. Resizing a pinned column moves the ones after it.
- The edge of the last start-pinned column and of the first end-pinned column draws a separator only while content is scrolled under it (`data-pinned-edge`, `data-scrolled`).
- Pinned cells get an opaque background that follows the row's striped, hover and selected states.

### 4. Tree data: a file browser with lazy folders

Rows with children that expand and collapse.

```tsx
const table = useTable({
  data: rootEntries,
  columns: fileColumns,
  getRowId: (f) => f.path,
  tree: {
    treeColumn: 'name', // where the chevron and indentation go
    getChildren: (f) => f.children, // children you already have
    loadChildren: (f) => api.listDir(f.path), // or fetched on first expand
    hasChildren: (f) => f.kind === 'folder',
    defaultExpanded: ['/src'],
  },
});

<Table table={table} aria-label="Files" />;
```

- By default the table stays a `<table>`. Each parent row's chevron is a disclosure button with `aria-expanded` and `aria-controls` (the ids of its child rows), and its accessible name comes from the row header ("Expand src"). Indentation uses `padding-inline-start`, and depth is in the row header's name for screen readers ("src, level 2"). Astryx makes the same choice: on a row, `aria-level` and `aria-expanded` only mean something in a treegrid, and a treegrid promises keyboard navigation.
- With `interactive="grid"`, the table becomes `role="treegrid"` with roving focus and the APG keys: ↑/↓ move between rows, → expands or moves to the first child, ← collapses or moves to the parent, Home/End. Rows then carry `aria-level`, `aria-expanded`, `aria-setsize` and `aria-posinset`.
- A loading folder shows a spinner row with `aria-busy`. A failed load shows a retry row.
- `table.tree.expanded`, `toggle(id)`, `expandAll()` and `collapseAll()` are the state.
- Add `virtualize` and it applies to the flattened rows, with no other change.

**Row expansion is a different thing.** A row that reveals a detail panel, such as an order's line items, is not tree data. `expansion` keeps a plain `<table>`: it adds a disclosure button with `aria-expanded` and `aria-controls`, and renders the detail as the next row with one cell spanning every column.

```tsx
const table = useTable({
  data: orders,
  columns: orderColumns,
  getRowId: (o) => o.id,
  expansion: true,
});

<Table table={table} renderExpandedRow={(order) => <OrderLines order={order} />} />;
```

### 5. Grouping: orders by region, with subtotals

Grouping is tree data whose parents are made up: one group row per distinct value.

```tsx
const table = useTable({
  data: orders,
  columns: orderColumns,
  getRowId: (o) => o.id,
  grouping: {
    groupBy: ['region', 'status'], // nested groups
    aggregate: { total: sum, items: count }, // shown in the group row, in those columns
    defaultExpanded: true,
  },
  sort: true,
  virtualize: { estimateRowHeight: 40 },
});

<Table
  table={table}
  aria-label="Orders"
  renderGroupLabel={(group) => (
    <>
      {group.value} <Badge>{group.count}</Badge>
    </>
  )}
/>;
```

- A group row's label is a row header that spans up to the first aggregated column, with a disclosure button to collapse the group. A screen reader says "EMEA, 412 orders, total 1.2M, collapse, button, expanded". With `interactive="grid"` it is a treegrid row, as in use case 4.
- In compound mode, `row.kind === 'group'` tells group rows from data rows.
- Sort applies inside groups. Sorting by the grouped column orders the groups.

### 6. Spreadsheet-style selection and copy

Select a cell range, whole rows or whole columns, press ⌘C / Ctrl+C, and your handler gets the data. You decide the format and write it to the clipboard.

```tsx
const table = useTable({
  data: users,
  columns,
  getRowId: (u) => u.id,
  virtualize: { estimateRowHeight: 32 },
  cellSelection: {
    onCopy: (copy) => {
      // copy.kind: 'cells' | 'rows' | 'columns' | 'focused'
      // copy.rows: the row entries, copy.columns: the column keys, both in display order
      const matrix = copy.rows.map((row) => copy.columns.map((key) => String(row.data[key] ?? '')));
      copy.setData('text/plain', formatTSV(matrix));
      copy.setData('text/html', toHtmlTable(matrix)); // optional, for rich paste into Sheets or Docs
    },
  },
});

<Table table={table} aria-label="Users" />;
```

- The table becomes `role="grid"` with `aria-multiselectable`. Selected cells get `aria-selected`.
- Pointer: click a cell; Shift+click or drag to extend. Keyboard: arrows move, Shift+arrows extend, Shift+Space selects the row, Ctrl+Space selects the column, Ctrl/⌘+A selects all, Escape clears.
- `onCopy` runs inside the browser's `copy` event, so it also fires from the Edit menu and context menu. `copy.setData` writes to that event's `clipboardData`, which needs no clipboard permission. It has to be called before `onCopy` returns.
- With `useDataTable`, some copied rows may not be loaded (`row.data` is `undefined`). Return a promise and the hook writes it with `navigator.clipboard.write` when it resolves, which can prompt for permission:

  ```tsx
  onCopy: async (copy) => {
    const rows = await copy.loadRows(); // fetches the blocks it needs
    return { 'text/plain': formatTSV(toMatrix(rows, copy.columns)) };
  },
  ```

- What gets copied follows MUI X's order: the selected cells if there are any, otherwise the selected rows (from `selection`), otherwise the focused cell. `copy.kind` says which.
- Cell selection is separate from row selection. A table can have row checkboxes and cell ranges at the same time; Shift+Space selects a range of cells, not the row's checkbox.

### 7. The selection toolbar

`TableSelectionToolbar` is a part, not a mode. It takes the table and shows nothing while nothing is selected.

```tsx
<TableSelectionToolbar
  table={table} // reads selection and totalCount, for "Select all 1,000,000"
  label="User actions"
  placement="top" // or "floating": sticky to the bottom of the scroller
>
  <Button onClick={() => archive(table.selection.value)}>Archive</Button>
  <Menu trigger={<Button>More</Button>}>
    <Menu.Item onAction={() => exportUsers(table.selection.value)}>Export CSV</Menu.Item>
  </Menu>
</TableSelectionToolbar>
```

Without `useTable`, pass `selection={selection}` and `totalCount` instead of `table`.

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
    // A column menu: sort, pin and hide are built in; add your own items.
    menu: () => (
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

The built-in items show only when their feature is on (`sort`, `pinning`, `visibility`). In compound mode, `<Table.ColumnMenu>` goes inside a `Table.Column`. In grid mode, a header with more than one control follows the APG rule for widgets in cells: Enter or F2 moves focus into the cell, Escape moves it back.

### 9. Load more, infinite scroll, or pages

For data without a known total (feeds, cursor APIs), `load` returns a cursor instead of a count:

```tsx
const table = useDataTable({
  columns,
  getRowId: (a) => a.id,
  load: async ({ cursor, signal }) => {
    const res = await api.activity({ cursor }, { signal });
    return { rows: res.items, nextCursor: res.next }; // no nextCursor: the end
  },
  loadMore: { mode: 'auto' }, // 'button' (default): a "Load more" row; 'auto': also loads near the end
  virtualize: { estimateRowHeight: 48 },
});

<Table table={table} aria-label="Activity" />;
```

- While there are more rows, the table's `aria-rowcount` is `-1` (unknown), as the ARIA spec allows.
- Both modes render a last row with a real "Load more" button, so keyboard and screen-reader users can always get more rows. `auto` also loads before the end of the list comes into view.
- When rows arrive, "50 more rows loaded" is announced, and focus stays where it was.
- While loading, the table shows skeleton rows. A failed `load` turns the last row into a retry button.

To show pages instead, swap one option: `pagination: { pageSize: 50 }` in place of `loadMore` and `virtualize`. With a count, `load` gets the page's `start` and `end`; with cursors, it gets the cursor. `table.pagination` plugs into the existing `Pagination` component:

```tsx
<Pagination {...table.pagination.props} />
```

If your data layer already pages (TanStack Query's `useInfiniteQuery`, say), keep it and add the feature hook instead: `const more = useTableLoadMore({ hasMore, isLoading, onLoadMore })`, then `<Table data={query.rows} features={[more]} … />`.

## API reference (proposed)

The signatures cover what the examples need. Names follow existing conventions: `value` / `defaultValue` / `onValueChange` for state, `getRowId` for identity.

### Composite hooks

```ts
type FeatureOption<O> = boolean | O; // true: defaults; an object: that feature hook's options

useTable<T>(options: {
  data: T[];
  columns: TableColumnDef<T>[];
  getRowId(row: T): string;
  filter?: FeatureOption<UseTableFilterOptions<T>>;
  sort?: FeatureOption<UseTableSortOptions<T>>;
  selection?: FeatureOption<UseTableSelectionOptions>;
  resize?: FeatureOption<UseColumnResizeOptions>;
  pinning?: FeatureOption<UseColumnPinningOptions>;
  visibility?: FeatureOption<UseColumnVisibilityOptions>;
  tree?: UseTableTreeOptions<T>;
  grouping?: UseTableGroupingOptions<T>;
  expansion?: FeatureOption<UseTableRowExpansionOptions>;
  cellSelection?: FeatureOption<UseTableCellSelectionOptions<T>>;
  virtualize?: FeatureOption<UseTableVirtualizerOptions>;
  pagination?: FeatureOption<UseTablePaginationOptions>;
  features?: TableFeature[]; // your own, applied with the built-in ones
}): TableModel<T>;

useDataTable<T>(options: Omit<Parameters<typeof useTable<T>>[0], 'data'> & {
  load(request: {
    start: number;
    end: number;
    cursor?: string;
    sort?: SortDescriptor;
    filter?: string;
    signal: AbortSignal;
  }): Promise<{ rows: T[]; rowCount?: number; nextCursor?: string | null }>;
  blockSize?: number; // @default 100
  maxBlocks?: number; // @default 50
  loadMore?: FeatureOption<{ mode?: 'button' | 'auto' }>;
}): TableModel<T> & { refresh(): void };

type TableModel<T> = {
  rows: TableRowEntry<T>[]; // what to render now
  rowCount: number; // after filtering; -1 while unknown
  totalCount: number; // before filtering
  // One key per feature that is on, holding its state and methods:
  sort?: UseTableSortResult;
  selection?: UseTableSelectionResult;
  // …filter, pinning, tree, grouping, expansion, cellSelection, virtualize, pagination
};

type TableRowEntry<T> = {
  id: string;
  index: number; // position in the full, derived list
  data: T | undefined; // undefined while loading
  kind: 'row' | 'group';
  depth: number;
  group?: { column: string; value: unknown; count: number; aggregates: Record<string, ReactNode> };
};
```

### `Table` and part additions

| Prop                                           | On                           | Notes                                                                                 |
| ---------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------- |
| `table`                                        | `Table`                      | A `TableModel` from `useTable` or `useDataTable`; supplies `columns` and rows.        |
| `features`                                     | `Table`                      | `TableFeature[]` from feature hooks; any order.                                       |
| `renderLoadingCell`                            | `Table`                      | Cell content for a row that has not loaded.                                           |
| `renderExpandedRow`, `renderGroupLabel`        | `Table`                      | Used with row expansion and grouping.                                                 |
| `interactive`                                  | `Table`                      | `'grid'` opts in to `role="grid"` / `"treegrid"` and roving focus.                    |
| `children` as a function                       | `Table.Body`                 | `(row: TableRowEntry<T>) => ReactNode`, called for each row to render.                |
| `row`                                          | `Table.Row`                  | The row entry, for features.                                                          |
| `column`                                       | `Table.Column`, `Table.Cell` | Column key, for features.                                                             |
| `id`, `pinned`, `cell`, `renderHeader`, `menu` | `TableColumnDef`             | `id` for display-only columns that are not a key of `T`.                              |
| New parts                                      |                              | `Table.SelectAllColumn`, `Table.SelectCell`, `Table.ColumnMenu`, `Table.LoadMoreRow`. |

### Feature hooks

Each takes the same options as its `useTable` option, holds state only, and returns a feature for `features`:

```ts
useTableVirtualizer(options: {
  estimateRowHeight: number | ((index: number) => number);
  overscan?: number; // @default 8
  scrollElement?: 'root' | 'window' | RefObject<HTMLElement>; // @default 'root'
  onRangeChange?(range: { start: number; end: number }): void;
  columns?: { getWidth(column: string): number }; // phase 2: column virtualization
}): TableFeature & { scrollToIndex(index: number, options?: { align?: 'start' | 'center' | 'end' | 'auto' }): void };

useTableDataSource<T>(options: Pick<UseDataTableOptions<T>, 'load' | 'getRowId' | 'blockSize' | 'maxBlocks'>):
  TableFeature & { rowCount: number; getRow(index: number): T | undefined; refresh(): void };

useColumnPinning(options: {
  value?: { start: string[]; end: string[] };
  defaultValue?: { start: string[]; end: string[] }; // @default from `pinned` in the column definitions
  onValueChange?(value: { start: string[]; end: string[] }): void;
}): TableFeature & { pin(column: string, side: 'start' | 'end' | false): void };

useTableTree<T>(options: {
  treeColumn: string;
  getChildren?(row: T): T[] | undefined;
  loadChildren?(row: T): Promise<T[]>;
  hasChildren?(row: T): boolean;
  value?: string[]; defaultExpanded?: string[] | true; onValueChange?(expanded: string[]): void;
}): TableFeature & { expanded: string[]; toggle(id: string): void; expandAll(): void; collapseAll(): void };

useTableRowExpansion(options?: {
  multiple?: boolean; // @default true
  value?: string[]; defaultValue?: string[]; onValueChange?(value: string[]): void;
}): TableFeature & { isExpanded(id: string): boolean; toggle(id: string): void };

useTableGrouping<T>(options: {
  groupBy: (keyof T & string)[];
  aggregate?: Partial<Record<keyof T & string, (rows: T[]) => ReactNode>>;
  value?: string[]; defaultExpanded?: string[] | true; onValueChange?(expanded: string[]): void;
}): TableFeature & { expanded: string[]; toggle(id: string): void };

useTableCellSelection<T>(options: {
  value?: CellRange[]; defaultValue?: CellRange[]; onValueChange?(value: CellRange[]): void;
  onCopy?(copy: TableCopyEvent<T>): void | Promise<Record<string, string> | void>;
}): TableFeature & { value: CellRange[]; clear(): void };

type TableCopyEvent<T> = {
  kind: 'cells' | 'rows' | 'columns' | 'focused';
  rows: TableRowEntry<T>[];
  columns: string[];
  ranges: CellRange[];
  loadRows(): Promise<T[]>; // with a data source: loads the rows that are missing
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

- `useTableSort`, `useTableFilter`, `useTablePagination` and `useTableSelection` keep their current behaviour when given `data`: they return `sortedData`, `filteredData` and so on, as today. Called without `data`, they hold state only and their result is a feature.
- `useTablePagination` without `data` takes `rowCount`, for server paging.
- `useTableSelection` gains the select-all value below.

### Selection at scale

Today `value` is `string[]`. Selecting all of a million rows cannot be a list of ids, so selection gains an opt-in:

```ts
const table = useDataTable({ /* … */ selection: { multiple: true, selectAll: 'all' } }); // default 'loaded'

table.selection.value; // string[] | { all: true; except: string[] }
table.selection.count; // number, for the toolbar
table.selection.isSelected(id);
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
- One hook per feature, with the table applying them.
- The tree as a disclosure pattern in a plain table, not a treegrid without keyboard support.
- Sticky columns with logical `inset-inline-*` offsets, and pinned columns always rendered under column virtualization.
- `aria-rowcount` on the table, `-1` while more rows may load.
- The selection toolbar as a sibling that takes the selection state and announces the count.

What we do differently:

- A composite `useTable` on top, so most screens need one hook, not one per feature.
- One hook per feature, not a State + render pair, and no plugin map keyed by name. The pairs are the main source of ceremony in Astryx's examples.
- A fixed row pipeline. In Astryx the consumer passes `visibleData` from one hook into the table, so the order of the hooks still matters.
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

- **API style.** Config objects are the fastest start and the hardest to escape. Pure prop getters (TanStack, Carbon) leave all the ARIA to the consumer. Hooks that return feature objects (Astryx) fit VarUI best, with a composite hook on top for the speed of a config object.
- **A million rows.** The systems that do it (MUI X, AG Grid, Astryx's lab) all fetch by index range with a known count, cache blocks, and show placeholder rows. Append-only "load more" is a different feature for unknown counts. We keep both, as two hooks.
- **Clipboard.** Only the commercial grids have it. Taking the data in an `onCopy` and leaving the formatting to the consumer, as the issue asks, is simpler than their per-cell processing callbacks, and `formatTSV` covers the common case.
- **Selection toolbars** work best as a sibling that takes the selection state, announces the count, and offers "select all N" for server data.

## Alternatives considered

1. **Feature hooks only, each taking the previous hook's output** (the first draft of this RFC). Explicit, but a ten-feature screen means remembering ten hook names, and the order of the calls is the data pipeline: put the virtualizer before the filter and the row count is wrong. `useTable` and the fixed pipeline remove both problems. The hooks stay as building blocks.
2. **Only a composite hook, no public feature hooks.** Simpler to document, but a table that needs one feature would have to move wholesale to `useTable`, and a feature's state could not live elsewhere (the URL, a store) without a controlled option for everything. The issue also asks us to keep the hooks-first design.
3. **One composite hook, with `data` or `load`.** `useTable({ load })` instead of `useDataTable`. One name fewer, but `sort`, `filter` and `pagination` mean different things in each mode (applied in the browser, or sent to the server), and the return types differ (`data` can be `undefined`). Two names make the mode obvious at the call site. See open question 2.
4. **Prop getters only, no `features` or `table` prop.** Every hook returns `getRowProps`, `getCellProps` and so on, and you spread them all, like TanStack Table. With five features each cell becomes `mergeProps(pinning.cell(key), grid.cell(i, key), cells.cell(i, key))`. It is easy to forget one, and that bug is an accessibility bug. We keep prop getters as the escape hatch instead.
5. **Rebuild `Table` on React Aria Components' `Table`.** Most of our components use React Aria, and its Table has grid keyboard handling, selection, tree rows, virtualization and load-more. But it is always `role="grid"`, so every static report table would become an interactive widget. It has no pinned columns, grouping or cell-range copy. And it uses a collection API instead of plain JSX parts. We may still use React Aria's lower-level focus and keyboard utilities for grid mode.
6. **Adopt TanStack Table as the engine.** Mature and headless, with pinning, grouping and expansion, and `useReactTable` is the closest thing to `useTable`. But it is a second state model with its own naming, and it has no opinion on ARIA, focus or virtualization, which is most of the work here.
7. **A separate `DataGrid` component.** A config-driven grid in the style of MUI X or AG Grid would split the docs, the styling and the mental model in two. With `useTable`, a table grows into a grid one option at a time.

**Virtualization engine: our own.** The first draft proposed wrapping `@tanstack/virtual-core`. Because a million rows needs the table to control the scroll (use case 2), and TanStack Virtual maps scroll position to rows one to one, we would end up replacing its core part anyway. We write a small virtualizer for table rows (estimated and measured heights, scroll anchoring, controlled scroll above the height limit) and use TanStack Virtual as a reference.

## Delivery plan

Each step is its own PR with a docs demo and browser tests. Every feature lands as a feature hook and a `useTable` option in the same PR.

| #   | PR                                                                                                                                                                                                                             | Browser tests prove                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Foundation: `useTable`, the fixed pipeline, `table` and `features` props, `Table.Body` function children, `row` / `column` on parts, filter, sort, selection and pagination as options, `Table.SelectAllColumn` / `SelectCell` | Today's demos unchanged; sort and select wire themselves; the result is the same whatever the option or `features` order                                                   |
| 2   | Virtualization (rows), 10,000-row demo                                                                                                                                                                                         | Header stays pinned while scrolling; `aria-rowcount` / `aria-rowindex`; focus and selection survive scrolling away and back; rendered rows stay within the overscan budget |
| 3a  | Spike: controlled scroll above the browser height limit                                                                                                                                                                        | Scrollbar drag to the middle and end, wheel, keyboard End and `scrollToIndex` in Chromium, Firefox and WebKit                                                              |
| 3b  | `useDataTable` with range loading, `selectAll: 'all'`, 1,000,000-row demo                                                                                                                                                      | Dragging to the end loads only the last blocks; stale blocks abort; loading rows are `aria-busy`; End key reaches row 1,000,000                                            |
| 4   | Pinned columns                                                                                                                                                                                                                 | Pinned cells keep their position relative to the scroller in LTR and RTL; offsets follow resize; separators only when scrolled                                             |
| 5   | Row expansion and tree data (disclosure pattern)                                                                                                                                                                               | Disclosure buttons' names and `aria-expanded` / `aria-controls`; lazy children with loading and retry rows; focus stays on the button after collapse                       |
| 5b  | Grid foundation (`interactive="grid"`, roving focus), treegrid mode                                                                                                                                                            | APG grid and treegrid keys; `aria-level` / `aria-expanded` / `aria-setsize` / `aria-posinset`; focus survives virtualization                                               |
| 6   | Grouping                                                                                                                                                                                                                       | Group rows, aggregates, nested groups, sort within groups                                                                                                                  |
| 7   | Cell selection, `formatTSV`                                                                                                                                                                                                    | Ranges by pointer and keyboard; a real Ctrl/⌘+C fires `onCopy` with the right rows and columns and the clipboard holds the TSV                                             |
| 8   | `TableSelectionToolbar`                                                                                                                                                                                                        | Appears and disappears with selection; count announced; focus returns to select-all after clear                                                                            |
| 9   | Column headers: `renderHeader`, `Table.ColumnMenu`, column visibility                                                                                                                                                          | Menu actions sort, pin and hide; Enter/F2 and Escape in grid mode                                                                                                          |
| 10  | Load more (cursor `load`, `useTableLoadMore`), server pagination                                                                                                                                                               | Button and auto modes; "loaded" announcement; focus kept; retry on error                                                                                                   |
| 11  | Column virtualization                                                                                                                                                                                                          | `aria-colcount` / `aria-colindex`; pinned columns always rendered                                                                                                          |

"Scrolls smoothly" is hard to assert directly, so step 2's test checks what makes it smooth: the number of rendered rows stays bounded while scrolling, and no row re-renders when its data did not change. The docs demo lets a person judge the rest.

The Astro `Table` stays static. Pinned columns are CSS, so they may come to Astro later as a follow-up.

## Risks and open questions

1. **Controlled scroll for a million rows.** The riskiest piece, so it gets a spike (3a) before `useDataTable` builds on it. The [proof of concept](../packages/react/src/experimental/table-poc/README.md) on this branch is that spike's starting point. It has to handle scrollbar dragging, keyboard End, `scrollToIndex`, the focused row staying mounted, and screen-reader virtual cursors, in Chromium, Firefox and WebKit.
2. **One composite hook or two.** `useTable` and `useDataTable`, or one `useTable` that takes `data` or `load` (alternative 3)?
3. **Names.** `useTable` is also the name of a React Aria hook, and close to TanStack's `useReactTable`; autocomplete will show both in apps that use them. `features` or `plugins`? Should the `TableFeature` contract be public so apps can write their own features?
4. **`selection.value` as a union.** The opt-in keeps old code working, but a union is awkward in TypeScript. Alternative: a separate `selection.allSelected` flag plus `except`.
5. **`TableColumnDef.key` versus `id`.** Display columns (actions, select) are not keys of `T`. Adding `id` is the smallest change; making `key` accept any string loses type safety.
6. **Pinned-column offsets without widths.** Measuring header cells with a `ResizeObserver` adds a layout read. Should pinning require `layout="fixed"`, as virtualization does?
7. **Grid mode and React Aria.** Do we build grid mode on React Aria's focus and selection utilities, or write our own roving focus? The answer affects bundle size and keyboard parity with `Tree` and `Menu`.
8. **Bundle size.** The options are plain objects, so a bundler cannot drop the features a screen does not use: every feature ships with `useTable`. We should measure that after PR 1. If it is too big, the options could take the features' factory functions instead (`sort: tableSort()`), which bundlers can drop.
