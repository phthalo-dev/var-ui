Var UI is a React and Astro design system: components in `@var-ui/react` and `@var-ui/astro`, design tokens and themes in `@var-ui/core`.

**Do not crawl these pages.** `@var-ui/cli` answers from the same content, offline, and matches the version you have installed:

- `npx @var-ui/cli search <query>`: ranked search across components and guides
- `npx @var-ui/cli component <Name>`: import line, props table and examples for one component
- `npx @var-ui/cli component --list`: every component
- `npx @var-ui/cli tokens <query>`: design tokens and their CSS variables
- `npx @var-ui/cli docs <id>`: one guide, such as `npx @var-ui/cli docs getting-started`
- `npx @var-ui/cli docs principles`: the rules for writing good Var UI code, and an anti-patterns table
- `npx @var-ui/cli template --list`: page templates (shell, dashboard, table, forms, settings, login, chat)
- `npx @var-ui/cli template <name> <path>`: copy one into your project as a starting point; leave out `<path>` to print it
- `npx @var-ui/cli init --agent claude|cursor|codex|all`: write those rules into `CLAUDE.md`, `.cursor/rules/var-ui.mdc` or `AGENTS.md`

Add `--json` to `component`, `search`, `docs`, `tokens` or `template` for machine-readable output.

Read [Principles](/docs/principles.md) before writing Var UI code.
