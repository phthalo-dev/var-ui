/**
 * Page templates: one self-contained file per template, at
 * `docs/src/templates/<slug>/react.tsx` (and `astro.astro` where `astro` is true).
 *
 * Plain data with no imports: the CLI catalog generator imports this file under
 * `node --experimental-strip-types` to read the templates for `var-ui template`.
 */

export const templateKinds = {
  shell: 'Shells',
  dashboard: 'Dashboards',
  table: 'Tables',
  detail: 'Detail pages',
  form: 'Forms',
  settings: 'Settings',
  auth: 'Sign in',
  chat: 'Chat',
  onboarding: 'Empty and onboarding',
} as const;

export type TemplateKind = keyof typeof templateKinds;

export type TemplateEntry = {
  slug: string;
  title: string;
  kind: TemplateKind;
  description: string;
  /** Component slugs the template is built from, for links on its page. */
  components: string[];
  /** True when `astro.astro` exists next to `react.tsx`. */
  astro: boolean;
};

export const templateRegistry: TemplateEntry[] = [
  {
    slug: 'app-shell',
    title: 'App shell',
    kind: 'shell',
    description:
      'Top bar, collapsible side navigation and a page header over scrolling content: the frame every other template sits in.',
    components: ['app-shell', 'top-nav', 'side-nav', 'heading', 'text', 'button', 'card'],
    astro: true,
  },
  {
    slug: 'dashboard',
    title: 'Dashboard',
    kind: 'dashboard',
    description:
      'Key figures in stat cards, a usage meter, recent activity and a short table, laid out on a responsive grid.',
    components: [
      'grid',
      'card',
      'badge',
      'meter',
      'timeline',
      'table',
      'button',
      'heading',
      'text',
    ],
    astro: true,
  },
  {
    slug: 'table-page',
    title: 'Table page',
    kind: 'table',
    description:
      'Searchable, filterable table with row selection, bulk actions, row menus and pagination.',
    components: [
      'table',
      'search-input',
      'select',
      'checkbox',
      'button',
      'menu',
      'badge',
      'pagination',
      'empty-state',
    ],
    astro: false,
  },
  {
    slug: 'detail-page',
    title: 'Detail page',
    kind: 'detail',
    description:
      'One record: breadcrumbs, a header with status and actions, tabs, a description list and an activity timeline.',
    components: [
      'breadcrumbs',
      'avatar',
      'heading',
      'badge',
      'button',
      'menu',
      'tabs',
      'card',
      'grid',
      'description-list',
      'timeline',
      'link',
    ],
    astro: false,
  },
  {
    slug: 'settings-page',
    title: 'Settings page',
    kind: 'settings',
    description:
      'Settings grouped into sections with text fields, switches, a select and a danger zone, saved with one form.',
    components: [
      'form',
      'section',
      'grid',
      'text-field',
      'switch',
      'select',
      'button',
      'alert-dialog',
    ],
    astro: false,
  },
  {
    slug: 'settings-dialog',
    title: 'Settings dialog',
    kind: 'settings',
    description:
      'Settings in a modal dialog with tabs for each group, for apps that keep the user on the current page.',
    components: ['dialog', 'tabs', 'form', 'text-field', 'switch', 'radio-group', 'button'],
    astro: false,
  },
  {
    slug: 'login',
    title: 'Login',
    kind: 'auth',
    description:
      'Centred sign-in card with email and password fields, validation, a remember-me checkbox and links.',
    components: [
      'center',
      'card',
      'form',
      'text-field',
      'password-input',
      'checkbox',
      'button',
      'link',
    ],
    astro: false,
  },
  {
    slug: 'multi-step-form',
    title: 'Multi-step form',
    kind: 'form',
    description:
      'A wizard with a step indicator, per-step validation, back and next buttons and a review step before submit.',
    components: [
      'steps',
      'card',
      'form',
      'text-field',
      'select',
      'radio-group',
      'description-list',
      'button',
      'empty-state',
    ],
    astro: false,
  },
  {
    slug: 'ai-chat',
    title: 'AI chat',
    kind: 'chat',
    description:
      'Chat with an assistant: a conversation list, the message log with tool calls, and a composer with send and stop.',
    components: [
      'chat-layout',
      'chat-message-list',
      'chat-message',
      'chat-message-bubble',
      'chat-composer',
      'chat-send-button',
      'chat-tool-calls',
      'side-nav',
      'avatar',
      'empty-state',
    ],
    astro: false,
  },
  {
    slug: 'onboarding',
    title: 'Onboarding',
    kind: 'onboarding',
    description:
      'First-run screen: an empty state with the primary action and a checklist of setup steps with progress.',
    components: [
      'empty-state',
      'card',
      'progress-bar',
      'list',
      'badge',
      'button',
      'heading',
      'text',
    ],
    astro: true,
  },
];
