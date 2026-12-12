import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { TextAreaField } from './TextAreaField';

describe('TextAreaField (#142)', () => {
  test('autosize grows with the content up to maxRows', async () => {
    renderUI(<TextAreaField label="Message" autosize minRows={2} maxRows={5} />);
    const area = page.getByLabelText('Message').element() as HTMLTextAreaElement;
    const start = area.getBoundingClientRect().height;
    await userEvent.type(area, 'a{Enter}b{Enter}c{Enter}d');
    const grown = area.getBoundingClientRect().height;
    expect(grown).toBeGreaterThan(start);
    await userEvent.type(area, '{Enter}e{Enter}f{Enter}g{Enter}h');
    // Capped at five lines: it scrolls instead of growing further.
    expect(area.getBoundingClientRect().height).toBeLessThan(grown * 1.6);
    expect(area.scrollHeight).toBeGreaterThan(area.clientHeight);
  });

  test('a required field is required and shows a marker', async () => {
    renderUI(<TextAreaField label="Content" required />);
    await expect.element(page.getByLabelText('Content')).toBeRequired();
    const label = page.getByText('Content', { exact: true }).element();
    expect(getComputedStyle(label, '::after').content).toContain('*');
  });
});
