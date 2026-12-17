import { parseArgs } from 'node:util';
import { AGENT_TARGETS, type AgentTarget } from './commands/init';

export type ParsedCli =
  | { command: 'help' }
  | { command: 'component'; list: boolean; query?: string; json: boolean; allProps: boolean }
  | { command: 'docs'; list: boolean; query?: string; json: boolean }
  | { command: 'search'; query: string; json: boolean }
  | { command: 'tokens'; query?: string; json: boolean }
  | { command: 'init'; agents: AgentTarget[] }
  | {
      command: 'template';
      list: boolean;
      name?: string;
      path?: string;
      astro: boolean;
      force: boolean;
      json: boolean;
    }
  | { command: 'unknown'; argv: string[] };

export function parseCliArgs(argv: string[]): ParsedCli {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: false,
    options: {
      list: { type: 'boolean', short: 'l' },
      json: { type: 'boolean' },
      'all-props': { type: 'boolean' },
      agent: { type: 'string', multiple: true },
      astro: { type: 'boolean' },
      force: { type: 'boolean', short: 'f' },
      help: { type: 'boolean', short: 'h' },
    },
  });

  if (values.help || positionals.length === 0) {
    return { command: 'help' };
  }

  const [command, ...rest] = positionals;
  const json = Boolean(values.json);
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

  if (command === 'template') {
    const [name, path] = rest;
    return {
      command: 'template',
      list: list || name === undefined,
      ...(name === undefined ? {} : { name }),
      ...(path === undefined ? {} : { path }),
      astro: Boolean(values.astro),
      force: Boolean(values.force),
      json,
    };
  }

  if (command === 'init') {
    return { command: 'init', agents: parseAgents(values.agent) };
  }

  return { command: 'unknown', argv };
}

/** `--agent claude --agent cursor`, `--agent claude,cursor` and `--agent all` all work. */
function parseAgents(raw: unknown): AgentTarget[] {
  const values = (Array.isArray(raw) ? raw : raw === undefined ? [] : [raw])
    .flatMap((value) => (typeof value === 'string' ? value.split(',') : []))
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length > 0);
  if (values.includes('all')) {
    return [...AGENT_TARGETS];
  }
  const unknown = values.filter((value) => !(AGENT_TARGETS as readonly string[]).includes(value));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown --agent ${unknown.join(', ')}. Use ${[...AGENT_TARGETS, 'all'].join(', ')}.`,
    );
  }
  return AGENT_TARGETS.filter((target) => values.includes(target));
}
