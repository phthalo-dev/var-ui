import { categoryLabel } from './category-labels';
import { formatComponent, listComponents, ownProps } from './commands/component';
import { formatGuide, listGuides } from './commands/docs';
import { initAgentsDocs } from './commands/init';
import { formatSearchHits, jsonHit } from './commands/search';
import { filterTokens, formatTokens } from './commands/tokens';
import { searchCatalog } from './search';
import { findComponent, findGuide } from './lookup';
import { CliError, ERROR_CODES, EXIT_CODES, type ErrorCode } from './errors';
import type { Catalog } from './types';

export { CliError, ERROR_CODES, EXIT_CODES, type ErrorCode } from './errors';

/**
 * The machine-readable contract shared by `--json` and `var-ui mcp`. Bump it when a field of an
 * existing result type changes meaning or goes away; adding a field or a result type does not.
 */
export const API_VERSION = 1;

export type ResultType =
  | 'component'
  | 'component-list'
  | 'guide'
  | 'guide-list'
  | 'search'
  | 'tokens'
  | 'init'
  | 'manifest';

export type OkResult = {
  ok: true;
  type: ResultType;
  data: unknown;
  /** What the command prints without `--json`: markdown for docs, aligned rows for lists. */
  text: string;
};

export type ErrorResult = { ok: false; code: ErrorCode; message: string };

export type Result = OkResult | ErrorResult;

export type Command =
  | { command: 'component'; name?: string; list?: boolean; allProps?: boolean }
  | { command: 'docs'; id?: string; list?: boolean }
  | { command: 'search'; query?: string }
  | { command: 'tokens'; query?: string }
  | { command: 'init'; cwd: string };

export type Envelope =
  | { apiVersion: number; type: ResultType; data: unknown; meta: EnvelopeMeta }
  | {
      apiVersion: number;
      type: 'error';
      error: { code: ErrorCode; message: string; exitCode: number };
      meta: EnvelopeMeta;
    };

export type EnvelopeMeta = {
  /** The @var-ui/cli version the catalog was built by. */
  cli?: string;
  /** The @var-ui/react version the catalog documents. */
  react?: string;
  /** Problems that did not stop the command, such as a catalog older than the installed packages. */
  warnings?: string[];
};

export function exitCodeFor(result: Result): number {
  return result.ok ? EXIT_CODES.ok : ERROR_CODES[result.code].exitCode;
}

export function toEnvelope(result: Result, meta: EnvelopeMeta = {}): Envelope {
  if (result.ok) {
    return { apiVersion: API_VERSION, type: result.type, data: result.data, meta };
  }
  return {
    apiVersion: API_VERSION,
    type: 'error',
    error: { code: result.code, message: result.message, exitCode: exitCodeFor(result) },
    meta,
  };
}

export function catalogMeta(catalog: Catalog | undefined, warnings: string[] = []): EnvelopeMeta {
  return {
    ...(catalog ? { cli: catalog.version } : {}),
    ...(catalog?.meta ? { react: catalog.meta.packages.react } : {}),
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}

export function errorResult(error: unknown): ErrorResult {
  if (error instanceof CliError) {
    return { ok: false, code: error.code, message: error.message };
  }
  const message = error instanceof Error ? error.message : String(error);
  // Node's fs errors carry a string `code` such as ENOENT or EACCES.
  const fsCode = (error as { code?: unknown } | null)?.code;
  if (typeof fsCode === 'string' && /^E[A-Z]+$/.test(fsCode)) {
    return { ok: false, code: 'IO_ERROR', message };
  }
  return { ok: false, code: 'INTERNAL', message };
}

/** Run one command against the catalog. Never throws. */
export function execute(catalog: Catalog, command: Command): Result {
  try {
    return run(catalog, command);
  } catch (error) {
    return errorResult(error);
  }
}

function run(catalog: Catalog, command: Command): OkResult {
  switch (command.command) {
    case 'component': {
      if (command.list) {
        return {
          ok: true,
          type: 'component-list',
          data: catalog.components.map((record) => ({
            name: record.name,
            slug: record.slug,
            category: record.category,
            categoryLabel: categoryLabel(record.category),
            description: record.description,
            docsPath: record.docsPath,
          })),
          text: listComponents(catalog),
        };
      }
      const name = command.name?.trim() ?? '';
      if (!name) {
        throw new CliError(
          'MISSING_ARGUMENT',
          'Give a component name, or list them with `var-ui component --list`.',
        );
      }
      const record = findComponent(catalog, name);
      if (!record) {
        throw new CliError(
          'UNKNOWN_COMPONENT',
          `Unknown component "${name}". Run \`var-ui component --list\`.`,
        );
      }
      const allProps = command.allProps === true;
      return {
        ok: true,
        type: 'component',
        data: { ...record, props: allProps ? record.props : ownProps(record.props) },
        text: formatComponent(record, { allProps }),
      };
    }
    case 'docs': {
      if (command.list) {
        return {
          ok: true,
          type: 'guide-list',
          data: catalog.guides.map(({ id, title, description, docsPath }) => ({
            id,
            title,
            description,
            docsPath,
          })),
          text: listGuides(catalog),
        };
      }
      const id = command.id?.trim() ?? '';
      if (!id) {
        throw new CliError(
          'MISSING_ARGUMENT',
          'Give a guide id, or list them with `var-ui docs --list`.',
        );
      }
      const record = findGuide(catalog, id);
      if (!record) {
        throw new CliError('UNKNOWN_GUIDE', `Unknown guide "${id}". Run \`var-ui docs --list\`.`);
      }
      return { ok: true, type: 'guide', data: record, text: formatGuide(record) };
    }
    case 'search': {
      const query = command.query?.trim() ?? '';
      if (!query) {
        throw new CliError('MISSING_ARGUMENT', 'search requires a query');
      }
      const hits = searchCatalog(catalog, query);
      return {
        ok: true,
        type: 'search',
        data: { query, hits: hits.map(jsonHit) },
        text: formatSearchHits(hits),
      };
    }
    case 'tokens': {
      if (!catalog.tokens) {
        throw new CliError(
          'CATALOG_OUTDATED',
          'This catalog has no design tokens (it predates `var-ui tokens`). Update @var-ui/cli.',
        );
      }
      const query = command.query?.trim() ?? '';
      const tokens = filterTokens(catalog.tokens, query);
      if (tokens.length === 0) {
        throw new CliError(
          'NO_MATCHING_TOKENS',
          `No design tokens match "${query}". Try a group name: space, color, fontSize, radius, shadow.`,
        );
      }
      return { ok: true, type: 'tokens', data: tokens, text: formatTokens(tokens) };
    }
    case 'init': {
      const written = initAgentsDocs(command.cwd, catalog);
      return {
        ok: true,
        type: 'init',
        data: { written },
        text: 'Wrote Var UI agent docs.\n',
      };
    }
  }
}
