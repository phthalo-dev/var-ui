---
'@var-ui/core': minor
'@var-ui/react': minor
---

`Table` takes `overflow="visible"` (recipe variant `overflow: 'auto' | 'visible'`). The root's `overflow-x: auto` also makes it a vertical scrollport, which trapped a `stickyHeader` inside the root. With `visible`, the header pins to the page or the scroller around the table (#70).
