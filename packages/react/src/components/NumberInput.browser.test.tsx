import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { NumberInput, type NumberInputProps } from './NumberInput';

const field = () => page.getByRole('textbox', { name: 'Quantity' });
const increase = () => page.getByRole('button', { name: 'Increase Quantity' });
const decrease = () => page.getByRole('button', { name: 'Decrease Quantity' });
const form = () => page.getByRole('form', { name: 'Order' }).element() as HTMLFormElement;
const submitted = () => new FormData(form()).get('qty');

function Quantity(props: Partial<NumberInputProps>) {
  return (
    <form aria-label="Order" onSubmit={(e) => e.preventDefault()}>
      <NumberInput label="Quantity" name="qty" {...props} />
      <button type="button">after</button>
    </form>
  );
}

describe('NumberInput steppers', () => {
  test('Increase and Decrease step the value and report it', async () => {
    const onValueChange = vi.fn();
    renderUI(<Quantity defaultValue={1} onValueChange={onValueChange} />);
    await userEvent.click(increase());
    await userEvent.click(increase());
    await expect.element(field()).toHaveValue('3');
    await userEvent.click(decrease());
    await expect.element(field()).toHaveValue('2');
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([2, 3, 2]);
    expect(submitted()).toBe('2');
  });

  test('a custom step and number format', async () => {
    renderUI(
      <Quantity
        defaultValue={1}
        step={0.25}
        formatOptions={{ style: 'currency', currency: 'USD' }}
      />,
    );
    await expect.element(field()).toHaveValue('$1.00');
    await userEvent.click(increase());
    await expect.element(field()).toHaveValue('$1.25');
    expect(submitted()).toBe('1.25');
  });

  test('the steppers stop at min and max and are disabled there', async () => {
    renderUI(<Quantity defaultValue={4} min={3} max={5} />);
    await userEvent.click(increase());
    await expect.element(field()).toHaveValue('5');
    await expect.element(increase()).toBeDisabled();
    await userEvent.click(decrease());
    await userEvent.click(decrease());
    await expect.element(field()).toHaveValue('3');
    await expect.element(decrease()).toBeDisabled();
    await expect.element(increase()).toBeEnabled();
  });
});

describe('NumberInput keyboard', () => {
  test('ArrowUp and ArrowDown step; Home and End jump to min and max', async () => {
    const onValueChange = vi.fn();
    renderUI(<Quantity defaultValue={5} min={0} max={10} onValueChange={onValueChange} />);
    await userEvent.click(field());
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await expect.element(field()).toHaveValue('7');
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(field()).toHaveValue('6');
    await userEvent.keyboard('{End}');
    await expect.element(field()).toHaveValue('10');
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(field()).toHaveValue('10');
    await userEvent.keyboard('{Home}');
    await expect.element(field()).toHaveValue('0');
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    expect(submitted()).toBe('0');
  });

  test('a typed value is committed on blur and clamped to max', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    renderUI(
      <Quantity defaultValue={1} max={5} onValueChange={onValueChange} onChange={onChange} />,
    );
    await userEvent.fill(field(), '99');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalled();
    await userEvent.tab();
    await expect.element(field()).toHaveValue('5');
    expect(onValueChange).toHaveBeenLastCalledWith(5);
    expect(submitted()).toBe('5');
  });

  test('a typed value below min is clamped up on Enter', async () => {
    renderUI(<Quantity defaultValue={5} min={2} />);
    await userEvent.fill(field(), '1');
    await userEvent.keyboard('{Enter}');
    await expect.element(field()).toHaveValue('2');
  });

  test('clearing the field reports NaN and submits nothing', async () => {
    const onValueChange = vi.fn();
    renderUI(<Quantity defaultValue={3} onValueChange={onValueChange} />);
    await userEvent.clear(field());
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(Number.NaN);
    expect(submitted()).toBe('');
  });
});

describe('NumberInput state', () => {
  test('controlled: the field shows the parent value', async () => {
    function Controlled() {
      const [qty, setQty] = useState(7);
      return (
        <>
          <Quantity value={qty} onValueChange={setQty} />
          <button type="button" onClick={() => setQty(1)}>
            reset
          </button>
        </>
      );
    }
    renderUI(<Controlled />);
    await expect.element(field()).toHaveValue('7');
    await userEvent.click(increase());
    await expect.element(field()).toHaveValue('8');
    await userEvent.click(page.getByRole('button', { name: 'reset' }));
    await expect.element(field()).toHaveValue('1');
  });

  test('readOnly: focusable, but arrows and steppers do not change it', async () => {
    renderUI(<Quantity defaultValue={1} readOnly />);
    await userEvent.click(field());
    await expect.element(field()).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(field()).toHaveValue('1');
    await expect.element(increase()).toBeDisabled();
  });

  test('disabled: the field and steppers are disabled and skipped by Tab', async () => {
    renderUI(<Quantity defaultValue={1} disabled />);
    await expect.element(field()).toBeDisabled();
    await expect.element(increase()).toBeDisabled();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'after' })).toHaveFocus();
  });

  test('required and invalid reach the field', async () => {
    renderUI(<Quantity required errorMessage="Pick a quantity" />);
    // Playwright's role matcher reads the label's `content: "*" / ""` asterisk as text.
    const required = page.getByRole('textbox', { name: 'Quantity', exact: false });
    await expect.element(required).toBeRequired();
    await expect.element(required).toBeInvalid();
    await expect.element(required).toHaveAccessibleDescription('Pick a quantity');
  });
});

test('NumberInput is accessible', async () => {
  renderUI(<Quantity defaultValue={2} description="In units" />);
  await expect.element(field()).toHaveAccessibleDescription('In units');
  await expectAccessible(page.getByRole('form', { name: 'Order' }));
});
