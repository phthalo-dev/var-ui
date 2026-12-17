---
'@var-ui/cli': minor
---

Page templates (#460). `var-ui template --list` lists ten whole-page templates (app shell, dashboard, table page, detail page, settings page and dialog, login, multi-step form, AI chat, onboarding). `var-ui template <name>` prints one, and `var-ui template <name> <path>` copies it into the project (`--astro` for the Astro version of app shell, dashboard and onboarding; `--force` to overwrite). Each template is one file that imports only from the published packages. The docs site has a new Templates section with a live preview and the source of each.
