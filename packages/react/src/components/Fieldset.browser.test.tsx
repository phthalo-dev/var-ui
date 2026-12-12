import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { Checkbox } from './Checkbox';
import { Fieldset } from './Fieldset';
import { TextField } from './TextField';
import { renderUI } from '../test/render';

const before = page.getByRole('button', { name: 'before' });
const after = page.getByRole('button', { name: 'after' });
const rect = (text: string) =>
  page.getByText(text, { exact: true }).element().getBoundingClientRect();

describe('Fieldset (browser)', () => {
  test('a disabled fieldset disables its controls, Tab skips them and the form leaves them out', async () => {
    renderUI(
      <form aria-label="Account">
        <button type="button">before</button>
        <Fieldset legend="Profile" disabled>
          <TextField label="Name" name="name" defaultValue="Ada" />
          <Checkbox name="subscribe" defaultChecked>
            Subscribe
          </Checkbox>
        </Fieldset>
        <button type="button">after</button>
      </form>,
    );
    await expect.element(page.getByLabelText('Name')).toBeDisabled();
    await expect.element(page.getByRole('checkbox', { name: 'Subscribe' })).toBeDisabled();

    (before.element() as HTMLElement).focus();
    await userEvent.tab();
    await expect.element(after).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(before).toHaveFocus();

    const form = page.getByRole('form', { name: 'Account' }).element() as HTMLFormElement;
    expect([...new FormData(form).keys()]).toEqual([]);
  });

  test('an enabled fieldset keeps its controls in the Tab order and the form', async () => {
    renderUI(
      <form aria-label="Account">
        <Fieldset legend="Profile">
          <TextField label="Name" name="name" defaultValue="Ada" />
          <Checkbox name="subscribe" defaultChecked>
            Subscribe
          </Checkbox>
        </Fieldset>
      </form>,
    );
    await userEvent.tab();
    await expect.element(page.getByLabelText('Name')).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('checkbox', { name: 'Subscribe' })).toHaveFocus();

    const form = page.getByRole('form', { name: 'Account' }).element() as HTMLFormElement;
    expect(Object.fromEntries(new FormData(form))).toEqual({ name: 'Ada', subscribe: 'on' });
  });

  test('the legend names the group and sits above its content, at the inline start', () => {
    renderUI(
      <Fieldset legend="Profile" disabled>
        <span>content</span>
      </Fieldset>,
    );
    expect(page.getByRole('group', { name: 'Profile' }).elements()).toHaveLength(1);
    const [legend, content] = [rect('Profile'), rect('content')];
    expect(legend.bottom).toBeLessThanOrEqual(content.top);
    expect(Math.abs(legend.left - content.left)).toBeLessThan(1);
  });

  test('horizontal orientation lays controls in a row; vertical in a column; RTL mirrors', () => {
    const { rerender } = renderUI(
      <Fieldset legend="L" orientation="horizontal">
        <span>a</span>
        <span>b</span>
      </Fieldset>,
    );
    expect(rect('a').top).toBe(rect('b').top);
    expect(rect('a').left).toBeLessThan(rect('b').left);
    rerender(
      <div dir="rtl">
        <Fieldset legend="L" orientation="horizontal">
          <span>a</span>
          <span>b</span>
        </Fieldset>
      </div>,
    );
    expect(rect('a').left).toBeGreaterThan(rect('b').left);
    rerender(
      <Fieldset legend="L" orientation="vertical">
        <span>a</span>
        <span>b</span>
      </Fieldset>,
    );
    expect(rect('a').top).toBeLessThan(rect('b').top);
  });

  test('a hidden legend takes no space but still names the group', () => {
    renderUI(
      <Fieldset legend="Secret" legendHidden>
        <span>x</span>
      </Fieldset>,
    );
    expect(rect('Secret').width).toBeLessThanOrEqual(1);
    expect(page.getByRole('group', { name: 'Secret' }).elements()).toHaveLength(1);
  });
});
