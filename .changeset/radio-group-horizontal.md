---
'@var-ui/core': patch
'@var-ui/react': patch
---

`<RadioGroup orientation="horizontal">` lays its options out in a row that wraps, with the label above it and the description and error below. Before, it stacked them in a column like the vertical default. The `radio` recipe has a new `options` slot and an `orientation` variant (`vertical` by default).
