---
'@var-ui/react': patch
---

Clicking `PasswordInput`'s show/hide toggle while typing keeps focus and the caret in the field, so the next keystroke lands where it was. From the keyboard, Tab still reaches the toggle and Space flips it.
