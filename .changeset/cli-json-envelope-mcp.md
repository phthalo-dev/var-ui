---
'@var-ui/cli': minor
---

`--json` now works on every command and prints one envelope, `{ apiVersion, type, data, meta }`, with errors as `{ type: 'error', error: { code, message, exitCode } }` on stdout. Error codes are stable (`UNKNOWN_COMPONENT`, `MISSING_ARGUMENT`, …), and exit codes say what went wrong: 1 not found, 2 usage error, 3 environment error. `var-ui --help --json` prints the whole contract. New: `var-ui mcp`, a stdio MCP server with read-only `component`, `search`, `docs` and `tokens` tools (#458).

Breaking for scripts that read the old `--json` output: the data is now under `data`, search results are under `data.hits`, an unknown command exits 2 instead of 1, and `var-ui component` or `var-ui docs` without a name asks for one (exit 2) instead of reporting an unknown "".
