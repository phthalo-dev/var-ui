---
'@var-ui/react': patch
---

`Dialog`, `AlertDialog`, `Drawer` and `CommandPalette` open their native `<dialog>` before the content commits, so a React `autoFocus` in the content (for example `<TextField autoFocus />` in a rename dialog) gets the initial focus instead of the header close button (#322). An `autofocus` attribute set from a ref callback still works. `AlertDialog`'s `title` shorthand now renders `role="alertdialog"`, like `AlertDialog.Popup` (#323).
