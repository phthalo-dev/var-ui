---
'@var-ui/core': patch
---

In a right-to-left page, the `Tabs` underline and the `SegmentedControl` and `TopNav` selection pills now sit under the selected item. Each indicator is anchored to the physical left edge, matching the `offsetLeft` its position is measured from, so the translation starts from the same edge in both directions.
