---
'@var-ui/core': patch
---

Chip: a selected chip now looks selected in every appearance. Subtle and outline chips fill in with their tone's solid colour when selected; their appearance's paint used to win the cascade, so they looked unselected. A selected solid chip keeps its fill and gains a label-coloured edge inside a ring of the fill. Hovering a selected chip darkens its fill. The remove button of a removable toggle chip now takes the chip's label colour, so it stays visible on a selected or solid chip. New recipe vars: `selectedBorder` and `selectedRing`.
