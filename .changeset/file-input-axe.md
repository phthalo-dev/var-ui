---
'@var-ui/core': patch
'@var-ui/react': patch
---

`FileInput` passes axe:

- The hidden `<input type="file">` is now a sibling of the dropzone, not inside it, so no control is nested in another.
- The dropzone's accessible name is its label followed by its visible text ("Resume Choose file", or the chosen file's name), so speech-input users can say what they see (WCAG 2.5.3 Label in Name).
- The clear button is a 24px target (WCAG 2.5.8).
