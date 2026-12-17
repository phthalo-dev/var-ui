import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { componentRegistry } from '../data/components';
import { templateKinds, templateRegistry } from './registry';

const here = dirname(fileURLToPath(import.meta.url));

// A template is copied into someone else's app as one file, so it may import only what that
// app installs from Getting started.
const allowedImports: Record<'react' | 'astro', RegExp> = {
  react: /^(react|@var-ui\/(react|core|icons)|@internationalized\/date)$/,
  astro: /^@var-ui\/(astro|core)$/,
};

function imports(source: string): string[] {
  return [...source.matchAll(/^\s*import\s[^'"]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]!);
}

describe('template registry', () => {
  it('has one folder per entry and no stray folders', () => {
    const folders = readdirSync(here, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(folders).toEqual(templateRegistry.map((entry) => entry.slug).sort());
  });

  it('uses unique slugs, known kinds and real component slugs', () => {
    const slugs = templateRegistry.map((entry) => entry.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const componentSlugs = new Set(componentRegistry.map((entry) => entry.slug));
    for (const entry of templateRegistry) {
      expect(Object.keys(templateKinds)).toContain(entry.kind);
      expect(entry.components.filter((slug) => !componentSlugs.has(slug))).toEqual([]);
    }
  });

  it.each(templateRegistry.map((entry) => [entry.slug, entry] as const))(
    '%s: react.tsx default-exports a component and imports only published packages',
    (slug, entry) => {
      const source = readFileSync(join(here, slug, 'react.tsx'), 'utf8');
      expect(source).toMatch(/^export default function [A-Z]\w*Template\(/m);
      expect(imports(source).filter((name) => !allowedImports.react.test(name))).toEqual([]);

      const astroPath = join(here, slug, 'astro.astro');
      expect(existsSync(astroPath)).toBe(entry.astro);
      if (entry.astro) {
        const astro = readFileSync(astroPath, 'utf8');
        expect(imports(astro).filter((name) => !allowedImports.astro.test(name))).toEqual([]);
      }
    },
  );
});
