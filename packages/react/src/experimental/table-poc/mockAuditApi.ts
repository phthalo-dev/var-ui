/**
 * A fake server with `rowCount` audit events, generated on demand from the row number, so a
 * million rows cost no memory. Sorting by time is server side: descending is natural order.
 * Every request is logged so tests and the demo can see what was fetched.
 */
import type { LoadRequest, LoadResult } from './useDataTable';

export type AuditEvent = {
  id: string;
  time: string;
  actor: string;
  action: string;
  resource: string;
  ip: string;
};

const ACTORS = ['ada', 'grace', 'alan', 'katherine', 'linus', 'margaret', 'tim', 'barbara'];
const ACTIONS = ['login', 'logout', 'update', 'delete', 'create', 'export', 'invite', 'rotate-key'];
const RESOURCES = ['project', 'user', 'billing', 'token', 'webhook', 'team', 'repository'];
const NEWEST = Date.UTC(2026, 11, 17, 12, 0, 0);

function event(n: number): AuditEvent {
  // n = 0 is the newest event.
  const h = Math.imul(n + 1, 2654435761) >>> 0;
  return {
    id: `evt-${String(n + 1).padStart(7, '0')}`,
    time: new Date(NEWEST - n * 7_000).toISOString().replace('T', ' ').slice(0, 19),
    actor: ACTORS[h % ACTORS.length]!,
    action: ACTIONS[(h >>> 8) % ACTIONS.length]!,
    resource: `${RESOURCES[(h >>> 16) % RESOURCES.length]}/${h % 9973}`,
    ip: `10.${(h >>> 4) & 255}.${(h >>> 12) & 255}.${(h >>> 20) & 255}`,
  };
}

export type RequestLogEntry = { start: number; end: number; sort: string; aborted: boolean };

export function createMockAuditApi(options: { rowCount: number; latency?: number }) {
  const log: RequestLogEntry[] = [];
  let rowCount = options.rowCount;
  let latency = options.latency ?? 150;

  function load(request: LoadRequest): Promise<LoadResult<AuditEvent>> {
    const entry: RequestLogEntry = {
      start: request.start,
      end: request.end,
      sort: request.sort ? `${request.sort.column}:${request.sort.direction}` : 'none',
      aborted: false,
    };
    log.push(entry);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const ascending = request.sort?.column === 'time' && request.sort.direction === 'ascending';
        const rows: AuditEvent[] = [];
        for (let i = request.start; i < Math.min(request.end, rowCount); i++) {
          rows.push(event(ascending ? rowCount - 1 - i : i));
        }
        resolve({ rows, rowCount });
      }, latency);
      request.signal.addEventListener('abort', () => {
        clearTimeout(timer);
        entry.aborted = true;
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  }

  return {
    load,
    log,
    setLatency: (ms: number) => {
      latency = ms;
    },
    setRowCount: (n: number) => {
      rowCount = n;
    },
  };
}
