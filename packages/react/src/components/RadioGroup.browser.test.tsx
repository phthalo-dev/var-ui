import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { RadioGroup, type RadioGroupProps } from './RadioGroup';

const options = [
  { value: 'standard', label: 'Standard' },
  { value: 'express', label: 'Express' },
  { value: 'pickup', label: 'Pickup', disabled: true },
  { value: 'overnight', label: 'Overnight' },
];

function Shipping(props: Partial<RadioGroupProps>) {
  return (
    <>
      <button type="button">Before</button>
      <RadioGroup label="Shipping" options={options} {...props} />
      <button type="button">After</button>
    </>
  );
}

const radio = (name: string) => page.getByRole('radio', { name });
const before = () => page.getByRole('button', { name: 'Before' });
const after = () => page.getByRole('button', { name: 'After' });

describe('RadioGroup keyboard', () => {
  test('Tab enters at the checked radio and the next Tab leaves the group', async () => {
    renderUI(<Shipping defaultValue="express" />);
    await expectAccessible(page.getByRole('radiogroup', { name: 'Shipping' }));
    await userEvent.click(before());
    await userEvent.tab();
    await expect.element(radio('Express')).toHaveFocus();
    await userEvent.tab();
    await expect.element(after()).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(radio('Express')).toHaveFocus();
  });

  test('with nothing checked, Tab enters at the first radio and Space checks it', async () => {
    const onValueChange = vi.fn();
    renderUI(<Shipping onValueChange={onValueChange} />);
    await userEvent.click(before());
    await userEvent.tab();
    await expect.element(radio('Standard')).toHaveFocus();
    await expect.element(radio('Standard')).not.toBeChecked();
    await userEvent.keyboard(' ');
    await expect.element(radio('Standard')).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('standard');
  });

  test('arrows check as they move, skip the disabled option and wrap', async () => {
    const onValueChange = vi.fn();
    renderUI(<Shipping defaultValue="express" onValueChange={onValueChange} />);
    (radio('Express').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(radio('Overnight')).toHaveFocus();
    await expect.element(radio('Overnight')).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('overnight');
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(radio('Standard')).toHaveFocus();
    await expect.element(radio('Standard')).toBeChecked();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(radio('Overnight')).toBeChecked();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(radio('Express')).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(radio('Overnight')).toBeChecked();
    expect(onValueChange).not.toHaveBeenCalledWith('pickup');
  });

  test('a horizontal group in RTL reverses Left and Right', async () => {
    renderUI(<Shipping defaultValue="standard" orientation="horizontal" />, { direction: 'rtl' });
    (radio('Standard').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(radio('Express')).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(radio('Standard')).toBeChecked();
  });

  test('a horizontal group lays its options out in a row, its label above them', () => {
    renderUI(<Shipping orientation="horizontal" />);
    const standard = page.getByText('Standard').element().getBoundingClientRect();
    const express = page.getByText('Express').element().getBoundingClientRect();
    expect(express.left).toBeGreaterThanOrEqual(standard.right);
    expect(express.top).toBeLessThan(standard.bottom);
    const label = page.getByText('Shipping', { exact: true }).element().getBoundingClientRect();
    expect(label.bottom).toBeLessThanOrEqual(standard.top);
  });

  test('a vertical group (the default) stacks its options', () => {
    renderUI(<Shipping />);
    const standard = page.getByText('Standard').element().getBoundingClientRect();
    const express = page.getByText('Express').element().getBoundingClientRect();
    expect(express.top).toBeGreaterThanOrEqual(standard.bottom);
  });

  test('a disabled group is skipped by Tab', async () => {
    renderUI(<Shipping defaultValue="express" disabled />);
    await userEvent.click(before());
    await userEvent.tab();
    await expect.element(after()).toHaveFocus();
  });
});
