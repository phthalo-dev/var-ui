/**
 * Table page: a searchable, filterable, sortable list with row selection, bulk actions and paging.
 *
 * The rows flow through one pipeline: the status `Select` and the `SearchInput` filter them,
 * `useTableSort` orders them from the sortable column headers, and `useTablePagination` slices
 * the current page. `useTableSelection` tracks the checked rows; while any are checked, a
 * `Toolbar` above the table shows the count and the bulk actions. Swap the inline `CUSTOMERS`
 * for your data source and keep the hooks.
 *
 * Scaffold it with `npx @var-ui/cli template table-page src/TablePagePage.tsx`.
 */
import { useMemo, useState } from 'react';
import {
  AppShell,
  Avatar,
  Badge,
  Button,
  Checkbox,
  Heading,
  HStack,
  MobileNav,
  Pagination,
  SearchInput,
  Select,
  SideNav,
  Stack,
  Table,
  Text,
  Toolbar,
  TopNav,
  useTablePagination,
  useTableSelection,
  useTableSort,
} from '@var-ui/react';

type Status = 'active' | 'trial' | 'past-due' | 'churned';

type Customer = {
  id: string;
  name: string;
  email: string;
  plan: string;
  status: Status;
  seats: number;
  joined: string;
};

const STATUS: Record<Status, { label: string; tone: 'success' | 'info' | 'warning' | 'neutral' }> =
  {
    active: { label: 'Active', tone: 'success' },
    trial: { label: 'Trial', tone: 'info' },
    'past-due': { label: 'Past due', tone: 'warning' },
    churned: { label: 'Churned', tone: 'neutral' },
  };

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  ...Object.entries(STATUS).map(([value, { label }]) => ({ value, label })),
];

// prettier-ignore
const NAMES = [
  'Northwind', 'Globex', 'Initech', 'Umbrella', 'Hooli', 'Stark Labs', 'Wayne Freight',
  'Acme Mills', 'Soylent', 'Vandelay', 'Cyberdyne', 'Tyrell', 'Wonka Foods', 'Pied Piper',
  'Gringotts', 'Monarch', 'Oscorp', 'Aperture', 'Blue Sun', 'Duff', 'Massive Dynamic',
  'Nakatomi', 'Prestige', 'Sterling Cooper', 'Virtucon',
];
const STATUSES: Status[] = ['active', 'active', 'trial', 'past-due', 'active', 'churned'];
const PLANS = ['Starter', 'Team', 'Business', 'Enterprise'];

const CUSTOMERS: Customer[] = NAMES.map((name, index) => ({
  id: `cus_${String(index + 1).padStart(3, '0')}`,
  name,
  email: `billing@${name.toLowerCase().replace(/\s+/g, '')}.com`,
  plan: PLANS[index % PLANS.length]!,
  status: STATUSES[index % STATUSES.length]!,
  seats: ((index * 7) % 40) + 3,
  joined: `2026-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}`,
}));

const COLUMNS: { key: keyof Customer; label: string; align?: 'end' }[] = [
  { key: 'name', label: 'Customer' },
  { key: 'plan', label: 'Plan' },
  { key: 'status', label: 'Status' },
  { key: 'seats', label: 'Seats', align: 'end' },
  { key: 'joined', label: 'Joined', align: 'end' },
];

const PAGE_SIZE = 8;

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'page' },
  { id: 'customers', label: 'Customers', icon: 'component' },
  { id: 'activity', label: 'Activity', icon: 'clock' },
  { id: 'settings', label: 'Settings', icon: 'wrench' },
];

const getRowId = (row: Customer) => row.id;

export default function TablePagePage() {
  const [rows, setRows] = useState(CUSTOMERS);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (row) =>
        (status === 'all' || row.status === status) &&
        (q === '' || row.name.toLowerCase().includes(q) || row.email.includes(q)),
    );
  }, [rows, query, status]);

  const sort = useTableSort({
    data: filtered,
    defaultSort: { column: 'name', direction: 'ascending' },
  });
  const paging = useTablePagination({
    data: sort.sortedData,
    pageSize: PAGE_SIZE,
    page,
    onPageChange: setPage,
  });
  const selection = useTableSelection({ data: filtered, getRowId, multiple: true });

  const pageIds = paging.pageData.map(getRowId);
  const pageSelected = pageIds.filter(selection.isSelected).length;
  const first = filtered.length === 0 ? 0 : (paging.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(paging.page * PAGE_SIZE, filtered.length);

  function togglePage(checked: boolean) {
    const others = selection.value.filter((id) => !pageIds.includes(id));
    selection.setValue(checked ? [...others, ...pageIds] : others);
  }

  function removeSelected() {
    const selected = new Set(selection.value);
    setRows((current) => current.filter((row) => !selected.has(row.id)));
    selection.clear();
  }

  const sections = (
    <SideNav.Section title="Workspace">
      {NAV.map((item) => (
        <SideNav.Item
          key={item.id}
          label={item.label}
          icon={item.icon}
          selected={item.id === 'customers'}
          href="#"
        />
      ))}
    </SideNav.Section>
  );

  return (
    <AppShell
      contentPadding="lg"
      topNav={
        <TopNav
          heading={<TopNav.Heading heading="Acme" headingHref="/" />}
          endContent={
            <HStack gap="sm" align="center">
              <MobileNav.Toggle />
              <Avatar name="Jamie Rivera" size="sm" />
            </HStack>
          }
        />
      }
      sideNav={<SideNav header={<SideNav.Heading heading="Acme" />}>{sections}</SideNav>}
      mobileNav={<MobileNav header="Acme">{sections}</MobileNav>}
    >
      <Stack gap="lg">
        <HStack justify="between" align="center" gap="md" wrap>
          <Stack gap="xs">
            <Heading level={1} size="lg">
              Customers
            </Heading>
            <Text tone="secondary">{rows.length} accounts on paid and trial plans.</Text>
          </Stack>
          <Button tone="accent" appearance="solid">
            Add customer
          </Button>
        </HStack>

        <HStack gap="md" align="end" wrap>
          <SearchInput
            aria-label="Search customers"
            placeholder="Search by name or email…"
            value={query}
            onValueChange={(next) => {
              setQuery(next);
              setPage(1);
            }}
          />
          <Select
            label="Status"
            options={STATUS_OPTIONS}
            value={status}
            onValueChange={(next: string | null) => {
              setStatus(next ?? 'all');
              setPage(1);
            }}
          />
        </HStack>

        {selection.value.length > 0 ? (
          <Toolbar
            label="Bulk actions"
            size="sm"
            startContent={<Text weight="medium">{selection.value.length} selected</Text>}
            endContent={
              <>
                <Button onClick={selection.clear}>Clear</Button>
                <Button onClick={removeSelected}>Archive</Button>
                <Button tone="danger" onClick={removeSelected}>
                  Delete
                </Button>
              </>
            }
          />
        ) : null}

        <Table aria-label="Customers" bordered highlightOnHover minWidth="44rem">
          <Table.Header>
            <Table.Row>
              <Table.Column width="2.5rem">
                <Checkbox
                  aria-label="Select all on this page"
                  checked={pageIds.length > 0 && pageSelected === pageIds.length}
                  indeterminate={pageSelected > 0 && pageSelected < pageIds.length}
                  onCheckedChange={togglePage}
                />
              </Table.Column>
              {COLUMNS.map((column) => {
                const active = sort.sortDescriptor?.column === column.key;
                const direction = active ? sort.sortDescriptor!.direction : 'none';
                return (
                  <Table.Column
                    key={column.key}
                    align={column.align}
                    rowHeader={column.key === 'name'}
                    allowsSorting
                    sortDirection={direction}
                    onSort={() =>
                      sort.onSortChange({
                        column: column.key,
                        direction: direction === 'ascending' ? 'descending' : 'ascending',
                      })
                    }
                  >
                    {column.label}
                  </Table.Column>
                );
              })}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {paging.pageData.map((row) => (
              <Table.Row key={row.id} selected={selection.isSelected(row.id)}>
                <Table.Cell>
                  <Checkbox
                    aria-label={`Select ${row.name}`}
                    checked={selection.isSelected(row.id)}
                    onCheckedChange={() => selection.toggle(row.id)}
                  />
                </Table.Cell>
                <Table.Cell rowHeader>
                  <Stack gap="none">
                    <Text weight="medium">{row.name}</Text>
                    <Text size="sm" tone="secondary">
                      {row.email}
                    </Text>
                  </Stack>
                </Table.Cell>
                <Table.Cell>{row.plan}</Table.Cell>
                <Table.Cell>
                  <Badge tone={STATUS[row.status].tone}>{STATUS[row.status].label}</Badge>
                </Table.Cell>
                <Table.Cell align="end">{row.seats}</Table.Cell>
                <Table.Cell align="end">{row.joined}</Table.Cell>
              </Table.Row>
            ))}
            {filtered.length === 0 ? (
              <Table.Row>
                <Table.Cell colSpan={COLUMNS.length + 1} align="center">
                  <Text tone="secondary">No customers match these filters.</Text>
                </Table.Cell>
              </Table.Row>
            ) : null}
          </Table.Body>
        </Table>

        <HStack justify="between" align="center" gap="md" wrap>
          <Text size="sm" tone="secondary">
            Showing {first}–{last} of {filtered.length}
          </Text>
          <Pagination
            page={paging.page}
            onValueChange={paging.setPage}
            totalPages={paging.totalPages}
          />
        </HStack>
      </Stack>
    </AppShell>
  );
}
