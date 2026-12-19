/**
 * Settings dialog: preferences in a modal, grouped by tabs.
 *
 * For apps that keep settings out of the main navigation. A `Dialog` holds `Tabs`, one panel per
 * group: `Switch`es for toggles, a `RadioGroup` for one-of-a-few
 * choices and a `Select` for longer lists. The controls are uncontrolled and the Done button
 * closes the dialog; wire `onValueChange` / `onCheckedChange` to your settings store. The page
 * opens with the dialog showing; drop `defaultOpen` to start closed.
 *
 * Scaffold it with `npx @var-ui/cli template settings-dialog src/SettingsDialog.tsx`.
 */
import {
  AppShell,
  Button,
  Dialog,
  Heading,
  RadioGroup,
  Select,
  Stack,
  Switch,
  Tabs,
  Text,
} from '@var-ui/react';

const THEMES = [
  { value: 'system', label: 'Match system' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const DENSITIES = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
];

const LANGUAGES = [
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'fr-FR', label: 'Français' },
  { value: 'es-ES', label: 'Español' },
];

const START_PAGES = [
  { value: 'inbox', label: 'Inbox' },
  { value: 'projects', label: 'Projects' },
  { value: 'last', label: 'Last page I visited' },
];

const TABS = [
  {
    value: 'general',
    label: 'General',
    content: (
      <Stack gap="lg">
        <Select name="language" label="Language" options={LANGUAGES} defaultValue="en-GB" />
        <Select name="start" label="Start page" options={START_PAGES} defaultValue="inbox" />
        <Switch name="spellcheck" defaultChecked>
          Check spelling as I type
        </Switch>
      </Stack>
    ),
  },
  {
    value: 'appearance',
    label: 'Appearance',
    content: (
      <Stack gap="lg">
        <RadioGroup name="theme" label="Theme" options={THEMES} defaultValue="system" />
        <RadioGroup
          name="density"
          label="Density"
          options={DENSITIES}
          defaultValue="comfortable"
          orientation="horizontal"
        />
        <Switch name="motion">Reduce motion</Switch>
      </Stack>
    ),
  },
  {
    value: 'notifications',
    label: 'Notifications',
    content: (
      <Stack gap="md">
        <Switch name="desktop" defaultChecked>
          Desktop notifications
        </Switch>
        <Switch name="sounds">Play a sound</Switch>
        <Switch name="email" defaultChecked>
          Email me when I&apos;m away
        </Switch>
      </Stack>
    ),
  },
];

export default function SettingsDialog() {
  return (
    <AppShell contentPadding="xl">
      <Stack gap="md" align="start">
        <Heading level={1} size="lg">
          Inbox
        </Heading>
        <Text tone="secondary">Settings open in a dialog over the page you are on.</Text>
        <Dialog defaultOpen>
          <Dialog.Trigger>
            <Button>Open settings</Button>
          </Dialog.Trigger>
          <Dialog.Popup size="lg">
            <Dialog.Header>
              <Dialog.Title>Settings</Dialog.Title>
              <Dialog.Close aria-label="Close settings" />
            </Dialog.Header>
            <Tabs aria-label="Settings sections" tabs={TABS} />
            <Dialog.Actions>
              <Dialog.Close>
                <Button tone="accent" appearance="solid">
                  Done
                </Button>
              </Dialog.Close>
            </Dialog.Actions>
          </Dialog.Popup>
        </Dialog>
      </Stack>
    </AppShell>
  );
}
