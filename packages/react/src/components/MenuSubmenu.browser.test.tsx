import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { raf, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { Dialog } from './Dialog';
import { Menu } from './Menu';
import { Menubar } from './Menubar';

// The test viewport is narrow: pin the trigger near the inline start, so a menu and its submenu
// fit side by side.
const pin = (direction?: 'rtl' | 'ltr') =>
  ({ position: 'fixed', top: 40, [direction === 'rtl' ? 'right' : 'left']: 8 }) as const;

const trigger = () => page.getByRole('button', { name: 'File' });
const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
const menu = (name: string) => page.getByRole('menu', { name, exact: true });
const allMenus = () => page.getByRole('menu').elements();
/** The submenu's painted box: the native popover that holds its menu. */
const box = (name: string) => menu(name).element().closest<HTMLElement>('[popover]')!;

type Props = {
  onAction?: (id: string) => void;
  direction?: 'rtl' | 'ltr';
};

function Fixture({ onAction = () => {}, direction }: Props) {
  return (
    <div style={pin(direction)}>
      <Menu.Root>
        <Menu.Trigger>
          <button type="button">File</button>
        </Menu.Trigger>
        <Menu.Popup aria-label="File">
          <Menu.Item id="new" onAction={() => onAction('new')}>
            New
          </Menu.Item>
          <Menu.Submenu label="Export" icon="copy">
            <Menu.Item id="pdf" onAction={() => onAction('pdf')}>
              PDF
            </Menu.Item>
            <Menu.Item id="svg" disabled>
              SVG
            </Menu.Item>
            <Menu.Submenu label="Image">
              <Menu.Item id="png" onAction={() => onAction('png')}>
                PNG
              </Menu.Item>
              <Menu.Item id="jpg" onAction={() => onAction('jpg')}>
                JPG
              </Menu.Item>
            </Menu.Submenu>
          </Menu.Submenu>
          <Menu.Submenu label="Locked" disabled>
            <Menu.Item id="never">Never</Menu.Item>
          </Menu.Submenu>
          <Menu.Item id="quit" onAction={() => onAction('quit')}>
            Quit
          </Menu.Item>
        </Menu.Popup>
      </Menu.Root>
    </div>
  );
}

async function openMenuWithKeyboard() {
  trigger().element().focus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(item('New')).toHaveFocus();
}

/** Every open menu has unmounted except `count`: the closing ones finished their exit. */
const openMenuCount = (count: number) => vi.waitFor(() => expect(allMenus()).toHaveLength(count));

describe('Menu.Submenu', () => {
  test('the trigger item announces the submenu and the child menu is named by it', async () => {
    renderUI(<Fixture />);
    await openMenuWithKeyboard();
    await expect.element(item('Export')).toHaveAttribute('aria-haspopup');
    await expect.element(item('Export')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await expect.element(item('Export')).toHaveAttribute('aria-expanded', 'true');
    await expect.element(item('Export')).toHaveAttribute('data-open');
    await expect.element(menu('Export')).toBeVisible();
  });

  test('ArrowRight opens, first item focused, arrows move, ArrowLeft closes and returns focus', async () => {
    renderUI(<Fixture />);
    await openMenuWithKeyboard();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('Export')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(menu('Export')).toBeVisible();
    await expect.element(item('PDF')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    // SVG is disabled: skipped.
    await expect.element(item('Image')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(item('PDF')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(menu('Export')).not.toBeInTheDocument();
    await expect.element(menu('File')).toBeVisible();
    await expect.element(item('Export')).toHaveFocus();
  });

  test('Enter and Space on the trigger item open it', async () => {
    renderUI(<Fixture />);
    await openMenuWithKeyboard();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect.element(menu('Export')).toBeVisible();
    await expect.element(item('PDF')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(menu('Export')).not.toBeInTheDocument();
    await userEvent.keyboard(' ');
    await expect.element(menu('Export')).toBeVisible();
  });

  test('Escape closes only the submenu and focuses the parent item', async () => {
    renderUI(<Fixture />);
    await openMenuWithKeyboard();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await expect.element(menu('Export')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu('Export')).not.toBeInTheDocument();
    await expect.element(menu('File')).toBeVisible();
    await expect.element(item('Export')).toHaveFocus();
  });

  test('hover opens after a short delay, and moving to a sibling item closes it', async () => {
    renderUI(<Fixture />);
    await userEvent.click(trigger());
    await expect.element(menu('File')).toBeVisible();
    await userEvent.hover(item('Export'));
    await expect.element(menu('Export')).toBeVisible();
    // The parent stays open while the pointer is over the submenu.
    await userEvent.hover(item('PDF'));
    await raf();
    await expect.element(menu('Export')).toBeVisible();
    await userEvent.hover(item('New'));
    await expect.element(menu('Export')).not.toBeInTheDocument();
    await expect.element(menu('File')).toBeVisible();
  });

  test('a disabled submenu does not open', async () => {
    renderUI(<Fixture />);
    await openMenuWithKeyboard();
    await expect.element(item('Locked')).toHaveAttribute('aria-disabled', 'true');
    await userEvent.hover(item('Locked'));
    await raf();
    await expect.element(item('Locked')).toHaveAttribute('aria-expanded', 'false');
    await openMenuCount(1);
  });

  test('the submenu sits beside the item with its first item level with it', async () => {
    renderUI(<Fixture />);
    await openMenuWithKeyboard();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await expect.element(menu('Export')).toBeVisible();
    await settled(box('File'));
    await settled(box('Export'));
    const owner = item('Export').element().getBoundingClientRect();
    expect(Math.abs(box('Export').getBoundingClientRect().left - owner.right)).toBeLessThan(2);
    const first = item('PDF').element().getBoundingClientRect();
    expect(Math.abs(first.top - owner.top)).toBeLessThan(2);
  });

  test('two levels: the nested item acts once and the whole chain closes', async () => {
    const onAction = vi.fn();
    renderUI(<Fixture onAction={onAction} />);
    await openMenuWithKeyboard();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}{ArrowDown}{ArrowRight}');
    await expect.element(menu('Image')).toBeVisible();
    await expect.element(item('PNG')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledExactlyOnceWith('png');
    await openMenuCount(0);
    await expect.element(trigger()).toHaveFocus();
  });

  test('clicking a submenu item acts once and closes every menu', async () => {
    const onAction = vi.fn();
    renderUI(<Fixture onAction={onAction} />);
    await userEvent.click(trigger());
    await expect.element(menu('File')).toBeVisible();
    await userEvent.hover(item('Export'));
    await expect.element(menu('Export')).toBeVisible();
    await userEvent.click(item('PDF'));
    expect(onAction).toHaveBeenCalledExactlyOnceWith('pdf');
    await openMenuCount(0);
  });

  test('Escape at level two then level one closes step by step', async () => {
    renderUI(<Fixture />);
    await openMenuWithKeyboard();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}{ArrowDown}{ArrowRight}');
    await expect.element(menu('Image')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu('Image')).not.toBeInTheDocument();
    await expect.element(menu('Export')).toBeVisible();
    await expect.element(item('Image')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu('Export')).not.toBeInTheDocument();
    await expect.element(menu('File')).toBeVisible();
  });

  test('RTL: the submenu opens to the inline end (left) with ArrowLeft, ArrowRight closes it', async () => {
    renderUI(<Fixture direction="rtl" />, { direction: 'rtl' });
    await openMenuWithKeyboard();
    await userEvent.keyboard('{ArrowDown}{ArrowLeft}');
    await expect.element(menu('Export')).toBeVisible();
    await settled(box('File'));
    await settled(box('Export'));
    expect(
      Math.abs(
        box('Export').getBoundingClientRect().right -
          item('Export').element().getBoundingClientRect().left,
      ),
    ).toBeLessThan(2);
    await expect.element(item('PDF')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(menu('Export')).not.toBeInTheDocument();
    await expect.element(item('Export')).toHaveFocus();
  });

  test('works inside a modal Dialog with trusted clicks', async () => {
    const onAction = vi.fn();
    renderUI(
      <div style={pin()}>
        <Dialog.Root defaultOpen>
          <Dialog.Popup>
            <Dialog.Title>Pick</Dialog.Title>
            <Menu.Root>
              <Menu.Trigger>
                <button type="button">File</button>
              </Menu.Trigger>
              <Menu.Popup aria-label="File">
                <Menu.Submenu label="Export">
                  <Menu.Item id="pdf" onAction={onAction}>
                    PDF
                  </Menu.Item>
                </Menu.Submenu>
              </Menu.Popup>
            </Menu.Root>
          </Dialog.Popup>
        </Dialog.Root>
      </div>,
    );
    await expect.element(page.getByRole('dialog', { name: 'Pick' })).toBeVisible();
    await userEvent.click(trigger());
    await userEvent.hover(item('Export'));
    await expect.element(menu('Export')).toBeVisible();
    await userEvent.click(item('PDF'));
    expect(onAction).toHaveBeenCalledTimes(1);
    await expect.element(page.getByRole('dialog', { name: 'Pick' })).toBeVisible();
  });

  test('presets: an item with `items` renders a submenu', async () => {
    const onAction = vi.fn();
    renderUI(
      <div style={pin()}>
        <Menu.FromSections
          trigger={<button type="button">Actions</button>}
          sections={[
            {
              items: [
                { id: 'a', label: 'Alpha' },
                {
                  id: 'share',
                  label: 'Share',
                  items: [{ id: 'link', label: 'Copy link', onAction }],
                },
              ],
            },
          ]}
        />
      </div>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Actions' }));
    await userEvent.hover(item('Share'));
    await expect.element(menu('Share')).toBeVisible();
    await userEvent.click(item('Copy link'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('Menu.Submenu inside Menubar', () => {
  function Bar({ onAction = () => {}, direction }: Props) {
    return (
      <div style={pin(direction)}>
        <Menubar aria-label="Application">
          <Menubar.Menu label="File">
            <Menu.Item id="new">New</Menu.Item>
            <Menu.Submenu label="Export">
              <Menu.Item id="pdf" onAction={() => onAction('pdf')}>
                PDF
              </Menu.Item>
              <Menu.Item id="png" onAction={() => onAction('png')}>
                PNG
              </Menu.Item>
            </Menu.Submenu>
          </Menubar.Menu>
          <Menubar.Menu label="Edit">
            <Menu.Item id="undo">Undo</Menu.Item>
          </Menubar.Menu>
        </Menubar>
      </div>
    );
  }
  const barTrigger = (name: string) =>
    page.getByRole('menubar').getByRole('menuitem', { name, exact: true });

  async function openExport(direction?: 'rtl') {
    barTrigger('File').element().focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await userEvent.keyboard(direction ? '{ArrowLeft}' : '{ArrowRight}');
    await expect.element(menu('Export')).toBeVisible();
    await expect.element(item('PDF')).toHaveFocus();
  }

  test('Right on a submenu trigger opens it; Left inside closes the submenu first', async () => {
    renderUI(<Bar />);
    await openExport();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(menu('Export')).not.toBeInTheDocument();
    await expect.element(item('Export')).toHaveFocus();
    await expect.element(barTrigger('File')).toHaveAttribute('aria-expanded', 'true');
  });

  test('Right on a plain item inside the submenu moves to the next top-level menu', async () => {
    renderUI(<Bar />);
    await openExport();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(barTrigger('Edit')).toHaveAttribute('aria-expanded', 'true');
    await expect.element(barTrigger('File')).toHaveAttribute('aria-expanded', 'false');
    await expect.element(item('Undo')).toHaveFocus();
  });

  test('an item in the submenu acts once and closes the menu, focus on the top-level item', async () => {
    const onAction = vi.fn();
    renderUI(<Bar onAction={onAction} />);
    await openExport();
    await userEvent.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledTimes(1);
    await openMenuCount(0);
    await expect.element(barTrigger('File')).toHaveFocus();
  });

  test('RTL: Left opens the submenu, Right closes it', async () => {
    renderUI(<Bar direction="rtl" />, { direction: 'rtl' });
    await openExport('rtl');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(menu('Export')).not.toBeInTheDocument();
    await expect.element(item('Export')).toHaveFocus();
  });
});
