import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { OverflowList } from './OverflowList';

const NAMES = ['Inbox', 'Drafts', 'Sent', 'Spam', 'Trash'];

/** The links a user can reach in the row (the measuring copy is `aria-hidden`). */
const shownLinks = () =>
  page
    .getByRole('link')
    .elements()
    .map((el) => el.textContent);
const more = () => page.getByRole('button', { name: /more$/ });

/** Five 60px links with 8px gaps need 332px; the "+N more" button is 40px wide. */
function Row({ width }: { width: number }) {
  return (
    <div role="group" aria-label="Folders" style={{ width }}>
      <OverflowList
        gap={8}
        items={NAMES}
        renderItem={(name) => (
          <a href={`#${name}`} style={{ display: 'inline-block', width: 60 }}>
            {name}
          </a>
        )}
        renderOverflow={(hidden) => (
          <button type="button" style={{ width: 40 }} title={(hidden as string[]).join(', ')}>
            {`${hidden.length} more`}
          </button>
        )}
      />
    </div>
  );
}

/** Every shown link and the overflow button lie inside the row. */
function everythingFits(): boolean {
  const row = page.getByRole('group', { name: 'Folders' }).element().getBoundingClientRect();
  return [...page.getByRole('link').elements(), ...more().elements()].every((el) => {
    const r = el.getBoundingClientRect();
    return r.left >= row.left - 0.5 && r.right <= row.right + 0.5;
  });
}

describe('OverflowList', () => {
  test('shows every item and no overflow button when the row is wide enough', async () => {
    renderUI(<Row width={340} />);
    await expect.poll(shownLinks).toEqual(NAMES);
    await expect.element(more()).not.toBeInTheDocument();
  });

  test('items that stop fitting move to the overflow button as the row narrows, and come back as it widens', async () => {
    const { rerender } = renderUI(<Row width={340} />);
    await expect.poll(shownLinks).toEqual(NAMES);

    rerender(<Row width={200} />);
    await expect.poll(shownLinks).toEqual(['Inbox', 'Drafts']);
    await expect.element(more()).toHaveAccessibleName('3 more');
    await expect.element(more()).toHaveAttribute('title', 'Sent, Spam, Trash');
    expect(everythingFits()).toBe(true);

    rerender(<Row width={130} />);
    await expect.poll(shownLinks).toEqual(['Inbox']);
    await expect.element(more()).toHaveAccessibleName('4 more');
    expect(everythingFits()).toBe(true);

    rerender(<Row width={340} />);
    await expect.poll(shownLinks).toEqual(NAMES);
    await expect.element(more()).not.toBeInTheDocument();
  });

  test('follows the row when its parent resizes without a React render', async () => {
    renderUI(<Row width={340} />);
    await expect.poll(shownLinks).toEqual(NAMES);
    const row = page.getByRole('group', { name: 'Folders' }).element() as HTMLElement;
    row.style.width = '200px';
    await expect.poll(shownLinks).toEqual(['Inbox', 'Drafts']);
    expect(everythingFits()).toBe(true);
    row.style.width = '340px';
    await expect.poll(shownLinks).toEqual(NAMES);
  });
});
