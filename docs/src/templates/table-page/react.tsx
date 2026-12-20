/**
 * Table page template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace `initialCustomers` with rows from
 * your API, and the archive and delete handlers with real mutations.
 */
import { useMemo, useState } from 'react';
import {
  AppShell,
  Badge,
  Button,
  Checkbox,
  EmptyState,
  HStack,
  Heading,
  Icon,
  Link,
  Menu,
  Pagination,
  SearchInput,
  Select,
  SideNav,
  Stack,
  Table,
  Text,
  TopNav,
  useTableFilter,
  useTablePagination,
  useTableSelection,
  useTableSort,
} from '@var-ui/react';

type Status = 'active' | 'trial' | 'past-due' | 'archived';

type Customer = {
  id: string;
  name: string;
  email: string;
  plan: string;
  status: Status;
  seats: number;
  mrr: number;
};

const statusLabels: Record<Status, string> = {
  active: 'Active',
  trial: 'Trial',
  'past-due': 'Past due',
  archived: 'Archived',
};

const statusTones = {
  active: 'success',
  trial: 'info',
  'past-due': 'warning',
  archived: 'neutral',
} as const satisfies Record<Status, string>;

const statusOptions = [
  { value: 'all', label: 'All statuses' },
  ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
];

const initialCustomers: Customer[] = [
  {
    id: 'c01',
    name: 'Northwind Traders',
    email: 'ops@northwind.com',
    plan: 'Enterprise',
    status: 'active',
    seats: 120,
    mrr: 4800,
  },
  {
    id: 'c02',
    name: 'Globex',
    email: 'billing@globex.com',
    plan: 'Pro',
    status: 'active',
    seats: 34,
    mrr: 1360,
  },
  {
    id: 'c03',
    name: 'Initech',
    email: 'it@initech.com',
    plan: 'Pro',
    status: 'past-due',
    seats: 18,
    mrr: 720,
  },
  {
    id: 'c04',
    name: 'Umbrella Labs',
    email: 'admin@umbrella.io',
    plan: 'Enterprise',
    status: 'active',
    seats: 210,
    mrr: 8400,
  },
  {
    id: 'c05',
    name: 'Hooli',
    email: 'finance@hooli.com',
    plan: 'Starter',
    status: 'trial',
    seats: 5,
    mrr: 0,
  },
  {
    id: 'c06',
    name: 'Stark Industries',
    email: 'accounts@stark.com',
    plan: 'Enterprise',
    status: 'active',
    seats: 340,
    mrr: 13600,
  },
  {
    id: 'c07',
    name: 'Wayne Enterprises',
    email: 'it@wayne.com',
    plan: 'Enterprise',
    status: 'active',
    seats: 280,
    mrr: 11200,
  },
  {
    id: 'c08',
    name: 'Soylent',
    email: 'hello@soylent.co',
    plan: 'Starter',
    status: 'archived',
    seats: 3,
    mrr: 0,
  },
  {
    id: 'c09',
    name: 'Cyberdyne',
    email: 'ops@cyberdyne.ai',
    plan: 'Pro',
    status: 'active',
    seats: 42,
    mrr: 1680,
  },
  {
    id: 'c10',
    name: 'Tyrell Corp',
    email: 'billing@tyrell.com',
    plan: 'Pro',
    status: 'trial',
    seats: 12,
    mrr: 0,
  },
  {
    id: 'c11',
    name: 'Vandelay Imports',
    email: 'art@vandelay.com',
    plan: 'Starter',
    status: 'active',
    seats: 4,
    mrr: 96,
  },
  {
    id: 'c12',
    name: 'Acme Rockets',
    email: 'team@acmerockets.com',
    plan: 'Pro',
    status: 'past-due',
    seats: 22,
    mrr: 880,
  },
  {
    id: 'c13',
    name: 'Pied Piper',
    email: 'richard@piedpiper.com',
    plan: 'Starter',
    status: 'trial',
    seats: 6,
    mrr: 0,
  },
  {
    id: 'c14',
    name: 'Massive Dynamic',
    email: 'it@massivedynamic.com',
    plan: 'Enterprise',
    status: 'active',
    seats: 150,
    mrr: 6000,
  },
  {
    id: 'c15',
    name: 'Oscorp',
    email: 'finance@oscorp.com',
    plan: 'Pro',
    status: 'archived',
    seats: 0,
    mrr: 0,
  },
  {
    id: 'c16',
    name: 'Wonka Foods',
    email: 'orders@wonka.com',
    plan: 'Pro',
    status: 'active',
    seats: 27,
    mrr: 1080,
  },
  {
    id: 'c17',
    name: 'Gringotts',
    email: 'vault@gringotts.co.uk',
    plan: 'Enterprise',
    status: 'active',
    seats: 95,
    mrr: 3800,
  },
  {
    id: 'c18',
    name: 'Dunder Mifflin',
    email: 'michael@dundermifflin.com',
    plan: 'Starter',
    status: 'past-due',
    seats: 8,
    mrr: 192,
  },
  {
    id: 'c19',
    name: 'Monsters Inc',
    email: 'scare@monsters.com',
    plan: 'Pro',
    status: 'active',
    seats: 31,
    mrr: 1240,
  },
  {
    id: 'c20',
    name: 'Blue Sun',
    email: 'ops@bluesun.com',
    plan: 'Starter',
    status: 'trial',
    seats: 2,
    mrr: 0,
  },
  {
    id: 'c21',
    name: 'Aperture Science',
    email: 'glados@aperture.com',
    plan: 'Enterprise',
    status: 'active',
    seats: 64,
    mrr: 2560,
  },
  {
    id: 'c22',
    name: 'Black Mesa',
    email: 'it@blackmesa.gov',
    plan: 'Pro',
    status: 'archived',
    seats: 0,
    mrr: 0,
  },
  {
    id: 'c23',
    name: 'Prestige Worldwide',
    email: 'boats@prestige.com',
    plan: 'Starter',
    status: 'active',
    seats: 3,
    mrr: 72,
  },
  {
    id: 'c24',
    name: 'Sirius Cybernetics',
    email: 'complaints@sirius.com',
    plan: 'Pro',
    status: 'active',
    seats: 19,
    mrr: 760,
  },
  {
    id: 'c25',
    name: 'Rekall',
    email: 'memories@rekall.com',
    plan: 'Starter',
    status: 'trial',
    seats: 4,
    mrr: 0,
  },
];

const PAGE_SIZE = 10;
const COLUMN_COUNT = 7;

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export default function TablePageTemplate() {
  const [customers, setCustomers] = useState(initialCustomers);
  const [status, setStatus] = useState('all');

  // Search, then the status filter, then sort, then page: each hook takes the previous one's rows.
  const search = useTableFilter({ data: customers, searchKeys: ['name', 'email', 'plan'] });
  const filtered = useMemo(
    () =>
      status === 'all'
        ? search.filteredData
        : search.filteredData.filter((row) => row.status === status),
    [search.filteredData, status],
  );
  const sort = useTableSort({
    data: filtered,
    defaultSort: { column: 'name', direction: 'ascending' },
  });
  const pagination = useTablePagination({ data: sort.sortedData, pageSize: PAGE_SIZE });
  const selection = useTableSelection({
    data: filtered,
    getRowId: (row) => row.id,
    multiple: true,
  });

  const selectedCount = selection.value.length;
  const allSelected = filtered.length > 0 && selectedCount === filtered.length;
  const firstRow = (pagination.page - 1) * PAGE_SIZE + 1;
  const lastRow = Math.min(pagination.page * PAGE_SIZE, filtered.length);

  // A new filter starts over: back to page one, nothing selected.
  function changeQuery(query: string) {
    search.onQueryChange(query);
    pagination.setPage(1);
    selection.clear();
  }

  function changeStatus(next: string | null) {
    setStatus(next ?? 'all');
    pagination.setPage(1);
    selection.clear();
  }

  function clearFilters() {
    changeQuery('');
    changeStatus('all');
  }

  function archive(ids: string[]) {
    setCustomers((rows) =>
      rows.map((row) => (ids.includes(row.id) ? { ...row, status: 'archived' } : row)),
    );
    selection.clear();
  }

  function remove(ids: string[]) {
    setCustomers((rows) => rows.filter((row) => !ids.includes(row.id)));
    selection.clear();
  }

  function sortableColumn(column: keyof Customer) {
    const direction =
      sort.sortDescriptor?.column === column ? sort.sortDescriptor.direction : ('none' as const);
    return {
      allowsSorting: true,
      sortDirection: direction,
      onSort: () =>
        sort.onSortChange({
          column,
          direction: direction === 'ascending' ? 'descending' : 'ascending',
        }),
    };
  }

  return (
    <AppShell
      contentPadding="lg"
      topNav={
        <TopNav
          heading={<TopNav.Heading heading="Acme" headingHref="/" />}
          endContent={<Button size="sm">Invite</Button>}
        >
          <TopNav.Item label="Dashboard" href="/dashboard" />
          <TopNav.Item label="Customers" href="/customers" selected />
          <TopNav.Item label="Reports" href="/reports" />
        </TopNav>
      }
      sideNav={
        <SideNav
          collapsible
          header={<SideNav.Heading heading="Workspace" subheading="Acme Inc." />}
        >
          <SideNav.Section title="Customers">
            <SideNav.Item label="All customers" href="/customers" icon="component" selected />
            <SideNav.Item label="Starred" href="/customers/starred" icon="star" />
            <SideNav.Item label="Recent" href="/customers/recent" icon="clock" />
          </SideNav.Section>
          <SideNav.Section title="Workspace">
            <SideNav.Item label="Settings" href="/settings" icon="wrench" />
          </SideNav.Section>
        </SideNav>
      }
    >
      <Stack gap="lg">
        <HStack justify="between" wrap>
          <Stack gap="xxs">
            <Heading level={1}>Customers</Heading>
            <Text tone="secondary">{customers.length} accounts across every plan.</Text>
          </Stack>
          <Button tone="accent" appearance="solid">
            Add customer
          </Button>
        </HStack>

        <HStack justify="between" gap="sm" wrap>
          <HStack gap="sm" wrap>
            <SearchInput
              value={search.query}
              onValueChange={changeQuery}
              placeholder="Search customers…"
              aria-label="Search customers"
            />
            <Select
              aria-label="Status"
              options={statusOptions}
              value={status}
              onValueChange={changeStatus}
            />
          </HStack>
          {selectedCount > 0 ? (
            <HStack gap="sm">
              <Text size="sm" weight="medium">
                {selectedCount} selected
              </Text>
              <Button size="sm" onClick={() => archive(selection.value)}>
                Archive
              </Button>
              <Button size="sm" tone="danger" onClick={() => remove(selection.value)}>
                Delete
              </Button>
              <Button size="sm" appearance="ghost" onClick={selection.clear}>
                Clear
              </Button>
            </HStack>
          ) : null}
        </HStack>

        <Table highlightOnHover minWidth="48rem" aria-label="Customers">
          <Table.Header>
            <Table.Row>
              <Table.Column>
                <Checkbox
                  aria-label="Select all customers"
                  checked={allSelected}
                  indeterminate={selectedCount > 0 && !allSelected}
                  disabled={filtered.length === 0}
                  onCheckedChange={(checked) =>
                    checked ? selection.selectAll() : selection.clear()
                  }
                />
              </Table.Column>
              <Table.Column rowHeader {...sortableColumn('name')}>
                Customer
              </Table.Column>
              <Table.Column>Plan</Table.Column>
              <Table.Column>Status</Table.Column>
              <Table.Column align="end">Seats</Table.Column>
              <Table.Column align="end" {...sortableColumn('mrr')}>
                MRR
              </Table.Column>
              <Table.Column>Actions</Table.Column>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {pagination.pageData.length === 0 ? (
              <Table.Row>
                <Table.Cell colSpan={COLUMN_COUNT}>
                  <EmptyState
                    icon={<Icon name="search" size="lg" />}
                    title="No customers match"
                    description="Try a different search or status, or clear the filters."
                    action={<Button onClick={clearFilters}>Clear filters</Button>}
                  />
                </Table.Cell>
              </Table.Row>
            ) : (
              pagination.pageData.map((row) => (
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
                      <Link href={`/customers/${row.id}`}>{row.name}</Link>
                      <Text size="sm" tone="secondary">
                        {row.email}
                      </Text>
                    </Stack>
                  </Table.Cell>
                  <Table.Cell>{row.plan}</Table.Cell>
                  <Table.Cell>
                    <Badge tone={statusTones[row.status]}>{statusLabels[row.status]}</Badge>
                  </Table.Cell>
                  <Table.Cell align="end">{row.seats}</Table.Cell>
                  <Table.Cell align="end">{currency.format(row.mrr)}</Table.Cell>
                  <Table.Cell>
                    <Menu.Overflow
                      aria-label={`Actions for ${row.name}`}
                      sections={[
                        {
                          items: [
                            {
                              id: 'view',
                              label: 'View',
                              icon: 'eye',
                              href: `/customers/${row.id}`,
                            },
                            {
                              id: 'copy',
                              label: 'Copy email',
                              icon: 'copy',
                              onAction: () => navigator.clipboard?.writeText(row.email),
                            },
                            {
                              id: 'archive',
                              label: 'Archive',
                              onAction: () => archive([row.id]),
                              disabled: row.status === 'archived',
                            },
                          ],
                        },
                        {
                          items: [
                            {
                              id: 'delete',
                              label: 'Delete',
                              danger: true,
                              onAction: () => remove([row.id]),
                            },
                          ],
                        },
                      ]}
                    />
                  </Table.Cell>
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>

        {filtered.length > 0 ? (
          <HStack justify="between" wrap>
            <Text size="sm" tone="secondary">
              Showing {firstRow}–{lastRow} of {filtered.length}
            </Text>
            <Pagination
              page={pagination.page}
              onValueChange={pagination.setPage}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
            />
          </HStack>
        ) : null}
      </Stack>
    </AppShell>
  );
}
