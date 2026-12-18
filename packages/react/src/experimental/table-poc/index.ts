// Proof of concept for RFC 0461 (rfcs/0461-table-at-scale.md). Not part of the public API:
// nothing here is exported from `@var-ui/react`.
export { Table, type TableProps } from './Table';
export { useDataTable, type DataTableModel, type UseDataTableOptions } from './useDataTable';
export { AuditLogDemo, auditColumns } from './AuditLogDemo';
export { createMockAuditApi, type AuditEvent } from './mockAuditApi';
