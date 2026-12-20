/**
 * Settings page: account settings in sections, with a save action and a guarded danger zone.
 *
 * One `Form` holds the profile fields (`TextField`, `Select`) and the notification `Switch`es, so
 * Save submits them together as `FormData` after the browser's own validation; a status `Alert`
 * confirms the save. The danger zone sits outside the form, and its Delete button opens an
 * `AlertDialog` that asks before anything happens. Each section is a `Card` with a level-2 title.
 *
 * Scaffold it with `npx @var-ui/cli template settings-page src/SettingsPage.tsx`.
 */
import { useState } from 'react';
import {
  Alert,
  AlertDialog,
  AppShell,
  Avatar,
  Button,
  Card,
  Fieldset,
  Form,
  Grid,
  Heading,
  HStack,
  MobileNav,
  Select,
  SideNav,
  Stack,
  Switch,
  Text,
  TextField,
  TopNav,
} from '@var-ui/react';

const PROFILE = {
  name: 'Jamie Rivera',
  email: 'jamie@acme.dev',
  role: 'Product designer',
  timezone: 'europe-london',
  language: 'en-GB',
};

const TIMEZONES = [
  { value: 'america-new-york', label: 'New York (UTC−5)' },
  { value: 'europe-london', label: 'London (UTC+0)' },
  { value: 'europe-berlin', label: 'Berlin (UTC+1)' },
  { value: 'asia-tokyo', label: 'Tokyo (UTC+9)' },
];

const LANGUAGES = [
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'de-DE', label: 'Deutsch' },
  { value: 'ja-JP', label: '日本語' },
];

const NOTIFICATIONS = [
  { name: 'mentions', label: 'Mentions and replies', on: true },
  { name: 'assigned', label: 'Tasks assigned to me', on: true },
  { name: 'digest', label: 'Weekly digest email', on: false },
  { name: 'product', label: 'Product news and tips', on: false },
];

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'page' },
  { id: 'projects', label: 'Projects', icon: 'component' },
  { id: 'activity', label: 'Activity', icon: 'clock' },
  { id: 'settings', label: 'Settings', icon: 'wrench' },
];

export default function SettingsPage() {
  const [saved, setSaved] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const sections = (
    <SideNav.Section title="Workspace">
      {NAV.map((item) => (
        <SideNav.Item
          key={item.id}
          label={item.label}
          icon={item.icon}
          selected={item.id === 'settings'}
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
              <Avatar name={PROFILE.name} size="sm" />
            </HStack>
          }
        />
      }
      sideNav={<SideNav header={<SideNav.Heading heading="Acme" />}>{sections}</SideNav>}
      mobileNav={<MobileNav header="Acme">{sections}</MobileNav>}
    >
      <Stack gap="lg">
        <Stack gap="xs">
          <Heading level={1} size="lg">
            Settings
          </Heading>
          <Text tone="secondary">Manage your profile, notifications and account.</Text>
        </Stack>

        <Form onSubmit={() => setSaved(true)} onChange={() => setSaved(false)}>
          <Stack gap="lg">
            <Card title="Profile" description="How you appear to your team." headingLevel={2}>
              <Grid columns={{ base: 1, md: 2 }} gap="md">
                <TextField name="name" label="Full name" defaultValue={PROFILE.name} required />
                <TextField
                  name="email"
                  type="email"
                  label="Email"
                  defaultValue={PROFILE.email}
                  required
                />
                <TextField name="role" label="Job title" defaultValue={PROFILE.role} />
                <Select
                  name="timezone"
                  label="Time zone"
                  options={TIMEZONES}
                  defaultValue={PROFILE.timezone}
                />
                <Select
                  name="language"
                  label="Language"
                  options={LANGUAGES}
                  defaultValue={PROFILE.language}
                />
              </Grid>
            </Card>

            <Card
              title="Notifications"
              description="Choose what we tell you about."
              headingLevel={2}
            >
              <Fieldset legend="Email me about" legendHidden orientation="vertical" gap="md">
                {NOTIFICATIONS.map((item) => (
                  <Switch key={item.name} name={item.name} defaultChecked={item.on}>
                    {item.label}
                  </Switch>
                ))}
              </Fieldset>
            </Card>

            {saved ? (
              <Alert tone="success" role="status" title="Settings saved">
                Your changes are live.
              </Alert>
            ) : null}

            <HStack justify="end" gap="sm">
              <Button type="reset" onClick={() => setSaved(false)}>
                Reset
              </Button>
              <Button type="submit" tone="accent" appearance="solid">
                Save changes
              </Button>
            </HStack>
          </Stack>
        </Form>

        <Card
          title="Danger zone"
          description="Deleting your account removes your projects and cannot be undone."
          headingLevel={2}
        >
          {deleted ? (
            <Alert tone="danger" role="status" title="Account scheduled for deletion">
              We sent a confirmation to {PROFILE.email}.
            </Alert>
          ) : (
            <HStack>
              <AlertDialog>
                <AlertDialog.Trigger>
                  <Button tone="danger">Delete account</Button>
                </AlertDialog.Trigger>
                <AlertDialog.Popup size="sm">
                  <AlertDialog.Header>
                    <AlertDialog.Title>Delete your account?</AlertDialog.Title>
                  </AlertDialog.Header>
                  <AlertDialog.Description>
                    Your profile, projects and history are deleted for good. This cannot be undone.
                  </AlertDialog.Description>
                  <AlertDialog.Actions>
                    <AlertDialog.Close>
                      <Button>Cancel</Button>
                    </AlertDialog.Close>
                    <AlertDialog.Close>
                      <Button tone="danger" appearance="solid" onClick={() => setDeleted(true)}>
                        Delete account
                      </Button>
                    </AlertDialog.Close>
                  </AlertDialog.Actions>
                </AlertDialog.Popup>
              </AlertDialog>
            </HStack>
          )}
        </Card>
      </Stack>
    </AppShell>
  );
}
