---
'@var-ui/react': patch
---

Tabbing into a selectable `Tree` focuses its selected row, as the APG tree pattern specifies, instead of the first row. If the selected row is hidden in a collapsed branch, or nothing is selected, Tab still enters at the first row.
