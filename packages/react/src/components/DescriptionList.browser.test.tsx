import { cdp, page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { DescriptionList } from './DescriptionList';

type AXNode = {
  nodeId: string;
  ignored: boolean;
  role?: { value: string };
  name?: { value: string };
  childIds?: string[];
};

const send = (method: string, params?: object) =>
  (cdp() as unknown as { send: (m: string, p?: object) => Promise<unknown> }).send(method, params);

/**
 * Chromium's accessibility tree for the description list, as a screen reader gets it: one line per
 * node that is not ignored, indented by depth, with its role and its text. Ignored nodes (the
 * per-item `<div>` wrappers) are skipped and their children lifted.
 */
async function describedList(): Promise<string[]> {
  const { frameTree } = (await send('Page.getFrameTree')) as {
    frameTree: { childFrames?: Array<{ frame: { id: string } }> };
  };
  // The test renders in the runner's iframe.
  const frameId = frameTree.childFrames![0]!.frame.id;
  const { nodes } = (await send('Accessibility.getFullAXTree', { frameId })) as { nodes: AXNode[] };
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const kids = (n: AXNode): AXNode[] =>
    (n.childIds ?? []).flatMap((id) => {
      const child = byId.get(id);
      if (!child) return [];
      return child.ignored ? kids(child) : [child];
    });
  const text = (n: AXNode): string =>
    n.role?.value === 'StaticText' ? (n.name?.value ?? '') : kids(n).map(text).join('');
  const lines: string[] = [];
  const walk = (n: AXNode, depth: number) => {
    if (n.role?.value === 'StaticText') return;
    lines.push(`${'  '.repeat(depth)}${n.role?.value} "${n.name?.value || text(n)}"`);
    for (const child of kids(n)) walk(child, depth + 1);
  };
  const list = nodes.find((n) => n.role?.value === 'DescriptionList');
  expect(list, 'a description list in the accessibility tree').toBeDefined();
  for (const child of kids(list!)) walk(child, 0);
  return lines;
}

function Details() {
  return (
    <section aria-label="Account">
      <DescriptionList title="Details" maxItems={2}>
        <DescriptionList.Item label="Owner">Ada</DescriptionList.Item>
        <DescriptionList.Item label="Region">us-west</DescriptionList.Item>
        <DescriptionList.Item label="Plan">Pro</DescriptionList.Item>
      </DescriptionList>
    </section>
  );
}

describe('DescriptionList (real browser)', () => {
  test('each term is followed by its description, items mode included', async () => {
    renderUI(
      <section aria-label="Account">
        <DescriptionList
          items={[
            { id: 'owner', label: 'Owner', value: 'Ada' },
            { id: 'region', label: 'Region', value: 'us-west' },
          ]}
        />
      </section>,
    );
    expect(await describedList()).toEqual([
      'term "Owner"',
      'definition "Ada"',
      'term "Region"',
      'definition "us-west"',
    ]);
    await expectAccessible(page.getByRole('region', { name: 'Account' }));
  });

  test('Show more reveals the hidden pairs, each term still followed by its description', async () => {
    renderUI(<Details />);
    await expect.element(page.getByText('Plan')).not.toBeInTheDocument();
    await userEvent.click(page.getByRole('button', { name: 'Show more' }));
    await expect.element(page.getByText('Plan')).toBeVisible();
    const tree = await describedList();
    expect(tree.filter((line) => /^(term|definition) /.test(line))).toEqual([
      'term "Owner"',
      'definition "Ada"',
      'term "Region"',
      'definition "us-west"',
      'term "Plan"',
      'definition "Pro"',
    ]);
    await userEvent.click(page.getByRole('button', { name: 'Show less' }));
    await expect.element(page.getByText('Plan')).not.toBeInTheDocument();
  });

  test('the title and Show more button sit outside the list of terms and descriptions', async () => {
    renderUI(<Details />);
    await expectAccessible(page.getByRole('region', { name: 'Account' }));
    expect(await describedList()).toEqual([
      'term "Owner"',
      'definition "Ada"',
      'term "Region"',
      'definition "us-west"',
    ]);
  });

  test('Show more is a disclosure for the list', async () => {
    renderUI(<Details />);
    const toggle = page.getByRole('button', { name: 'Show more' });
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'false');
    const list = document.getElementById(toggle.element().getAttribute('aria-controls')!);
    expect(list?.tagName).toBe('DL');
    await userEvent.click(toggle);
    await expect
      .element(page.getByRole('button', { name: 'Show less' }))
      .toHaveAttribute('aria-expanded', 'true');
  });
});
