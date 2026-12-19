---
'@var-ui/core': patch
'@var-ui/react': patch
'@var-ui/astro': patch
---

Recipes use their own variants, slots and vars instead of hand-written selectors and custom property names. No visual change.

- `list`: the `listStyle` and `hasDividers` styles live in their variants. `chatMessageBubble` and `searchInput` use compound variants for subtle user bubbles and the `command` trigger's size and collapse styles.
- `menu`: the `itemCheck` slot shows and hides the check itself; the `data-var-ui-menu-item-check` attribute is gone from React and Astro.
- `sideNav` sets ScrollArea's fades through `scrollArea.vars` and drops its fallback var defaults for sections and items outside a root (TypeStyles already supplies them). `scrollArea` styles its fade slots directly.
- The tabs, top-nav, segmented-control and toc indicator helpers read their var names from the recipes; recipes use `SLIDING_INDICATOR_READY_ATTR`.
- `layout`: removed the unused `--container-padding-*` custom properties.
