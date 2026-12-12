---
'@var-ui/react': patch
---

`HoverCard`, `Tooltip` and `TopNav.Menu` no longer reopen after Escape when focus had just returned to the trigger of the open overlay: an open request while already open no longer arms an open timer that outlives the close.
