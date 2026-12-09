---
'@var-ui/react': patch
---

Chips can be removed from the keyboard without losing focus. A static chip's remove button is now a tab stop. When a chip with focus is removed (Delete or Backspace on a toggle chip, or the remove button), focus moves to the next chip, or to the previous one if the last chip was removed. Before, focus fell back to `<body>`. If the app keeps the chip, focus stays on it.
