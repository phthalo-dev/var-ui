---
'@var-ui/core': patch
---

A selected `ToggleButton` keeps a readable label on hover in dark mode (#371). Its hover fill was `link.hover`, a link text colour that turns light in dark mode, which put the near-white label at about 1.2:1. The hover now darkens the selected fill the way a solid `Button` does, which gives 7.3:1 in dark and 10.1:1 in light. A solid `Chip` had the same problem in light mode: an interactive one hovered to `background.elevated` (white) under its white label, at 1:1. Its hover now darkens its own fill, which gives 7.3:1 or better for every tone in both modes. Subtle and outline chips keep the elevated hover. Override the chip hover fill with `--var-ui-chip-hoverbackground`.
