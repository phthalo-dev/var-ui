import fs from 'node:fs';
import path from 'node:path';
import type { Catalog, TemplateFramework, TemplateRecord } from '../types';

export function catalogTemplates(catalog: Catalog): TemplateRecord[] {
  return catalog.templates ?? [];
}

export function findTemplate(catalog: Catalog, query: string): TemplateRecord | undefined {
  const key = query.trim().toLowerCase();
  return catalogTemplates(catalog).find((record) => record.name === key);
}

export function unknownTemplateMessage(query: string): string {
  return query
    ? `Unknown template "${query}". Run \`var-ui template --list\`.\n`
    : 'template needs a name. Run `var-ui template --list`.\n';
}

export function listTemplates(catalog: Catalog, json: boolean): string {
  const records = catalogTemplates(catalog);
  if (json) {
    // The list is for choosing one: leave the sources out.
    const summaries = records.map(({ files, ...rest }) => ({
      ...rest,
      frameworks: Object.keys(files) as TemplateFramework[],
    }));
    return `${JSON.stringify(summaries, null, 2)}\n`;
  }
  if (records.length === 0) {
    return '';
  }
  const width = Math.max(...records.map((record) => record.name.length));
  return `${records
    .map((record) => {
      const astro = record.files.astro ? ' (React, Astro)' : '';
      return `${record.name.padEnd(width)}  ${record.description}${astro}`;
    })
    .join('\n')}\n`;
}

const EXTENSIONS: Record<TemplateFramework, string> = { react: '.tsx', astro: '.astro' };

/** `src/` → `src/dashboard.tsx`; `src/Dashboard.tsx` stays as it is. */
export function resolveTemplateTarget(
  cwd: string,
  target: string,
  record: TemplateRecord,
  framework: TemplateFramework,
): string {
  const resolved = path.resolve(cwd, target);
  const isDirectory =
    /[\\/]$/.test(target) ||
    (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) ||
    path.extname(target) === '';
  return isDirectory ? path.join(resolved, `${record.name}${EXTENSIONS[framework]}`) : resolved;
}

export type WriteTemplateOptions = {
  framework: TemplateFramework;
  force: boolean;
};

/**
 * Copies one template into the project and returns the path written, relative to `cwd`.
 * Templates import only published packages (`@var-ui/react`, `@var-ui/astro`, …), so the source
 * needs no rewriting. Refuses to replace a file unless `force` is set.
 */
export function writeTemplate(
  cwd: string,
  record: TemplateRecord,
  target: string,
  { framework, force }: WriteTemplateOptions,
): string {
  const source = templateSource(record, framework);
  const filePath = resolveTemplateTarget(cwd, target, record, framework);
  if (fs.existsSync(filePath) && !force) {
    throw new Error(
      `${path.relative(cwd, filePath)} already exists. Pass --force to replace it, or choose another path.`,
    );
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, source, 'utf8');
  return path.relative(cwd, filePath) || path.basename(filePath);
}

export function templateSource(record: TemplateRecord, framework: TemplateFramework): string {
  const source = record.files[framework];
  if (source === undefined) {
    throw new Error(
      `Template "${record.name}" has no ${framework === 'astro' ? 'Astro' : 'React'} version. Leave out --astro for the React one.`,
    );
  }
  return source;
}

/** What to tell the reader after writing: the packages the template imports. */
export function templateNextSteps(record: TemplateRecord, framework: TemplateFramework): string {
  const packages = [
    ...new Set(
      [...templateSource(record, framework).matchAll(/^\s*import\s[^'"]*?['"]([^'"]+)['"]/gm)]
        .map((match) => match[1]!)
        .filter((specifier) => specifier.startsWith('@')),
    ),
  ];
  return packages.length > 0 ? `It imports ${packages.join(', ')}.\n` : '';
}
