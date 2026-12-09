---
'@var-ui/core': patch
'@var-ui/react': patch
'@var-ui/astro': patch
---

The `Tabs` underline now sits under the selected tab from the first paint, instead of appearing only after the selection changes. It also follows the tab when fonts load or the layout changes, and it only slides once it has been placed. The new `observeTabsIndicator(list)` in `@var-ui/core/components/indicators/tabs` keeps the underline on the `data-selected` tab, as `observeSegmentedControlIndicator` and `observeTopNavIndicator` do for their indicators. React and Astro `Tabs` both use it.
