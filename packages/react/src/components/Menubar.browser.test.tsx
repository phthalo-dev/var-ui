import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { raf, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { Menu } from './Menu';
import { Menubar } from './Menubar';

const pin = (direction?: 'rtl' | 'ltr') =>
  ({ position: 'fixed', top: 40, [direction === 'rtl' ? 'right' : 'left']: 40 }) as const;

type BarProps = {
  onAction?: (id: string) => void;
  onOpenChange?: (menu: string, open: boolean, reason: string) => void;
  direction?: 'rtl' | 'ltr';
};

function Bar({ onAction = () => {}, onOpenChange = () => {}, direction }: BarProps) {
  const change = (menu: string) => (open: boolean, details: { reason: string }) =>
    onOpenChange(menu, open, details.reason);
  return (
    <div style={pin(direction)}>
      <button type="button">before</button>
      <Menubar aria-label="Application">
        <Menubar.Menu label="File" onOpenChange={change('file')}>
          <Menu.Item id="new" onAction={() => onAction('new')}>
            New
          </Menu.Item>
          <Menu.Item id="open" onAction={() => onAction('open')}>
            Open
          </Menu.Item>
          <Menu.Item id="save" disabled>
            Save
          </Menu.Item>
          <Menu.Separator />
          <Menu.Section title="Recent">
            <Menu.Item id="recent" onAction={() => onAction('recent')}>
              Recent file
            </Menu.Item>
          </Menu.Section>
        </Menubar.Menu>
        <Menubar.Menu label="Edit" onOpenChange={change('edit')}>
          <Menu.Item id="undo" onAction={() => onAction('undo')}>
            Undo
          </Menu.Item>
          <Menu.Item id="redo" onAction={() => onAction('redo')}>
            Redo
          </Menu.Item>
        </Menubar.Menu>
        <Menubar.Menu label="View" onOpenChange={change('view')}>
          <Menu.Item id="zoom" onAction={() => onAction('zoom')}>
            Zoom
          </Menu.Item>
        </Menubar.Menu>
        <Menubar.Menu label="Window" disabled>
          <Menu.Item id="min">Minimize</Menu.Item>
        </Menubar.Menu>
        <Menubar.Menu label="Help" onOpenChange={change('help')}>
          <Menu.Item id="about" onAction={() => onAction('about')}>
            About
          </Menu.Item>
        </Menubar.Menu>
      </Menubar>
      <button type="button">after</button>
    </div>
  );
}

const top = (name: string) =>
  page.getByRole('menubar').getByRole('menuitem', { name, exact: true });
const menu = () => page.getByRole('menu');
const item = (name: string) => menu().getByRole('menuitem', { name, exact: true });
const outside = (name: string) => page.getByRole('button', { name, exact: true });
/** Exactly one menu is open (or none): every other one finished its exit and unmounted. */
const openMenus = (count: number) =>
  vi.waitFor(() => expect(page.getByRole('menu').elements()).toHaveLength(count));

describe('Menubar (real browser)', () => {
  test('roles, aria wiring and a single Tab stop', async () => {
    renderUI(<Bar />);
    await expect.element(page.getByRole('menubar', { name: 'Application' })).toBeVisible();
    for (const name of ['File', 'Edit', 'View', 'Help']) {
      await expect.element(top(name)).toHaveAttribute('aria-haspopup', 'menu');
      await expect.element(top(name)).toHaveAttribute('aria-expanded', 'false');
    }
    await expect.element(top('File')).toHaveAttribute('tabindex', '0');
    await expect.element(top('Edit')).toHaveAttribute('tabindex', '-1');
    await userEvent.tab();
    await expect.element(outside('before')).toHaveFocus();
    await userEvent.tab();
    await expect.element(top('File')).toHaveFocus();
    await userEvent.tab();
    await expect.element(outside('after')).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(top('File')).toHaveFocus();
  });

  test('Left/Right move between items, wrap and skip the disabled one; Home/End', async () => {
    renderUI(<Bar />);
    top('File').element().focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(top('Edit')).toHaveFocus();
    await expect.element(top('Edit')).toHaveAttribute('tabindex', '0');
    await expect.element(top('File')).toHaveAttribute('tabindex', '-1');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect.element(top('Help')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(top('File')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(top('Help')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(top('View')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(top('File')).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect.element(top('Help')).toHaveFocus();
    await openMenus(0);
  });

  test.each([['{ArrowDown}'], ['{Enter}'], [' ']])(
    '%s opens the menu and focuses the first item',
    async (key) => {
      renderUI(<Bar />);
      top('Edit').element().focus();
      await userEvent.keyboard(key);
      await openMenus(1);
      await expect.element(top('Edit')).toHaveAttribute('aria-expanded', 'true');
      await expect.element(top('Edit')).toHaveAttribute('data-open');
      await expect.element(item('Undo')).toHaveFocus();
    },
  );

  test('ArrowUp opens the menu and focuses the last item', async () => {
    renderUI(<Bar />);
    top('File').element().focus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(item('Recent file')).toHaveFocus();
  });

  test('the open menu is named by its trigger and sits below it', async () => {
    renderUI(<Bar />);
    await userEvent.click(top('File'));
    await expect.element(page.getByRole('menu', { name: 'File' })).toBeVisible();
    const popup = menu().element().closest<HTMLElement>('[popover]')!;
    await settled(popup);
    const t = top('File').element().getBoundingClientRect();
    const p = popup.getBoundingClientRect();
    expect(p.top).toBeGreaterThanOrEqual(t.bottom - 1);
    expect(Math.round(p.left)).toBe(Math.round(t.left));
  });

  test('Left/Right in an open menu switch to the adjacent menu, first item focused', async () => {
    const onOpenChange = vi.fn();
    renderUI(<Bar onOpenChange={onOpenChange} />);
    top('File').element().focus();
    await userEvent.keyboard('{ArrowDown}');
    await raf();
    await userEvent.keyboard('{ArrowDown}'); // Open
    await userEvent.keyboard('{ArrowRight}');
    await openMenus(1);
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'false');
    await expect.element(top('Edit')).toHaveAttribute('aria-expanded', 'true');
    await expect.element(item('Undo')).toHaveFocus();
    expect(onOpenChange).toHaveBeenCalledWith('file', false, 'imperative');
    expect(onOpenChange).toHaveBeenLastCalledWith('edit', true, 'imperative');
    // Skips the disabled Window menu and wraps at the ends.
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(item('Zoom')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(item('About')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(item('New')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(item('About')).toHaveFocus();
    await openMenus(1);
  });

  test('Escape closes the menu and focus returns to its top-level item', async () => {
    const onOpenChange = vi.fn();
    renderUI(<Bar onOpenChange={onOpenChange} />);
    top('View').element().focus();
    await userEvent.keyboard('{Enter}');
    await raf();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() =>
      expect(onOpenChange).toHaveBeenLastCalledWith('view', false, 'escape-key'),
    );
    await expect.element(top('View')).toHaveAttribute('aria-expanded', 'false');
    await expect.element(top('View')).toHaveFocus();
    await expect.element(top('View')).toHaveAttribute('tabindex', '0');
  });

  test('Escape after switching returns focus to the new top-level item', async () => {
    renderUI(<Bar />);
    top('File').element().focus();
    await userEvent.keyboard('{Enter}');
    await raf();
    await userEvent.keyboard('{ArrowRight}');
    await raf();
    await userEvent.keyboard('{Escape}');
    await openMenus(0);
    await expect.element(top('Edit')).toHaveFocus();
    await expect.element(top('Edit')).toHaveAttribute('tabindex', '0');
  });

  test('hovering another top-level item while a menu is open switches to it', async () => {
    const onOpenChange = vi.fn();
    renderUI(<Bar onOpenChange={onOpenChange} />);
    await userEvent.hover(top('File'));
    await openMenus(0); // hover alone does not open
    await userEvent.click(top('File'));
    await openMenus(1);
    await userEvent.hover(top('Edit'));
    await openMenus(1);
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'false');
    await expect.element(top('Edit')).toHaveAttribute('aria-expanded', 'true');
    expect(
      document.activeElement === top('Edit').element() ||
        menu().element().contains(document.activeElement),
    ).toBe(true);
    expect(onOpenChange).toHaveBeenLastCalledWith('edit', true, 'hover');
    expect(onOpenChange).toHaveBeenCalledWith('file', false, 'hover');
  });

  test('only one menu is open at a time, whichever way the menus change', async () => {
    renderUI(<Bar />);
    top('File').element().focus();
    await userEvent.keyboard('{Enter}');
    await raf();
    for (const name of ['Edit', 'View', 'Help']) {
      await userEvent.keyboard('{ArrowRight}');
      await openMenus(1);
      await expect.element(top(name)).toHaveAttribute('aria-expanded', 'true');
    }
    expect(
      page
        .getByRole('menubar')
        .getByRole('menuitem')
        .elements()
        .filter((el) => el.getAttribute('aria-expanded') === 'true'),
    ).toHaveLength(1);
  });

  test('clicking the open trigger closes it; outside press closes with its reason', async () => {
    const onOpenChange = vi.fn();
    renderUI(<Bar onOpenChange={onOpenChange} />);
    await userEvent.click(top('File'));
    await raf();
    await userEvent.click(top('File'));
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'false');
    // Let the exit finish: reopening a native popover mid-exit is flaky in plain `Menu` too.
    await openMenus(0);
    await userEvent.click(top('File'));
    await raf();
    await userEvent.click(outside('after'));
    await vi.waitFor(() =>
      expect(onOpenChange).toHaveBeenLastCalledWith('file', false, 'outside-press'),
    );
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'false');
  });

  test('activating an item runs onAction, closes the menu and returns focus', async () => {
    const onAction = vi.fn();
    renderUI(<Bar onAction={onAction} />);
    top('File').element().focus();
    await userEvent.keyboard('{Enter}');
    await raf();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await vi.waitFor(() => expect(onAction).toHaveBeenCalledWith('open'));
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'false');
    await expect.element(top('File')).toHaveFocus();
  });

  test('disabled menu items are skipped inside the menu', async () => {
    renderUI(<Bar />);
    top('File').element().focus();
    await userEvent.keyboard('{Enter}{ArrowDown}{ArrowDown}');
    await expect.element(item('Recent file')).toHaveFocus();
  });

  test('with a menu open, a click-opened menu moves with Left/Right from the trigger', async () => {
    renderUI(<Bar />);
    await userEvent.click(top('File'));
    await raf();
    top('File').element().focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(top('Edit')).toHaveAttribute('aria-expanded', 'true');
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'false');
    await openMenus(1);
  });

  test('RTL mirrors the arrow keys and the placement', async () => {
    renderUI(<Bar direction="rtl" />, { direction: 'rtl' });
    // First item sits at the inline start, the right edge.
    expect(top('File').element().getBoundingClientRect().left).toBeGreaterThan(
      top('Help').element().getBoundingClientRect().left,
    );
    top('File').element().focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(top('Edit')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(top('File')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(item('New')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(top('Edit')).toHaveAttribute('aria-expanded', 'true');
    await expect.element(item('Undo')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'true');
  });

  test('a veto from onOpenChange keeps the menu closed', async () => {
    const veto = vi.fn((_open: boolean, d: { cancel: () => void }) => d.cancel());
    renderUI(
      <div style={pin()}>
        <Menubar aria-label="Veto">
          <Menubar.Menu label="File" onOpenChange={veto}>
            <Menu.Item id="a">A</Menu.Item>
          </Menubar.Menu>
        </Menubar>
      </div>,
    );
    await userEvent.click(top('File'));
    await vi.waitFor(() => expect(veto).toHaveBeenCalledWith(true, expect.anything()));
    await raf();
    await openMenus(0);
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'false');
  });

  test('open and focused triggers are visibly distinct', async () => {
    renderUI(<Bar />);
    const rest = getComputedStyle(top('Edit').element()).backgroundColor;
    await userEvent.click(top('File'));
    await expect.element(top('File')).toHaveAttribute('aria-expanded', 'true');
    expect(getComputedStyle(top('File').element()).backgroundColor).not.toBe(rest);
  });
});
