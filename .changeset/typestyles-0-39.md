---
'@var-ui/core': minor
'@var-ui/react': minor
'@var-ui/astro': minor
'@var-ui/docs': minor
---

The `typestyles` peer dependency is now `^0.39.0` (was `^0.37.0`). Upgrade `typestyles` together with these packages (and `@typestyles/vite` / `@typestyles/build-runner` to `^0.9.1` / `^0.10.1` where you use them). `@var-ui/docs`'s `codeHighlight` recipe relies on 0.38's relative nested selector lists (phthalo-dev/typestyles#392).

`<Hidden hide>` now uses the `hidden-base-true` class instead of `hidden-always`. The two rules were identical, and TypeStyles 0.38 warns about duplicate style definitions when `@var-ui/core` is imported.
