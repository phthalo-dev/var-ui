import type { ReactNode } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { raf } from '../test/browser';
import { renderUI } from '../test/render';
import { Checkbox } from './Checkbox';
import { RadioGroup } from './RadioGroup';
import { Switch } from './Switch';

/**
 * The app-shell shape that broke the docs homepage: a positioned, overflow-hidden frame around a
 * non-positioned scroller. A visually-hidden input that resolves against the frame instead of its
 * control sits at its unscrolled static position, so focusing it scrolls the frame and blanks it.
 */
function Frame({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Frame" style={{ position: 'relative', overflow: 'hidden', height: 300 }}>
      <section aria-label="Scroller" style={{ overflow: 'auto', height: 300 }}>
        <div style={{ height: 2000 }} />
        {children}
        <div style={{ height: 100 }} />
      </section>
    </section>
  );
}

const cases: [string, ReactNode, string][] = [
  ['Switch', <Switch>Notify subscribers</Switch>, 'switch'],
  ['Checkbox', <Checkbox>Pin to top</Checkbox>, 'checkbox'],
  [
    'RadioGroup',
    <RadioGroup
      label="Channel"
      options={[
        { value: 'email', label: 'Email' },
        { value: 'sms', label: 'SMS' },
      ]}
    />,
    'radio',
  ],
];

describe('visually-hidden inputs inside a scroll container (real browser)', () => {
  test.each(cases)('%s: focus and click never scroll an outer frame', async (_, node, role) => {
    renderUI(<Frame>{node}</Frame>);
    const frame = page.getByRole('region', { name: 'Frame' }).element();
    const scroller = page.getByRole('region', { name: 'Scroller' }).element();
    scroller.scrollTop = scroller.scrollHeight;
    await raf();
    const input = page.getByRole(role as 'switch').elements()[0] as HTMLInputElement;
    const label = input.labels![0]!;

    input.focus();
    await raf();
    expect(frame.scrollTop, 'focus scrolled the outer frame by').toBe(0);

    await userEvent.click(label);
    await raf();
    expect(frame.scrollTop, 'the click scrolled the outer frame by').toBe(0);
    await expect.element(input).toHaveFocus();
    // The hidden input stays on its control, not at its unscrolled position far below.
    const inputTop = input.getBoundingClientRect().top;
    const labelRect = label.getBoundingClientRect();
    expect(
      Math.abs(inputTop - labelRect.top),
      'px between the hidden input and its control',
    ).toBeLessThan(labelRect.height + 4);
  });
});
