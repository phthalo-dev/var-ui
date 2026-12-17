import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { API_VERSION, ERROR_CODES, type Envelope } from './api';
import { AGENTS_END, AGENTS_START } from './commands/init';
import type { manifest } from './manifest';
import { runCli, type CliIo } from './run-cli';
import type { Catalog, ComponentRecord } from './types';

const catalog = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL('./__fixtures__/catalog.json', import.meta.url)), 'utf8'),
) as Catalog;

const temps: string[] = [];

function tmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'var-ui-cli-'));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function capture() {
  let stdout = '';
  let stderr = '';
  let exitCode: number | undefined;
  const io: CliIo = {
    stdout: {
      write(chunk: string) {
        stdout += chunk;
      },
    },
    stderr: {
      write(chunk: string) {
        stderr += chunk;
      },
    },
    exit(code: number) {
      exitCode = code;
    },
  };
  return {
    io,
    get stdout() {
      return stdout;
    },
    get stderr() {
      return stderr;
    },
    get exitCode() {
      return exitCode;
    },
  };
}

function run(argv: string[], cwd?: string) {
  const cap = capture();
  runCli(argv, cap.io, { catalog, cwd });
  return cap;
}

describe('runCli tokens', () => {
  const withTokens: Catalog = {
    ...catalog,
    tokens: [{ path: 'space.md', cssVar: '--var-ui-space-md', value: '1rem' }],
  };
  const runTokens = (argv: string[]) => {
    const cap = capture();
    runCli(argv, cap.io, { catalog: withTokens });
    return cap;
  };

  it('lists matching tokens and exits 0', () => {
    const cap = runTokens(['tokens', 'space']);
    expect(cap.exitCode).toBe(0);
    expect(cap.stdout).toBe('space.md  --var-ui-space-md  1rem\n');
  });

  it('says so on stderr and exits 1 when nothing matches', () => {
    const cap = runTokens(['tokens', 'nope']);
    expect(cap.exitCode).toBe(1);
    expect(cap.stdout).toBe('');
    expect(cap.stderr).toContain('No design tokens match "nope"');
  });

  it('is listed in help', () => {
    expect(run([]).stdout).toContain('tokens [query]');
  });
});

describe('runCli', () => {
  it('prints help and exits 0', () => {
    const cap = run([]);
    expect(cap.exitCode).toBe(0);
    expect(cap.stdout).toContain('init');
    expect(cap.stdout).toContain('component');
    expect(cap.stdout).toContain('search');
    expect(cap.stdout).toContain('docs');
    expect(cap.stdout).toContain('--json');
    expect(cap.stdout).toContain('--list');
  });

  it('prints unknown command plus help on stderr and exits 2', () => {
    const cap = run(['nope']);
    expect(cap.exitCode).toBe(2);
    expect(cap.stderr).toContain('Unknown command "nope".');
    expect(cap.stderr).toContain('init');
    expect(cap.stderr).toContain('component');
  });

  it('lists components including Button with a human category', () => {
    const cap = run(['component', '--list']);
    expect(cap.exitCode).toBe(0);
    expect(cap.stdout).toContain('Button');
    expect(cap.stdout).toContain('Button\tbutton\tAction\tTriggers an action or event.');
    expect(cap.stdout).toContain('Banner\tbanner\tFeedback\tHighlights a message');
  });

  it('prints Button for component Button and component button', () => {
    for (const query of ['Button', 'button']) {
      const cap = run(['component', query]);
      expect(cap.exitCode).toBe(0);
      expect(cap.stdout).toContain('# Button');
      expect(cap.stdout).toContain("import { Button } from '@var-ui/react';");
      expect(cap.stdout).toContain('<Button>Click me</Button>');
      expect(cap.stdout.split('<Button>Click me</Button>')).toHaveLength(2);
    }
  });

  it('prints a single H1 when component markdown already starts with # after whitespace', () => {
    const padded: Catalog = {
      ...catalog,
      components: catalog.components.map((record) =>
        record.slug === 'button' ? { ...record, markdown: '\n\n# Button\n\nbody' } : record,
      ),
    };
    const cap = capture();
    runCli(['component', 'Button'], cap.io, { catalog: padded });
    expect(cap.exitCode).toBe(0);
    expect(cap.stdout.match(/# Button/g)).toEqual(['# Button']);
    expect(cap.stdout).toContain('body');
  });

  it('trims the component query before lookup', () => {
    const cap = run(['component', '  Button  ']);
    expect(cap.exitCode).toBe(0);
    expect(cap.stdout).toContain("import { Button } from '@var-ui/react';");
  });

  it('prints the unknown component message and exits 1', () => {
    const cap = run(['component', 'Foo']);
    expect(cap.exitCode).toBe(1);
    expect(cap.stderr).toBe('Unknown component "Foo". Run `var-ui component --list`.\n');
  });

  it('asks for a name when the component query is missing or blank, and exits 2', () => {
    for (const argv of [['component'], ['component', '   ']]) {
      const cap = run(argv);
      expect(cap.exitCode).toBe(2);
      expect(cap.stderr).toBe(
        'Give a component name, or list them with `var-ui component --list`.\n',
      );
    }
  });

  it('prints a ranked search hit for button', () => {
    const cap = run(['search', 'button']);
    expect(cap.exitCode).toBe(0);
    expect(cap.stdout).toContain('component Button (button)');
  });

  it('rejects an empty search query with exit 2', () => {
    const cap = run(['search']);
    expect(cap.exitCode).toBe(2);
    expect(cap.stderr).toContain('search requires a query');
  });

  it('prints the getting-started guide for docs getting-started', () => {
    const cap = run(['docs', 'getting-started']);
    expect(cap.exitCode).toBe(0);
    expect(cap.stdout).toContain('Getting started');
    expect(cap.stdout).toContain('Install var-ui.');
  });

  it('writes AGENTS.md markers for init in a temp cwd', () => {
    const cwd = tmpDir();
    const cap = run(['init'], cwd);
    expect(cap.exitCode).toBe(0);
    expect(cap.stdout).toContain('Wrote Var UI agent docs.');
    const written = fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8');
    expect(written).toContain(AGENTS_START);
    expect(written).toContain(AGENTS_END);
    expect(written).toContain('Button (`button`)');
  });

  it('warns on stderr when the catalog predates the installed @var-ui/react', () => {
    const project = tmpDir();
    const pkgDir = path.join(project, 'node_modules', '@var-ui', 'react');
    fs.mkdirSync(pkgDir, { recursive: true });
    fs.writeFileSync(
      path.join(pkgDir, 'package.json'),
      JSON.stringify({ name: '@var-ui/react', version: '9.9.9' }),
    );
    const stale: Catalog = {
      ...catalog,
      meta: {
        generatedAt: '2026-11-13T00:00:00.000Z',
        packages: { react: '0.10.0', core: '0.10.0', icons: '0.10.0', astro: '0.10.0' },
      },
    };
    const cap = capture();
    runCli(['component', 'Button'], cap.io, { catalog: stale, cwd: project });
    expect(cap.exitCode).toBe(0);
    expect(cap.stderr).toContain('warning: this @var-ui/cli catalog was generated against');
    // stdout stays clean for --json consumers.
    expect(cap.stdout).toContain('# Button');
  });

  it('does not warn when catalog and installed versions match', () => {
    const project = tmpDir();
    const pkgDir = path.join(project, 'node_modules', '@var-ui', 'react');
    fs.mkdirSync(pkgDir, { recursive: true });
    fs.writeFileSync(
      path.join(pkgDir, 'package.json'),
      JSON.stringify({ name: '@var-ui/react', version: '0.10.0' }),
    );
    const fresh: Catalog = {
      ...catalog,
      meta: {
        generatedAt: '2026-11-13T00:00:00.000Z',
        packages: { react: '0.10.0', core: '0.10.0', icons: '0.10.0', astro: '0.10.0' },
      },
    };
    const cap = capture();
    runCli(['component', 'Button'], cap.io, { catalog: fresh, cwd: project });
    expect(cap.exitCode).toBe(0);
    expect(cap.stderr).toBe('');
  });
});

describe('runCli --json', () => {
  const withTokens: Catalog = {
    ...catalog,
    tokens: [{ path: 'space.md', cssVar: '--var-ui-space-md', value: '1rem' }],
  };

  function runJson(argv: string[], options: { catalog?: Catalog; cwd?: string } = {}) {
    const cap = capture();
    runCli([...argv, '--json'], cap.io, { catalog: options.catalog ?? withTokens, ...options });
    return { cap, envelope: JSON.parse(cap.stdout) as Envelope };
  }

  it('wraps every successful command in one envelope', () => {
    const cwd = tmpDir();
    const cases: Array<[string[], string]> = [
      [['component', 'Button'], 'component'],
      [['component', '--list'], 'component-list'],
      [['docs', 'getting-started'], 'guide'],
      [['docs', '--list'], 'guide-list'],
      [['search', 'button'], 'search'],
      [['tokens', 'space'], 'tokens'],
      [['init'], 'init'],
    ];
    for (const [argv, type] of cases) {
      const { cap, envelope } = runJson(argv, { cwd });
      expect(cap.exitCode, argv.join(' ')).toBe(0);
      expect(envelope).toMatchObject({ apiVersion: API_VERSION, type, meta: { cli: '0.1.0' } });
      expect(envelope).toHaveProperty('data');
    }
  });

  it('carries the command data', () => {
    const component = runJson(['component', 'Button']).envelope;
    expect(component.type === 'component' && component.data).toMatchObject({
      slug: 'button',
      name: 'Button',
    });
    const search = runJson(['search', 'button']).envelope;
    expect(search.type === 'search' && search.data).toMatchObject({
      query: 'button',
      hits: [{ kind: 'component', slug: 'button' }],
    });
    const list = runJson(['component', '--list']).envelope;
    expect(list.type === 'component-list' && list.data).toContainEqual(
      expect.objectContaining({ slug: 'button', categoryLabel: 'Action' }),
    );
    const init = runJson(['init'], { cwd: tmpDir() }).envelope;
    expect(init.type === 'init' && init.data).toEqual({ written: ['AGENTS.md'] });
  });

  it('prints errors as an envelope on stdout with a stable code and exit code', () => {
    const cases: Array<[string[], string, number, Catalog?]> = [
      [['nope'], 'UNKNOWN_COMMAND', 2],
      [['component'], 'MISSING_ARGUMENT', 2],
      [['search'], 'MISSING_ARGUMENT', 2],
      [['component', 'Foo'], 'UNKNOWN_COMPONENT', 1],
      [['docs', 'nope'], 'UNKNOWN_GUIDE', 1],
      [['tokens', 'nope'], 'NO_MATCHING_TOKENS', 1],
      [['tokens'], 'CATALOG_OUTDATED', 3, catalog],
    ];
    for (const [argv, code, exitCode, from] of cases) {
      const { cap, envelope } = runJson(argv, from ? { catalog: from } : {});
      expect(cap.exitCode, argv.join(' ')).toBe(exitCode);
      expect(cap.stderr).toBe('');
      expect(envelope).toMatchObject({
        apiVersion: API_VERSION,
        type: 'error',
        error: { code, exitCode },
      });
    }
  });

  it('reports a write failure as IO_ERROR', () => {
    const missing = path.join(os.tmpdir(), `var-ui-cli-missing-${process.pid}-${Date.now()}`);
    const { cap, envelope } = runJson(['init'], { cwd: missing });
    expect(cap.exitCode).toBe(3);
    expect(envelope).toMatchObject({ type: 'error', error: { code: 'IO_ERROR' } });
  });

  it('keeps own props by default and adds inherited DOM ones with --all-props', () => {
    const withProps: Catalog = {
      ...withTokens,
      components: withTokens.components.map((record) =>
        record.slug === 'button'
          ? {
              ...record,
              props: [
                { name: 'tone', type: 'string', required: false, source: 'var-ui' as const },
                { name: 'onClick', type: 'function', required: false, source: 'dom' as const },
              ],
            }
          : record,
      ),
    };
    const names = (argv: string[]) => {
      const { envelope } = runJson(argv, { catalog: withProps });
      return envelope.type === 'component'
        ? (envelope.data as ComponentRecord).props.map((prop) => prop.name)
        : [];
    };
    expect(names(['component', 'Button'])).toEqual(['tone']);
    expect(names(['component', 'Button', '--all-props'])).toEqual(['tone', 'onClick']);
  });

  it('puts a stale-catalog warning in meta.warnings as well as on stderr', () => {
    const project = tmpDir();
    const pkgDir = path.join(project, 'node_modules', '@var-ui', 'react');
    fs.mkdirSync(pkgDir, { recursive: true });
    fs.writeFileSync(
      path.join(pkgDir, 'package.json'),
      JSON.stringify({ name: '@var-ui/react', version: '9.9.9' }),
    );
    const stale: Catalog = {
      ...withTokens,
      meta: {
        generatedAt: '2026-11-13T00:00:00.000Z',
        packages: { react: '0.10.0', core: '0.10.0', icons: '0.10.0', astro: '0.10.0' },
      },
    };
    const { cap, envelope } = runJson(['component', 'Button'], { catalog: stale, cwd: project });
    expect(cap.stderr).toContain('warning:');
    expect(envelope.meta).toMatchObject({
      react: '0.10.0',
      warnings: [expect.stringContaining('9.9.9')],
    });
  });

  it('prints a manifest of commands, exit codes and every error code for --help --json', () => {
    const cap = capture();
    runCli(['--help', '--json'], cap.io, { catalog });
    expect(cap.exitCode).toBe(0);
    const parsed = JSON.parse(cap.stdout) as ReturnType<typeof manifest>;
    expect(parsed.apiVersion).toBe(API_VERSION);
    expect(parsed.commands.map((command) => command.name)).toEqual([
      'init',
      'component',
      'search',
      'docs',
      'tokens',
      'mcp',
    ]);
    expect(Object.keys(parsed.errorCodes)).toEqual(Object.keys(ERROR_CODES));
    expect(parsed.exitCodes).toEqual({ ok: 0, notFound: 1, usage: 2, environment: 3 });
  });
});
