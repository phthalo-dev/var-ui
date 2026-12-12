import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { settled } from '../test/browser';
import { renderUI } from '../test/render';
import { Typeahead } from './Typeahead';

const OPTIONS = [
  { value: 'apple', label: 'Apple' },
  { value: 'apricot', label: 'Apricot' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
];

const input = () => page.getByRole('combobox', { name: 'Fruit' });
const listbox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
/** The list's painted box: the native popover that holds the listbox. */
const box = () => listbox().element().closest<HTMLElement>('[popover]')!;

async function typeToOpen(text: string) {
  await userEvent.click(input());
  await userEvent.keyboard(text);
  await expect.element(listbox()).toBeVisible();
}

describe('Typeahead on a native popover', () => {
  const typeahead = () => <Typeahead label="Fruit" options={OPTIONS} />;

  test('filters as you type, selects with a click, and the clear button resets', async () => {
    renderUI(typeahead());
    await typeToOpen('ap');
    await vi.waitFor(() =>
      expect(
        page
          .getByRole('option')
          .elements()
          .map((o) => o.textContent),
      ).toEqual(['Apple', 'Apricot']),
    );
    await expect.element(input()).toHaveFocus();
    await userEvent.click(option('Apple'));
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(input()).toHaveValue('Apple');
    await userEvent.click(page.getByRole('button', { name: 'Clear' }));
    await expect.element(input()).toHaveValue('');
  });

  test('Escape closes while typing; the input keeps focus', async () => {
    renderUI(typeahead());
    await typeToOpen('ch');
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(input()).toHaveFocus();
  });
});

describe('Typeahead extra', () => {
  test('flips above near the bottom of the viewport and matches the field width', async () => {
    renderUI(
      <div style={{ position: 'fixed', left: 40, width: 260, top: window.innerHeight - 70 }}>
        <Typeahead label="Fruit" options={OPTIONS} />
      </div>,
    );
    await typeToOpen('a');
    await settled(box());
    const p = box().getBoundingClientRect();
    // The field's box: the bordered group around the input that the list anchors to.
    const field = input().element().parentElement!.getBoundingClientRect();
    expect(p.bottom).toBeLessThanOrEqual(input().element().getBoundingClientRect().top + 1);
    expect(Math.round(p.width)).toBe(Math.round(field.width));
  });

  test('inside a <form> the value submits', async () => {
    let form: HTMLFormElement | null = null;
    renderUI(
      <form ref={(el) => void (form = el)}>
        <Typeahead label="Fruit" name="fruit" options={OPTIONS} />
      </form>,
    );
    await typeToOpen('ban');
    await userEvent.click(option('Banana'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(new FormData(form!).get('fruit')).toBe('banana');
  });
});
