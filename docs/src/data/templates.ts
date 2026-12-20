import { templates, type TemplateEntry } from '@var-ui/templates/manifest';
import type { SidebarSection } from '@var-ui/docs/utils';
import { componentRegistry } from './components';

export { templates, type TemplateEntry };

// Each template's source, as `var-ui template` copies it.
const reactSources = import.meta.glob<string>('../../../packages/templates/src/react/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const astroSources = import.meta.glob<string>('../../../packages/templates/src/astro/*.astro', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function sourceFor(sources: Record<string, string>, name: string): string | undefined {
  return Object.entries(sources).find(([file]) =>
    new RegExp(`/${name}\\.(tsx|astro)$`).test(file),
  )?.[1];
}

export function getTemplate(name: string): TemplateEntry | undefined {
  return templates.find((entry) => entry.name === name);
}

export function getTemplateSource(
  entry: TemplateEntry,
  framework: 'react' | 'astro',
): string | undefined {
  if (framework === 'astro') {
    return entry.astro ? sourceFor(astroSources, entry.name) : undefined;
  }
  return sourceFor(reactSources, entry.name);
}

/** Links to the docs of the components a template uses, where they have a page. */
export function templateComponentLinks(entry: TemplateEntry): { name: string; href?: string }[] {
  return entry.components.map((name) => {
    const component = componentRegistry.find((record) => record.name === name);
    return { name, href: component ? `/components/${component.slug}` : undefined };
  });
}

// The index page (`/templates`) is the Templates top-nav link, as with Components, so it is not
// listed here.
export const templatesSidebarSections: readonly SidebarSection[] = [
  {
    title: 'Templates',
    items: templates.map((entry) => ({ text: entry.title, link: `/templates/${entry.name}` })),
  },
];

/** The command that copies a template in, as the template page shows it. */
export function templateCommand(entry: TemplateEntry, framework: 'react' | 'astro'): string {
  return framework === 'astro' && entry.astro
    ? `npx @var-ui/cli template ${entry.name} src/components/ --astro`
    : `npx @var-ui/cli template ${entry.name} src/`;
}
