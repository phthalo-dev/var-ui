# RFC 0461 proof of concept: one million rows

A working version of [use case 2](../../../../../rfcs/0461-table-at-scale.md#2-one-million-audit-log-rows-loaded-on-demand) of the table-at-scale RFC, written with the API the RFC proposes:

```tsx
const table = useDataTable<AuditEvent>({
  columns: auditColumns,
  getRowId: (e) => e.id,
  load: api.load, // ({ start, end, sort, signal }) => Promise<{ rows, rowCount }>
  sort: { defaultValue: { column: 'time', direction: 'descending' } },
  selection: { selectAll: 'all' },
  virtualize: { estimateRowHeight: 36 },
});

<Table table={table} aria-label="Audit log" renderLoadingCell={() => <Skeleton />} />;
```

It is not exported from `@var-ui/react` and is not meant to merge as is. It exists to test the hard part: scrolling a list taller than the browser allows.

## Try it

```sh
cd examples/vite-app && vp dev
```

Open `/million-rows.html`. The page switches between 10,000, 1,000,000 and 10,000,000 rows and 0, 150 and 600 ms of server latency. The readout under the table shows the scroll state (page, offset), the requests made and aborted, and the cached blocks.

## Files

| File                           | What it is                                                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `controlledScroll.ts`          | The scroll math, pure and unit tested: capped container height, pages, steps that move 1:1, jumps that map proportionally.                             |
| `useDataTable.ts`              | The composite hook: block loading with an LRU cache and aborts, server sort, "all except" selection, the virtualizer.                                  |
| `Table.tsx`                    | `<Table table={table}>`, built from the real `Table` parts: spacer rows, `aria-rowcount` / `aria-rowindex`, `aria-busy`, the focused row kept mounted. |
| `mockAuditApi.ts`              | A fake server that generates rows from their number, with latency, aborts and a request log.                                                           |
| `AuditLogDemo.tsx`             | The RFC's example, used by the demo page and the tests.                                                                                                |
| `controlledScroll.test.ts`     | Unit tests for the math (jsdom project).                                                                                                               |
| `MillionRows.browser.test.tsx` | Behaviour in Chromium (browser project).                                                                                                               |

## How the scroll works

Above `maxScrollHeight` (default 8,000,000 px) the scroll container's content is capped at that height and the list is split into 100 pages per container height, the approach SlickGrid uses. Container position `scrollTop` shows list position `scrollTop + offset`, where `offset = page × pageShift`.

- **A step** (a move smaller than the viewport: wheel, trackpad, arrows, Page Down) moves the list by exactly that many pixels. When it crosses into another page, the code writes `scrollTop` back by one page shift (62,361 px for a million 36 px rows) so the list position stays continuous. The scroll event that write causes is ignored, because the stored position already matches.
- **A jump** (a move of a viewport or more: dragging the thumb, Home, End) maps the thumb position to the list proportionally.
- Rows render inside `flushSync` in the scroll handler, so new rows and the corrected `scrollTop` reach the screen in the same frame.
- After a jump, loading waits 120 ms for scrolling to settle, so the blocks a fast drag passes over are never fetched. Requests for blocks scrolled out of range are aborted.

## What has been checked

Browser tests (`vp test run --project '@var-ui/react (browser)' packages/react/src/experimental`), all in Chromium:

- `aria-rowcount` is 1,000,001 and rows carry `aria-rowindex`.
- Setting `scrollTop` to the middle shows row 500,000 (±1%), with the right data. Setting it to the end shows row 1,000,000.
- A 30-frame drag to 60% makes at most 3 requests, all at the place it stops.
- 120 small scrolls of 2 rows each, across many page boundaries, each move the list by exactly 2 rows.
- End and Home on the focused scroller reach the last and the first row.
- At most 40 rows are in the DOM.
- A focused checkbox keeps focus while its row is scrolled half a million rows away and back.
- "Select all" then unticking one row gives 999,999 selected, and the last row is shown as selected.
- Sorting reloads from the server and returns to the top.

By hand, with Playwright driving the mouse on a real, classic 15 px scrollbar in Chromium:

- Dragging the thumb to the middle shows row 503,268, to the end row 1,000,000, and back to the top row 1, each with its rows loaded.
- A slow drag (1 px per move) keeps the thumb exactly under the cursor and never moves the list backwards. Each pixel of track is about 15,700 px of scroll here, so every move counts as a jump.
- 4,800 px of wheel scrolling moves 134 rows (36 px rows), i.e. one to one.

## Not checked yet

- **Firefox and WebKit.** Their Playwright builds need system libraries this machine does not have. Firefox matters most: it has the lowest height limit, and its scroll anchoring and smooth scrolling differ.
- **macOS overlay scrollbars and trackpad momentum.** A fast fling can send a scroll event larger than the viewport, which is then treated as a jump. Try it on the demo page.
- **Screen readers.** Virtual cursor movement past the rendered rows (does VoiceOver or NVDA reach row 500,000 with arrow keys?).
- **Row heights that vary.** The PoC measures the first row and uses that height for every row.

## Known limits of the PoC

- Only the time column sorts (the fake server sorts by reversing the order).
- No filter, pinning, tree, grouping, cell selection or selection toolbar.
- `Table` here is a separate component that wraps the real parts. The RFC adds a `table` prop to the real `Table` instead.
