import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IconProvider } from '../icons';
import { TabList } from './TabList';

function wrap(ui: ReactNode) {
  return render(
    <IconProvider icons={{}}>
      <>{ui}</>
    </IconProvider>,
  );
}

function ControlledTabList({
  onValueChange,
  orientation,
}: {
  onValueChange?: (value: string) => void;
  orientation?: 'horizontal' | 'vertical';
}) {
  const [value, setValue] = useState('overview');
  return (
    <TabList
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
      orientation={orientation}
      label="Sections"
    >
      <TabList.Tab value="overview" label="Overview" />
      <TabList.Tab value="activity" label="Activity" />
      <TabList.Tab value="reports" label="Reports" />
    </TabList>
  );
}

describe('TabList', () => {
  it('renders a nav landmark labeled from `label`', () => {
    wrap(<ControlledTabList />);
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeTruthy();
  });

  it('selects a tab on click, updating data-selected', async () => {
    wrap(<ControlledTabList />);
    const overview = screen.getByRole('button', { name: 'Overview' });
    const activity = screen.getByRole('button', { name: 'Activity' });
    expect(overview.hasAttribute('data-selected')).toBe(true);
    expect(activity.hasAttribute('data-selected')).toBe(false);

    await userEvent.click(activity);

    expect(activity.hasAttribute('data-selected')).toBe(true);
    expect(overview.hasAttribute('data-selected')).toBe(false);
  });

  it('renders href tabs as links with aria-current="page" when selected', () => {
    wrap(
      <TabList value="overview" label="Sections">
        <TabList.Tab value="overview" label="Overview" href="/overview" />
        <TabList.Tab value="activity" label="Activity" href="/activity" />
      </TabList>,
    );
    const overview = screen.getByRole('link', { name: 'Overview' });
    const activity = screen.getByRole('link', { name: 'Activity' });
    expect(overview.getAttribute('aria-current')).toBe('page');
    expect(activity.hasAttribute('aria-current')).toBe(false);
  });

  it('fires onValueChange when a TabList.Menu option is selected', async () => {
    const onValueChange = vi.fn();
    wrap(
      <TabList value="overview" onValueChange={onValueChange} label="Sections">
        <TabList.Tab value="overview" label="Overview" />
        <TabList.Menu
          label="More"
          options={[
            { value: 'settings', label: 'Settings' },
            { value: 'audit', label: 'Audit log' },
          ]}
        />
      </TabList>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Audit log' }));

    expect(onValueChange).toHaveBeenCalledWith('audit');
  });
});
