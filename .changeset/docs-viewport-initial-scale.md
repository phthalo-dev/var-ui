---
'@var-ui/docs': patch
---

`DocsPage` and `DocsMarketingPage` set `<meta name="viewport" content="width=device-width, initial-scale=1">`, so iOS Safari doesn't keep a zoomed-out scale after an orientation change (#343).
