/**
 * Every page template. Each one is a single file that imports only published packages
 * (`@var-ui/react`, `@var-ui/icons`, `@var-ui/astro`, `react`, `@internationalized/date`), so
 * `var-ui template <name> <path>` can copy it into a project as it is.
 *
 * - React: `src/react/<name>.tsx`, default-exporting the page component.
 * - Astro: `src/astro/<name>.astro`, when `astro` is set (only where the Astro components exist).
 *
 * No imports: the CLI's catalog generator loads this file with `node --experimental-strip-types`.
 */

export const TEMPLATE_KINDS = [
  'shell',
  'dashboard',
  'table',
  'detail',
  'settings',
  'auth',
  'form',
  'chat',
  'empty',
] as const;

export type TemplateKind = (typeof TEMPLATE_KINDS)[number];

export const templateKindLabels: Record<TemplateKind, string> = {
  shell: 'Shell',
  dashboard: 'Dashboard',
  table: 'Table',
  detail: 'Detail',
  settings: 'Settings',
  auth: 'Login',
  form: 'Form',
  chat: 'Chat',
  empty: 'Empty state',
};

export type TemplateEntry = {
  /** Kebab-case id: the file name and the CLI argument. */
  name: string;
  title: string;
  kind: TemplateKind;
  description: string;
  /** The main Var UI components it shows how to put together. */
  components: readonly string[];
  /** Has an Astro version at `src/astro/<name>.astro`. */
  astro?: boolean;
};

export const templates: readonly TemplateEntry[] = [
  {
    name: 'app-shell',
    title: 'App shell',
    kind: 'shell',
    description:
      'Top nav, side nav with sections, a mobile nav drawer and a page header: the frame the other page templates sit in.',
    components: ['AppShell', 'TopNav', 'SideNav', 'MobileNav', 'Breadcrumbs'],
    astro: true,
  },
  {
    name: 'dashboard',
    title: 'Dashboard',
    kind: 'dashboard',
    description:
      'Stat cards, a goal meter, recent activity and a small table, laid out on a responsive grid inside the app shell.',
    components: ['AppShell', 'Card', 'Grid', 'Meter', 'Table', 'Badge'],
    astro: true,
  },
  {
    name: 'table-page',
    title: 'Table page',
    kind: 'table',
    description:
      'A list page with search, a status filter, sortable columns, row selection with bulk actions, and pagination.',
    components: ['AppShell', 'Table', 'SearchInput', 'Select', 'Pagination', 'Toolbar'],
  },
  {
    name: 'detail-page',
    title: 'Detail page',
    kind: 'detail',
    description:
      'One record: breadcrumbs, a header with actions, tabs for overview and activity, a description list and a timeline.',
    components: ['AppShell', 'Breadcrumbs', 'Tabs', 'DescriptionList', 'Timeline', 'Menu'],
  },
  {
    name: 'settings-page',
    title: 'Settings page',
    kind: 'settings',
    description:
      'Account settings in sections: profile fields, notification switches, and a danger zone that confirms with an alert dialog.',
    components: ['AppShell', 'Form', 'TextField', 'Switch', 'Select', 'AlertDialog'],
  },
  {
    name: 'settings-dialog',
    title: 'Settings dialog',
    kind: 'settings',
    description:
      'Preferences in a dialog, grouped by tabs, for apps that keep settings out of the main navigation.',
    components: ['Dialog', 'Tabs', 'Switch', 'RadioGroup', 'Select'],
  },
  {
    name: 'login',
    title: 'Login',
    kind: 'auth',
    description:
      'A centred sign-in card with email and password, validation, a remember-me checkbox and single sign-on buttons.',
    components: ['AppShell', 'Card', 'Form', 'TextField', 'PasswordInput', 'Checkbox'],
  },
  {
    name: 'multi-step-form',
    title: 'Multi-step form',
    kind: 'form',
    description:
      'A three-step form with a step indicator, per-step validation, back and next buttons, and a review step.',
    components: ['Steps', 'Form', 'TextField', 'RadioGroup', 'DescriptionList'],
  },
  {
    name: 'ai-chat',
    title: 'AI chat',
    kind: 'chat',
    description:
      'A chat page with a conversation list, message bubbles, tool calls and a composer that streams a reply.',
    components: ['AppShell', 'ChatLayout', 'ChatMessageList', 'ChatMessage', 'ChatComposer'],
  },
  {
    name: 'onboarding',
    title: 'Onboarding',
    kind: 'empty',
    description:
      'The first screen of a new workspace: an empty state with a primary action and a checklist of setup steps.',
    components: ['AppShell', 'EmptyState', 'Card', 'ProgressBar', 'Checkbox'],
    astro: true,
  },
];

export function findTemplate(name: string): TemplateEntry | undefined {
  const key = name.trim().toLowerCase();
  return templates.find((entry) => entry.name === key);
}
