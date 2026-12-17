import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { formatComponent } from '../commands/component';
import { buildCatalog, defaultRepoPaths, findRepoRoot } from './build-catalog';

describe('catalog completeness', () => {
  it('every registry slug has MDX and every Demo id has snippets', async () => {
    const repoRoot = findRepoRoot(process.cwd());
    const { version } = JSON.parse(
      readFileSync(join(repoRoot, 'packages/cli/package.json'), 'utf8'),
    ) as {
      version: string;
    };
    const catalog = await buildCatalog(defaultRepoPaths(repoRoot), version);
    expect(catalog.components.length).toBeGreaterThan(50);
    // Design tokens for `var-ui tokens`, read from the built @var-ui/core.
    expect(catalog.tokens!.length).toBeGreaterThan(500);
    expect(catalog.tokens).toContainEqual({
      path: 'space.md',
      cssVar: '--var-ui-space-md',
      value: '1rem',
    });
    expect(catalog.guides.some((guide) => guide.id === 'getting-started')).toBe(true);

    const guideIds = catalog.guides.map((guide) => guide.id);
    expect(new Set(guideIds).size).toBe(guideIds.length);
    expect(guideIds).toContain('docs/index');
    expect(guideIds).toContain('theming/index');
    expect(guideIds).not.toContain('index');

    const button = catalog.components.find((record) => record.slug === 'button');
    expect(button).toBeDefined();
    expect(button!.props.length).toBeGreaterThan(0);
    expect(button!.props.some((prop) => prop.name === 'tone')).toBe(true);
    expect(button!.markdown).toContain('| Name | Type |');
    expect(button!.markdown).toContain('| tone |');

    const formatted = formatComponent(button!, { json: false, allProps: false });
    expect(formatted.startsWith("# Button\n\nimport { Button } from '@var-ui/react';\n\n")).toBe(
      true,
    );
    expect(formatted).toContain('| tone |');
    expect(formatted).toContain(
      "```tsx\nimport { Button } from '@var-ui/react';\n\n<Button>Click me</Button>\n```",
    );

    // The baked markdown table shows only the component's own props, with a
    // pointer to --all-props for the inherited HTML/ARIA/DOM attributes (#130).
    const domProps = button!.props.filter((prop) => prop.source === 'dom');
    expect(domProps.length).toBeGreaterThan(0);
    expect(button!.markdown).not.toContain(`| ${domProps[0]!.name} |`);
    expect(button!.markdown).toContain('> Also accepts all standard HTML attributes');
    const withAllProps = formatComponent(button!, { json: false, allProps: true });
    expect(withAllProps).toContain(`| ${domProps[0]!.name} |`);

    // Page templates for `var-ui template` (#460), each file verbatim.
    const templates = catalog.templates!;
    expect(templates.length).toBeGreaterThanOrEqual(10);
    const appShell = templates.find((record) => record.slug === 'app-shell')!;
    expect(appShell.react).toContain('export default function AppShellTemplate(');
    expect(appShell.astro).toContain("from '@var-ui/astro'");
    expect(appShell.docsPath).toBe('/templates/app-shell');
  }, 120_000);
});
