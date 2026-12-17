import { parseArgs } from 'node:util';

export type ParsedCli =
  | { command: 'help'; json: boolean }
  | { command: 'component'; list: boolean; query?: string; json: boolean; allProps: boolean }
  | { command: 'docs'; list: boolean; query?: string; json: boolean }
  | { command: 'search'; query: string; json: boolean }
  | { command: 'tokens'; query?: string; json: boolean }
  | { command: 'init'; json: boolean }
  | { command: 'mcp' }
  | { command: 'unknown'; argv: string[]; json: boolean };

export function parseCliArgs(argv: string[]): ParsedCli {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: false,
    options: {
      list: { type: 'boolean', short: 'l' },
      json: { type: 'boolean' },
      'all-props': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });

  const json = Boolean(values.json);
  if (values.help || positionals.length === 0) {
    return { command: 'help', json };
  }

  const [command, ...rest] = positionals;
  const list = Boolean(values.list);

  if (command === 'component') {
    const query = rest[0];
    const allProps = Boolean(values['all-props']);
    return query === undefined
      ? { command: 'component', list, json, allProps }
      : { command: 'component', list, query, json, allProps };
  }

  if (command === 'docs') {
    const query = rest[0];
    return query === undefined
      ? { command: 'docs', list, json }
      : { command: 'docs', list, query, json };
  }

  if (command === 'search') {
    return { command: 'search', query: rest.join(' '), json };
  }

  if (command === 'tokens') {
    // Read the query from the raw args: a pasted variable name (`--var-ui-space-md`) looks like
    // an option to `parseArgs`.
    const raw = argv.slice(argv.indexOf('tokens') + 1).filter((arg) => arg !== '--json');
    const query = raw.join(' ').trim();
    return query ? { command: 'tokens', query, json } : { command: 'tokens', json };
  }

  if (command === 'init') {
    return { command: 'init', json };
  }

  if (command === 'mcp') {
    return { command: 'mcp' };
  }

  return { command: 'unknown', argv, json };
}
