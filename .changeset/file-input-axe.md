---
'@var-ui/core': patch
'@var-ui/react': patch
---

`FileInput` passes axe:

- The hidden `<input type="file">` is now a sibling of the dropzone, not inside it, so no control is nested in another.
- The dropzone's accessible name is its label followed by its visible text ("Resume Choose file", or the chosen file's name), so speech-input users can say what they see (WCAG 2.5.3 Label in Name).
- The clear button is at least `size.target.min` (24px) square (WCAG 2.5.8).

New token `size.target.min` (`--var-ui-size-target-min`, default `1.5rem`): the smallest pointer target an interactive element may have. FileInput's clear button and the `xs` Button's invisible hit area use it, so a theme can raise every minimum target from one place.
