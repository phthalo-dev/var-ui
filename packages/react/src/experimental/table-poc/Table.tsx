/**
 * Proof of concept for RFC 0461: `<Table table={table}>` for a `useDataTable` model.
 *
 * Built from the real `Table` parts. The scroll container is a wrapper `div` (a labelled,
 * focusable region, so keyboard users can scroll it) and the inner `Table` uses
 * `overflow="visible"`, so its sticky header pins to that wrapper. Rows sit in normal table flow
 * between spacer rows; with controlled scrolling, row `i` sits at `i * rowHeight - offset`.
 */
import type { CSSProperties, FocusEvent, JSX, ReactNode } from 'react';
import { useState } from 'react';
import {
  Table as BaseTable,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from '../../components/Table';
import { Checkbox } from '../../components/Checkbox';
import { rowContainerTop } from './controlledScroll';
import type { DataTableModel, TableRowEntry } from './useDataTable';

export type TableProps<T> = {
  table: DataTableModel<T>;
  'aria-label': string;
  /** Content for each cell of a row that has not loaded yet. */
  renderLoadingCell?: () => ReactNode;
  /** Height of the scroll container. @default '32rem' */
  height?: CSSProperties['blockSize'];
  className?: string;
};

const SELECT_COLUMN_WIDTH = '2.75rem';

function Spacer({ height, colSpan }: { height: number; colSpan: number }): JSX.Element | null {
  if (height <= 0) return null;
  return (
    <tr aria-hidden="true">
      <td colSpan={colSpan} style={{ height, padding: 0, border: 0 }} />
    </tr>
  );
}

export function Table<T>({
  table,
  'aria-label': label,
  renderLoadingCell = () => null,
  height = '32rem',
  className,
}: TableProps<T>): JSX.Element {
  const { columns, sort, selection, virtualize } = table;
  const { rowHeight, geometry, scroll } = virtualize;
  const colSpan = columns.length + (selection ? 1 : 0);
  const rowCount = table.rowCount;

  // The row that holds focus stays rendered while it is scrolled out of view.
  const [focused, setFocused] = useState<number | null>(null);
  const onFocus = (event: FocusEvent<HTMLElement>) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>('tr[data-index]');
    setFocused(row ? Number(row.dataset.index) : null);
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(null);
  };

  const { start, end } = table.rendered;
  const top = (index: number) => rowContainerTop(index, rowHeight, scroll);

  // Body content, top to bottom: [spacer, focused row?, spacer] rows [spacer, focused row?, spacer].
  // Placing the focused row at its own position keeps everything else where it should be. If its
  // position falls outside the container (a far page), it goes at the container's edge instead.
  type Piece = { kind: 'spacer'; height: number; key: string } | { kind: 'row'; index: number };
  const pieces: Piece[] = [];
  let cursor = 0;
  const pushRow = (index: number, at: number) => {
    pieces.push({ kind: 'spacer', height: at - cursor, key: `s${pieces.length}` });
    pieces.push({ kind: 'row', index });
    cursor = at + rowHeight;
  };
  const rangeTop = end > start ? top(start) : 0;
  if (focused != null && focused < start && focused < rowCount) {
    const at = Math.min(Math.max(0, top(focused)), rangeTop - rowHeight);
    if (at >= 0) pushRow(focused, at);
  }
  for (let i = start; i < end; i++) pushRow(i, i === start ? rangeTop : cursor);
  if (focused != null && focused >= end && focused < rowCount) {
    const at = Math.max(cursor, Math.min(top(focused), geometry.height - rowHeight));
    if (at + rowHeight <= geometry.height) pushRow(focused, at);
  }
  pieces.push({ kind: 'spacer', height: geometry.height - cursor, key: 'end' });

  const renderRow = (entry: TableRowEntry<T>, isFirst: boolean) => {
    const loaded = entry.data !== undefined;
    const isSelected = loaded && selection?.isSelected(entry.id) === true;
    const headerColumn = columns.find((c) => c.rowHeader) ?? columns[0];
    const name = loaded && headerColumn ? String(entry.data?.[headerColumn.key] ?? '') : '';
    return (
      <TableRow
        key={`r${entry.index}`}
        ref={isFirst ? virtualize.measureRow : undefined}
        data-index={entry.index}
        aria-rowindex={entry.index + 2}
        aria-busy={loaded ? undefined : true}
        selected={isSelected}
        style={{ height: rowHeight }}
      >
        {selection ? (
          <TableCell>
            <Checkbox
              aria-label={loaded ? `Select ${name}` : `Select row ${entry.index + 1}`}
              checked={isSelected}
              disabled={!loaded}
              onCheckedChange={() => selection.toggle(entry.id)}
            />
          </TableCell>
        ) : null}
        {columns.map((column) => (
          <TableCell key={column.key} align={column.align} rowHeader={column.rowHeader}>
            {loaded
              ? column.cell
                ? column.cell(entry.data as T)
                : (entry.data?.[column.key] as ReactNode)
              : renderLoadingCell()}
          </TableCell>
        ))}
      </TableRow>
    );
  };

  let firstRow = true;
  return (
    <div
      ref={virtualize.scrollerRef}
      role="region"
      aria-label={label}
      tabIndex={0}
      className={className}
      style={{ blockSize: height, overflow: 'auto', overflowAnchor: 'none' }}
    >
      <BaseTable
        aria-label={label}
        aria-rowcount={rowCount < 0 ? -1 : rowCount + 1}
        overflow="visible"
        stickyHeader
        layout="fixed"
        density="compact"
        textOverflow="truncate"
        columnOrder={[...(selection ? ['select'] : []), ...columns.map((c) => c.key)]}
        columnWidths={{
          ...(selection ? { select: SELECT_COLUMN_WIDTH } : {}),
          ...Object.fromEntries(columns.map((c) => [c.key, c.width])),
        }}
      >
        <TableHeader ref={virtualize.headerRef}>
          <TableRow aria-rowindex={1}>
            {selection ? (
              <TableColumn>
                <Checkbox
                  aria-label="Select all rows"
                  checked={selection.allSelected}
                  indeterminate={selection.count > 0 && !selection.allSelected}
                  onCheckedChange={() =>
                    selection.count > 0 ? selection.clear() : selection.selectAll()
                  }
                />
              </TableColumn>
            ) : null}
            {columns.map((column) => {
              const direction =
                sort?.value?.column === column.key ? sort.value.direction : ('none' as const);
              const sortable = sort != null && column.allowsSorting === true;
              return (
                <TableColumn
                  key={column.key}
                  align={column.align}
                  rowHeader={column.rowHeader}
                  allowsSorting={sortable}
                  sortDirection={direction}
                  onSort={
                    sortable
                      ? () =>
                          sort.onValueChange({
                            column: column.key,
                            direction: direction === 'descending' ? 'ascending' : 'descending',
                          })
                      : undefined
                  }
                >
                  {column.header}
                </TableColumn>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody onFocus={onFocus} onBlur={onBlur}>
          {pieces.map((piece) => {
            if (piece.kind === 'spacer')
              return <Spacer key={piece.key} height={piece.height} colSpan={colSpan} />;
            const row = renderRow(table.getRow(piece.index), firstRow);
            firstRow = false;
            return row;
          })}
        </TableBody>
      </BaseTable>
    </div>
  );
}
