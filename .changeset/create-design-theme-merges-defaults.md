---
'@var-ui/core': minor
---

`createDesignTheme({ tokens })` deep-merges `tokens` onto the built-in default tokens, as the Customize guide always said. A partial theme passed as `customTheme` (which replaces the default theme class) no longer leaves spacing, sizes and radii undefined at `0px` (#301). Themes that already passed the whole tree (`tokenValues` spread) are unchanged. `mergeThemeOverrides` is now re-exported through the module that uses it, so consumer builds stop warning that it is "imported but never used" (#300). The Customize, Themes, Colors, CSS variables and Tokens guides drop the non-existent `colorMode`, `color.accent.*`, `DesignThemePreset` and `from` options and the bare `components` factories, and the theme playground's exported code forks the real preset themes (#302).
