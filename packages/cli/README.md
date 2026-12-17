# @var-ui/cli

CLI for discovering Var UI components, guides, and agent docs.

Install as a **dev dependency**. Invoke with `npx @var-ui/cli` or `pnpm dlx @var-ui/cli`.
Bare `npx var-ui` is unreliable (unscoped name). After install, add a
`"var-ui": "var-ui"` script so agents and humans can run `pnpm var-ui`.

## Install

```bash
pnpm add -D @var-ui/cli
```

```json
{
  "scripts": {
    "var-ui": "var-ui"
  }
}
```

## Commands

| Command            | Description                                |
| ------------------ | ------------------------------------------ |
| `var-ui init`      | Write the agent instructions block         |
| `var-ui component` | Look up a component or list all            |
| `var-ui search`    | Ranked search across components and guides |
| `var-ui docs`      | Look up a guide or list all                |
| `var-ui tokens`    | List design tokens and their CSS variables |
| `var-ui template`  | List page templates or copy one in         |

```bash
npx @var-ui/cli --help
pnpm dlx @var-ui/cli component --list
```

### Agent instructions

`var-ui init [--agent claude|cursor|codex|all]` writes a Var UI block (the rules from the [Principles](https://var-ui.dev/docs/principles) guide, the CLI commands and the component list) into the file each coding agent reads:

| `--agent` | File                       |
| --------- | -------------------------- |
| `claude`  | `CLAUDE.md`                |
| `cursor`  | `.cursor/rules/var-ui.mdc` |
| `codex`   | `AGENTS.md`                |
| `all`     | all three                  |

Repeat the flag or comma-separate targets for several. Without `--agent`, `init` writes `AGENTS.md` and updates any of the other files that already exist. The block sits between `<!-- var-ui-agents:start -->` and `<!-- var-ui-agents:end -->` markers, so re-running `init` after an upgrade replaces it in place and leaves the rest of the file alone.

### Page templates

`var-ui template --list` lists the page templates (app shell, dashboard, table page, settings, login, multi-step form, AI chat, …). `var-ui template <name> <path>` copies one into your project; see them all, with live previews, at [var-ui.dev/templates](https://var-ui.dev/templates).

```bash
npx @var-ui/cli template table-page src/pages/          # writes src/pages/table-page.tsx
npx @var-ui/cli template dashboard src/Home.tsx         # writes src/Home.tsx
npx @var-ui/cli template app-shell src/layouts/ --astro # the Astro version, where there is one
npx @var-ui/cli template login                          # prints the source instead
```

Each template is one file that imports only `@var-ui/react` (or `@var-ui/astro`), `@var-ui/icons` and `react`, so it works as copied. Render React templates under your app's `DesignSystemProvider` and `IconProvider`. `template` won't replace an existing file unless you pass `--force`; `--list --json` prints the list as JSON.

### Design tokens

`var-ui tokens [query] [--json]` lists every design token with its CSS variable and default value. The query matches the token path or the variable name, ignoring case and `-` / `.` separators, so `font-size`, `fontSize` and a pasted `--var-ui-font-size-md` all find `fontSize.*`.

```
$ var-ui tokens space
space.none   --var-ui-space-none   0rem
space.xxs    --var-ui-space-xxs    0.25rem
…
$ var-ui tokens text.primary
color.text.primary  --var-ui-color-text-primary  #14110D / oklch(0.955 0.004 70) (light / dark)
```
