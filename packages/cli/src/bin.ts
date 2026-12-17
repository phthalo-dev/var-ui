#!/usr/bin/env node
// @ts-expect-error TS5097: Node bin entry imports the sibling with a .ts extension
import { runCli } from './run-cli.ts';

runCli(process.argv.slice(2), {
  stdout: process.stdout,
  stderr: process.stderr,
  stdin: process.stdin,
  // Not `process.exit()`: on a pipe, stdout writes are async, and exiting before they drain cuts
  // the output at the 64 KB pipe buffer (#303). Every `exit` ends `runCli`, so Node exits with
  // this code once the writes are flushed.
  exit: (code) => {
    process.exitCode = code;
  },
});
