---
'@var-ui/cli': minor
'@var-ui/docs': minor
---

Agent onboarding (#459). `var-ui init --agent claude|cursor|codex|all` writes the Var UI block into `CLAUDE.md`, `.cursor/rules/var-ui.mdc` (with `alwaysApply` frontmatter) or `AGENTS.md`, and re-running it updates the block in place. Without `--agent`, `init` writes `AGENTS.md` and updates any other agent file already present. The block now quotes the rules from the new Principles guide (`var-ui docs principles`) and links `llms.txt`. The docs kit's `markdownViews` takes an `intro` (markdown placed above the page list in `llms.txt`) and `full: true` (also writes `/llms-full.txt`, every page in one file).
