/**
 * Detail page: one record with breadcrumbs, a header with actions, and tabs for overview and activity.
 *
 * A customer record inside the app shell. The header holds the record's name, its status badge,
 * the main actions as buttons and the rarer ones in an overflow `Menu`; archiving from the menu
 * updates the badge. The Overview tab shows the record's fields in `DescriptionList`s, and the
 * Activity tab shows its history as a `Timeline`.
 *
 * Scaffold it with `npx @var-ui/cli template detail-page src/DetailPagePage.tsx`.
 */
import { useState } from 'react';
import {
  AppShell,
  Avatar,
  Badge,
  Breadcrumbs,
  Button,
  Card,
  DescriptionList,
  Grid,
  Heading,
  HStack,
  Menu,
  MobileNav,
  SideNav,
  Stack,
  Tabs,
  Text,
  Timeline,
  TopNav,
} from '@var-ui/react';

type NavItem = { id: string; label: string; icon: string };

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Workspace',
    items: [
      { id: 'home', label: 'Home', icon: 'page' },
      { id: 'customers', label: 'Customers', icon: 'star' },
      { id: 'activity', label: 'Activity', icon: 'clock' },
    ],
  },
  {
    title: 'Account',
    items: [{ id: 'settings', label: 'Settings', icon: 'wrench' }],
  },
];

const CUSTOMER = { name: 'Northwind Traders', id: 'CUS-1042' };

const DETAILS = [
  { id: 'owner', label: 'Account owner', value: 'Jamie Rivera' },
  { id: 'email', label: 'Billing email', value: 'billing@northwind.example' },
  { id: 'region', label: 'Region', value: 'Europe (Frankfurt)' },
  { id: 'created', label: 'Customer since', value: 'March 4, 2024' },
];

const BILLING = [
  { id: 'plan', label: 'Plan', value: 'Enterprise, annual' },
  { id: 'mrr', label: 'Monthly revenue', value: '$6,400' },
  { id: 'seats', label: 'Seats', value: '120 of 150 used' },
  { id: 'renewal', label: 'Renews', value: 'March 4, 2027' },
];

const EVENTS = [
  {
    title: 'Invoice paid',
    description: 'INV-2041 for $6,400',
    timestamp: 'Today, 09:12',
    icon: 'success',
  },
  {
    title: 'Seats added',
    description: '20 seats added by Priya Shah',
    timestamp: 'Dec 2',
    icon: 'arrowUp',
  },
  {
    title: 'Support ticket closed',
    description: 'SSO login loop on Safari',
    timestamp: 'Nov 18',
    icon: 'check',
  },
  {
    title: 'Plan changed',
    description: 'Pro to Enterprise',
    timestamp: 'Mar 4, 2025',
    icon: 'star',
  },
];

export default function DetailPagePage() {
  const [page, setPage] = useState('customers');
  const [archived, setArchived] = useState(false);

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

  const overview = (
    <Grid columns={{ base: 1, lg: 2 }} gap="md">
      <Card title="Details" headingLevel={2}>
        <DescriptionList items={DETAILS} />
      </Card>
      <Card title="Billing" headingLevel={2}>
        <DescriptionList items={BILLING} />
      </Card>
    </Grid>
  );

  const activity = (
    <Card title="History" headingLevel={2}>
      <Timeline>
        {EVENTS.map((event) => (
          <Timeline.Item key={event.title} {...event} />
        ))}
      </Timeline>
    </Card>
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
        <Stack gap="sm">
          <Breadcrumbs
            items={[
              { id: 'customers', label: 'Customers', href: '#' },
              { id: 'customer', label: CUSTOMER.name },
            ]}
          />
          <HStack justify="between" align="center" gap="md" wrap>
            <HStack gap="md" align="center">
              <Avatar name={CUSTOMER.name} size="lg" />
              <Stack gap="xxs">
                <HStack gap="sm" align="center">
                  <Heading level={1} size="lg">
                    {CUSTOMER.name}
                  </Heading>
                  <Badge tone={archived ? 'neutral' : 'success'}>
                    {archived ? 'Archived' : 'Active'}
                  </Badge>
                </HStack>
                <Text size="sm" tone="secondary" mono>
                  {CUSTOMER.id}
                </Text>
              </Stack>
            </HStack>
            <HStack gap="sm" align="center">
              <Button appearance="outline">Edit</Button>
              <Button>New invoice</Button>
              <Menu.Overflow
                aria-label="More customer actions"
                placement="bottom end"
                sections={[
                  {
                    items: [
                      { id: 'copy', label: 'Copy customer ID', icon: 'copy' },
                      { id: 'export', label: 'Export data', icon: 'arrowDown' },
                    ],
                  },
                  {
                    items: [
                      {
                        id: 'archive',
                        label: archived ? 'Restore' : 'Archive',
                        onAction: () => setArchived((value) => !value),
                      },
                      { id: 'delete', label: 'Delete customer…', danger: true },
                    ],
                  },
                ]}
              />
            </HStack>
          </HStack>
        </Stack>

        <Tabs
          tabs={[
            { value: 'overview', label: 'Overview', content: overview },
            { value: 'activity', label: 'Activity', content: activity },
          ]}
        />
      </Stack>
    </AppShell>
  );
}
