import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { SearchInput } from './SearchInput';

const search = (name = 'Search…') => page.getByRole('searchbox', { name });

describe('SearchInput', () => {
  test('typing reports each value and the native change event', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    renderUI(<SearchInput onValueChange={onValueChange} onChange={onChange} />);
    await userEvent.click(search());
    await userEvent.keyboard('ab');
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual(['a', 'ab']);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.lastCall![0].target).toBe(search().element());
  });

  test('Escape clears the text, reports the empty value and keeps focus', async () => {
    const onValueChange = vi.fn();
    renderUI(<SearchInput placeholder="Filter rows" onValueChange={onValueChange} />);
    await userEvent.click(search('Filter rows'));
    await userEvent.keyboard('urgent');
    await userEvent.keyboard('{Escape}');
    await expect.element(search('Filter rows')).toHaveValue('');
    expect(onValueChange).toHaveBeenLastCalledWith('');
    await expect.element(search('Filter rows')).toHaveFocus();
  });

  test('Escape on an empty field leaves it alone and still reaches the page', async () => {
    const onKeyDown = vi.fn();
    const onValueChange = vi.fn();
    renderUI(
      <div onKeyDown={(e) => onKeyDown(e.key)}>
        <SearchInput onValueChange={onValueChange} />
      </div>,
    );
    await userEvent.click(search());
    await userEvent.keyboard('{Escape}');
    expect(onKeyDown).toHaveBeenCalledWith('Escape');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test('controlled: the field shows the parent value and Escape asks the parent to clear', async () => {
    const onValueChange = vi.fn();
    renderUI(<SearchInput value="draft" onValueChange={onValueChange} />);
    await expect.element(search()).toHaveValue('draft');
    await userEvent.click(search());
    await userEvent.keyboard('{Escape}');
    expect(onValueChange).toHaveBeenLastCalledWith('');
    await expect.element(search()).toHaveValue('draft');
  });

  test('Enter submits the surrounding form with the query', async () => {
    let query: FormDataEntryValue | null = null;
    renderUI(
      <form
        aria-label="Filter"
        onSubmit={(e) => {
          e.preventDefault();
          query = new FormData(e.currentTarget).get('q');
        }}
      >
        <SearchInput name="q" />
      </form>,
    );
    await userEvent.click(search());
    await userEvent.keyboard('tickets{Enter}');
    await vi.waitFor(() => expect(query).toBe('tickets'));
  });

  test('an explicit aria-label overrides the placeholder name', async () => {
    renderUI(<SearchInput placeholder="Type to filter" aria-label="Filter people" />);
    await expect.element(search('Filter people')).toHaveAttribute('placeholder', 'Type to filter');
  });
});

test('SearchInput is accessible', async () => {
  const { container } = renderUI(<SearchInput defaultValue="query" />);
  await expectAccessible(page.elementLocator(container));
});
