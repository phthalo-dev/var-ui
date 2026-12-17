import { render, screen } from '@testing-library/react';
import { defaultIcons } from '@var-ui/icons';
import { DesignSystemProvider, IconProvider } from '@var-ui/react';
import { createElement, type ComponentType } from 'react';
import { describe, expect, it } from 'vite-plus/test';
import { findTemplate, TEMPLATE_KINDS, templates } from './manifest';

const reactTemplates = import.meta.glob<ComponentType>('./react/*.tsx', {
  eager: true,
  import: 'default',
});

const sources = {
  react: import.meta.glob<string>('./react/*.tsx', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
  astro: import.meta.glob<string>('./astro/*.astro', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
};

function sourceOf(name: string, framework: 'react' | 'astro'): string | undefined {
  return sources[framework][`./${framework}/${name}.${framework === 'react' ? 'tsx' : 'astro'}`];
}

function namesIn(framework: 'react' | 'astro'): string[] {
  return Object.keys(sources[framework])
    .map((key) => key.replace(/^\.\/\w+\/|\.\w+$/g, ''))
    .sort();
}

// `var-ui template` copies a file as it is, so it may import only packages a Var UI app has.
const ALLOWED_IMPORTS = new Set([
  'react',
  '@var-ui/react',
  '@var-ui/icons',
  '@var-ui/astro',
  '@internationalized/date',
]);

function importSources(source: string): string[] {
  return [...source.matchAll(/^\s*import\s[^'"]*?['"]([^'"]+)['"]/gm)].map((match) => match[1]!);
}

describe('templates manifest', () => {
  it('lists each template once, with a kebab-case name and a known kind', () => {
    const names = templates.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
    for (const entry of templates) {
      expect(entry.name).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
      expect(TEMPLATE_KINDS).toContain(entry.kind);
      expect(findTemplate(entry.name.toUpperCase())).toBe(entry);
    }
  });

  it('has a source file for every template and framework it claims, and no others', () => {
    expect(namesIn('react')).toEqual(templates.map((entry) => entry.name).sort());
    expect(namesIn('astro')).toEqual(
      templates
        .filter((entry) => entry.astro)
        .map((entry) => entry.name)
        .sort(),
    );
  });
});

describe.each(templates.map((entry) => [entry.name, entry] as const))('%s', (name, entry) => {
  it('imports only published packages, so it can be copied as it is', () => {
    const frameworks = entry.astro ? (['react', 'astro'] as const) : (['react'] as const);
    for (const framework of frameworks) {
      const source = sourceOf(name, framework) ?? '';
      for (const specifier of importSources(source)) {
        expect(ALLOWED_IMPORTS, `${name}.${framework}: ${specifier}`).toContain(specifier);
      }
    }
  });

  it('renders without throwing', () => {
    const Template = reactTemplates[`./react/${name}.tsx`]!;
    render(
      <DesignSystemProvider>
        <IconProvider icons={defaultIcons}>{createElement(Template)}</IconProvider>
      </DesignSystemProvider>,
    );
    expect(
      screen.queryAllByRole('heading').length + screen.queryAllByRole('button').length,
    ).toBeGreaterThan(0);
  });
});
