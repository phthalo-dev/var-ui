import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { defaultIcons } from '@var-ui/icons';
import '../../../core/src/theme/base-styles';
import '../../../core/src/theme/register-default';
import { DesignSystemProvider } from '../DesignSystemProvider';
import { IconProvider } from '../icons';
import { finishAll, parkPointer, raf } from '../test/browser';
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

/** Each field with an error, and a selector for its bordered control. */
const fields: [string, (error?: string) => ReactElement, string][] = [
  ['TextField', (e) => <TextField label="L" errorMessage={e} />, 'input'],
  ['TextAreaField', (e) => <TextAreaField label="L" errorMessage={e} />, 'textarea'],
  [
    'PasswordInput',
    (e) => <PasswordInput label="L" errorMessage={e} />,
    '[class*="__inputWrapper"]',
  ],
  ['NumberInput', (e) => <NumberInput label="L" errorMessage={e} />, 'input'],
  [
    'Select',
    (e) => <Select label="L" errorMessage={e} options={options} />,
    '[class*="__trigger"]',
  ],
  [
    'MultiSelector',
    (e) => (
      <MultiSelector label="L" errorMessage={e} options={options} value={[]} onValueChange={noop} />
    ),
    '[class*="__trigger"]',
  ],
  [
    'Typeahead (combobox recipe)',
    (e) => <Typeahead label="L" errorMessage={e} options={options} />,
    '[class*="__inputWrapper"]',
  ],
  [
    'Tokenizer',
    (e) => (
      <Tokenizer label="L" errorMessage={e} options={options} value={[]} onValueChange={noop} />
    ),
    '[class*="__group"]',
  ],
  ['DateInput', (e) => <DateInput label="L" errorMessage={e} />, '[class*="__group"]'],
  ['TimeInput', (e) => <TimeInput label="L" errorMessage={e} />, '[class*="__group"]'],
  ['ColorInput', (e) => <ColorInput label="L" errorMessage={e} />, '[class*="__inputWrapper"]'],
  ['PinInput', (e) => <PinInput label="L" errorMessage={e} length={2} />, 'input'],
  [
    'FileInput',
    (e) => <FileInput label="L" errorMessage={e} value={null} onValueChange={noop} />,
    '[class*="__dropzone"]',
  ],
];

/** The danger colour as the browser resolves it. */
function danger(): string {
  const probe = document.createElement('span');
  probe.style.color = 'var(--var-ui-color-tone-danger-foreground)';
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
}

function renderField(field: ReactElement) {
  return render(
    <DesignSystemProvider applyToDocument>
      <IconProvider icons={defaultIcons}>{field}</IconProvider>
    </DesignSystemProvider>,
  );
}

describe('invalid fields', () => {
  /** The control's border colour once mount effects ran and transitions finished. */
  async function borderOf(field: ReactElement, sel: string) {
    await parkPointer();
    const { container } = renderField(field);
    await raf();
    const control = container.querySelector<HTMLElement>(sel);
    expect(control, sel).not.toBeNull();
    await finishAll(control!);
    return getComputedStyle(control!).borderTopColor;
  }

  test.each(fields)(
    '%s: an error message gives the control a danger border',
    async (_, make, sel) => {
      expect(await borderOf(make('Required'), sel)).toBe(danger());
    },
  );

  test.each(fields)('%s: without an error the border is not danger', async (_, make, sel) => {
    expect(await borderOf(make(undefined), sel)).not.toBe(danger());
  });

  test('focusing an invalid TextField keeps the danger border and rings it in danger', () => {
    const { container } = renderField(<TextField label="L" errorMessage="Required" />);
    const input = container.querySelector('input')!;
    input.focus();
    expect(getComputedStyle(input).borderTopColor).toBe(danger());
    expect(getComputedStyle(input).outlineColor).toBe(danger());
  });

  test('hovering an invalid Select keeps the danger border', async () => {
    const { container } = renderField(
      <Select label="L" errorMessage="Required" options={options} />,
    );
    const trigger = container.querySelector<HTMLElement>('[class*="__trigger"]')!;
    await userEvent.hover(trigger);
    await finishAll(trigger);
    expect(getComputedStyle(trigger).borderTopColor).toBe(danger());
  });

  test('the danger focus colour does not leak out of the control', () => {
    const { container } = renderField(<TextField label="L" errorMessage="Required" />);
    const root = container.querySelector<HTMLElement>('[data-invalid]')!;
    expect(getComputedStyle(root).getPropertyValue('--var-ui-color-border-focus')).not.toBe(
      getComputedStyle(container.querySelector('input')!).getPropertyValue(
        '--var-ui-color-border-focus',
      ),
    );
  });
});
