import { userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { Checkbox } from './Checkbox';
import { Fieldset } from './Fieldset';
import { TextField } from './TextField';
import { renderUI } from '../test/render';

describe('Fieldset (browser)', () => {
  test('a disabled fieldset disables its controls and Tab skips them', async () => {
    renderUI(
      <>
        <button type="button">before</button>
        <Fieldset legend="Profile" disabled>
          <TextField label="Name" />
          <Checkbox>Subscribe</Checkbox>
        </Fieldset>
        <button type="button">after</button>
      </>,
      { strict: false },
    );
    const input = document.querySelector<HTMLInputElement>(
      'input[type="text"], input:not([type])',
    )!;
    const box = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(input.matches(':disabled')).toBe(true);
    expect(box.matches(':disabled')).toBe(true);

    const [before, after] = Array.from(document.querySelectorAll<HTMLElement>('button'));
    before.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(before);
  });

  test('an enabled fieldset keeps its controls in the Tab order', async () => {
    renderUI(
      <Fieldset legend="Profile">
        <TextField label="Name" />
        <Checkbox>Subscribe</Checkbox>
      </Fieldset>,
      { strict: false },
    );
    const input = document.querySelector<HTMLInputElement>('input:not([type="checkbox"])')!;
    await userEvent.tab();
    expect(document.activeElement).toBe(input);
    await userEvent.tab();
    expect(document.activeElement).toBe(document.querySelector('input[type="checkbox"]'));
  });

  test('the disabled fieldset is dimmed and the legend keeps its place', () => {
    renderUI(
      <Fieldset legend="Profile" disabled data-testid="fs">
        <span>x</span>
      </Fieldset>,
      { strict: false },
    );
    const el = document.querySelector<HTMLElement>('fieldset')!;
    expect(getComputedStyle(el).opacity).toBe('0.5');
    expect(getComputedStyle(el).borderTopWidth).toBe('0px');
  });

  test('horizontal orientation lays controls in a row; vertical in a column; RTL mirrors', () => {
    const { rerender } = renderUI(
      <Fieldset legend="L" orientation="horizontal">
        <span>a</span>
        <span>b</span>
      </Fieldset>,
      { strict: false },
    );
    const content = () => document.querySelector<HTMLElement>('fieldset > div')!;
    const [a, b] = Array.from(content().children) as HTMLElement[];
    expect(a.getBoundingClientRect().top).toBe(b.getBoundingClientRect().top);
    expect(a.getBoundingClientRect().left).toBeLessThan(b.getBoundingClientRect().left);
    rerender(
      <div dir="rtl">
        <Fieldset legend="L" orientation="horizontal">
          <span>a</span>
          <span>b</span>
        </Fieldset>
      </div>,
    );
    const [ra, rb] = Array.from(content().children) as HTMLElement[];
    expect(ra.getBoundingClientRect().left).toBeGreaterThan(rb.getBoundingClientRect().left);
    rerender(
      <Fieldset legend="L" orientation="vertical">
        <span>a</span>
        <span>b</span>
      </Fieldset>,
    );
    const [va, vb] = Array.from(content().children) as HTMLElement[];
    expect(va.getBoundingClientRect().top).toBeLessThan(vb.getBoundingClientRect().top);
  });

  test('a hidden legend takes no space but still names the group', () => {
    renderUI(
      <Fieldset legend="Secret" legendHidden>
        <span>x</span>
      </Fieldset>,
      { strict: false },
    );
    const legend = document.querySelector<HTMLElement>('legend')!;
    expect(legend.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    expect(document.querySelector('fieldset')!.getAttribute('aria-labelledby')).toBeNull();
  });
});
