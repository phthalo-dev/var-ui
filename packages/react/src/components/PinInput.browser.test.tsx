import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { PinInput, type PinInputProps } from './PinInput';

const cell = (n: number, of = 4) =>
  page.getByRole('textbox', { name: `Code, digit ${n} of ${of}` });
const values = (of = 4) =>
  Array.from({ length: of }, (_, i) => (cell(i + 1, of).element() as HTMLInputElement).value);
const form = () => page.getByRole('form', { name: 'Verify' }).element() as HTMLFormElement;
const submitted = () => new FormData(form()).get('pin');

function Code(props: Partial<PinInputProps>) {
  return (
    <form aria-label="Verify" onSubmit={(e) => e.preventDefault()}>
      <PinInput label="Code" name="pin" {...props} />
      <input aria-label="Clipboard source" defaultValue="" />
    </form>
  );
}

/** Put `text` on the system clipboard the way a user does: select it in a field and copy. */
async function copy(text: string) {
  const source = page.getByRole('textbox', { name: 'Clipboard source' });
  await userEvent.fill(source, text);
  (source.element() as HTMLInputElement).select();
  await userEvent.copy();
}

describe('PinInput typing', () => {
  test('each digit fills its cell and moves focus to the next', async () => {
    const onValueChange = vi.fn();
    renderUI(<Code onValueChange={onValueChange} />);
    await userEvent.click(cell(1));
    await userEvent.keyboard('1');
    await expect.element(cell(2)).toHaveFocus();
    await userEvent.keyboard('2');
    await expect.element(cell(3)).toHaveFocus();
    expect(values()).toEqual(['1', '2', '', '']);
    expect(onValueChange).toHaveBeenLastCalledWith('12');
  });

  test('completing the code calls onComplete once and fills the form value', async () => {
    const onComplete = vi.fn();
    renderUI(<Code onComplete={onComplete} />);
    await userEvent.click(cell(1));
    await userEvent.keyboard('4821');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('4821');
    await expect.element(cell(4)).toHaveFocus();
    expect(submitted()).toBe('4821');
  });

  test('numeric cells ignore letters; alphanumeric cells upper-case them', async () => {
    const { rerender } = renderUI(<Code />);
    await userEvent.click(cell(1));
    await userEvent.keyboard('a');
    await expect.element(cell(1)).toHaveValue('');
    await expect.element(cell(1)).toHaveFocus();
    rerender(<Code characters="alphanumeric" />);
    await userEvent.keyboard('a');
    await expect.element(cell(1)).toHaveValue('A');
    await expect.element(cell(2)).toHaveFocus();
  });

  test('typing into a filled cell replaces its digit', async () => {
    renderUI(<Code defaultValue="1234" />);
    await userEvent.click(cell(2));
    await userEvent.keyboard('9');
    expect(values()).toEqual(['1', '9', '3', '4']);
    await expect.element(cell(3)).toHaveFocus();
  });

  test('ArrowLeft and ArrowRight move between cells', async () => {
    renderUI(<Code defaultValue="12" />);
    await userEvent.click(cell(2));
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(cell(3)).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    await expect.element(cell(1)).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(cell(1)).toHaveFocus();
  });
});

describe('PinInput Backspace', () => {
  test('on a filled cell it clears that cell and stays', async () => {
    renderUI(<Code defaultValue="123" />);
    await userEvent.click(cell(3));
    await userEvent.keyboard('{Backspace}');
    expect(values()).toEqual(['1', '2', '', '']);
    await expect.element(cell(3)).toHaveFocus();
  });

  test('on an empty cell it clears the previous cell and moves back', async () => {
    const onValueChange = vi.fn();
    renderUI(<Code defaultValue="123" onValueChange={onValueChange} />);
    await userEvent.click(cell(4));
    await userEvent.keyboard('{Backspace}');
    await expect.element(cell(3)).toHaveFocus();
    expect(values()).toEqual(['1', '2', '', '']);
    await userEvent.keyboard('{Backspace}');
    await expect.element(cell(2)).toHaveFocus();
    expect(values()).toEqual(['1', '', '', '']);
    expect(onValueChange).toHaveBeenLastCalledWith('1');
    expect(submitted()).toBe('1');
  });
});

describe('PinInput paste', () => {
  test('pasting a whole code fills every cell, completes it and focuses the last cell', async () => {
    const onComplete = vi.fn();
    renderUI(<Code onComplete={onComplete} />);
    await copy('9 0-1 7');
    await userEvent.click(cell(1));
    await userEvent.paste();
    expect(values()).toEqual(['9', '0', '1', '7']);
    expect(onComplete).toHaveBeenCalledWith('9017');
    await expect.element(cell(4)).toHaveFocus();
    expect(submitted()).toBe('9017');
  });

  test('pasting into a later cell fills from there; extra characters are dropped', async () => {
    renderUI(<Code defaultValue="5" />);
    await copy('234567');
    await userEvent.click(cell(2));
    await userEvent.paste();
    expect(values()).toEqual(['5', '2', '3', '4']);
  });

  test('a short paste fills what it can and focuses the next empty cell', async () => {
    renderUI(<Code />);
    await copy('12');
    await userEvent.click(cell(1));
    await userEvent.paste();
    expect(values()).toEqual(['1', '2', '', '']);
    await expect.element(cell(3)).toHaveFocus();
  });
});

describe('PinInput state', () => {
  test('controlled: the cells show the parent value', async () => {
    const { rerender } = renderUI(<Code value="78" onValueChange={() => {}} />);
    expect(values()).toEqual(['7', '8', '', '']);
    rerender(<Code value="7890" onValueChange={() => {}} />);
    expect(values()).toEqual(['7', '8', '9', '0']);
  });

  test('disabled: every cell is disabled and skipped by Tab, and nothing is submitted', async () => {
    renderUI(<Code defaultValue="12" disabled />);
    for (const n of [1, 2, 3, 4]) await expect.element(cell(n)).toBeDisabled();
    await userEvent.tab();
    await expect.element(page.getByRole('textbox', { name: 'Clipboard source' })).toHaveFocus();
    expect(submitted()).toBeNull();
  });

  test('every cell is required, invalid and described by the description and error', async () => {
    renderUI(<Code length={2} required description="Sent by SMS" errorMessage="Wrong code" />);
    for (const n of [1, 2]) {
      await expect.element(cell(n, 2)).toBeRequired();
      await expect.element(cell(n, 2)).toBeInvalid();
      await expect.element(cell(n, 2)).toHaveAccessibleDescription('Sent by SMS Wrong code');
    }
  });
});

test('PinInput is accessible', async () => {
  renderUI(<Code defaultValue="12" description="Sent by SMS" />);
  await expectAccessible(page.getByRole('group', { name: 'Code' }));
});
