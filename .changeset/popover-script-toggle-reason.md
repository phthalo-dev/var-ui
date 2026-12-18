---
'@var-ui/react': patch
---

Popover: a script `hidePopover()` / `showPopover()` right after a press inside the popup reports reason `imperative`, not `outside-press`; an open is never `outside-press` (#453).
