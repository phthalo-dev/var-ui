---
'@var-ui/react': patch
---

Pressing Escape with focus inside an overlay (a `HoverCard`, a `TopNav.Menu`, any popover) returns focus to its trigger, as a native popover or dialog does. Before, focus fell back to `<body>`. Other closes (outside press, hover) leave focus where it is. `TopNav.Menu`'s popup is now a dialog named by the menu's `label`.
