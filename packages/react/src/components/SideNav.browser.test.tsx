import { useState } from 'react';
import { userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { raf } from '../test/browser';
import { SideNav } from './SideNav';
import { renderUI } from '../test/render';
const details = (title: string) =>
  [...document.querySelectorAll('details')].find((d) =>
    d.querySelector('summary')?.textContent?.includes(title),
  )!;
const summary = (title: string) => details(title).querySelector('summary')!;
const toggled = async () => {
  await raf();
  await raf();
};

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
    await userEvent.click(summary('Guides'));
    await toggled();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(details('Guides').open).toBe(false);

    rerender(<Controlled accept={false} />);
    await userEvent.click(summary('Guides'));
    await toggled();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    // The parent ignored the change, so the section stays closed.
    expect(details('Guides').open).toBe(false);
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
    await userEvent.click(summary('Guides'));
    await userEvent.click(summary('API'));
    await toggled();
    expect(JSON.parse(localStorage.getItem('test-nav')!)).toEqual({ Guides: false, API: false });
    first.unmount();

    renderUI(nav(), { strict: false });
    await toggled();
    expect(details('Guides').open).toBe(false);
    // Holds `aria-current="page"`: opened whatever was stored.
    expect(details('API').open).toBe(true);
  });
});
