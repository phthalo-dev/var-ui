/**
 * Settings page template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace `saveSettings` and `deleteAccount`
 * with calls to your API, and the fields with your own settings.
 */
import { useState } from 'react';
import {
  AlertDialog,
  AppShell,
  Button,
  Form,
  Grid,
  HStack,
  Heading,
  Section,
  Select,
  SideNav,
  Stack,
  Switch,
  Text,
  TextField,
  TopNav,
} from '@var-ui/react';

const profile = { name: 'Ada Lovelace', email: 'ada@acme.dev', title: 'Engineering lead' };

const notifications = [
  { name: 'mentions', label: 'Email me when someone mentions me', on: true },
  { name: 'digest', label: 'Send a weekly activity digest', on: true },
  { name: 'product', label: 'Product news and announcements', on: false },
];

const languages = [
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'fr-FR', label: 'Français' },
  { value: 'de-DE', label: 'Deutsch' },
];

const timeZones = [
  { value: 'Europe/London', label: 'London (GMT)' },
  { value: 'America/New_York', label: 'New York (EST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
];

/** Stands in for your API: resolves with field errors keyed by input name. */
async function saveSettings(data: FormData): Promise<Record<string, string>> {
  await new Promise((resolve) => setTimeout(resolve, 800));
  const email = data.get('email');
  return typeof email === 'string' && email.endsWith('@example.com')
    ? { email: 'Use your work email address' }
    : {};
}

async function deleteAccount(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 800));
}

export default function SettingsPageTemplate() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function onSubmit(_event: unknown, data: FormData) {
    setPending(true);
    setSaved(false);
    try {
      const result = await saveSettings(data);
      setErrors(result);
      setSaved(Object.keys(result).length === 0);
    } finally {
      setPending(false);
    }
  }

  function clearError(name: string) {
    setErrors(({ [name]: _cleared, ...rest }) => rest);
  }

  return (
    <AppShell
      contentPadding="lg"
      topNav={
        <TopNav heading={<TopNav.Heading heading="Acme" headingHref="/" />}>
          <TopNav.Item label="Projects" href="/projects" />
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
            <SideNav.Item label="All projects" href="/projects" icon="component" />
            <SideNav.Item label="Starred" href="/projects/starred" icon="star" />
          </SideNav.Section>
          <SideNav.Section title="Workspace">
            <SideNav.Item label="Settings" href="/settings" icon="wrench" selected />
          </SideNav.Section>
        </SideNav>
      }
    >
      <Stack gap="lg">
        <Stack gap="xxs">
          <Heading level={1}>Settings</Heading>
          <Text tone="secondary">Manage your profile, notifications and preferences.</Text>
        </Stack>

        <Form
          errors={errors}
          onSubmit={onSubmit}
          onError={() => setErrors({ form: 'Your settings were not saved. Try again.' })}
        >
          <Stack gap="lg">
            <Section title="Profile">
              <Grid gap="md">
                <TextField
                  name="name"
                  label="Full name"
                  autoComplete="name"
                  defaultValue={profile.name}
                  required
                  errorMessage={errors.name}
                  onChange={() => clearError('name')}
                />
                <TextField
                  name="email"
                  type="email"
                  label="Email"
                  autoComplete="email"
                  defaultValue={profile.email}
                  required
                  errorMessage={errors.email}
                  onChange={() => clearError('email')}
                />
                <TextField
                  name="title"
                  label="Job title"
                  description="Shown on your profile."
                  defaultValue={profile.title}
                />
              </Grid>
            </Section>

            <Section title="Notifications">
              <Stack gap="sm">
                {notifications.map((item) => (
                  <Switch key={item.name} name={item.name} defaultChecked={item.on}>
                    {item.label}
                  </Switch>
                ))}
              </Stack>
            </Section>

            <Section title="Preferences">
              <Grid gap="md">
                <Select name="language" label="Language" options={languages} defaultValue="en-GB" />
                <Select
                  name="timeZone"
                  label="Time zone"
                  description="Used for due dates and the activity digest."
                  options={timeZones}
                  defaultValue="Europe/London"
                />
              </Grid>
            </Section>

            <HStack justify="end" gap="sm" wrap>
              {errors.form ? (
                <Text tone="danger" role="alert">
                  {errors.form}
                </Text>
              ) : null}
              {saved ? (
                <Text tone="success" role="status">
                  Settings saved.
                </Text>
              ) : null}
              <Button type="submit" tone="accent" appearance="solid" loading={pending}>
                Save changes
              </Button>
            </HStack>
          </Stack>
        </Form>

        <Section title="Danger zone">
          <HStack justify="between" gap="md" wrap>
            <Stack gap="xxs">
              <Text weight="semibold">Delete account</Text>
              <Text tone="secondary">
                Removes your profile and your access to every project. This cannot be undone.
              </Text>
            </Stack>
            <AlertDialog>
              <AlertDialog.Trigger>
                <Button tone="danger">Delete account</Button>
              </AlertDialog.Trigger>
              <AlertDialog.Popup>
                <AlertDialog.Header>
                  <AlertDialog.Title>Delete your account?</AlertDialog.Title>
                </AlertDialog.Header>
                <AlertDialog.Description>
                  Your profile and settings are deleted at once, and you lose access to every
                  project in Acme Inc. This cannot be undone.
                </AlertDialog.Description>
                <AlertDialog.Actions>
                  <AlertDialog.Close>
                    <Button autoFocus>Cancel</Button>
                  </AlertDialog.Close>
                  <AlertDialog.Close>
                    <Button tone="danger" appearance="solid" onClick={() => void deleteAccount()}>
                      Delete account
                    </Button>
                  </AlertDialog.Close>
                </AlertDialog.Actions>
              </AlertDialog.Popup>
            </AlertDialog>
          </HStack>
        </Section>
      </Stack>
    </AppShell>
  );
}
