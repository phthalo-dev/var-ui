---
'@var-ui/core': patch
---

`ScrollArea`'s bottom and inline-end fades now stay while content remains past that edge and fade out over the last `fadeSize` of scroll, mirroring the start fades. Before, they faded out across the whole scroll range and were almost gone halfway down.
