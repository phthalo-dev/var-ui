<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# TypeStyles first

First-party UI chrome uses TypeStyles recipes (`typestyles.recipe`) and design tokens — not new `*.css` files or ad-hoc `@media` queries. Apply classes with `mergeProps` / `combine` from `typestyles` (re-exported by `@var-ui/react` and `@var-ui/astro`). Register site recipes in the TypeStyles extract entry. See `.cursor/rules/typestyles-first.mdc`.

## Loading packages from source

In-repo consumers (the docs site, examples, package tests) load `@var-ui/core`, `@var-ui/react` and `@var-ui/icons` from TypeScript source, not `dist`. Every entry in those packages' `exports` has an `@var-ui/source` condition pointing at its source file. Vite configs spread `sourceConditions` from `source-conditions.ts` (repo root), and every tsconfig sets `customConditions: ["@var-ui/source"]`. To add an entry point, add it to the package's `exports` with the source condition first; no alias anywhere (`packages/core/test/source-condition.test.ts` checks the targets exist). Published consumers never set the condition, so they get `dist`. Exception: TypeStyles CSS extraction still bundles from `dist` (phthalo-dev/typestyles#349), so rebuild core after changing a recipe if extracted CSS looks stale.

## Browser tests

Files named `*.browser.test.ts(x)` in `packages/react` run in headless Chromium (Playwright, vitest browser mode) as the `browser` project; everything else is the `jsdom` project. Both run in one `vp test run` (and in `vp run ci`). Use them for platform behaviour jsdom cannot do (top layer, `:modal`, `popover`, focus, animations). Helpers: `src/test/browser.ts`; setup: `src/test/setup.browser.ts`. To run one of them from the repo root, use the full project name, `vp test run --project '@var-ui/react (browser)'` (or `(jsdom)`), or a glob, `--project '*(browser)'`. The short names `browser` / `jsdom` only match when run from `packages/react`.

One-time setup per machine: `pnpm exec playwright install chromium` (the test run fails with that hint if the browser is missing). CI installs and caches it in the Verify job.

### Writing a browser test

`Dialog.browser.test.tsx`'s first `describe` is the worked example.

```tsx
import { page, userEvent } from 'vite-plus/test/browser';
import { expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';

test('Close closes the dialog and returns focus to the trigger', async () => {
  renderUI(<SettingsDialog />);
  const trigger = page.getByRole('button', { name: 'Open settings' });
  await userEvent.click(trigger);
  await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await userEvent.click(page.getByRole('button', { name: 'Done' }));
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();
});
```

- Render with `renderUI(ui, { strict, direction, colorMode, icons })` from `src/test/render.tsx`. It adds `StrictMode`, `DesignSystemProvider applyToDocument` and `IconProvider`, and `rerender` keeps them.
- Query by role, label or text with `page.getBy*`. Use `data-testid` only for an element with no accessible identity, such as the anchor box in a geometry test.
- Assert with `expect.element`, which retries until the assertion passes.
- Assert what a user or assistive technology observes: role, name and `aria-*` state, focus, visibility, geometry relative to the anchor or `viewport()`, hit-testing, contrast (`contrast()`), callback arguments and form values.
- The documented hooks `data-open`, `data-closed` and `data-placement` are public API, so you can assert them.
- Never assert class names, CSS text, token values, or a computed style string that is not itself the visible outcome.
- Wait on a condition (`expect.element`, `vi.waitFor`, `animating()`, `closed()`). Never sleep. For a delay (hover intent, auto-dismiss), call `fakeClock()` from `src/test/browser.ts` and step it with the `advance(ms)` it returns: to just before the delay to show nothing happened yet, and just past it to show it did.
- Leave resets to `setup.browser.ts`. After every test it closes open popovers and dialogs, unmounts, and restores the `<html>` and `<body>` attributes, `localStorage`, real timers, the viewport and media emulated with `emulateMedia({ reducedMotion, forcedColors, colorScheme })`. It also loads `@var-ui/core/styles` and puts the default theme class on `<html>`, so a test file does not import or apply the theme.

## Docs e2e

`docs/e2e/*.e2e.ts` load every docs demo rendering (React, Astro, HTML) in Chromium through the `/demo/<component>/<name>?framework=react|astro|html` route (also `colorMode=dark`, `direction=rtl`). Run `vp run @var-ui/docs-site#e2e` after building the packages, as CI's `ci` task does. The global setup (`docs/e2e/server.ts`) runs `astro build` with `DOCS_E2E=1`, which swaps the Netlify adapter for `@astrojs/node`, and serves the build. It doesn't use `astro dev`: the dev server stalls when pages load concurrently. `vp run` drops undeclared environment variables, so the setup sets `DOCS_E2E` on the commands it spawns itself. Set `DOCS_E2E_BASE_URL` to test a server that is already running. `scenarios.e2e.ts` runs one role-based scenario against both the React and the Astro rendering of a demo, so an Astro script that behaves differently fails. A demo with a known bug goes in the spec's `known` map and runs as `test.fails`.

## Running CI locally in Docker

`scripts/ci-docker.sh` runs the Verify job in an Ubuntu 24.04 container built from `docker/ci/Dockerfile` (Node from `.nvmrc`, pnpm from `packageManager`, Playwright Chromium with OS deps at the lockfile version). It rsyncs the working tree into a named volume, keeps `node_modules`, `dist` and the pnpm store in named volumes (the host's macOS `node_modules` are never used or written), runs `pnpm install --frozen-lockfile`, then `vp run ci` with `CI=true`. Use it to reproduce Linux-only failures, such as the 15px classic scrollbars and `scrollbar-gutter` that macOS overlay scrollbars hide, which break absolute-pixel geometry assertions in browser tests.

```sh
scripts/ci-docker.sh                       # the whole CI job
scripts/ci-docker.sh --browser Menu        # only the browser project (optional file filters), --repeat 2 to run twice
scripts/ci-docker.sh --shell               # interactive shell;  scripts/ci-docker.sh -- <command>  runs any command
scripts/ci-docker.sh --no-install | --fresh   # skip install | drop the cached volumes first
```

Failure screenshots from `--browser` land in `.vitest-linux/` (gitignored). Assert relative geometry (popup rect vs anchor rect vs `viewport()`), not absolute pixels.

## CI/CD

All three repos (`typestyles`, `var-ui`, `homeslate`) use the same pipeline. Everything lives in `.github/workflows/ci.yml`.

- **Verify** is the status check to require on `main`. It runs `vp run ci`; there is no pre-push hook, so run it locally if you want a green check before pushing. `@var-ui/core`, `react`, `icons` and `cli` are built (`dist`); the Astro packages ship source.
- **Release** runs on `main` after `Verify`. It reuses the `dist` that `Verify` built, mints a token from the GitHub App (so the version PR and tags trigger CI), and runs the changesets action.
- **Deploy docs / Preview docs** build the docs site with the Netlify CLI (`netlify deploy --build`) and deploy it: production after `Verify` on `main`, a `deploy-preview-<PR>` alias with a sticky comment on same-repo PRs. They only run when docs or the packages they use changed (the `Changes` job). Netlify's own git builds are turned off (`ignore = "exit 0"` in `netlify.toml`).

### Releasing

1. Add a changeset (`pnpm changeset`) to any PR that changes a published package.
2. After merge, Release opens a `chore: version packages` PR. `Verify` runs on it. Merge it to publish.
3. Publishing uses **npm trusted publishing (OIDC)** with provenance. There is no `NPM_TOKEN`. Each package's trusted publisher is `phthalo-dev/var-ui` with workflow **`ci.yml`**, so do not rename that file or move the release job.
4. A **new package** needs one manual first publish, then: `npm trust github <pkg> --repo phthalo-dev/var-ui --file ci.yml --allow-publish --allow-stage-publish -y`.

All published packages share one version (`fixed` group in `.changeset/config.json`): a changeset for any one of them bumps and republishes all seven. This is what keeps `@var-ui/cli`'s generated docs catalog in lockstep with the packages it snapshots (issue #129) — no separate CLI bump is ever needed. `@var-ui/docs-site` is not published and stays outside the group.

### Things that bite

- Git hooks live in `.vite-hooks/` (a main-branch guard and `vp staged` on commit). There is no pre-push hook — `vp run ci` runs in GitHub Actions on the PR. The pre-commit hook exits early when `CI` is set; the release job commits version bumps and pushes tags, and must not re-run it.
- Generated `CHANGELOG.md` files are excluded from formatting; changesets does not format them.
- Packages that read another package's `dist` at build time must declare it as a dependency, or `vp run -F … build` runs them in parallel (the CLI catalog generator read core's `dist` before it existed, #269).
- Bindings and tests that import a package by name (Astro `check`, the CLI generator, Astro config files) read its `dist`: after changing core, `vp run -F @var-ui/core build` before `astro check`, or the types look stale.
- A new or renamed file under a folder an `import.meta.glob` covers (docs demos) can be invisible to Vitest's on-disk module cache. If a registry test can't see your new folder, delete `node_modules/.vitest-cache` (#267).
- Lockfile: pnpm 12.18 re-resolves the whole lockfile on any install. For a one-dependency change, a hand-written importer entry that `pnpm install --frozen-lockfile` accepts keeps the diff reviewable.
- Do not set `registry-url` on `setup-vp`: it writes a placeholder auth token that blocks OIDC. The release job also installs `npm@^11.5.1` (trusted publishing needs it; npm 12 rejects flags pnpm forwards).
- Secrets: `APP_CLIENT_ID` and `APP_PRIVATE_KEY` (GitHub App) are org secrets, with `NETLIFY_AUTH_TOKEN`; `NETLIFY_SITE_ID` is a repo secret.
- Node comes from `.nvmrc`; pnpm from `packageManager`. Do not repeat versions in workflow YAML.
