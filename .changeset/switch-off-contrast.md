---
'@var-ui/core': patch
---

`Switch`'s off track now meets the 3:1 non-text contrast of WCAG 1.4.11. It was `border.default` (about 1.3:1 on white and 1.4:1 on the dark surface), and is now `text.secondary` mixed 70% into `background.surface`, which is at least 3.2:1 on the page, on `Surface` and on `subtle` in both default modes, and follows a theme's `text.secondary` (#292). Override it with `--var-ui-switch-trackbackground`.
