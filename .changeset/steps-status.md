---
'@var-ui/core': minor
'@var-ui/react': minor
'@var-ui/astro': minor
---

Steps: steps can be done, current or upcoming. React `Steps` takes `current` (the index of the step the user is on) and a `Steps.Item` child per step; Astro has `StepsItem` with `status`. The current step gets `aria-current="step"` and a ring, done steps show a check with a visually hidden "Completed" (`doneLabel`), upcoming steps are muted, and each `<li>` exposes `data-status`. New `orientation="horizontal"` lays the steps out in a row joined by a connector.
