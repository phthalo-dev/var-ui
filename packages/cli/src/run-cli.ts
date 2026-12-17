import {
  catalogMeta,
  errorResult,
  execute,
  exitCodeFor,
  toEnvelope,
  type Command,
  type Result,
} from './api';
import { findInstalledReactVersion, staleCatalogWarning } from './catalog-freshness';
import { loadCatalog } from './load-catalog';
import { HELP_TEXT, manifest } from './manifest';
import { serveMcp, type McpInput } from './mcp';
import { parseCliArgs, type ParsedCli } from './parse-args';
import type { Catalog } from './types';

export { HELP_TEXT } from './manifest';

export type CliIo = {
  stdout: { write(chunk: string): void };
  stderr: { write(chunk: string): void };
  exit(code: number): void;
  /** Read by `var-ui mcp` only. */
  stdin?: McpInput;
};

export type RunCliOptions = {
  cwd?: string;
  catalog?: Catalog;
};

export function runCli(argv: string[], io: CliIo, options?: RunCliOptions): void {
  const parsed = parseCliArgs(argv);
  const cwd = options?.cwd ?? process.cwd();

  if (parsed.command === 'help') {
    io.stdout.write(parsed.json ? `${JSON.stringify(manifest(), null, 2)}\n` : HELP_TEXT);
    io.exit(0);
    return;
  }

  if (parsed.command === 'unknown') {
    const message = `Unknown command "${parsed.argv[0] ?? ''}".`;
    // People get the help with the message; --json consumers get the bare message.
    const shown = parsed.json ? message : `${message}\n\n${HELP_TEXT.trimEnd()}`;
    finish(io, parsed.json, { ok: false, code: 'UNKNOWN_COMMAND', message: shown }, {});
    return;
  }

  let catalog: Catalog;
  try {
    catalog = options?.catalog ?? loadCatalog();
  } catch (error) {
    finish(io, 'json' in parsed && parsed.json, errorResult(error), {});
    return;
  }

  // The bundled docs catalog can lag the installed @var-ui/react (#129); say so on stderr rather
  // than serving stale docs silently. stdout stays clean for --json and MCP consumers, which also
  // get the warning in the envelope's `meta.warnings`.
  const warning = staleCatalogWarning(catalog, findInstalledReactVersion(cwd));
  if (warning) {
    io.stderr.write(`${warning}\n`);
  }
  const warnings = warning ? [warning] : [];

  if (parsed.command === 'mcp') {
    if (!io.stdin) {
      io.stderr.write('var-ui mcp needs stdin\n');
      io.exit(3);
      return;
    }
    serveMcp(io.stdin, io.stdout, { catalog, warnings }).then(
      () => io.exit(0),
      (error: unknown) => {
        io.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
        io.exit(3);
      },
    );
    return;
  }

  finish(io, parsed.json, execute(catalog, toCommand(parsed, cwd)), catalogMeta(catalog, warnings));
}

function toCommand(
  parsed: Exclude<ParsedCli, { command: 'help' | 'unknown' | 'mcp' }>,
  cwd: string,
): Command {
  switch (parsed.command) {
    case 'component':
      return {
        command: 'component',
        list: parsed.list,
        allProps: parsed.allProps,
        ...(parsed.query === undefined ? {} : { name: parsed.query }),
      };
    case 'docs':
      return {
        command: 'docs',
        list: parsed.list,
        ...(parsed.query === undefined ? {} : { id: parsed.query }),
      };
    case 'search':
      return { command: 'search', query: parsed.query };
    case 'tokens':
      return { command: 'tokens', ...(parsed.query === undefined ? {} : { query: parsed.query }) };
    case 'init':
      return { command: 'init', cwd };
  }
}

/** Print the result (an envelope on stdout with --json; text, or a message on stderr, without). */
function finish(
  io: CliIo,
  json: boolean,
  result: Result,
  meta: ReturnType<typeof catalogMeta>,
): void {
  if (json) {
    io.stdout.write(`${JSON.stringify(toEnvelope(result, meta), null, 2)}\n`);
  } else if (result.ok) {
    io.stdout.write(result.text);
  } else {
    io.stderr.write(`${result.message}\n`);
  }
  io.exit(exitCodeFor(result));
}
