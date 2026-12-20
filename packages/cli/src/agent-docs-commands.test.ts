import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { renderAgentsBlock } from './commands/init';
import { buildCatalog, defaultRepoPaths, findRepoRoot } from './generate/build-catalog';
import { runCli, type CliIo } from './run-cli';
import type { Catalog } from './types';

// Sample values for the placeholders the docs use in command lines.
const placeholders: Record<string, string> = {
  '<query>': 'button',
  '<Name>': 'Button',
  '<id>': 'getting-started',
  // `template <name> <path>` writes into the test's temporary cwd.
  '<name>': 'dashboard',
  '<path>': 'src/',
};
// `tokens <query>` searches token paths, not components.
const tokenPlaceholders: Record<string, string> = { '<query>': 'space' };

/**
 * Every `npx @var-ui/cli …` command in a markdown string, from inline code and
 * fenced blocks, with placeholders filled in and `a|b|c` alternatives expanded.
 */
function cliCommands(markdown: string): string[][] {
  const commands: string[][] = [];
  for (const match of markdown.matchAll(/npx @var-ui\/cli ([^`\n]+)/g)) {
    // A word is a "quoted phrase" (quotes dropped) or a run of non-space characters.
    const split = [...match[1]!.trim().matchAll(/"([^"]*)"|(\S+)/g)].map(
      (word) => word[1] ?? word[2]!,
    );
    const fill = split[0] === 'tokens' ? { ...placeholders, ...tokenPlaceholders } : placeholders;
    let variants: string[][] = [[]];
    for (const word of split) {
      const filled = fill[word] ?? word;
      const options = filled.includes('|') ? filled.split('|') : [filled];
      variants = variants.flatMap((prefix) => options.map((option) => [...prefix, option]));
    }
    commands.push(...variants);
  }
  return commands;
}

function run(argv: string[], catalog: Catalog, cwd: string) {
  let stderr = '';
  let exitCode: number | undefined;
  const io: CliIo = {
    stdout: { write() {} },
    stderr: {
      write(chunk: string) {
        stderr += chunk;
      },
    },
    exit(code: number) {
      exitCode = code;
    },
  };
  runCli(argv, io, { catalog, cwd });
  return { exitCode, stderr };
}

describe('cliCommands', () => {
  it('fills placeholders and expands alternatives', () => {
    expect(
      cliCommands('Run `npx @var-ui/cli component <Name>` or `npx @var-ui/cli init --agent a|b`.'),
    ).toEqual([
      ['component', 'Button'],
      ['init', '--agent', 'a'],
      ['init', '--agent', 'b'],
    ]);
    expect(cliCommands('npx @var-ui/cli search "date range"\n')).toEqual([
      ['search', 'date range'],
    ]);
  });
});

describe('agent docs name real CLI commands', () => {
  const repoRoot = findRepoRoot(process.cwd());
  let catalog: Catalog;
  let cwd: string | undefined;

  beforeAll(async () => {
    const { version } = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'packages/cli/package.json'), 'utf8'),
    ) as { version: string };
    // Building the catalog runs the props extractor: as slow as completeness.test.ts.
    catalog = await buildCatalog(defaultRepoPaths(repoRoot), version);
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'var-ui-agent-docs-'));
  }, 120_000);

  afterAll(() => {
    if (cwd) {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  });

  const sources: Array<[string, () => string]> = [
    [
      'llms.txt intro',
      () => fs.readFileSync(path.join(repoRoot, 'docs/src/data/llms-intro.md'), 'utf8'),
    ],
    [
      'Principles page',
      () => fs.readFileSync(path.join(repoRoot, 'docs/content/docs/principles.mdx'), 'utf8'),
    ],
    ['init agent block', () => renderAgentsBlock(catalog)],
  ];

  it.each(sources)('every command in the %s runs', (_name, read) => {
    const commands = cliCommands(read());
    expect(commands.length).toBeGreaterThan(0);
    for (const argv of commands) {
      const result = run(argv, catalog, cwd!);
      expect({ argv, ...result }).toEqual({ argv, exitCode: 0, stderr: '' });
    }
  });

  it('the agent block quotes the Principles rules', () => {
    expect(renderAgentsBlock(catalog)).toContain('## Rules');
    expect(renderAgentsBlock(catalog)).toContain('**Use tokens, not literal values.**');
  });
});
