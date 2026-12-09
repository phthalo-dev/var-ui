---
'@var-ui/react': patch
---

Arrow-key fixes for `TabList` and `Tree`:

- `TabList`'s overflow menu trigger ("More") stays in the arrow-key sequence. Left and Right from it move to the neighbouring tabs. More generally, keys an overlay trigger doesn't handle now reach its ancestors when the trigger is a React Aria component.
- In right-to-left pages, `TabList` and `Tree` swap Left and Right: in RTL, ArrowLeft moves to the next tab and expands a tree row.
