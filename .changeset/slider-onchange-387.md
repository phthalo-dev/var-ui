---
'@var-ui/react': patch
---

`Slider`'s `onChange` now fires for every change made by keyboard or pointer, not only for changes made to the native range input. The thumb input fires `input` on each step, as a native range does, so native listeners see the changes too.
