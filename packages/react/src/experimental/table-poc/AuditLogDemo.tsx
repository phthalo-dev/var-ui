/**
 * RFC 0461 use case 2, as written in the RFC: one million audit-log rows, loaded on demand.
 * Used by the browser tests and by the example app's /million-rows.html page.
 */
import type { JSX } from 'react';
import { useEffect, useMemo, useReducer } from 'react';
import { Skeleton } from '../../components/Skeleton';
import { Table } from './Table';
import { useDataTable, type DataTableColumn } from './useDataTable';
import { createMockAuditApi, type AuditEvent } from './mockAuditApi';

export const auditColumns: DataTableColumn<AuditEvent>[] = [
  { key: 'id', header: 'Event', width: '9rem', rowHeader: true },
  { key: 'time', header: 'Time (UTC)', width: '12rem', allowsSorting: true },
  { key: 'actor', header: 'Actor', width: '8rem' },
  { key: 'action', header: 'Action', width: '8rem' },
  { key: 'resource', header: 'Resource', width: '12rem' },
  { key: 'ip', header: 'IP', width: '9rem', align: 'end' },
];

export type AuditLogDemoProps = {
  api: ReturnType<typeof createMockAuditApi>;
  maxScrollHeight?: number;
  height?: string;
  /** Show the readout of scroll state and requests. */
  debug?: boolean;
};

export function AuditLogDemo({
  api,
  maxScrollHeight,
  height,
  debug = false,
}: AuditLogDemoProps): JSX.Element {
  // ---- This is the code the RFC proposes. ----
  const table = useDataTable<AuditEvent>({
    columns: auditColumns,
    getRowId: (e) => e.id,
    load: api.load,
    sort: { defaultValue: { column: 'time', direction: 'descending' } },
    selection: { selectAll: 'all' },
    virtualize: { estimateRowHeight: 36, maxScrollHeight },
  });
  // ---------------------------------------------

  return (
    <div style={{ display: 'grid', gap: '0.75rem' }}>
      <p role="status" aria-live="polite">
        {table.selection && table.selection.count > 0
          ? `${table.selection.count.toLocaleString('en-US')} selected`
          : 'No rows selected'}
      </p>
      <Table
        table={table}
        aria-label="Audit log"
        height={height}
        renderLoadingCell={() => <Skeleton style={{ inlineSize: '70%', blockSize: '0.75rem' }} />}
      />
      {debug ? <Readout table={table} api={api} /> : null}
    </div>
  );
}

function Readout({
  table,
  api,
}: {
  table: ReturnType<typeof useDataTable<AuditEvent>>;
  api: AuditLogDemoProps['api'];
}): JSX.Element {
  // Requests resolve outside React; refresh the readout a few times a second.
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, []);
  const g = table.virtualize.geometry;
  const s = table.virtualize.scroll;
  const blocks = table.debug.cachedBlocks();
  const recent = useMemo(() => api.log.slice(-8).reverse(), [api.log.length]);
  const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
  return (
    <pre style={{ fontSize: '0.75rem', margin: 0, whiteSpace: 'pre-wrap' }}>
      {[
        `rows ${fmt(table.rowCount)} · row height ${table.virtualize.rowHeight}px · viewport ${fmt(g.viewportHeight)}px`,
        `list ${fmt(g.listHeight)}px · container ${fmt(g.height)}px · ${g.scaled ? `scaled: ${fmt(g.pageCount)} pages, shift ${fmt(g.pageShift)}px` : 'not scaled'}`,
        `scrollTop ${fmt(s.scrollTop)} · page ${s.page} · offset ${fmt(s.offset)} · showing rows ${fmt(table.visible.start + 1)}–${fmt(table.visible.end)}`,
        `requests ${table.debug.requests.started} (aborted ${table.debug.requests.aborted}) · cached blocks ${blocks.length}: ${blocks.map((b) => `${b.block}${b.status === 'loaded' ? '' : `(${b.status})`}`).join(' ')}`,
        `recent: ${recent.map((r) => `${fmt(r.start)}–${fmt(r.end)}${r.aborted ? ' ✕' : ''}`).join(', ')}`,
      ].join('\n')}
    </pre>
  );
}
