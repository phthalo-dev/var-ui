import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { PasswordInput } from './PasswordInput';

const show = () => page.getByRole('button', { name: 'Show password' });
const hide = () => page.getByRole('button', { name: 'Hide password' });
const input = () => page.getByLabelText('Password', { exact: true });
const caret = () => {
  const el = input().element() as HTMLInputElement;
  return [el.selectionStart, el.selectionEnd];
};

describe('PasswordInput reveal toggle', () => {
  test('masks the value until the toggle reveals it, then masks it again', async () => {
    renderUI(<PasswordInput label="Password" defaultValue="hunter2" />);
    await expect.element(input()).toHaveAttribute('type', 'password');
    await expect.element(show()).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(show());
    await expect.element(input()).toHaveAttribute('type', 'text');
    await expect.element(hide()).toHaveAttribute('aria-pressed', 'true');
    await expect.element(input()).toHaveValue('hunter2');
    await userEvent.click(hide());
    await expect.element(input()).toHaveAttribute('type', 'password');
    await expect.element(show()).toBeVisible();
  });

  test('from the keyboard: Tab reaches the toggle, Space flips it and focus stays on it', async () => {
    renderUI(<PasswordInput label="Password" defaultValue="hunter2" />);
    await userEvent.tab();
    await expect.element(input()).toHaveFocus();
    await userEvent.tab();
    await expect.element(show()).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect.element(input()).toHaveAttribute('type', 'text');
    await expect.element(hide()).toHaveFocus();
  });

  test.fails('clicking the toggle while typing keeps focus and the caret in the field (#401)', async () => {
    renderUI(<PasswordInput label="Password" />);
    await userEvent.click(input());
    await userEvent.keyboard('hunter2{ArrowLeft}{ArrowLeft}');
    expect(caret()).toEqual([5, 5]);
    await userEvent.click(show());
    await expect.element(input()).toHaveAttribute('type', 'text');
    // Checked once, not retried: focus has already moved by the time the type has flipped.
    expect(document.activeElement).toBe(input().element());
    expect(caret()).toEqual([5, 5]);
    await userEvent.keyboard('X');
    await expect.element(input()).toHaveValue('hunteXr2');
  });

  test('disabled: the toggle is disabled too', async () => {
    renderUI(<PasswordInput label="Password" disabled defaultValue="hunter2" />);
    await expect.element(input()).toBeDisabled();
    await expect.element(show()).toBeDisabled();
  });
});

test('PasswordInput is accessible, revealed', async () => {
  const { container } = renderUI(
    <PasswordInput label="Password" defaultValue="hunter2" description="At least 8 characters" />,
  );
  await userEvent.click(show());
  await expectAccessible(page.elementLocator(container));
});
