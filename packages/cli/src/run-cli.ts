import { formatComponent, listComponents, unknownComponentMessage } from './commands/component';
import { formatGuide, listGuides, unknownGuideMessage } from './commands/docs';
import { initAgentsDocs } from './commands/init';
import { formatSearchHits } from './commands/search';
import {
  findTemplate,
  listTemplates,
  templateNextSteps,
  templateSource,
  unknownTemplateMessage,
  writeTemplate,
} from './commands/template';
import { catalogTokens, filterTokens, formatTokens, noTokensMessage } from './commands/tokens';
import { findInstalledReactVersion, staleCatalogWarning } from './catalog-freshness';
import { loadCatalog } from './load-catalog';
import { findComponent, findGuide } from './lookup';
import { parseCliArgs } from './parse-args';
import { searchCatalog } from './search';
import type { Catalog } from './types';

export type CliIo = {
  stdout: { write(chunk: string): void };
  stderr: { write(chunk: string): void };
  exit(code: number): void;
};

export type RunCliOptions = {
  cwd?: string;
  catalog?: Catalog;
};

export const HELP_TEXT = `Usage: var-ui <command>

Commands:
  init                 Write the Var UI block into AGENTS.md (and any other agent file present)
  component [name]     Look up a component or list all
  search <query>       Ranked search across components and guides
  docs [id]            Look up a guide or list all
  tokens [query]       List design tokens and their CSS variables
  template [name] [path]
                       List page templates, print one, or copy it to path

Options:
  --json               Print JSON
  --list, -l           List all components or guides
  --all-props          Include inherited HTML/ARIA/DOM props in the table
  --agent <target>     init: claude (CLAUDE.md), cursor (.cursor/rules/var-ui.mdc),
                       codex (AGENTS.md) or all. Repeat or comma-separate for several.
  --astro              template: the Astro version
  --force, -f          template: replace a file that already exists
`;

export function runCli(argv: string[], io: CliIo, options?: RunCliOptions): void {
  try {
    const parsed = parseCliArgs(argv);

    if (parsed.command === 'help') {
      io.stdout.write(HELP_TEXT);
      io.exit(0);
      return;
    }

    if (parsed.command === 'unknown') {
      io.stderr.write('Unknown command.\n');
      io.stderr.write(HELP_TEXT);
      io.exit(1);
      return;
    }

    const catalog = options?.catalog ?? loadCatalog();

    // The bundled docs catalog can lag the installed @var-ui/react (#129); say
    // so on stderr rather than serving stale docs silently. stdout stays clean
    // for --json consumers.
    const warning = staleCatalogWarning(
      catalog,
      findInstalledReactVersion(options?.cwd ?? process.cwd()),
    );
    if (warning) {
      io.stderr.write(`${warning}\n`);
    }

    if (parsed.command === 'component') {
      if (parsed.list) {
        io.stdout.write(listComponents(catalog));
        io.exit(0);
        return;
      }
      const query = parsed.query?.trim() ?? '';
      const record = query.length > 0 ? findComponent(catalog, query) : undefined;
      if (!record) {
        io.stderr.write(unknownComponentMessage(query));
        io.exit(1);
        return;
      }
      io.stdout.write(formatComponent(record, { json: parsed.json, allProps: parsed.allProps }));
      io.exit(0);
      return;
    }

    if (parsed.command === 'docs') {
      if (parsed.list) {
        io.stdout.write(listGuides(catalog));
        io.exit(0);
        return;
      }
      const query = parsed.query?.trim() ?? '';
      const record = query.length > 0 ? findGuide(catalog, query) : undefined;
      if (!record) {
        io.stderr.write(unknownGuideMessage(query));
        io.exit(1);
        return;
      }
      io.stdout.write(formatGuide(record, parsed.json));
      io.exit(0);
      return;
    }

    if (parsed.command === 'tokens') {
      const tokens = filterTokens(catalogTokens(catalog), parsed.query);
      if (tokens.length === 0) {
        io.stderr.write(noTokensMessage(parsed.query ?? ''));
        io.exit(1);
        return;
      }
      io.stdout.write(formatTokens(tokens, parsed.json));
      io.exit(0);
      return;
    }

    if (parsed.command === 'search') {
      const query = parsed.query.trim();
      if (query.length === 0) {
        io.stderr.write('search requires a query\n');
        io.exit(1);
        return;
      }
      io.stdout.write(formatSearchHits(searchCatalog(catalog, query), parsed.json));
      io.exit(0);
      return;
    }

    if (parsed.command === 'template') {
      if (parsed.list) {
        io.stdout.write(listTemplates(catalog, parsed.json));
        io.exit(0);
        return;
      }
      const record = findTemplate(catalog, parsed.name ?? '');
      if (!record) {
        io.stderr.write(unknownTemplateMessage(parsed.name ?? ''));
        io.exit(1);
        return;
      }
      const framework = parsed.astro ? 'astro' : 'react';
      if (parsed.path === undefined) {
        // No path: print the source, for piping or for an agent to read.
        io.stdout.write(
          parsed.json ? `${JSON.stringify(record, null, 2)}\n` : templateSource(record, framework),
        );
        io.exit(0);
        return;
      }
      const cwd = options?.cwd ?? process.cwd();
      const written = writeTemplate(cwd, record, parsed.path, { framework, force: parsed.force });
      io.stdout.write(`Wrote the ${record.title} template to ${written}.\n`);
      io.stdout.write(templateNextSteps(record, framework));
      io.exit(0);
      return;
    }

    const written = initAgentsDocs(options?.cwd ?? process.cwd(), catalog, parsed.agents);
    io.stdout.write(`Wrote the Var UI block to ${written.join(', ')}.\n`);
    io.exit(0);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    io.stderr.write(`${message}\n`);
    io.exit(1);
  }
}
