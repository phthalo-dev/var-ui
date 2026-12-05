import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { SegmentedControl, type SegmentedControlProps } from './SegmentedControl';

const options = [
  { value: 'list', label: 'List' },
  { value: 'grid', label: 'Grid' },
  { value: 'board', label: 'Board', disabled: true },
  { value: 'table', label: 'Table' },
];

function View(props: Partial<SegmentedControlProps>) {
  return (
    <>
      <button type="button">Before</button>
      <SegmentedControl aria-label="View" options={options} {...props} />
      <button type="button">After</button>
    </>
  );
}

const segment = (name: string) => page.getByRole('radio', { name });

describe('SegmentedControl keyboard', () => {
  test('Tab enters at the checked segment and the next Tab leaves', async () => {
    renderUI(<View defaultValue="grid" />);
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(segment('Grid')).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  test('arrows check as they move, skip the disabled segment and wrap', async () => {
    const onValueChange = vi.fn();
    renderUI(<View defaultValue="grid" onValueChange={onValueChange} />);
    (segment('Grid').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(segment('Table')).toHaveFocus();
    await expect.element(segment('Table')).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(segment('List')).toBeChecked();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(segment('Table')).toBeChecked();
    expect(onValueChange.mock.calls).toEqual([['table'], ['list'], ['table']]);
  });

  test('RTL reverses Left and Right', async () => {
    renderUI(<View defaultValue="list" />, { direction: 'rtl' });
    (segment('List').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(segment('Grid')).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(segment('List')).toBeChecked();
  });
});
