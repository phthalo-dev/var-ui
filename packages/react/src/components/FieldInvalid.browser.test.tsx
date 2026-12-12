import type { ReactElement } from 'react';
import { page, userEvent, type Locator } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { defaultIcons } from '@var-ui/icons';
import { finishAll, raf } from '../test/browser';
import { renderUI } from '../test/render';
import { ColorInput } from './ColorInput';
import { DateInput } from './DateInput';
import { FileInput } from './FileInput';
import { MultiSelector } from './MultiSelector';
import { NumberInput } from './NumberInput';
import { PasswordInput } from './PasswordInput';
import { PinInput } from './PinInput';
import { Select } from './Select';
import { TextAreaField } from './TextAreaField';
import { TextField } from './TextField';
import { TimeInput } from './TimeInput';
import { Tokenizer } from './Tokenizer';
import { Typeahead } from './Typeahead';

// #320: a field with an error message must look invalid, not only announce it.

const options = [{ value: 'a', label: 'A' }];
const noop = () => {};

const textbox = () => page.getByRole('textbox', { name: 'L' });
const combobox = () => page.getByRole('combobox', { name: 'L' });
/** The innermost group named L (the segments, inside the field's own group). */
const group = () => page.getByRole('group', { name: 'L' }).last();

/** Each field with an error, and the control a user types into or presses. */
const fields: [string, (error?: string) => ReactElement, () => Locator][] = [
  ['TextField', (e) => <TextField label="L" errorMessage={e} />, textbox],
  ['TextAreaField', (e) => <TextAreaField label="L" errorMessage={e} />, textbox],
  [
    'PasswordInput',
    (e) => <PasswordInput label="L" errorMessage={e} />,
    () => page.getByLabelText('L', { exact: true }),
  ],
  ['NumberInput', (e) => <NumberInput label="L" errorMessage={e} />, textbox],
  [
    'Select',
    (e) => <Select label="L" errorMessage={e} options={options} />,
    () => page.getByRole('button').first(),
  ],
  [
    'MultiSelector',
    (e) => (
      <MultiSelector label="L" errorMessage={e} options={options} value={[]} onValueChange={noop} />
    ),
    () => page.getByRole('button').first(),
  ],
  [
    'Typeahead (combobox recipe)',
    (e) => <Typeahead label="L" errorMessage={e} options={options} />,
    combobox,
  ],
  [
    'Tokenizer',
    (e) => (
      <Tokenizer label="L" errorMessage={e} options={options} value={[]} onValueChange={noop} />
    ),
    combobox,
  ],
  ['DateInput', (e) => <DateInput label="L" errorMessage={e} />, group],
  ['TimeInput', (e) => <TimeInput label="L" errorMessage={e} />, group],
  ['ColorInput', (e) => <ColorInput label="L" errorMessage={e} />, textbox],
  [
    'PinInput',
    (e) => <PinInput label="L" errorMessage={e} length={2} />,
    () => page.getByRole('textbox').first(),
  ],
  [
    'FileInput',
    (e) => <FileInput label="L" errorMessage={e} value={null} onValueChange={noop} />,
    () => page.getByRole('button').first(),
  ],
];

/** The box drawn around a control: the control itself or its nearest ancestor with a border. */
function frameOf(control: Element): HTMLElement {
  for (let el: Element | null = control; el; el = el.parentElement) {
    if (parseFloat(getComputedStyle(el).borderTopWidth) > 0) return el as HTMLElement;
  }
  throw new Error('no bordered box around the control');
}

/** The colour the error message is painted in: what "danger" looks like to the user. */
const messageColor = () => getComputedStyle(page.getByText('Required').element()).color;

/** The control's border colour once mount effects ran and transitions finished. */
async function borderOf(control: Locator) {
  await raf();
  const frame = frameOf(control.element());
  await finishAll(frame);
  return getComputedStyle(frame).borderTopColor;
}

describe('invalid fields', () => {
  test.each(fields)(
    '%s: an error message paints the border in its colour; clearing the error restores it',
    async (_, make, control) => {
      const { rerender } = renderUI(make('Required'), { icons: defaultIcons });
      const danger = messageColor();
      expect(await borderOf(control())).toBe(danger);
      rerender(make(undefined));
      expect(await borderOf(control())).not.toBe(danger);
    },
  );

  test('focusing an invalid TextField keeps the danger border and rings it in danger', async () => {
    renderUI(<TextField label="L" errorMessage="Required" />);
    const input = textbox().element() as HTMLInputElement;
    input.focus();
    await expect.element(input).toHaveFocus();
    expect(getComputedStyle(input).borderTopColor).toBe(messageColor());
    expect(getComputedStyle(input).outlineColor).toBe(messageColor());
  });

  test('hovering an invalid Select keeps the danger border', async () => {
    renderUI(<Select label="L" errorMessage="Required" options={options} />);
    const trigger = page.getByRole('button').first();
    await userEvent.hover(trigger);
    expect(await borderOf(trigger)).toBe(messageColor());
  });

  test('the danger focus colour stays on the control: a link in the description keeps the normal ring', async () => {
    const field = (error?: string) => (
      <TextField label="L" description={<a href="#help">Help</a>} errorMessage={error} />
    );
    const { rerender } = renderUI(field());
    const link = page.getByRole('link', { name: 'Help' }).element() as HTMLElement;
    link.focus();
    await expect.element(link).toHaveFocus();
    const normal = getComputedStyle(link).outlineColor;
    rerender(field('Required'));
    link.focus();
    await finishAll(link);
    expect(getComputedStyle(link).outlineColor).not.toBe(messageColor());
    expect(getComputedStyle(link).outlineColor).toBe(normal);
  });
});
