/**
 * Onboarding template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace the setup steps with your own and
 * mark them done from your user's account state.
 */
import {
  AppShell,
  Badge,
  Button,
  Card,
  EmptyState,
  Heading,
  Icon,
  List,
  ProgressBar,
  SideNav,
  Stack,
  Text,
  TopNav,
} from '@var-ui/react';

const setupSteps = [
  {
    id: 'account',
    label: 'Create your account',
    description: 'Signed up as ada@acme.com',
    href: '/settings/profile',
    done: true,
  },
  {
    id: 'workspace',
    label: 'Name your workspace',
    description: 'Acme Inc.',
    href: '/settings/workspace',
    done: true,
  },
  {
    id: 'invite',
    label: 'Invite your team',
    description: 'Projects work best with others',
    href: '/settings/members',
    done: false,
  },
  {
    id: 'connect',
    label: 'Connect a repository',
    description: 'Deploy on every push',
    href: '/settings/integrations',
    done: false,
  },
  {
    id: 'project',
    label: 'Create your first project',
    description: 'Start from a template or a blank page',
    href: '/projects/new',
    done: false,
  },
];

const doneCount = setupSteps.filter((step) => step.done).length;

export default function OnboardingTemplate() {
  return (
    <AppShell
      contentPadding="lg"
      topNav={
        <TopNav heading={<TopNav.Heading heading="Acme" headingHref="/" />}>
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
          </SideNav.Section>
          <SideNav.Section title="Workspace">
            <SideNav.Item label="Settings" href="/settings" icon="wrench" />
          </SideNav.Section>
        </SideNav>
      }
    >
      <Stack gap="lg">
        <Stack gap="xxs">
          <Heading level={1}>Welcome to Acme, Ada</Heading>
          <Text tone="secondary">A few steps and your team is ready to ship.</Text>
        </Stack>

        <Stack gap="md">
          <Card>
            <EmptyState
              icon={<Icon name="component" size="lg" />}
              title="No projects yet"
              description="Projects hold your pages, deployments and team. Create one to get started."
              headingLevel={2}
              action={
                <Button tone="accent" appearance="solid" href="/projects/new">
                  Create project
                </Button>
              }
            />
          </Card>

          <Card title="Get set up" headingLevel={2}>
            <Stack gap="md">
              <ProgressBar
                label="Setup progress"
                value={doneCount}
                max={setupSteps.length}
                valueLabel={`${doneCount} of ${setupSteps.length} done`}
                tone="success"
              />
              <List hasDividers>
                {setupSteps.map((step) => (
                  <List.Item
                    key={step.id}
                    label={step.label}
                    description={step.description}
                    href={step.href}
                    startContent={<Icon name={step.done ? 'success' : 'clock'} size="sm" />}
                    endContent={
                      step.done ? (
                        <Badge tone="success">Done</Badge>
                      ) : (
                        <Icon name="chevronRight" size="sm" />
                      )
                    }
                  />
                ))}
              </List>
            </Stack>
          </Card>
        </Stack>
      </Stack>
    </AppShell>
  );
}
