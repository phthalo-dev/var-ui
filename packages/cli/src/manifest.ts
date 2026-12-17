import { API_VERSION, ERROR_CODES, EXIT_CODES, type ResultType } from './api';

type ManifestCommand = {
  name: string;
  /** The help line's left column. */
  synopsis: string;
  usage: string;
  description: string;
  /** The `type` of a successful `--json` envelope. */
  resultTypes: ResultType[];
};

const COMMANDS: ManifestCommand[] = [
  {
    name: 'init',
    synopsis: 'init',
    usage: 'var-ui init',
    description: 'Write the Var UI block into AGENTS.md (and CLAUDE.md when it exists)',
    resultTypes: ['init'],
  },
  {
    name: 'component',
    synopsis: 'component [name]',
    usage: 'var-ui component <name> [--all-props] | var-ui component --list',
    description: 'Look up a component (markdown, props, examples) or list all',
    resultTypes: ['component', 'component-list'],
  },
  {
    name: 'search',
    synopsis: 'search <query>',
    usage: 'var-ui search <query>',
    description: 'Ranked search across components and guides',
    resultTypes: ['search'],
  },
  {
    name: 'docs',
    synopsis: 'docs [id]',
    usage: 'var-ui docs <id> | var-ui docs --list',
    description: 'Look up a guide or list all',
    resultTypes: ['guide', 'guide-list'],
  },
  {
    name: 'tokens',
    synopsis: 'tokens [query]',
    usage: 'var-ui tokens [query]',
    description: 'List design tokens and their CSS variables',
    resultTypes: ['tokens'],
  },
  {
    name: 'mcp',
    synopsis: 'mcp',
    usage: 'var-ui mcp',
    description: 'Serve component, search, docs and tokens as MCP tools over stdio',
    resultTypes: [],
  },
];

const OPTIONS = [
  { name: '--json', description: 'Print one JSON envelope on stdout, errors included' },
  { name: '--list, -l', description: 'List all components or guides' },
  { name: '--all-props', description: 'Include inherited HTML/ARIA/DOM props' },
  { name: '--help, -h', description: 'Print help (with --json, this manifest)' },
];

export const HELP_TEXT = `Usage: var-ui <command>

Commands:
${COMMANDS.map((command) => `  ${command.synopsis.padEnd(20)} ${command.description}`).join('\n')}

Options:
${OPTIONS.map((option) => `  ${option.name.padEnd(20)} ${option.description}`).join('\n')}

Exit codes: 0 ok, ${EXIT_CODES.notFound} not found, ${EXIT_CODES.usage} usage error, ${EXIT_CODES.environment} environment error.
`;

/** What `var-ui --help --json` prints: every command, option, result type and error code. */
export function manifest() {
  return {
    apiVersion: API_VERSION,
    commands: COMMANDS,
    options: OPTIONS,
    exitCodes: EXIT_CODES,
    errorCodes: ERROR_CODES,
  };
}
