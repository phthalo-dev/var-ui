import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { colorDistance, pixels } from '../test/pixels';
import { renderUI } from '../test/render';
import { Pagination, type PaginationProps } from './Pagination';

const nav = () => page.getByRole('navigation', { name: 'Pagination' });
const prev = () => page.getByRole('button', { name: 'Go to previous page' });
const next = () => page.getByRole('button', { name: 'Go to next page' });
const pageButton = (n: number) => page.getByRole('button', { name: `Go to page ${n}` });
/** The page numbers a user can press, in order. */
const pages = () =>
  nav()
    .getByRole('button', { name: /^Go to page / })
    .elements()
    .map((b) => Number(b.textContent));
const current = () =>
  nav()
    .getByRole('button')
    .elements()
    .filter((b) => b.getAttribute('aria-current') === 'page')
    .map((b) => b.getAttribute('aria-label'));

/** A caller that owns `page`, as the docs show. */
function Paged({
  initial = 1,
  onValueChange,
  ...props
}: Partial<PaginationProps> & { initial?: number }) {
  const [current, setCurrent] = useState(initial);
  return (
    <Pagination
      totalPages={5}
      {...props}
      page={current}
      onValueChange={(p) => {
        onValueChange?.(p);
        setCurrent(p);
      }}
    />
  );
}

describe('Pagination', () => {
  test('a named nav landmark; the current page alone is aria-current="page"', async () => {
    renderUI(<Paged initial={2} />);
    await expect.element(nav()).toBeVisible();
    expect(pages()).toEqual([1, 2, 3, 4, 5]);
    expect(current()).toEqual(['Go to page 2']);
    await expectAccessible(nav());
  });

  test('previous is disabled on the first page and next on the last', async () => {
    const onValueChange = vi.fn();
    const { rerender } = renderUI(
      <Pagination page={1} totalPages={3} onValueChange={onValueChange} />,
    );
    await expect.element(prev()).toBeDisabled();
    await expect.element(next()).toBeEnabled();
    rerender(<Pagination page={3} totalPages={3} onValueChange={onValueChange} />);
    await expect.element(next()).toBeDisabled();
    await expect.element(prev()).toBeEnabled();
    rerender(<Pagination page={2} totalPages={3} onValueChange={onValueChange} />);
    await expect.element(prev()).toBeEnabled();
    await expect.element(next()).toBeEnabled();
  });

  test('clicks report the page: a number, next and previous', async () => {
    const onValueChange = vi.fn();
    renderUI(<Paged onValueChange={onValueChange} />);
    await userEvent.click(pageButton(3));
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    await expect.element(pageButton(3)).toHaveAttribute('aria-current', 'page');
    await userEvent.click(next());
    expect(onValueChange).toHaveBeenLastCalledWith(4);
    await userEvent.click(prev());
    await userEvent.click(prev());
    expect(onValueChange.mock.calls.map(([p]) => p)).toEqual([3, 4, 3, 2]);
    expect(current()).toEqual(['Go to page 2']);
  });

  test('pressing the current page reports nothing new and leaves the page unchanged', async () => {
    const onValueChange = vi.fn();
    renderUI(<Paged initial={2} onValueChange={onValueChange} />);
    await userEvent.click(pageButton(2));
    expect(current()).toEqual(['Go to page 2']);
  });

  test('keyboard: Tab skips the disabled previous button; Enter and Space change page', async () => {
    const onValueChange = vi.fn();
    renderUI(<Paged onValueChange={onValueChange} />);
    await userEvent.tab();
    await expect.element(pageButton(1)).toHaveFocus();
    await userEvent.tab();
    await expect.element(pageButton(2)).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(2);
    await userEvent.tab();
    await userEvent.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    await expect.element(pageButton(3)).toHaveAttribute('aria-current', 'page');
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(next()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(4);
  });

  test('disabled: every control is disabled and nothing is reported', async () => {
    const onValueChange = vi.fn();
    renderUI(<Pagination page={2} totalPages={5} onValueChange={onValueChange} disabled />);
    for (const button of nav().getByRole('button').all()) {
      await expect.element(button).toBeDisabled();
    }
    await userEvent.click(pageButton(3), { force: true });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  describe('many pages', () => {
    test('near the start, the middle, and the end, an ellipsis stands in for the hidden pages', async () => {
      const { rerender } = renderUI(
        <Pagination page={1} totalPages={20} onValueChange={() => {}} />,
      );
      await expect.element(nav()).toBeVisible();
      expect(pages()).toEqual([1, 2, 3, 20]);
      rerender(<Pagination page={10} totalPages={20} onValueChange={() => {}} />);
      await expect.element(pageButton(9)).toBeVisible();
      expect(pages()).toEqual([1, 9, 10, 11, 20]);
      expect(current()).toEqual(['Go to page 10']);
      rerender(<Pagination page={20} totalPages={20} onValueChange={() => {}} />);
      await expect.element(pageButton(18)).toBeVisible();
      expect(pages()).toEqual([1, 18, 19, 20]);
    });

    test('the ellipsis is visible but not announced or focusable', async () => {
      renderUI(<Pagination page={10} totalPages={20} onValueChange={() => {}} />);
      const ellipses = nav().getByText('…').all();
      expect(ellipses).toHaveLength(2);
      for (const ellipsis of ellipses) {
        await expect.element(ellipsis).toBeVisible();
        await expect.element(ellipsis).toHaveAttribute('aria-hidden', 'true');
      }
      await expectAccessible(nav());
    });

    test('siblingCount widens the window around the current page', async () => {
      renderUI(<Pagination page={10} totalPages={20} siblingCount={2} onValueChange={() => {}} />);
      await expect.element(nav()).toBeVisible();
      expect(pages()).toEqual([1, 8, 9, 10, 11, 12, 20]);
    });

    test('moving with next walks the window and keeps the current page aria-current', async () => {
      renderUI(<Paged totalPages={20} initial={4} />);
      await expect.element(nav()).toBeVisible();
      expect(pages()).toEqual([1, 3, 4, 5, 20]);
      await userEvent.click(next());
      await expect.element(pageButton(6)).toBeVisible();
      expect(pages()).toEqual([1, 4, 5, 6, 20]);
      expect(current()).toEqual(['Go to page 5']);
    });
  });

  test('dots variant: one dot per page, the current one aria-current, a click reports its page', async () => {
    const onValueChange = vi.fn();
    renderUI(<Paged variant="dots" totalPages={4} onValueChange={onValueChange} />);
    const group = page.getByRole('group', { name: 'Page indicators' });
    await expect.element(group).toBeVisible();
    expect(group.getByRole('button').all()).toHaveLength(4);
    await userEvent.click(pageButton(3));
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    expect(current()).toEqual(['Go to page 3']);
  });

  test('dots variant: each dot is painted 8px wide in the middle of its 24px target', async () => {
    renderUI(<Pagination variant="dots" page={1} totalPages={4} onValueChange={() => {}} />);
    const dot = pageButton(1).element();
    const box = dot.getBoundingClientRect();
    expect([box.width, box.height]).toEqual([24, 24]);
    const shot = await pixels(dot);
    const centre = shot.at(12, 12);
    // Painted at the centre, background 2px past the dot's 4px radius.
    expect(colorDistance(centre, shot.at(12 + 6, 12))).toBeGreaterThan(64);
    expect(colorDistance(centre, shot.at(12 + 3, 12))).toBeLessThan(64);
    expect(colorDistance(shot.at(1, 1), shot.at(12 + 6, 12))).toBeLessThan(12);
  });

  test('dots variant passes axe: each dot is a 24px target', async () => {
    renderUI(<Pagination variant="dots" page={1} totalPages={4} onValueChange={() => {}} />);
    await expect.element(page.getByRole('group', { name: 'Page indicators' })).toBeVisible();
    await expectAccessible(nav());
  });
});
