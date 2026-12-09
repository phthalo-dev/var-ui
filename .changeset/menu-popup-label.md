---
'@var-ui/react': patch
---

`Menu.Popup`'s `aria-label` (or `aria-labelledby`) now names the menu, as documented. Before, the trigger's `aria-labelledby` was always set too and won, so the menu was announced by the trigger's name. Without a label of its own, the menu is still named by its trigger.
