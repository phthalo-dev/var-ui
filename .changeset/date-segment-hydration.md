---
'@var-ui/react': patch
---

TimeInput, DateTimeInput, DateInput and DateRangeInput render the space before AM/PM as a plain space. ICU builds disagree on that character (U+202F or a space), so a server and a browser with different builds rendered different text and the field failed to hydrate.
