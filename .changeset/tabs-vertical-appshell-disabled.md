---
'@var-ui/core': patch
'@var-ui/react': patch
'@var-ui/astro': patch
---

Tabs: `orientation="vertical"` now lays the tab list out as a column beside the panel, with the rail and sliding indicator down the list's inline-end edge (underline) or stacked pills; arrow up/down move between tabs. Astro `Tabs` gains the `orientation` prop. The `tabs` recipe has an `orientation` variant for this and a `focusGutter` var (the focus-ring room around the list). The tabs indicator tracks the block axis too (`--var-ui-tabs-indicatory`, `--var-ui-tabs-indicatorheight`).

AppShell: `disabled` keeps `contentPadding` and `height` on the lone `<main>` in React and Astro (it used to drop both). The `appShell` recipe has a `standalone` variant for this.
