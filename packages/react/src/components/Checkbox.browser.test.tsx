import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Checkbox } from './Checkbox';

const toppings = ['Cheese', 'Olives', 'Basil'];

/** The "select all" pattern: the parent is mixed while some, not all, children are checked. */
function SelectAll({ initial = ['Cheese'] }: { initial?: string[] }) {
  const [picked, setPicked] = useState(initial);
  const all = picked.length === toppings.length;
  return (
    <form aria-label="Order">
      <Checkbox
        name="all"
        value="yes"
        checked={all}
        indeterminate={picked.length > 0 && !all}
        onCheckedChange={(checked) => setPicked(checked ? toppings : [])}
      >
        All toppings
      </Checkbox>
      {toppings.map((t) => (
        <Checkbox
          key={t}
          name="topping"
          value={t}
          checked={picked.includes(t)}
          onCheckedChange={(checked) =>
            setPicked((p) => (checked ? [...p, t] : p.filter((x) => x !== t)))
          }
        >
          {t}
        </Checkbox>
      ))}
    </form>
  );
}

const box = (name: string) => page.getByRole('checkbox', { name });
const formData = () =>
  new FormData(page.getByRole('form', { name: 'Order' }).element() as HTMLFormElement);

describe('indeterminate Checkbox (real browser)', () => {
  test('is announced as mixed and submits nothing while mixed', async () => {
    renderUI(<SelectAll />);
    await expect.element(box('All toppings')).toBePartiallyChecked();
    await expect.element(box('All toppings')).not.toBeChecked();
    expect(formData().get('all')).toBeNull();
    expect(formData().getAll('topping')).toEqual(['Cheese']);
    await expectAccessible(page.getByRole('form', { name: 'Order' }));
  });

  test('a click on a mixed parent checks it and every child', async () => {
    renderUI(<SelectAll />);
    await userEvent.click(page.getByText('All toppings'));
    await expect.element(box('All toppings')).toBeChecked();
    await expect.element(box('All toppings')).not.toBePartiallyChecked();
    for (const t of toppings) await expect.element(box(t)).toBeChecked();
    expect(formData().get('all')).toBe('yes');
    expect(formData().getAll('topping')).toEqual(toppings);

    // Unchecking one child makes the parent mixed again.
    await userEvent.click(page.getByText('Olives'));
    await expect.element(box('All toppings')).toBePartiallyChecked();
    expect(formData().get('all')).toBeNull();
  });

  test('Space on a focused mixed checkbox reports checked', async () => {
    const onCheckedChange = vi.fn();
    renderUI(
      <>
        <button type="button">Before</button>
        <Checkbox indeterminate onCheckedChange={onCheckedChange}>
          Some
        </Checkbox>
      </>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(box('Some')).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  test('stays mixed while the indeterminate prop says so, whatever a click does', async () => {
    const onCheckedChange = vi.fn();
    renderUI(
      <form aria-label="Order">
        <Checkbox name="all" value="yes" indeterminate onCheckedChange={onCheckedChange}>
          Some
        </Checkbox>
      </form>,
    );
    await userEvent.click(page.getByText('Some'));
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true);
    // The checked state underneath changes (and submits), but it is still shown as mixed.
    expect(formData().get('all')).toBe('yes');
    await expect.element(box('Some')).toBePartiallyChecked();
  });
});
