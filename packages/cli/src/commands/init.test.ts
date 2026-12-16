import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import type { Catalog, ComponentRecord, GuideRecord } from '../types';
import {
  AGENT_FILES,
  AGENT_TARGETS,
  AGENTS_END,
  AGENTS_START,
  applyAgentsBlock,
  initAgentsDocs,
  principlesRules,
  renderAgentsBlock,
} from './init';

function component(
  partial: Pick<ComponentRecord, 'slug' | 'name' | 'category' | 'description'>,
): ComponentRecord {
  return {
    importLine: `import { ${partial.name} } from '@var-ui/react';`,
    packages: ['react', 'core'],
    docsPath: `/components/${partial.slug}`,
    markdown: `# ${partial.name}\n`,
    examples: [],
    props: [],
    ...partial,
  };
}

function guide(partial: Pick<GuideRecord, 'id' | 'title' | 'description'>): GuideRecord {
  return {
    docsPath: `/docs/${partial.id}`,
    markdown: `# ${partial.title}\n`,
    ...partial,
  };
}

function miniCatalog(): Catalog {
  return {
    version: '0.1.0',
    components: [
      component({
        slug: 'button',
        name: 'Button',
        category: 'action',
        description: 'Triggers an action or event.',
      }),
      component({
        slug: 'banner',
        name: 'Banner',
        category: 'feedback',
        description: 'Highlights a message',
      }),
    ],
    guides: [
      guide({
        id: 'getting-started',
        title: 'Getting started',
        description: 'Install var-ui',
      }),
    ],
  };
}

const principlesMarkdown = [
  '# Principles',
  '',
  'Intro text.',
  '',
  '## Rules',
  '',
  '- **Use tokens.** No hex values.',
  '- **Lay out with primitives.** Use `Stack`.',
  '',
  '## Anti-patterns',
  '',
  '- not a rule',
].join('\n');

function catalogWithPrinciples(): Catalog {
  const catalog = miniCatalog();
  catalog.guides.push({
    ...guide({ id: 'principles', title: 'Principles', description: 'Rules' }),
    markdown: principlesMarkdown,
  });
  return catalog;
}

const temps: string[] = [];

function tmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'var-ui-init-'));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('renderAgentsBlock', () => {
  it('includes markers, static copy, and Button (`button`) in registry order', () => {
    const block = renderAgentsBlock(miniCatalog());
    expect(block.startsWith(AGENTS_START)).toBe(true);
    expect(block.endsWith(AGENTS_END)).toBe(true);
    expect(block).toContain('# Var UI');
    expect(block).toContain('Button (`button`)');
    expect(block).toContain('- Button (`button`) — Triggers an action or event.');
    expect(block).toContain('- Banner (`banner`) — Highlights a message');
    expect(block.indexOf('- Button (`button`)')).toBeLessThan(block.indexOf('- Banner (`banner`)'));
  });
});

describe('principlesRules', () => {
  it('returns only the bullets under ## Rules', () => {
    expect(principlesRules(catalogWithPrinciples())).toBe(
      '- **Use tokens.** No hex values.\n- **Lay out with primitives.** Use `Stack`.',
    );
  });

  it('is empty without a Principles guide', () => {
    expect(principlesRules(miniCatalog())).toBe('');
  });
});

describe('renderAgentsBlock rules', () => {
  it('quotes the Principles rules and links the page and llms.txt', () => {
    const block = renderAgentsBlock(catalogWithPrinciples());
    expect(block).toContain('## Rules');
    expect(block).toContain('https://var-ui.dev/docs/principles');
    expect(block).toContain('`npx @var-ui/cli docs principles`');
    expect(block).toContain('- **Use tokens.** No hex values.');
    expect(block).not.toContain('not a rule');
    expect(block).toContain('https://var-ui.dev/llms.txt');
  });

  it('leaves the Rules section out when the catalog has no Principles guide', () => {
    expect(renderAgentsBlock(miniCatalog())).not.toContain('## Rules');
  });
});

describe('applyAgentsBlock', () => {
  const block = `${AGENTS_START}\nnew\n${AGENTS_END}`;

  it('returns the block for null or empty existing content', () => {
    expect(applyAgentsBlock(null, block)).toBe(block);
    expect(applyAgentsBlock('', block)).toBe(block);
  });

  it('replaces an existing marked range', () => {
    const existing = `header\n${AGENTS_START}\nold\n${AGENTS_END}\nfooter`;
    expect(applyAgentsBlock(existing, block)).toBe(`header\n${block}\nfooter`);
  });

  it('appends after a blank line when markers are missing', () => {
    expect(applyAgentsBlock('keep me', block)).toBe(`keep me\n\n${block}`);
  });

  it('throws when only one marker is present', () => {
    expect(() => applyAgentsBlock(`${AGENTS_START}\norphan`, block)).toThrow(
      /incomplete var-ui agents block/i,
    );
    expect(() => applyAgentsBlock(`keep\n${AGENTS_END}`, block)).toThrow(
      /incomplete var-ui agents block/i,
    );
  });
});

describe('initAgentsDocs', () => {
  const catalog = miniCatalog();

  it('creates AGENTS.md when missing', () => {
    const cwd = tmpDir();
    initAgentsDocs(cwd, catalog);
    const written = fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8');
    expect(written).toBe(renderAgentsBlock(catalog));
  });

  it('does not duplicate markers on a second run', () => {
    const cwd = tmpDir();
    initAgentsDocs(cwd, catalog);
    initAgentsDocs(cwd, catalog);
    const written = fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8');
    expect(written.split(AGENTS_START)).toHaveLength(2);
    expect(written.split(AGENTS_END)).toHaveLength(2);
    expect(written).toBe(renderAgentsBlock(catalog));
  });

  it('appends the block to an existing file without markers', () => {
    const cwd = tmpDir();
    const agentsPath = path.join(cwd, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Existing\n', 'utf8');
    initAgentsDocs(cwd, catalog);
    const written = fs.readFileSync(agentsPath, 'utf8');
    expect(written.startsWith('# Existing\n\n')).toBe(true);
    expect(written.endsWith(renderAgentsBlock(catalog))).toBe(true);
  });

  it('updates CLAUDE.md only when it is already present', () => {
    const withoutClaude = tmpDir();
    initAgentsDocs(withoutClaude, catalog);
    expect(fs.existsSync(path.join(withoutClaude, 'CLAUDE.md'))).toBe(false);

    const withClaude = tmpDir();
    fs.writeFileSync(path.join(withClaude, 'CLAUDE.md'), '# Claude\n', 'utf8');
    initAgentsDocs(withClaude, catalog);
    const claude = fs.readFileSync(path.join(withClaude, 'CLAUDE.md'), 'utf8');
    expect(claude.startsWith('# Claude\n\n')).toBe(true);
    expect(claude).toContain(AGENTS_START);
    expect(fs.existsSync(path.join(withClaude, 'AGENTS.md'))).toBe(true);
  });

  it.each(AGENT_TARGETS)('--agent %s writes only its own file', (target) => {
    const cwd = tmpDir();
    expect(initAgentsDocs(cwd, catalog, [target])).toEqual([AGENT_FILES[target]]);
    const written = fs.readFileSync(path.join(cwd, AGENT_FILES[target]), 'utf8');
    expect(written).toContain(renderAgentsBlock(catalog));
    for (const other of AGENT_TARGETS.filter((t) => t !== target)) {
      expect(fs.existsSync(path.join(cwd, AGENT_FILES[other]))).toBe(false);
    }
  });

  it.each(AGENT_TARGETS)('--agent %s updates its block in place on a second run', (target) => {
    const cwd = tmpDir();
    const filePath = path.join(cwd, AGENT_FILES[target]);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, `# Mine\n\n${AGENTS_START}\nold\n${AGENTS_END}\n\nAfter.\n`);
    initAgentsDocs(cwd, catalog, [target]);
    initAgentsDocs(cwd, catalog, [target]);
    expect(fs.readFileSync(filePath, 'utf8')).toBe(
      `# Mine\n\n${renderAgentsBlock(catalog)}\n\nAfter.\n`,
    );
  });

  it('writes a new Cursor rule with alwaysApply frontmatter', () => {
    const cwd = tmpDir();
    initAgentsDocs(cwd, catalog, ['cursor']);
    const written = fs.readFileSync(path.join(cwd, '.cursor/rules/var-ui.mdc'), 'utf8');
    expect(written).toMatch(/^---\ndescription: .+\nalwaysApply: true\n---\n/);
    expect(written).toContain(renderAgentsBlock(catalog));
    // A second run keeps one frontmatter and one block.
    initAgentsDocs(cwd, catalog, ['cursor']);
    const again = fs.readFileSync(path.join(cwd, '.cursor/rules/var-ui.mdc'), 'utf8');
    expect(again).toBe(written);
  });

  it('writes all three files for every target', () => {
    const cwd = tmpDir();
    expect(initAgentsDocs(cwd, catalog, [...AGENT_TARGETS])).toEqual([
      'AGENTS.md',
      'CLAUDE.md',
      '.cursor/rules/var-ui.mdc',
    ]);
  });

  it('without --agent, also updates a Cursor rule that already exists', () => {
    const cwd = tmpDir();
    const rule = path.join(cwd, '.cursor/rules/var-ui.mdc');
    fs.mkdirSync(path.dirname(rule), { recursive: true });
    fs.writeFileSync(rule, '---\nalwaysApply: true\n---\n', 'utf8');
    expect(initAgentsDocs(cwd, catalog)).toEqual(['AGENTS.md', '.cursor/rules/var-ui.mdc']);
    expect(fs.readFileSync(rule, 'utf8')).toContain(AGENTS_START);
  });

  it('rethrows the node:fs error when write fails', () => {
    const cwd = path.join(os.tmpdir(), `var-ui-init-missing-${process.pid}-${Date.now()}`);
    let thrown: unknown;
    try {
      initAgentsDocs(cwd, catalog);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ code: 'ENOENT' });
    expect(String(thrown)).toContain(path.join(cwd, 'AGENTS.md'));
  });
});
