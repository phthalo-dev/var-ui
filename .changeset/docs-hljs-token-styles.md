---
'@var-ui/docs': minor
'@var-ui/react': patch
'@var-ui/astro': patch
---

highlight.js output from `@var-ui/docs/highlight` is coloured with the theme's `color.code.*` tokens, the same palette as the design-token Shiki theme (#335). `highlightCodeClassName(lang)` now adds the new `codeHighlight` recipe (exported from `@var-ui/docs/styles`) next to `hljs language-*`, and `highlightCodeBlockContent` returns that `codeClassName` for line-numbered blocks too. `@var-ui/docs/highlight` also exports `highlightCode(code, lang)` and `highlightCodeClassName(lang)`.

`CodeBlock` (React and Astro) applies `codeClassName` to the `<code>` element when `showLineNumbers` renders highlighted `lineHtml`, not only for `codeHtml`.
