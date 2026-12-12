import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Tabs, type TabsProps } from './Tabs';

const tabs = [
  { value: 'overview', label: 'Overview', content: 'Overview panel' },
  { value: 'activity', label: 'Activity', content: 'Activity panel' },
  { value: 'billing', label: 'Billing', content: 'Billing panel', disabled: true },
  { value: 'settings', label: 'Settings', content: 'Settings panel' },
];

function Sections(props: Partial<TabsProps>) {
  return (
    <>
      <button type="button">Before</button>
      <Tabs aria-label="Sections" tabs={tabs} {...props} />
      <button type="button">After</button>
    </>
  );
}

const tab = (name: string) => page.getByRole('tab', { name });
const panel = () => page.getByRole('tabpanel');

describe('Tabs keyboard', () => {
  test('Tab enters at the selected tab, then moves into the panel', async () => {
    renderUI(<Sections defaultValue="activity" />);
    await expectAccessible(page.getByRole('tablist'));
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(tab('Activity')).toHaveFocus();
    await userEvent.tab();
    await expect.element(panel()).toHaveFocus();
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await expect.element(page.getByRole('button', { name: 'Before' })).toHaveFocus();
  });

  test('arrows select as they move, skip the disabled tab and wrap', async () => {
    const onValueChange = vi.fn();
    renderUI(<Sections onValueChange={onValueChange} />);
    await userEvent.click(tab('Overview'));
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Activity')).toHaveFocus();
    await expect.element(tab('Activity')).toHaveAttribute('aria-selected', 'true');
    await expect.element(panel()).toHaveTextContent('Activity panel');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Settings')).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith('settings');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Overview')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(tab('Settings')).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalledWith('billing');
  });

  test('Home and End jump to the first and last enabled tab', async () => {
    renderUI(<Sections />);
    await userEvent.click(tab('Activity'));
    await userEvent.keyboard('{End}');
    await expect.element(tab('Settings')).toHaveFocus();
    await expect.element(tab('Settings')).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Home}');
    await expect.element(tab('Overview')).toHaveFocus();
    await expect.element(tab('Overview')).toHaveAttribute('aria-selected', 'true');
  });

  test('manual activation moves focus on arrows and selects on Enter or Space', async () => {
    renderUI(<Sections keyboardActivation="manual" />);
    await userEvent.click(tab('Overview'));
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Activity')).toHaveFocus();
    await expect.element(tab('Overview')).toHaveAttribute('aria-selected', 'true');
    await expect.element(panel()).toHaveTextContent('Overview panel');
    await userEvent.keyboard('{Enter}');
    await expect.element(tab('Activity')).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard(' ');
    await expect.element(tab('Settings')).toHaveAttribute('aria-selected', 'true');
    await expect.element(panel()).toHaveTextContent('Settings panel');
  });

  test('with manual activation, Tab re-enters at the last focused tab', async () => {
    renderUI(<Sections keyboardActivation="manual" />);
    await userEvent.click(tab('Overview'));
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Activity')).toHaveFocus();
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(tab('Activity')).toHaveFocus();
    await expect.element(tab('Overview')).toHaveAttribute('aria-selected', 'true');
  });

  test('vertical tabs use Up and Down', async () => {
    renderUI(<Sections orientation="vertical" />);
    await userEvent.click(tab('Overview'));
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(tab('Activity')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(tab('Overview')).toHaveFocus();
  });

  test('RTL reverses Left and Right', async () => {
    renderUI(<Sections />, { direction: 'rtl' });
    await userEvent.click(tab('Overview'));
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(tab('Activity')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Overview')).toHaveFocus();
    const first = tab('Overview').element().getBoundingClientRect();
    const second = tab('Activity').element().getBoundingClientRect();
    expect(second.right).toBeLessThanOrEqual(first.left + 1);
  });
});
