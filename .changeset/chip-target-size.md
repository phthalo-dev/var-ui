---
'@var-ui/core': patch
---

Interactive chips are now at least `size.target.min` (24px) tall, and a chip's remove button is a `size.target.min` target (WCAG 2.2 AA, 2.5.8 target size). Removable chips pass axe's `target-size` check. The remove icon stays where it was, and the larger target overhangs the chip's padding. A static removable chip is 24px tall to match.
