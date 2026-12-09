---
'@var-ui/react': patch
---

Expanding a collapsed `Breadcrumbs` trail moves focus to the first crumb it revealed. Before, the "Show all breadcrumbs" button unmounted and focus fell back to `<body>`, so the next Tab started again from the top of the page.
