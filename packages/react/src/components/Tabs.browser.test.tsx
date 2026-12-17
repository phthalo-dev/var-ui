import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { Tabs, type TabsProps } from './Tabs';

const tabs = [
  { value: 'profile', label: 'Profile', content: 'Profile settings' },
  { value: 'security', label: 'Security', content: 'Security settings' },
  { value: 'billing', label: 'Billing', content: 'Billing settings' },
];

function Settings(props: Partial<TabsProps>) {
  return (
    <div style={{ width: 640 }}>
      <Tabs aria-label="Settings" tabs={tabs} {...props} />
    </div>
  );
}

const rect = (el: Element) => el.getBoundingClientRect();
const tablist = () => page.getByRole('tablist').element();
const panel = () => page.getByRole('tabpanel').element();
const tab = (name: string) => page.getByRole('tab', { name });

describe('Tabs layout', () => {
  test('horizontal tabs sit in a row above the panel', async () => {
    renderUI(<Settings />);
    await expect
      .element(page.getByRole('tablist'))
      .toHaveAttribute('aria-orientation', 'horizontal');
    const profile = rect(tab('Profile').element());
    const security = rect(tab('Security').element());
    expect(Math.abs(security.top - profile.top)).toBeLessThan(1);
    expect(security.left).toBeGreaterThanOrEqual(profile.right - 1);
    expect(rect(panel()).top).toBeGreaterThanOrEqual(rect(tablist()).bottom - 1);
  });

  test('vertical tabs stack in a column beside the panel', async () => {
    renderUI(<Settings orientation="vertical" />);
    await expect.element(page.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical');
    const profile = rect(tab('Profile').element());
    const security = rect(tab('Security').element());
    const billing = rect(tab('Billing').element());
    expect(Math.abs(security.left - profile.left)).toBeLessThan(1);
    expect(security.top).toBeGreaterThanOrEqual(profile.bottom - 1);
    expect(billing.top).toBeGreaterThanOrEqual(security.bottom - 1);

    const list = rect(tablist());
    const content = rect(panel());
    expect(content.left).toBeGreaterThanOrEqual(list.right - 1);
    expect(content.top).toBeLessThan(list.bottom);
    expect(content.bottom).toBeGreaterThan(list.top);
  });

  test('vertical tabs sit on the inline start in RTL', async () => {
    renderUI(<Settings orientation="vertical" />, { direction: 'rtl' });
    const list = rect(tablist());
    const content = rect(panel());
    expect(content.right).toBeLessThanOrEqual(list.left + 1);
  });

  test('arrow down and up move between vertical tabs and show their panels', async () => {
    renderUI(<Settings orientation="vertical" />);
    await userEvent.click(tab('Profile'));
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(tab('Security')).toHaveFocus();
    await expect.element(tab('Security')).toHaveAttribute('aria-selected', 'true');
    await expect.element(page.getByRole('tabpanel')).toHaveTextContent('Security settings');
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(tab('Billing')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(tab('Profile')).toHaveFocus();
    await expect.element(page.getByRole('tabpanel')).toHaveTextContent('Profile settings');
  });

  test('pill tabs stack too', async () => {
    renderUI(<Settings orientation="vertical" appearance="pill" />);
    const profile = rect(tab('Profile').element());
    const security = rect(tab('Security').element());
    expect(security.top).toBeGreaterThanOrEqual(profile.bottom - 1);
    expect(rect(panel()).left).toBeGreaterThanOrEqual(rect(tablist()).right - 1);
  });
});
