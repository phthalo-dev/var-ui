---
'@var-ui/core': patch
---

Fields (`TextField`, `Select`, `Combobox`, `NumberInput`, the date inputs and the rest) cap their `size.field.minWidth` minimum at their container's width, like `SearchInput` already did, so they shrink inside narrow dialogs, toolbar cells and sized wrappers instead of overflowing (#293). `Dialog`'s content grid has one `minmax(0, 1fr)` column, so a wide child no longer pushes the header close button and the actions past the popup edge (#321).
