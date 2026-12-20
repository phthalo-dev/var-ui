/**
 * App shell: top nav, side nav, mobile nav drawer and a page header.
 *
 * The frame the other page templates sit in. The side nav and the mobile drawer render the same
 * section tree, so below the `md` breakpoint the hamburger in the top nav opens the same links.
 * Render it under your app's `DesignSystemProvider` and `IconProvider` (see Getting started).
 *
 * Scaffold it with `npx @var-ui/cli template app-shell src/AppShellPage.tsx`.
 */
import { useState } from 'react';
import {
  AppShell,
  Avatar,
  Breadcrumbs,
  Button,
  Card,
  Heading,
  HStack,
  MobileNav,
  SideNav,
  Stack,
  Text,
  TopNav,
} from '@var-ui/react';

type NavItem = { id: string; label: string; icon: string };

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Workspace',
    items: [
      { id: 'home', label: 'Home', icon: 'page' },
      { id: 'projects', label: 'Projects', icon: 'component' },
      { id: 'activity', label: 'Activity', icon: 'clock' },
    ],
  },
  {
    title: 'Account',
    items: [
      { id: 'favourites', label: 'Favourites', icon: 'star' },
      { id: 'settings', label: 'Settings', icon: 'wrench' },
    ],
  },
];

export default function AppShellPage() {
  const [page, setPage] = useState('home');
  const current = NAV.flatMap((section) => section.items).find((item) => item.id === page);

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
          <TopNav.Item label="Support" href="#" />
        </TopNav>
      }
      sideNav={
        <SideNav
          header={<SideNav.Heading heading="Acme" superheading="Workspace" />}
          topContent={<Button size="sm">New project</Button>}
          collapsible
        >
          {sections}
        </SideNav>
      }
      mobileNav={<MobileNav header="Acme">{sections}</MobileNav>}
    >
      <Stack gap="lg">
        <Stack gap="xs">
          <Breadcrumbs
            items={[
              { id: 'workspace', label: 'Workspace', href: '#' },
              { id: 'page', label: current?.label ?? '' },
            ]}
          />
          <HStack justify="between" align="center" gap="md" wrap>
            <Heading level={1} size="lg">
              {current?.label}
            </Heading>
            <Button>Create</Button>
          </HStack>
        </Stack>
        <Card>
          <Text tone="secondary">
            Page content goes here. Swap this card for one of the other templates&apos; bodies.
          </Text>
        </Card>
      </Stack>
    </AppShell>
  );
}
