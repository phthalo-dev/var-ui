---
'@var-ui/docs': patch
'@var-ui/core': patch
---

Improve docs TOC scrollspy and sidebar threshold

- Select the last TOC heading when the reader scrolls to the bottom of the page, including while an earlier heading is still in the active band and on pages that scroll the window.
- Show the docs TOC for pages with a single heading so the Markdown action is not orphaned.
- Add a `collapseThreshold` prop to `DocsSidebar`, and `sidebarCollapseThreshold` to `DocsPage`, to control when groups collapse.
