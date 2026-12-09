---
'@var-ui/core': patch
---

`Pagination`'s dots are now `size.target.min` (24px) targets (WCAG 2.2 AA, 2.5.8 target size). The dot still paints at its own size (8px, or 4px at `size="sm"`) in the middle of its button, so adjacent dots now sit 24px apart. The size is a new `dotSize` var, and the active dot sets `dotColor` to the accent colour.
