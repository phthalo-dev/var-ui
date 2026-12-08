---
'@var-ui/react': patch
---

`DateRangeInput` submits its range with a form. It takes `startName` and `endName` (both or neither) in place of the `name` prop it ignored. The date fields' `validationBehavior` now documents its real default, `native`.
