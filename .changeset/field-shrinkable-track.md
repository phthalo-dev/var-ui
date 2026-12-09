---
'@var-ui/core': patch
---

A field never overflows a container narrower than its control. Field roots (TextField, PasswordInput, NumberInput and every other recipe built on the shared field chrome) lay out on a `minmax(0, 1fr)` column, so an input's intrinsic width (its `size`, about 160 to 200px) no longer sets the column and pushes the input out of a narrow cell or dialog.
