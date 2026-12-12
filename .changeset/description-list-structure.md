---
'@var-ui/core': patch
'@var-ui/react': patch
---

`DescriptionList`'s `<dl>` now holds only its term/description groups, so it is valid HTML and passes axe's `definition-list` rule.

- The `title` and the Show more toggle sit beside the list, inside a wrapping `root`. The title names the list (`aria-labelledby`), and the toggle is a disclosure for it (`aria-expanded`, `aria-controls`).
- `className` and `style` style the root. `ref` and other native attributes still reach the `<dl>`.
- The recipe has a new `list` slot for the `<dl>` grid. `root` is now the wrapper. If you styled the `<dl>` through `root`, use `list`.
