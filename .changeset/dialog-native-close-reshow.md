---
'@var-ui/react': patch
---

`Dialog` (and `AlertDialog`, `CommandPalette`) no longer go out of sync when a controlled `open={true}` ignores a native close. A `<form method="dialog">` submit or `dialog.close()` reported `onOpenChange(false)` and left `open` true, but the `<dialog>` stayed closed while the trigger still said `aria-expanded="true"`. The dialog is now re-shown, as it already was for Escape and for a vetoed close.
