---
'@var-ui/react': patch
---

`Carousel` announces the slide that Next or Previous brings into view, through a polite status that reads the slide's label (`getSlideLabel`, `"2 of 4"` by default). Before, the change was silent for screen reader users.
