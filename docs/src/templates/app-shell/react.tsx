/**
 * App shell template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace the nav items and the
 * cards with your own pages.
 */
import {
  AppShell,
  Button,
  Card,
  Grid,
  HStack,
  Heading,
  SideNav,
  Stack,
  Text,
  TopNav,
} from '@var-ui/react';

const projects = [
  { id: 'atlas', name: 'Atlas', description: 'Customer portal rebuild', updated: '2 hours ago' },
  { id: 'beacon', name: 'Beacon', description: 'Status page and alerts', updated: 'Yesterday' },
  { id: 'compass', name: 'Compass', description: 'Internal search', updated: '3 days ago' },
];

export default function AppShellTemplate() {
  return (
    <AppShell
      contentPadding="lg"
      topNav={
        <TopNav
          heading={<TopNav.Heading heading="Acme" headingHref="/" />}
          endContent={<Button size="sm">New project</Button>}
        >
          <TopNav.Item label="Projects" href="/projects" selected />
          <TopNav.Item label="Reports" href="/reports" />
          <TopNav.Item label="Docs" href="/docs" />
        </TopNav>
      }
      sideNav={
        <SideNav
          collapsible
          header={<SideNav.Heading heading="Workspace" subheading="Acme Inc." />}
        >
          <SideNav.Section title="Projects">
            <SideNav.Item label="All projects" href="/projects" icon="component" selected />
            <SideNav.Item label="Starred" href="/projects/starred" icon="star" />
            <SideNav.Item label="Recent" href="/projects/recent" icon="clock" />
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
            <Heading level={1}>Projects</Heading>
            <Text tone="secondary">Everything your team is working on.</Text>
          </Stack>
          <Button tone="accent">New project</Button>
        </HStack>
        <Grid gap="md">
          {projects.map((project) => (
            <Card
              key={project.id}
              href={`/projects/${project.id}`}
              title={project.name}
              description={project.description}
              hint={`Updated ${project.updated}`}
            />
          ))}
        </Grid>
      </Stack>
    </AppShell>
  );
}
