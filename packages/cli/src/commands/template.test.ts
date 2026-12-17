import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { runCli, type CliIo } from '../run-cli';
import type { Catalog, TemplateRecord } from '../types';
import { listTemplates, resolveTemplateTarget, writeTemplate } from './template';

const dashboard: TemplateRecord = {
  name: 'dashboard',
  title: 'Dashboard',
  kind: 'dashboard',
  description: 'Stat cards and a table.',
  components: ['AppShell', 'Card'],
  docsPath: '/templates/dashboard',
  files: {
    react: "import { Card } from '@var-ui/react';\n\nexport default function DashboardPage() {}\n",
    astro: "---\nimport { Card } from '@var-ui/astro';\n---\n<Card />\n",
  },
};

const login: TemplateRecord = {
  name: 'login',
  title: 'Login',
  kind: 'auth',
  description: 'A sign-in card.',
  components: ['Card'],
  docsPath: '/templates/login',
  files: { react: "import { useState } from 'react';\nexport default function LoginPage() {}\n" },
};

const catalog: Catalog = {
  version: '0.0.0',
  components: [],
  guides: [],
  templates: [dashboard, login],
};

const temps: string[] = [];

function tmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'var-ui-template-'));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function run(argv: string[], cwd: string = tmpDir()) {
  const out = { stdout: '', stderr: '', code: -1 };
  const io: CliIo = {
    stdout: { write: (chunk) => void (out.stdout += chunk) },
    stderr: { write: (chunk) => void (out.stderr += chunk) },
    exit: (code) => void (out.code = code),
  };
  runCli(argv, io, { cwd, catalog });
  return out;
}

describe('listTemplates', () => {
  it('lists name and description, and says which have an Astro version', () => {
    expect(listTemplates(catalog, false)).toBe(
      'dashboard  Stat cards and a table. (React, Astro)\nlogin      A sign-in card.\n',
    );
  });

  it('prints JSON summaries without the sources', () => {
    const parsed = JSON.parse(listTemplates(catalog, true)) as Array<Record<string, unknown>>;
    expect(parsed.map((entry) => entry.name)).toEqual(['dashboard', 'login']);
    expect(parsed[0]).toMatchObject({ frameworks: ['react', 'astro'] });
    expect(parsed[0]).not.toHaveProperty('files');
  });
});

describe('resolveTemplateTarget', () => {
  it('names the file after the template when given a folder', () => {
    const cwd = tmpDir();
    expect(resolveTemplateTarget(cwd, 'src/pages/', dashboard, 'react')).toBe(
      path.join(cwd, 'src/pages/dashboard.tsx'),
    );
    expect(resolveTemplateTarget(cwd, 'src/pages', dashboard, 'astro')).toBe(
      path.join(cwd, 'src/pages/dashboard.astro'),
    );
  });

  it('keeps a file path as it is', () => {
    const cwd = tmpDir();
    expect(resolveTemplateTarget(cwd, 'src/Home.tsx', dashboard, 'react')).toBe(
      path.join(cwd, 'src/Home.tsx'),
    );
  });
});

describe('writeTemplate', () => {
  it('writes the source unchanged, creating folders', () => {
    const cwd = tmpDir();
    expect(
      writeTemplate(cwd, dashboard, 'src/Home.tsx', { framework: 'react', force: false }),
    ).toBe(path.join('src', 'Home.tsx'));
    expect(fs.readFileSync(path.join(cwd, 'src/Home.tsx'), 'utf8')).toBe(dashboard.files.react);
  });

  it('refuses to replace a file unless forced', () => {
    const cwd = tmpDir();
    fs.writeFileSync(path.join(cwd, 'Home.tsx'), 'mine');
    expect(() =>
      writeTemplate(cwd, dashboard, 'Home.tsx', { framework: 'react', force: false }),
    ).toThrow(/already exists\. Pass --force/);
    expect(fs.readFileSync(path.join(cwd, 'Home.tsx'), 'utf8')).toBe('mine');
    writeTemplate(cwd, dashboard, 'Home.tsx', { framework: 'react', force: true });
    expect(fs.readFileSync(path.join(cwd, 'Home.tsx'), 'utf8')).toBe(dashboard.files.react);
  });

  it('says when a template has no Astro version', () => {
    expect(() =>
      writeTemplate(tmpDir(), login, 'Login.astro', { framework: 'astro', force: false }),
    ).toThrow('Template "login" has no Astro version');
  });
});

describe('var-ui template', () => {
  it('lists templates with --list or no name', () => {
    expect(run(['template', '--list']).stdout).toContain('dashboard');
    expect(run(['template']).stdout).toContain('login');
  });

  it('prints the source when no path is given', () => {
    const result = run(['template', 'dashboard', '--astro']);
    expect(result.code).toBe(0);
    expect(result.stdout).toBe(dashboard.files.astro);
  });

  it('copies the template to the path and names its packages', () => {
    const cwd = tmpDir();
    const result = run(['template', 'Dashboard', 'src/'], cwd);
    expect(result.code).toBe(0);
    expect(result.stdout).toBe(
      `Wrote the Dashboard template to ${path.join('src', 'dashboard.tsx')}.\nIt imports @var-ui/react.\n`,
    );
    expect(fs.existsSync(path.join(cwd, 'src/dashboard.tsx'))).toBe(true);
  });

  it('fails on an unknown template or an existing file', () => {
    expect(run(['template', 'nope', 'x.tsx'])).toMatchObject({
      code: 1,
      stderr: 'Unknown template "nope". Run `var-ui template --list`.\n',
    });
    const cwd = tmpDir();
    fs.writeFileSync(path.join(cwd, 'login.tsx'), '');
    expect(run(['template', 'login', 'login.tsx'], cwd)).toMatchObject({ code: 1 });
    expect(run(['template', 'login', 'login.tsx', '-f'], cwd)).toMatchObject({ code: 0 });
  });
});
