/**
 * Dashboard: stat cards, a goal meter, recent activity and a small table inside the app shell.
 *
 * The page body is a stack of responsive grids. The four stat cards sit in a `Grid` that goes from
 * one column on phones to two, then four, on wider screens; below them the goal meter and the
 * activity timeline share a row, and a full-width card holds the top-accounts table. Each card's
 * title is a level-2 heading under the page's level-1 heading.
 *
 * Scaffold it with `npx @var-ui/cli template dashboard src/DashboardPage.tsx`.
 */
import { useState } from 'react';
import {
  AppShell,
  Avatar,
  Badge,
  Button,
  Card,
  Grid,
  Heading,
  HStack,
  Meter,
  MobileNav,
  SideNav,
  Stack,
  Table,
  Text,
  Timeline,
  TopNav,
} from '@var-ui/react';

type NavItem = { id: string; label: string; icon: string };

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'page' },
      { id: 'projects', label: 'Projects', icon: 'component' },
      { id: 'activity', label: 'Activity', icon: 'clock' },
    ],
  },
  {
    title: 'Account',
    items: [
      { id: 'favourites', label: 'Favourites', icon: 'star' },
      { id: 'settings', label: 'Settings', icon: 'wrench' },
    ],
  },
];

const STATS = [
  { label: 'Revenue', value: '$48,250', delta: '+12%', tone: 'success', note: 'vs. last month' },
  { label: 'Active users', value: '2,431', delta: '+4%', tone: 'success', note: 'vs. last month' },
  { label: 'Churn', value: '1.8%', delta: '+0.3%', tone: 'danger', note: 'vs. last month' },
  { label: 'Open tickets', value: '37', delta: '−9', tone: 'success', note: 'since Monday' },
] as const;

const ACTIVITY = [
  {
    title: 'Invoice paid',
    description: 'Northwind settled INV-2041 ($6,400)',
    timestamp: '10 min ago',
    icon: 'success',
  },
  {
    title: 'Plan upgraded',
    description: 'Globex moved from Starter to Pro',
    timestamp: '2 hours ago',
    icon: 'arrowUp',
  },
  {
    title: 'Ticket escalated',
    description: 'Initech: export fails on large files',
    timestamp: 'Yesterday',
    icon: 'warning',
  },
  {
    title: 'New signup',
    description: 'Umbrella Labs started a trial',
    timestamp: '2 days ago',
    icon: 'star',
  },
];

type Account = { name: string; plan: string; status: string; mrr: string };

const ACCOUNTS: Account[] = [
  { name: 'Northwind', plan: 'Enterprise', status: 'Active', mrr: '$6,400' },
  { name: 'Globex', plan: 'Pro', status: 'Active', mrr: '$2,150' },
  { name: 'Initech', plan: 'Pro', status: 'At risk', mrr: '$1,980' },
  { name: 'Umbrella Labs', plan: 'Trial', status: 'Trial', mrr: '$0' },
];

const STATUS_TONE = { Active: 'success', 'At risk': 'warning', Trial: 'info' } as const;

export default function DashboardPage() {
  const [page, setPage] = useState('dashboard');

  // One tree for both the side nav and the mobile drawer.
  const sections = NAV.map((section) => (
    <SideNav.Section key={section.title} title={section.title}>
      {section.items.map((item) => (
        <SideNav.Item
          key={item.id}
          label={item.label}
          icon={item.icon}
          selected={page === item.id}
          onClick={() => setPage(item.id)}
        />
      ))}
    </SideNav.Section>
  ));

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
        >
          <TopNav.Item label="Product" href="#" selected />
          <TopNav.Item label="Docs" href="#" />
        </TopNav>
      }
      sideNav={
        <SideNav header={<SideNav.Heading heading="Acme" superheading="Workspace" />} collapsible>
          {sections}
        </SideNav>
      }
      mobileNav={<MobileNav header="Acme">{sections}</MobileNav>}
    >
      <Stack gap="lg">
        <HStack justify="between" align="center" gap="md" wrap>
          <Stack gap="xxs">
            <Heading level={1} size="lg">
              Dashboard
            </Heading>
            <Text tone="secondary">Your workspace at a glance for March.</Text>
          </Stack>
          <HStack gap="sm">
            <Button appearance="outline">Export</Button>
            <Button>New report</Button>
          </HStack>
        </HStack>

        <Grid columns={{ base: 1, sm: 2, lg: 4 }} gap="md">
          {STATS.map((stat) => (
            <Card
              key={stat.label}
              title={stat.label}
              headingLevel={2}
              titleEnd={<Badge tone={stat.tone}>{stat.delta}</Badge>}
            >
              <Stack gap="xxs">
                <Text size="xl" weight="semibold">
                  {stat.value}
                </Text>
                <Text size="sm" tone="secondary">
                  {stat.note}
                </Text>
              </Stack>
            </Card>
          ))}
        </Grid>

        <Grid columns={{ base: 1, lg: 2 }} gap="md">
          <Card title="Quarterly goal" headingLevel={2} description="New revenue toward Q1 target">
            <Stack gap="md">
              <Meter label="$144,750 of $200,000" value={72} low={40} high={70} optimum={100} />
              <Text size="sm" tone="secondary">
                18 days left in the quarter. At the current pace you reach the target on March 27.
              </Text>
            </Stack>
          </Card>
          <Card title="Recent activity" headingLevel={2}>
            <Timeline size="sm">
              {ACTIVITY.map((event) => (
                <Timeline.Item key={event.title} {...event} />
              ))}
            </Timeline>
          </Card>
        </Grid>

        <Card
          title="Top accounts"
          headingLevel={2}
          titleEnd={
            <Button size="sm" appearance="ghost">
              View all
            </Button>
          }
        >
          <Table<Account>
            aria-label="Top accounts"
            density="compact"
            minWidth="32rem"
            columns={[
              { key: 'name', header: 'Account', rowHeader: true },
              { key: 'plan', header: 'Plan' },
              { key: 'status', header: 'Status' },
              { key: 'mrr', header: 'MRR', align: 'end' },
            ]}
            data={ACCOUNTS}
            getRowId={(row) => row.name}
            renderCell={(column, row) =>
              column.key === 'status' ? (
                <Badge tone={STATUS_TONE[row.status as keyof typeof STATUS_TONE]}>
                  {row.status}
                </Badge>
              ) : (
                row[column.key]
              )
            }
          />
        </Card>
      </Stack>
    </AppShell>
  );
}
