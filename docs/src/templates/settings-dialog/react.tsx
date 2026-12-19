/**
 * Settings dialog template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). The dialog starts open so the preview shows
 * it: start `open` at `false` in your app, and replace `saveSettings` with a call to your API.
 */
import { useState } from 'react';
import {
  AppShell,
  Button,
  Card,
  Dialog,
  Form,
  Heading,
  RadioGroup,
  SideNav,
  Stack,
  Switch,
  Tabs,
  Text,
  TextField,
  TopNav,
} from '@var-ui/react';

const initialSettings = {
  name: 'Ada Lovelace',
  email: 'ada@acme.dev',
  mentions: true,
  digest: true,
  product: false,
  theme: 'system',
  density: 'balanced',
};

type Settings = typeof initialSettings;

const themes = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match my system' },
];

const densities = [
  { value: 'compact', label: 'Compact' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'spacious', label: 'Spacious' },
];

/** Stands in for your API. */
async function saveSettings(_settings: Settings): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 800));
}

export default function SettingsDialogTemplate() {
  const [open, setOpen] = useState(true);
  const [pending, setPending] = useState(false);
  // Inactive tab panels unmount, so the values live in state rather than in the inputs.
  const [settings, setSettings] = useState(initialSettings);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit() {
    setPending(true);
    try {
      await saveSettings(settings);
      setOpen(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <AppShell
      contentPadding="lg"
      topNav={
        <TopNav
          heading={<TopNav.Heading heading="Acme" headingHref="/" />}
          endContent={
            <Button size="sm" onClick={() => setOpen(true)}>
              Settings
            </Button>
          }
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
        </SideNav>
      }
    >
      <Stack gap="lg">
        <Stack gap="xxs">
          <Heading level={1}>Projects</Heading>
          <Text tone="secondary">Open Settings in the top bar to change your preferences.</Text>
        </Stack>
        <Card title="Atlas" description="Customer portal rebuild">
          <Text tone="secondary">Updated 2 hours ago</Text>
        </Card>
      </Stack>

      <Dialog open={open} onOpenChange={(next) => setOpen(next)}>
        <Dialog.Popup>
          <Dialog.Header>
            <Dialog.Title>Settings</Dialog.Title>
            <Dialog.Close aria-label="Close" />
          </Dialog.Header>
          <Dialog.Description>
            Changes apply to every Acme workspace you belong to.
          </Dialog.Description>
          <Form onSubmit={onSubmit}>
            <Stack gap="lg">
              <Tabs
                tabs={[
                  {
                    value: 'account',
                    label: 'Account',
                    content: (
                      <Stack gap="md">
                        <TextField
                          name="name"
                          label="Full name"
                          autoComplete="name"
                          required
                          value={settings.name}
                          onValueChange={(value) => update('name', value)}
                        />
                        <TextField
                          name="email"
                          type="email"
                          label="Email"
                          autoComplete="email"
                          required
                          value={settings.email}
                          onValueChange={(value) => update('email', value)}
                        />
                      </Stack>
                    ),
                  },
                  {
                    value: 'notifications',
                    label: 'Notifications',
                    content: (
                      <Stack gap="sm">
                        <Switch
                          checked={settings.mentions}
                          onCheckedChange={(on) => update('mentions', on)}
                        >
                          Email me when someone mentions me
                        </Switch>
                        <Switch
                          checked={settings.digest}
                          onCheckedChange={(on) => update('digest', on)}
                        >
                          Send a weekly activity digest
                        </Switch>
                        <Switch
                          checked={settings.product}
                          onCheckedChange={(on) => update('product', on)}
                        >
                          Product news and announcements
                        </Switch>
                      </Stack>
                    ),
                  },
                  {
                    value: 'appearance',
                    label: 'Appearance',
                    content: (
                      <Stack gap="md">
                        <RadioGroup
                          label="Theme"
                          options={themes}
                          value={settings.theme}
                          onValueChange={(value) => update('theme', value ?? 'system')}
                        />
                        <RadioGroup
                          label="Density"
                          orientation="horizontal"
                          options={densities}
                          value={settings.density}
                          onValueChange={(value) => update('density', value ?? 'balanced')}
                        />
                      </Stack>
                    ),
                  },
                ]}
              />
              <Dialog.Actions>
                <Dialog.Close>
                  <Button>Cancel</Button>
                </Dialog.Close>
                <Button type="submit" tone="accent" appearance="solid" loading={pending}>
                  Save
                </Button>
              </Dialog.Actions>
            </Stack>
          </Form>
        </Dialog.Popup>
      </Dialog>
    </AppShell>
  );
}
