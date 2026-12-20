import fs from 'node:fs';
import path from 'node:path';
import type { Catalog, TemplateRecord } from '../types';

export function catalogTemplates(catalog: Catalog): TemplateRecord[] {
  return catalog.templates ?? [];
}

export function findTemplate(catalog: Catalog, query: string): TemplateRecord | undefined {
  const key = query.trim().toLowerCase().replace(/\s+/g, '-');
  return catalogTemplates(catalog).find(
    (record) => record.slug === key || record.title.toLowerCase().replace(/\s+/g, '-') === key,
  );
}

export function unknownTemplateMessage(query: string): string {
  return query
    ? `Unknown template "${query}". Run \`var-ui template --list\`.\n`
    : 'No templates in this catalog. Update @var-ui/cli.\n';
}

export function listTemplates(catalog: Catalog, json: boolean): string {
  const templates = catalogTemplates(catalog);
  if (json) {
    const rows = templates.map(({ react: _react, astro, ...rest }) => ({
      ...rest,
      frameworks: astro === undefined ? ['react'] : ['react', 'astro'],
    }));
    return `${JSON.stringify(rows, null, 2)}\n`;
  }
  if (templates.length === 0) {
    return '';
  }
  const width = Math.max(...templates.map((record) => record.slug.length));
  return `${templates
    .map((record) => {
      const frameworks = record.astro === undefined ? 'react' : 'react, astro';
      return `${record.slug.padEnd(width)}  ${record.title} (${frameworks}) — ${record.description}`;
    })
    .join('\n')}\n`;
}

export function templateFileName(record: TemplateRecord, astro: boolean): string {
  const base = record.slug.replace(/(^|-)([a-z0-9])/g, (_, _dash: string, char: string) =>
    char.toUpperCase(),
  );
  return `${base}.${astro ? 'astro' : 'tsx'}`;
}

export function templateSource(record: TemplateRecord, astro: boolean): string {
  if (!astro) {
    return record.react;
  }
  if (record.astro === undefined) {
    throw new Error(
      `Template "${record.slug}" has no Astro version yet. Drop --astro for the React one.`,
    );
  }
  return record.astro;
}

/**
 * Copies a template into the project. `target` is a file path, or a directory (an existing
 * one, or any path ending in `/`) to put `<Name>.tsx` / `<Name>.astro` in. Never overwrites
 * an existing file unless `force` is set. Returns the path written, relative to `cwd`.
 */
export function writeTemplate(
  cwd: string,
  record: TemplateRecord,
  target: string,
  options: { astro: boolean; force: boolean },
): string {
  const source = templateSource(record, options.astro);
  const resolved = path.resolve(cwd, target);
  const isDirectory =
    /[\\/]$/.test(target) || (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory());
  const filePath = isDirectory
    ? path.join(resolved, templateFileName(record, options.astro))
    : resolved;
  if (fs.existsSync(filePath) && !options.force) {
    throw new Error(
      `${path.relative(cwd, filePath)} already exists. Pass --force to overwrite it.`,
    );
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, source, 'utf8');
  return path.relative(cwd, filePath);
}
