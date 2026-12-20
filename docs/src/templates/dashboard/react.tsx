/**
 * Dashboard template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace the sample figures, activity and
 * deployments with data from your API.
 */
import {
  AppShell,
  Badge,
  Button,
  Card,
  Grid,
  HStack,
  Heading,
  Meter,
  SideNav,
  Stack,
  Table,
  Text,
  Timeline,
  TopNav,
} from '@var-ui/react';

const stats = [
  { label: 'Monthly revenue', value: '$48,210', change: '+12%', trend: 'success' },
  { label: 'Active users', value: '2,431', change: '+4%', trend: 'success' },
  { label: 'Open issues', value: '37', change: '+9', trend: 'warning' },
  { label: 'Churn', value: '1.8%', change: '-0.3%', trend: 'success' },
] as const;

const usage = [
  { label: 'API requests', value: 72, valueLabel: '720k of 1M' },
  { label: 'Storage', value: 41, valueLabel: '41 of 100 GB' },
  { label: 'Seats', value: 92, valueLabel: '23 of 25' },
];

const activity = [
  {
    title: 'Invoice paid',
    description: 'Globex paid invoice #1042',
    timestamp: '10 min ago',
    icon: 'success',
  },
  {
    title: 'Deploy started',
    description: 'Atlas to production',
    timestamp: '1 hour ago',
    icon: 'clock',
  },
  {
    title: 'Member invited',
    description: 'Grace joined as Editor',
    timestamp: 'Yesterday',
    icon: 'star',
  },
] as const;

const deployments = [
  { project: 'Atlas', environment: 'Production', status: 'Live', updated: '1 hour ago' },
  { project: 'Beacon', environment: 'Staging', status: 'Building', updated: '3 hours ago' },
  { project: 'Compass', environment: 'Production', status: 'Failed', updated: 'Yesterday' },
  { project: 'Atlas', environment: 'Preview', status: 'Live', updated: '2 days ago' },
];

const statusTone = { Live: 'success', Building: 'warning', Failed: 'danger' } as const;

export default function DashboardTemplate() {
  return (
    <AppShell
      contentPadding="lg"
      topNav={
        <TopNav
          heading={<TopNav.Heading heading="Acme" headingHref="/" />}
          endContent={<Button size="sm">New project</Button>}
        >
          <TopNav.Item label="Dashboard" href="/" selected />
          <TopNav.Item label="Projects" href="/projects" />
          <TopNav.Item label="Reports" href="/reports" />
        </TopNav>
      }
      sideNav={
        <SideNav
          collapsible
          header={<SideNav.Heading heading="Workspace" subheading="Acme Inc." />}
        >
          <SideNav.Section title="Overview">
            <SideNav.Item label="Dashboard" href="/" icon="palette" selected />
            <SideNav.Item label="Projects" href="/projects" icon="component" />
            <SideNav.Item label="Activity" href="/activity" icon="clock" />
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
            <Heading level={1}>Dashboard</Heading>
            <Text tone="secondary">How Acme is doing this month.</Text>
          </Stack>
          <Button>Export report</Button>
        </HStack>

        <Grid columns={{ base: 1, sm: 2, lg: 4 }} gap="md">
          {stats.map((stat) => (
            <Card
              key={stat.label}
              title={stat.label}
              titleEnd={<Badge tone={stat.trend}>{stat.change}</Badge>}
            >
              <Stack gap="xxs">
                <Text size="xl" weight="semibold">
                  {stat.value}
                </Text>
                <Text size="sm" tone="secondary">
                  vs last month
                </Text>
              </Stack>
            </Card>
          ))}
        </Grid>

        <Grid columns={{ base: 1, lg: 2 }} gap="md">
          <Card title="Usage" description="Resets on the 1st of each month.">
            <Stack gap="md">
              {usage.map((item) => (
                <Meter
                  key={item.label}
                  label={item.label}
                  value={item.value}
                  valueLabel={item.valueLabel}
                  low={60}
                  high={85}
                  optimum={0}
                />
              ))}
            </Stack>
          </Card>
          <Card title="Recent activity">
            <Timeline>
              {activity.map((item) => (
                <Timeline.Item
                  key={item.title}
                  title={item.title}
                  description={item.description}
                  timestamp={item.timestamp}
                  icon={item.icon}
                />
              ))}
            </Timeline>
          </Card>
        </Grid>

        <Card title="Recent deployments">
          <Table
            columns={[
              { key: 'project', header: 'Project', rowHeader: true },
              { key: 'environment', header: 'Environment' },
              { key: 'status', header: 'Status' },
              { key: 'updated', header: 'Updated', align: 'end' },
            ]}
            data={deployments}
            renderCell={(column, row) =>
              column.key === 'status' ? (
                <Badge tone={statusTone[row.status as keyof typeof statusTone]}>{row.status}</Badge>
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
