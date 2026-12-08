---
'@var-ui/react': patch
---

`TopNav.MegaMenu` stays open while focus or a click moves from the trigger into the panel, Escape from inside the panel returns focus to the trigger, and a press on a panel that hover or focus opened keeps it open (a second press closes it).
