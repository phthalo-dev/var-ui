import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Tree, type TreeItemData, type TreeProps } from './Tree';

const items: TreeItemData[] = [
  {
    id: 'src',
    label: 'src',
    children: [
      { id: 'app', label: 'App.tsx' },
      { id: 'utils', label: 'utils.ts', disabled: true },
      { id: 'lib', label: 'lib', children: [{ id: 'index', label: 'index.ts' }] },
    ],
  },
  { id: 'readme', label: 'README.md' },
];

function Files(props: Partial<TreeProps>) {
  return (
    <>
      <button type="button">Before</button>
      <Tree aria-label="Files" items={items} {...(props as object)} />
      <button type="button">After</button>
    </>
  );
}

const row = (name: string) => page.getByRole('treeitem', { name });
const focusRow = (name: string) => (row(name).element() as HTMLElement).focus();

describe('Tree keyboard', () => {
  test('Tab stops once in the tree and returns to the last focused row', async () => {
    renderUI(<Files defaultExpanded={['src']} />);
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(row('src')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('App.tsx')).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(row('App.tsx')).toHaveFocus();
  });

  test('Tab enters a selectable tree at the selected row', async () => {
    renderUI(<Files defaultExpanded={['src']} defaultValue="readme" />);
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(row('README.md')).toHaveFocus();
  });

  test('a selected row inside a collapsed branch is not the entry point; the first row is', async () => {
    renderUI(<Files defaultValue="app" />);
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(row('src')).toHaveFocus();
  });

  test('Up and Down move through visible rows, skip disabled rows and stop at the ends', async () => {
    renderUI(<Files defaultExpanded={['src']} />);
    focusRow('src');
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(row('src')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('App.tsx')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('lib')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('README.md')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('README.md')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(row('lib')).toHaveFocus();
  });

  test('Home and End jump to the first and last visible row', async () => {
    renderUI(<Files defaultExpanded={['src']} />);
    focusRow('App.tsx');
    await userEvent.keyboard('{End}');
    await expect.element(row('README.md')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(row('src')).toHaveFocus();
  });

  test('Right expands, then enters; Left collapses, then goes to the parent', async () => {
    const onExpandedChange = vi.fn();
    renderUI(<Files onExpandedChange={onExpandedChange} defaultValue="readme" />);
    // Collapsed: axe's label-content-name-mismatch reads an expanded row's nested group as its label.
    await expectAccessible(page.getByRole('tree', { name: 'Files' }));
    focusRow('src');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(row('src')).toHaveAttribute('aria-expanded', 'true');
    await expect.element(row('src')).toHaveFocus();
    expect(onExpandedChange).toHaveBeenLastCalledWith(['src']);
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(row('App.tsx')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(row('App.tsx')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(row('src')).toHaveFocus();
    await expect.element(row('src')).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(row('src')).toHaveAttribute('aria-expanded', 'false');
    await expect.element(row('App.tsx')).not.toBeInTheDocument();
    await expect.element(row('src')).toHaveFocus();
    expect(onExpandedChange).toHaveBeenLastCalledWith([]);
  });

  test('Enter and Space select the focused row; arrows only move focus', async () => {
    const onValueChange = vi.fn();
    renderUI(<Files defaultExpanded={['src']} onValueChange={onValueChange} />);
    focusRow('src');
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('App.tsx')).toHaveAttribute('aria-selected', 'false');
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    await expect.element(row('App.tsx')).toHaveAttribute('aria-selected', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith('app');
    await userEvent.keyboard('{End} ');
    await expect.element(row('README.md')).toHaveAttribute('aria-selected', 'true');
    await expect.element(row('App.tsx')).toHaveAttribute('aria-selected', 'false');
    expect(onValueChange).toHaveBeenLastCalledWith('readme');
  });

  test.fails('RTL reverses Left and Right (#388)', async () => {
    renderUI(<Files />, { direction: 'rtl' });
    focusRow('src');
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(row('src'), { timeout: 2000 }).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(row('src')).toHaveAttribute('aria-expanded', 'false');
  });
});
