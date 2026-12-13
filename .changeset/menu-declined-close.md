---
'@var-ui/react': patch
---

Menu: after a close the consumer declines, one outside click asks to close once (not again as `focus`), Escape still asks to close with `escape-key` wherever focus is, and choosing an item still reports `imperative` (#451, #452).
