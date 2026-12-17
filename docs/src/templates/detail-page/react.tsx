/**
 * Detail page template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace `customer`, `contacts` and `activity`
 * with the record you load, and the actions with your own.
 */
import {
  AppShell,
  Avatar,
  Badge,
  Breadcrumbs,
  Button,
  Card,
  DescriptionList,
  Grid,
  HStack,
  Heading,
  Link,
  Menu,
  SideNav,
  Stack,
  Tabs,
  Text,
  Timeline,
  TopNav,
} from '@var-ui/react';

const customer = {
  id: 'c01',
  name: 'Northwind Traders',
  status: 'Active',
  plan: 'Enterprise',
  owner: 'Grace Hopper',
  email: 'ops@northwind.com',
  website: 'https://northwind.example.com',
  region: 'eu-west-1',
  seats: '120 of 150',
  mrr: '$4,800',
  renews: 'March 1, 2027',
  customerSince: 'June 2023',
};

const contacts = [
  { id: 'ada', name: 'Ada Lovelace', role: 'Head of operations', email: 'ada@northwind.com' },
  { id: 'alan', name: 'Alan Turing', role: 'Engineering lead', email: 'alan@northwind.com' },
  { id: 'katherine', name: 'Katherine Johnson', role: 'Finance', email: 'katherine@northwind.com' },
];

const activity = [
  {
    id: 'seats',
    title: 'Added 20 seats',
    description: 'Ada Lovelace raised the seat limit to 150.',
    timestamp: '2 hours ago',
    icon: 'check',
  },
  {
    id: 'invoice',
    title: 'Invoice paid',
    description: 'INV-2041 for $4,800.',
    timestamp: 'Yesterday',
    icon: 'success',
    tone: 'success',
  },
  {
    id: 'ticket',
    title: 'Support ticket closed',
    description: 'SSO login loop, resolved by Grace Hopper.',
    timestamp: '3 days ago',
    icon: 'info',
  },
  {
    id: 'upgrade',
    title: 'Upgraded to Enterprise',
    description: 'Moved from Pro after a 30-day trial.',
    timestamp: 'Last month',
    icon: 'star',
  },
] as const;

function ActivityTimeline() {
  return (
    <Timeline>
      {activity.map((event) => (
        <Timeline.Item
          key={event.id}
          title={event.title}
          description={event.description}
          timestamp={event.timestamp}
          icon={event.icon}
          tone={'tone' in event ? event.tone : undefined}
        />
      ))}
    </Timeline>
  );
}

export default function DetailPageTemplate() {
  const overview = (
    <Grid columns={{ base: 1, lg: 2 }} gap="lg">
      <Card title="Details">
        <DescriptionList columns="single" labelPosition="start">
          <DescriptionList.Item label="Plan">{customer.plan}</DescriptionList.Item>
          <DescriptionList.Item label="Seats">{customer.seats}</DescriptionList.Item>
          <DescriptionList.Item label="MRR">{customer.mrr}</DescriptionList.Item>
          <DescriptionList.Item label="Renews">{customer.renews}</DescriptionList.Item>
          <DescriptionList.Item label="Region">{customer.region}</DescriptionList.Item>
          <DescriptionList.Item label="Account owner">
            <HStack gap="xs">
              <Avatar name={customer.owner} size="sm" />
              {customer.owner}
            </HStack>
          </DescriptionList.Item>
          <DescriptionList.Item label="Email">
            <Link href={`mailto:${customer.email}`}>{customer.email}</Link>
          </DescriptionList.Item>
        </DescriptionList>
      </Card>
      <Card title="Recent activity">
        <ActivityTimeline />
      </Card>
    </Grid>
  );

  const people = (
    <Grid gap="md">
      {contacts.map((contact) => (
        <Card key={contact.id}>
          <HStack gap="sm">
            <Avatar name={contact.name} />
            <Stack gap="none">
              <Text weight="medium">{contact.name}</Text>
              <Text size="sm" tone="secondary">
                {contact.role}
              </Text>
              <Link href={`mailto:${contact.email}`}>{contact.email}</Link>
            </Stack>
          </HStack>
        </Card>
      ))}
    </Grid>
  );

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
        <Breadcrumbs
          items={[
            { id: 'customers', label: 'Customers', href: '/customers' },
            { id: 'current', label: customer.name },
          ]}
        />

        <HStack justify="between" gap="md" wrap>
          <HStack gap="md">
            <Avatar name={customer.name} size="lg" />
            <Stack gap="xxs">
              <HStack gap="sm" wrap>
                <Heading level={1}>{customer.name}</Heading>
                <Badge tone="success">{customer.status}</Badge>
              </HStack>
              <Text tone="secondary">
                {customer.plan} customer since {customer.customerSince}
              </Text>
            </Stack>
          </HStack>
          <HStack gap="sm">
            <Button href={customer.website} appearance="outline">
              Visit website
            </Button>
            <Button tone="accent" appearance="solid">
              Edit
            </Button>
            <Menu.Overflow
              aria-label="More actions"
              sections={[
                {
                  items: [
                    { id: 'copy', label: 'Copy customer ID', icon: 'copy' },
                    { id: 'star', label: 'Star', icon: 'star' },
                    { id: 'archive', label: 'Archive' },
                  ],
                },
                { items: [{ id: 'delete', label: 'Delete customer', danger: true }] },
              ]}
            />
          </HStack>
        </HStack>

        <Tabs
          tabs={[
            { value: 'overview', label: 'Overview', content: overview },
            { value: 'people', label: 'People', content: people },
            { value: 'activity', label: 'Activity', content: <ActivityTimeline /> },
          ]}
        />
      </Stack>
    </AppShell>
  );
}
