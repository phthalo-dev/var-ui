import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
import { templateRegistry, type TemplateEntry } from './registry';

// Each template's own file is its source: the code panel and `var-ui template` show it as is.
const reactSources = import.meta.glob<string>('./*/react.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const astroSources = import.meta.glob<string>('./*/astro.astro', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const astroComponents = import.meta.glob<AstroComponentFactory>('./*/astro.astro', {
  import: 'default',
  eager: true,
});

export function findTemplate(slug: string | undefined): TemplateEntry | undefined {
  return templateRegistry.find((entry) => entry.slug === slug);
}

export function templateSource(slug: string, framework: 'react' | 'astro'): string | undefined {
  const sources = framework === 'react' ? reactSources : astroSources;
  return sources[`./${slug}/${framework === 'react' ? 'react.tsx' : 'astro.astro'}`];
}

export function astroTemplate(slug: string): AstroComponentFactory | undefined {
  return astroComponents[`./${slug}/astro.astro`];
}
