import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import type { Catalog, TemplateRecord } from '../types';
import {
  findTemplate,
  listTemplates,
  templateFileName,
  templateSource,
  unknownTemplateMessage,
  writeTemplate,
} from './template';

const tablePage: TemplateRecord = {
  slug: 'table-page',
  title: 'Table page',
  kind: 'table',
  description: 'Filterable table.',
  components: ['table'],
  docsPath: '/templates/table-page',
  react:
    "import { Table } from '@var-ui/react';\n\nexport default function TablePageTemplate() {}\n",
};

const appShell: TemplateRecord = {
  slug: 'app-shell',
  title: 'App shell',
  kind: 'shell',
  description: 'Frame.',
  components: ['app-shell'],
  docsPath: '/templates/app-shell',
  react: 'export default function AppShellTemplate() {}\n',
  astro: "---\nimport { AppShell } from '@var-ui/astro';\n---\n<AppShell />\n",
};

const catalog: Catalog = {
  version: '0.1.0',
  components: [],
  guides: [],
  templates: [appShell, tablePage],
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

describe('findTemplate', () => {
  it('matches the slug or the title, ignoring case', () => {
    expect(findTemplate(catalog, 'table-page')).toBe(tablePage);
    expect(findTemplate(catalog, 'Table page')).toBe(tablePage);
    expect(findTemplate(catalog, 'nope')).toBeUndefined();
  });

  it('finds nothing in a catalog from before templates', () => {
    expect(findTemplate({ version: '0', components: [], guides: [] }, 'app-shell')).toBeUndefined();
  });
});

describe('listTemplates', () => {
  it('lists slug, title, frameworks and description', () => {
    expect(listTemplates(catalog, false)).toBe(
      'app-shell   App shell (react, astro) — Frame.\n' +
        'table-page  Table page (react) — Filterable table.\n',
    );
  });

  it('prints JSON without the file sources', () => {
    const rows = JSON.parse(listTemplates(catalog, true)) as Array<Record<string, unknown>>;
    expect(rows[0]).toEqual({
      slug: 'app-shell',
      title: 'App shell',
      kind: 'shell',
      description: 'Frame.',
      components: ['app-shell'],
      docsPath: '/templates/app-shell',
      frameworks: ['react', 'astro'],
    });
    expect(rows[1]!.frameworks).toEqual(['react']);
  });
});

describe('templateSource', () => {
  it('returns the React or Astro file', () => {
    expect(templateSource(appShell, false)).toBe(appShell.react);
    expect(templateSource(appShell, true)).toBe(appShell.astro);
  });

  it('explains when there is no Astro version', () => {
    expect(() => templateSource(tablePage, true)).toThrow(
      'Template "table-page" has no Astro version yet. Drop --astro for the React one.',
    );
  });
});

describe('templateFileName', () => {
  it('is the PascalCase slug with the framework extension', () => {
    expect(templateFileName(tablePage, false)).toBe('TablePage.tsx');
    expect(templateFileName(appShell, true)).toBe('AppShell.astro');
  });
});

describe('writeTemplate', () => {
  it('writes to a file path, creating folders', () => {
    const cwd = tmpDir();
    const written = writeTemplate(cwd, tablePage, 'src/pages/Customers.tsx', {
      astro: false,
      force: false,
    });
    expect(written).toBe(path.join('src', 'pages', 'Customers.tsx'));
    expect(fs.readFileSync(path.join(cwd, written), 'utf8')).toBe(tablePage.react);
  });

  it('names the file after the template inside a directory', () => {
    const cwd = tmpDir();
    fs.mkdirSync(path.join(cwd, 'pages'));
    expect(writeTemplate(cwd, appShell, 'pages', { astro: true, force: false })).toBe(
      path.join('pages', 'AppShell.astro'),
    );
    expect(writeTemplate(cwd, tablePage, 'new/dir/', { astro: false, force: false })).toBe(
      path.join('new', 'dir', 'TablePage.tsx'),
    );
  });

  it('refuses to overwrite a file unless forced', () => {
    const cwd = tmpDir();
    fs.writeFileSync(path.join(cwd, 'Page.tsx'), 'mine', 'utf8');
    expect(() => writeTemplate(cwd, tablePage, 'Page.tsx', { astro: false, force: false })).toThrow(
      'Page.tsx already exists. Pass --force to overwrite it.',
    );
    expect(fs.readFileSync(path.join(cwd, 'Page.tsx'), 'utf8')).toBe('mine');
    writeTemplate(cwd, tablePage, 'Page.tsx', { astro: false, force: true });
    expect(fs.readFileSync(path.join(cwd, 'Page.tsx'), 'utf8')).toBe(tablePage.react);
  });
});

describe('unknownTemplateMessage', () => {
  it('points at --list, or at an update when the catalog has none', () => {
    expect(unknownTemplateMessage('nope')).toContain('var-ui template --list');
    expect(unknownTemplateMessage('')).toContain('Update @var-ui/cli');
  });
});
