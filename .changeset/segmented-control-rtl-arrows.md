---
'@var-ui/react': patch
---

`SegmentedControl` now defaults to `orientation="horizontal"`, so its radio group reports `aria-orientation="horizontal"` and Left/Right arrows follow the reading direction in RTL. It previously inherited React Aria's vertical default, so in RTL ArrowLeft moved to the previous segment.
