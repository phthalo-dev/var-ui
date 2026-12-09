---
'@var-ui/react': patch
---

`ColorPicker` (and the picker in `ColorInput`) keeps its hue when the color passes through black or a grey. Dragging the area to the bottom edge and back no longer turns a blue into a red. While the value is still the hex the picker produced, the picker keeps the hue and saturation it set. A value typed, picked from a swatch or changed from outside the picker sets them afresh.
