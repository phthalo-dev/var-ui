import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { TabList, type TabListProps } from './TabList';

function Sections({
  onValueChange,
  ...props
}: Partial<TabListProps> & { onValueChange?: (value: string) => void }) {
  const [value, setValue] = useState('activity');
  return (
    <>
      <button type="button">Before</button>
      <TabList
        label="Sections"
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onValueChange?.(next);
        }}
        {...props}
      >
        <TabList.Tab value="overview" label="Overview" />
        <TabList.Tab value="activity" label="Activity" />
        <TabList.Tab value="billing" label="Billing" disabled />
        <TabList.Tab value="reports" label="Reports" />
      </TabList>
      <button type="button">After</button>
    </>
  );
}

const tab = (name: string) => page.getByRole('button', { name, exact: true });

describe('TabList keyboard', () => {
  test('Tab stops once, on the selected tab, and then leaves the list', async () => {
    renderUI(<Sections />);
    await expectAccessible(page.getByRole('navigation', { name: 'Sections' }));
    await userEvent.click(tab('Before'));
    await userEvent.tab();
    await expect.element(tab('Activity')).toHaveFocus();
    await userEvent.tab();
    await expect.element(tab('After')).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(tab('Activity')).toHaveFocus();
  });

  test('arrows move focus without selecting, skip the disabled tab and wrap', async () => {
    const onValueChange = vi.fn();
    renderUI(<Sections onValueChange={onValueChange} />);
    (tab('Activity').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Reports')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Overview')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(tab('Reports')).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test('Enter and Space select the focused tab', async () => {
    const onValueChange = vi.fn();
    renderUI(<Sections onValueChange={onValueChange} />);
    (tab('Activity').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith('reports');
    await userEvent.keyboard('{ArrowRight} ');
    expect(onValueChange).toHaveBeenLastCalledWith('overview');
    await userEvent.click(tab('Before'));
    await userEvent.tab();
    await expect.element(tab('Overview')).toHaveFocus();
  });

  test('Home and End jump to the first and last enabled tab', async () => {
    renderUI(<Sections />);
    (tab('Activity').element() as HTMLElement).focus();
    await userEvent.keyboard('{End}');
    await expect.element(tab('Reports')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(tab('Overview')).toHaveFocus();
  });

  test('vertical lists use Up and Down and ignore Left and Right', async () => {
    renderUI(<Sections orientation="vertical" />);
    (tab('Activity').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Activity')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(tab('Reports')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(tab('Activity')).toHaveFocus();
  });

  test.fails('the overflow menu trigger is part of the arrow sequence (#389)', async () => {
    renderUI(
      <TabList label="Sections" defaultValue="overview">
        <TabList.Tab value="overview" label="Overview" />
        <TabList.Menu label="More" options={[{ value: 'audit', label: 'Audit log' }]} />
      </TabList>,
    );
    (tab('Overview').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('More')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Overview'), { timeout: 2000 }).toHaveFocus();
  });

  test.fails('RTL reverses Left and Right (#388)', async () => {
    renderUI(<Sections />, { direction: 'rtl' });
    (tab('Activity').element() as HTMLElement).focus();
    const activity = tab('Activity').element().getBoundingClientRect();
    const reports = tab('Reports').element().getBoundingClientRect();
    expect(reports.right).toBeLessThanOrEqual(activity.left + 1);
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(tab('Reports'), { timeout: 2000 }).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(tab('Activity')).toHaveFocus();
  });
});
