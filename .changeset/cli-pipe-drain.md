---
'@var-ui/cli': patch
---

The CLI no longer cuts its output at 64 KB when stdout is a pipe whose reader is slow (`var-ui tokens --json | …` produced invalid JSON). It sets `process.exitCode` and lets Node exit after stdout drains, instead of calling `process.exit()` (#303).
