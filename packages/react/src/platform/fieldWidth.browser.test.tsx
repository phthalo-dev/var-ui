import type { ReactNode } from 'react';
import { page } from 'vite-plus/test/browser';
import { expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { NumberInput } from '../components/NumberInput';
import { PasswordInput } from '../components/PasswordInput';
import { SearchInput } from '../components/SearchInput';
import { Select } from '../components/Select';
import { TextAreaField } from '../components/TextAreaField';
import { TextField } from '../components/TextField';

/**
 * A container narrower than a text control's intrinsic width (an input's `size=20` is ~160-200px
 * by font). Fields whose content cannot shrink (a date's segments) are not listed.
 */
function Cell({ children }: { children: ReactNode }) {
  return (
    <div role="group" aria-label="Cell" style={{ width: 100 }}>
      {children}
    </div>
  );
}

const fields: Array<[string, ReactNode, () => Element]> = [
  ['TextField', <TextField label="Code" />, () => page.getByRole('textbox').element()],
  ['PasswordInput', <PasswordInput label="Code" />, () => page.getByLabelText('Code').element()],
  ['NumberInput', <NumberInput label="Code" />, () => page.getByRole('textbox').element()],
  ['SearchInput', <SearchInput aria-label="Code" />, () => page.getByRole('searchbox').element()],
  ['TextAreaField', <TextAreaField label="Code" />, () => page.getByRole('textbox').element()],
  [
    'Select',
    <Select label="Code" options={[{ value: 'a', label: 'A long option label' }]} />,
    () => page.getByRole('button', { name: /Code/ }).element(),
  ],
];

test.each(fields)('%s: the control shrinks to a narrow container', async (_, field, control) => {
  renderUI(<Cell>{field}</Cell>);
  const cell = page.getByRole('group', { name: 'Cell' }).element().getBoundingClientRect();
  await expect.element(page.getByRole('group', { name: 'Cell' })).toBeVisible();
  const box = control().getBoundingClientRect();
  expect(box.width, 'laid out').toBeGreaterThan(0);
  expect(box.left).toBeGreaterThanOrEqual(cell.left - 0.5);
  expect(box.right, JSON.stringify({ cell, box })).toBeLessThanOrEqual(cell.right + 0.5);
});
