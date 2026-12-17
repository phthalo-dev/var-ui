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
| `var-ui init`      | Write the AGENTS.md block                  |
| `var-ui component` | Look up a component or list all            |
| `var-ui search`    | Ranked search across components and guides |
| `var-ui docs`      | Look up a guide or list all                |
| `var-ui tokens`    | List design tokens and their CSS variables |
| `var-ui mcp`       | Serve the lookups as MCP tools over stdio  |

```bash
npx @var-ui/cli --help
pnpm dlx @var-ui/cli component --list
```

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

## Machine-readable output (`--json`)

Every command takes `--json` and prints exactly one envelope on stdout, errors included. Warnings
still go to stderr as text, and are also copied into `meta.warnings`.

```jsonc
// var-ui component Button --json
{ "apiVersion": 1, "type": "component", "data": { "slug": "button", "props": [ … ] }, "meta": { "cli": "0.15.0", "react": "0.15.0" } }

// var-ui component Nope --json   (exit code 1)
{ "apiVersion": 1, "type": "error", "error": { "code": "UNKNOWN_COMPONENT", "message": "…", "exitCode": 1 }, "meta": { … } }
```

| `type`           | Command            | `data`                                                             |
| ---------------- | ------------------ | ------------------------------------------------------------------ |
| `component`      | `component <name>` | The component record: markdown, import line, props, examples       |
| `component-list` | `component --list` | `{ name, slug, category, categoryLabel, description, docsPath }[]` |
| `guide`          | `docs <id>`        | The guide record: id, title, description, docs path, markdown      |
| `guide-list`     | `docs --list`      | `{ id, title, description, docsPath }[]`                           |
| `search`         | `search <query>`   | `{ query, hits }`, at most 10 hits, best first                     |
| `tokens`         | `tokens [query]`   | `{ path, cssVar, value }[]`                                        |
| `init`           | `init`             | `{ written }`, the files written                                   |

Exit codes: `0` success, `1` not found, `2` usage error, `3` environment error (missing or outdated
catalog, a file that could not be written). Error codes are stable: `UNKNOWN_COMMAND`,
`MISSING_ARGUMENT`, `UNKNOWN_COMPONENT`, `UNKNOWN_GUIDE`, `NO_MATCHING_TOKENS`, `CATALOG_MISSING`,
`CATALOG_OUTDATED`, `IO_ERROR`, `INTERNAL`.

`var-ui --help --json` prints the same contract as data: every command, option, result type, exit
code and error code. `apiVersion` changes only when a field of an existing result type changes
meaning or is removed; new fields and new types do not change it.

## MCP server

`var-ui mcp` runs a [Model Context Protocol](https://modelcontextprotocol.io) server over stdio. It
offers four read-only tools, `component`, `search`, `docs` and `tokens`, which run the same lookups
as the CLI against the catalog bundled with the installed `@var-ui/cli`. The answers match the
version your project uses. Each tool returns the CLI's text output (markdown for component and guide
docs) and, for clients on protocol `2025-06-18` or later, the `--json` envelope as
`structuredContent`. A failed lookup returns `isError: true` and the error code.

Install `@var-ui/cli` as a dev dependency first, so the server runs the project's version.

**Claude Code**

```bash
claude mcp add var-ui -- npx @var-ui/cli mcp
```

Or commit it for the team in `.mcp.json`:

```json
{
  "mcpServers": {
    "var-ui": { "command": "npx", "args": ["@var-ui/cli", "mcp"] }
  }
}
```

**Cursor**: the same `mcpServers` block in `.cursor/mcp.json`.

**Codex**: in `~/.codex/config.toml`,

```toml
[mcp_servers.var-ui]
command = "npx"
args = ["@var-ui/cli", "mcp"]
```
