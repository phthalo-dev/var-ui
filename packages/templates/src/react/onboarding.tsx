/**
 * Onboarding: the first screen of a new workspace, inside the app shell.
 *
 * An empty state with one primary action sits beside a checklist of setup steps. Ticking a step
 * updates the progress bar above the list, so the card always says how far along the workspace
 * is. The two cards share a responsive grid that stacks them on narrow screens. The navigation is
 * the app shell template's, trimmed; the checklist state is local, so load and save it from your
 * API instead.
 *
 * Scaffold it with `npx @var-ui/cli template onboarding src/OnboardingPage.tsx`.
 */
import { useState } from 'react';
import {
  AppShell,
  Avatar,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Grid,
  Heading,
  HStack,
  Icon,
  MobileNav,
  ProgressBar,
  SideNav,
  Stack,
  Text,
  TopNav,
} from '@var-ui/react';

const NAV = [
  { id: 'home', label: 'Home', icon: 'page' },
  { id: 'projects', label: 'Projects', icon: 'component' },
  { id: 'settings', label: 'Settings', icon: 'wrench' },
];

const SETUP_STEPS = [
  { id: 'profile', label: 'Complete your profile', hint: 'Add a name and a photo.' },
  { id: 'invite', label: 'Invite your team', hint: 'Teammates join with one link.' },
  { id: 'connect', label: 'Connect a repository', hint: 'Import issues and pull requests.' },
  { id: 'project', label: 'Create your first project', hint: 'Start from a blank board.' },
];

export default function OnboardingPage() {
  const [done, setDone] = useState<string[]>(['profile']);

  function toggle(id: string, checked: boolean) {
    setDone((prev) => (checked ? [...prev, id] : prev.filter((step) => step !== id)));
  }

  const sections = (
    <SideNav.Section title="Workspace">
      {NAV.map((item) => (
        <SideNav.Item
          key={item.id}
          label={item.label}
          icon={item.icon}
          selected={item.id === 'home'}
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
      sideNav={
        <SideNav header={<SideNav.Heading heading="Acme" superheading="Workspace" />}>
          {sections}
        </SideNav>
      }
      mobileNav={<MobileNav header="Acme">{sections}</MobileNav>}
    >
      <Stack gap="lg">
        <Stack gap="xs">
          <Heading level={1} size="lg">
            Welcome to Acme, Jamie
          </Heading>
          <Text tone="secondary">Your workspace is ready. Here is how to get going.</Text>
        </Stack>
        <Grid columns="auto" minColumnWidth="20rem" gap="lg">
          <Card>
            <EmptyState
              icon={<Icon name="component" size="lg" />}
              headingLevel={2}
              title="No projects yet"
              description="Projects hold your boards, docs and files. Create one to start working."
              action={
                <Button tone="accent" appearance="solid">
                  Create project
                </Button>
              }
            />
          </Card>
          <Card title="Set up your workspace" headingLevel={2}>
            <Stack gap="lg">
              <ProgressBar
                label="Setup progress"
                value={done.length}
                max={SETUP_STEPS.length}
                valueLabel={`${done.length} of ${SETUP_STEPS.length} done`}
                tone={done.length === SETUP_STEPS.length ? 'success' : 'accent'}
              />
              <Stack gap="md">
                {SETUP_STEPS.map((step) => (
                  <Stack key={step.id} gap="xxs">
                    <Checkbox
                      checked={done.includes(step.id)}
                      onCheckedChange={(checked) => toggle(step.id, checked)}
                      aria-describedby={`setup-${step.id}-hint`}
                    >
                      {step.label}
                    </Checkbox>
                    <Text id={`setup-${step.id}-hint`} size="sm" tone="secondary">
                      {step.hint}
                    </Text>
                  </Stack>
                ))}
              </Stack>
            </Stack>
          </Card>
        </Grid>
      </Stack>
    </AppShell>
  );
}
