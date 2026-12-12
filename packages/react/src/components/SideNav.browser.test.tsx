import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { SideNav } from './SideNav';

/** A section's items are visible only while it is open. */
const item = (name: string) => page.getByRole('link', { name, includeHidden: true });

describe('SideNav.Section open state (#200)', () => {
  test('controlled: onOpenChange reports the toggle, and the prop decides', async () => {
    const onOpenChange = vi.fn();
    function Controlled({ accept }: { accept: boolean }) {
      const [open, setOpen] = useState(true);
      return (
        <SideNav>
          <SideNav.Section
            title="Guides"
            collapsible
            open={open}
            onOpenChange={(next) => {
              onOpenChange(next);
              if (accept) setOpen(next);
            }}
          >
            <SideNav.Item label="Intro" href="#intro" />
          </SideNav.Section>
        </SideNav>
      );
    }
    const { rerender } = renderUI(<Controlled accept />, { strict: false });
    await expect.element(item('Intro')).toBeVisible();
    await userEvent.click(page.getByText('Guides'));
    await expect.element(item('Intro')).not.toBeVisible();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    rerender(<Controlled accept={false} />);
    await userEvent.click(page.getByText('Guides'));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenLastCalledWith(true));
    // The parent ignored the change, so the section stays closed.
    await expect.element(item('Intro')).not.toBeVisible();
  });

  test('persistKey remembers sections across mounts; the current page section stays open', async () => {
    const nav = () => (
      <SideNav persistKey="test-nav">
        <SideNav.Section title="Guides" collapsible>
          <SideNav.Item label="Intro" href="#intro" />
        </SideNav.Section>
        <SideNav.Section title="API" collapsible>
          <SideNav.Item label="Button" href="#button" selected />
        </SideNav.Section>
      </SideNav>
    );
    const first = renderUI(nav(), { strict: false });
    await userEvent.click(page.getByText('Guides'));
    await userEvent.click(page.getByText('API'));
    await expect.element(item('Intro')).not.toBeVisible();
    await expect.element(item('Button')).not.toBeVisible();
    first.unmount();

    renderUI(nav(), { strict: false });
    await expect.element(item('Button')).toBeVisible();
    // Guides stays closed as stored; API holds `aria-current="page"`, so it opens whatever was
    // stored.
    await expect.element(item('Intro')).not.toBeVisible();
  });
});
