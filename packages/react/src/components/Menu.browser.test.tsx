import { useState } from 'react';
import { Menu as AriaMenu, SubmenuTrigger } from 'react-aria-components';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { NativePopover } from '../internal/NativePopover';
import { animating, finishAll, freezeAt, holdMotion, raf, settled } from '../test/browser';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Dialog } from './Dialog';
import { Menu } from './Menu';

const trigger = (name = 'Song') => page.getByRole('button', { name });
const menu = (name?: string) => page.getByRole('menu', name ? { name } : {});
const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
/** The popup's painted box: the native popover that holds the menu. */
const box = (name?: string) => menu(name).element().closest<HTMLElement>('[popover]')!;
const rect = (el: Element) => el.getBoundingClientRect();

async function openByClick(name = 'Song') {
  await userEvent.click(trigger(name));
  await expect.element(menu()).toBeVisible();
}

async function openByKeyboard(name = 'Song') {
  trigger(name).element().focus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(menu()).toBeVisible();
}

function Basic({
  onAction = () => {},
  onOpenChange,
  placement,
  top = 40,
  direction,
}: {
  direction?: 'rtl' | 'ltr';
  onAction?: (id: string) => void;
  onOpenChange?: React.ComponentProps<typeof Menu.Root>['onOpenChange'];
  placement?: React.ComponentProps<typeof Menu.Popup>['placement'];
  top?: number;
}) {
  return (
    <div
      style={{ position: 'fixed', top, ...(direction === 'rtl' ? { right: 40 } : { left: 40 }) }}
    >
      <Menu.Root onOpenChange={onOpenChange}>
        <Menu.Trigger>
          <button type="button">Song</button>
        </Menu.Trigger>
        <Menu.Popup aria-label="Song actions" placement={placement}>
          <Menu.Item id="lib" onAction={() => onAction('lib')}>
            Add to Library
          </Menu.Item>
          <Menu.Item id="queue" onAction={() => onAction('queue')}>
            Add to Queue
          </Menu.Item>
          <Menu.Item id="disabled" disabled onAction={() => onAction('disabled')}>
            Share
          </Menu.Item>
          <Menu.Separator />
          <Menu.Section title="Danger">
            <Menu.Item id="delete" onAction={() => onAction('delete')}>
              Delete
            </Menu.Item>
          </Menu.Section>
        </Menu.Popup>
      </Menu.Root>
    </div>
  );
}

describe('Menu on a native popover', () => {
  test('opens by click below the trigger, aligned at its start', async () => {
    renderUI(<Basic />);
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveAttribute('aria-haspopup');
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
    await openByClick();
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
    await settled(box());
    const t = rect(trigger().element());
    const p = rect(box());
    expect(p.top).toBeGreaterThanOrEqual(t.bottom - 1);
    expect(Math.round(p.left)).toBe(Math.round(t.left));
  });

  test('the trigger and the open menu have no axe violations', async () => {
    const { container } = renderUI(<Basic />);
    await userEvent.click(page.getByRole('button', { name: 'Song' }));
    await expect.element(page.getByRole('menu')).toBeVisible();
    await expectAccessible(page.elementLocator(container));
  });

  test.each([['{Enter}'], [' '], ['{ArrowDown}']])('opens by keyboard (%s)', async (key) => {
    renderUI(<Basic />);
    trigger().element().focus();
    await userEvent.keyboard(key);
    await expect.element(menu()).toBeVisible();
    await expect.element(item('Add to Library')).toHaveFocus();
  });

  test('the popup stays anchored to the trigger while focus moves through the items (#234)', async () => {
    renderUI(<Basic />);
    await openByClick();
    await settled(box());
    const before = rect(box());
    expect(before.top).toBeGreaterThanOrEqual(rect(trigger().element()).bottom - 1);
    // Moving focus through the items (each runs `usePress`) must not move the anchor.
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect.element(item('Add to Queue')).toHaveFocus();
    await raf();
    const after = rect(box());
    expect(after.top).toBe(before.top);
    expect(after.left).toBe(before.left);
  });

  test('ArrowUp on the trigger opens with the last item focused', async () => {
    renderUI(<Basic />);
    trigger().element().focus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(item('Delete')).toHaveFocus();
  });

  test('arrow keys rove focus, skipping disabled items; Home/End jump', async () => {
    renderUI(<Basic />);
    await openByKeyboard();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('Add to Queue')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('Delete')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(item('Add to Library')).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect.element(item('Delete')).toHaveFocus();
    await expect.element(menu()).toBeVisible();
  });

  test('typeahead moves focus to the matching item', async () => {
    renderUI(<Basic />);
    await openByClick();
    await userEvent.keyboard('del');
    await expect.element(item('Delete')).toHaveFocus();
  });

  test('clicking an item runs onAction and closes; focus returns to the trigger', async () => {
    const onAction = vi.fn();
    renderUI(<Basic onAction={onAction} />);
    await openByClick();
    await userEvent.click(item('Add to Queue'));
    expect(onAction).toHaveBeenCalledExactlyOnceWith('queue');
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  test('Enter on an item runs onAction and closes', async () => {
    const onAction = vi.fn();
    renderUI(<Basic onAction={onAction} />);
    await openByKeyboard();
    await userEvent.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledExactlyOnceWith('lib');
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  test('a disabled item is aria-disabled, never acts and does not close the menu', async () => {
    const onAction = vi.fn();
    renderUI(<Basic onAction={onAction} />);
    await openByClick();
    await expect.element(item('Share')).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(item('Share'), { force: true });
    await raf();
    expect(onAction).not.toHaveBeenCalled();
    await expect.element(menu()).toBeVisible();
  });

  test('sections and separators render with their roles', async () => {
    renderUI(<Basic />);
    await openByClick();
    await expect.element(page.getByRole('separator')).toBeInTheDocument();
    const danger = page.getByRole('group', { name: 'Danger' });
    await expect.element(danger.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  });

  test('an aria-label on Menu.Popup names the menu', async () => {
    renderUI(<Basic />);
    await openByClick();
    await expect.element(page.getByRole('menu', { name: 'Song actions' })).toBeVisible();
  });

  test('without a label of its own, the menu is named by its trigger', async () => {
    renderUI(
      <Menu.Root>
        <Menu.Trigger>
          <button type="button">Song</button>
        </Menu.Trigger>
        <Menu.Popup>
          <Menu.Item id="play">Play</Menu.Item>
        </Menu.Popup>
      </Menu.Root>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Song' }));
    await expect.element(page.getByRole('menu', { name: 'Song' })).toBeVisible();
  });

  test('Escape closes the menu and focus returns to the trigger', async () => {
    const onOpenChange = vi.fn();
    renderUI(<Basic onOpenChange={onOpenChange} />);
    await openByClick();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
    expect(onOpenChange.mock.calls.map((c) => [c[0], c[1].reason])).toEqual([
      [true, 'trigger-press'],
      [false, 'escape-key'],
    ]);
  });

  test('an outside click closes it, the click lands on its target, reason outside-press', async () => {
    const onOpenChange = vi.fn();
    const onClick = vi.fn();
    renderUI(
      <>
        <button type="button" onClick={onClick}>
          outside
        </button>
        <Menu.Root onOpenChange={onOpenChange}>
          <Menu.Trigger>
            <button type="button">Song</button>
          </Menu.Trigger>
          <Menu.Popup>
            <Menu.Item id="a">Alpha</Menu.Item>
          </Menu.Popup>
        </Menu.Root>
      </>,
    );
    await openByClick();
    await userEvent.click(page.getByRole('button', { name: 'outside' }));
    await expect.element(menu()).not.toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls.slice(-1)[0]?.[1].reason).toBe('outside-press');
  });

  test('clicking the trigger again closes it', async () => {
    const onOpenChange = vi.fn();
    renderUI(<Basic onOpenChange={onOpenChange} />);
    await openByClick();
    await userEvent.click(trigger());
    await expect.element(menu()).not.toBeInTheDocument();
    expect(onOpenChange.mock.calls.map((c) => c[0])).toEqual([true, false]);
  });

  test('Tab moves focus away and closes it', async () => {
    renderUI(
      <>
        <Menu.Root>
          <Menu.Trigger>
            <button type="button">Song</button>
          </Menu.Trigger>
          <Menu.Popup>
            <Menu.Item id="a">Alpha</Menu.Item>
          </Menu.Popup>
        </Menu.Root>
        <button type="button">next</button>
      </>,
    );
    await openByClick();
    await userEvent.tab();
    await expect.element(menu()).not.toBeInTheDocument();
  });

  test('details.cancel() vetoes closing', async () => {
    const onOpenChange = vi.fn((_next: boolean, details: { cancel: () => void }) =>
      details.cancel(),
    );
    renderUI(
      <Menu.Root defaultOpen onOpenChange={onOpenChange}>
        <Menu.Trigger>
          <button type="button">Song</button>
        </Menu.Trigger>
        <Menu.Popup>
          <Menu.Item id="a">Alpha</Menu.Item>
        </Menu.Popup>
      </Menu.Root>,
    );
    await expect.element(menu()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything()));
    await raf();
    await expect.element(menu()).toBeVisible();
  });

  test('controlled open follows `open`', async () => {
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            ext
          </button>
          <Menu.Root open={open} onOpenChange={setOpen}>
            <Menu.Trigger>
              <button type="button">Song</button>
            </Menu.Trigger>
            <Menu.Popup>
              <Menu.Item id="a">Alpha</Menu.Item>
            </Menu.Popup>
          </Menu.Root>
        </>
      );
    }
    renderUI(<Controlled />);
    await userEvent.click(page.getByRole('button', { name: 'ext' }));
    await expect.element(menu()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu()).not.toBeInTheDocument();
  });

  test('flips above the trigger near the bottom of the viewport', async () => {
    renderUI(<Basic top={window.innerHeight - 60} />);
    await openByClick();
    await settled(box());
    expect(rect(box()).bottom).toBeLessThanOrEqual(rect(trigger().element()).top + 1);
  });

  test.each([
    ['top', 'above'],
    ['end', 'inline-end'],
  ] as const)('placement=%s positions the popup %s the trigger', async (placement, where) => {
    renderUI(<Basic placement={placement} top={window.innerHeight / 2} />);
    await openByClick();
    await settled(box());
    const t = rect(trigger().element());
    const p = rect(box());
    await expect.element(box()).toHaveAttribute('data-placement', placement);
    if (where === 'above') expect(p.bottom).toBeLessThanOrEqual(t.top + 1);
    else expect(p.left).toBeGreaterThanOrEqual(t.right - 1);
  });

  test('offset puts that much space between the trigger and the popup', async () => {
    renderUI(
      <div style={{ position: 'fixed', left: 40, top: 40 }}>
        <Menu.Root>
          <Menu.Trigger>
            <button type="button">Song</button>
          </Menu.Trigger>
          <Menu.Popup offset={24}>
            <Menu.Item id="a">Alpha</Menu.Item>
          </Menu.Popup>
        </Menu.Root>
      </div>,
    );
    await openByClick();
    await settled(box());
    const gap = rect(box()).top - rect(trigger().element()).bottom;
    expect(gap).toBeGreaterThanOrEqual(23);
    expect(gap).toBeLessThanOrEqual(25);
  });

  test('in an RTL document, `bottom start` aligns the popup to the trigger right edge', async () => {
    renderUI(<Basic direction="rtl" />, { direction: 'rtl' });
    await openByClick();
    await settled(box());
    expect(Math.round(rect(box()).right)).toBe(Math.round(rect(trigger().element()).right));
  });

  test('enter and exit animate; the menu stays mounted, fading, until the exit ends', async () => {
    holdMotion();
    renderUI(<Basic />);
    await openByClick();
    const popup = box();
    await animating(popup);
    await finishAll(popup);
    expect(Number(getComputedStyle(popup).opacity)).toBe(1);
    await userEvent.keyboard('{Escape}');
    await animating(popup);
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(freezeAt(popup, 0.5)).toBeGreaterThan(0);
    await expect.element(menu()).toBeInTheDocument();
    expect(Number(getComputedStyle(popup).opacity)).toBeLessThan(1);
    await finishAll(popup);
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(popup).not.toBeVisible();
  });

  // 6 independent batches of 5 (30 in total): each gets its own time budget, so a loaded CPU cannot
  // starve the last iterations of one long test (Playwright derives click timeouts from the
  // remaining test time).
  test.each([1, 2, 3, 4, 5, 6])(
    'pressing the open trigger and pressing it again at once always reopens (batch %i of 6)',
    async () => {
      // react-aria ends a press from the React `click`; the shell swallows that click to close the
      // menu, so without a pointercancel the trigger ignored the next pointerdown for ~80ms.
      holdMotion();
      renderUI(<Basic />);
      for (let i = 0; i < 5; i++) {
        await userEvent.click(trigger()); // open
        await expect.element(menu(), { message: `open ${i}` }).toBeVisible();
        const popup = box();
        await animating(popup);
        await finishAll(popup);
        await userEvent.click(trigger()); // close: the exit now runs
        await animating(popup);
        await expect
          .element(trigger(), { message: `closed ${i}` })
          .toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(trigger()); // reopen straight away, mid-exit
        await expect
          .element(trigger(), { message: `reopened ${i}` })
          .toHaveAttribute('aria-expanded', 'true');
        await finishAll(popup);
        await expect.element(menu()).toBeVisible();
        await userEvent.keyboard('{Escape}');
        await animating(popup);
        await finishAll(popup);
        await expect.element(menu()).not.toBeInTheDocument();
      }
    },
    30000,
  );

  test('passes native props and ref through to the popover element', async () => {
    const ref = { current: null as HTMLDivElement | null };
    renderUI(
      <Menu.Root>
        <Menu.Trigger>
          <button type="button">Song</button>
        </Menu.Trigger>
        <Menu.Popup title="Song menu" className="mine" ref={ref}>
          <Menu.Item id="a">Alpha</Menu.Item>
        </Menu.Popup>
      </Menu.Root>,
    );
    // The popover mounts on first open (#237).
    expect(ref.current).toBeNull();
    await openByClick();
    expect(ref.current).toBe(box());
    await expect.element(box()).toHaveAttribute('title', 'Song menu');
    await expect.element(box()).toHaveClass('mine');
  });
});

describe('Menu after a declined close (#451, #452)', () => {
  /** A menu whose consumer vetoes every close; it starts open. */
  type Log = (open: boolean, reason: string) => void;
  function Vetoing({ onOpenChange }: { onOpenChange: Log }) {
    return (
      <>
        <button type="button">outside</button>
        <Menu.Root
          defaultOpen
          onOpenChange={(next, details) => {
            onOpenChange(next, details.reason);
            if (!next) details.cancel();
          }}
        >
          <Menu.Trigger>
            <button type="button">Song</button>
          </Menu.Trigger>
          <Menu.Popup aria-label="Song actions">
            <Menu.Item id="share">Share</Menu.Item>
          </Menu.Popup>
        </Menu.Root>
      </>
    );
  }

  test('one outside click asks to close once, not again as focus', async () => {
    const onOpenChange = vi.fn<Log>();
    renderUI(<Vetoing onOpenChange={onOpenChange} />);
    await expect.element(menu()).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'outside' }));
    await raf();
    expect(onOpenChange.mock.calls).toEqual([[false, 'outside-press']]);
    await expect.element(menu()).toBeVisible();
  });

  test('Escape and choosing an item still ask to close, with their own reasons', async () => {
    const onOpenChange = vi.fn<Log>();
    renderUI(<Vetoing onOpenChange={onOpenChange} />);
    await expect.element(menu()).toBeVisible();
    // Declined: the menu stays open with focus on the trigger.
    await userEvent.click(trigger());
    await expect.element(menu()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(item('Share'));
    await raf();
    expect(onOpenChange.mock.calls).toEqual([
      [false, 'trigger-press'],
      [false, 'escape-key'],
      [false, 'imperative'],
    ]);
    await expect.element(menu()).toBeVisible();
  });
});

describe('Menu presets on a native popover', () => {
  test('a list of preset menus mounts no popover until one opens (#237)', async () => {
    const sections = [{ items: [{ id: 'play', label: 'Play' }] }];
    const { container } = renderUI(
      <>
        {Array.from({ length: 20 }, (_, i) => (
          <Menu.FromSections
            key={i}
            sections={sections}
            trigger={<button type="button">Row {i}</button>}
          />
        ))}
        <Menu.Overflow sections={sections} />
        <Menu.ContextMenu sections={sections}>
          <div>Surface</div>
        </Menu.ContextMenu>
      </>,
    );
    // A mount-cost contract: an unopened popover has no accessible identity, so count elements.
    expect(container.querySelectorAll('[popover]')).toHaveLength(0);
    const row = page.getByRole('button', { name: 'Row 3', exact: true });
    await userEvent.click(row);
    await expect.element(menu()).toBeVisible();
    expect(container.querySelectorAll('[popover]')).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect.element(menu()).not.toBeInTheDocument();
    // The trigger never unmounted, so focus is back on it.
    await expect.element(row).toHaveFocus();
  });

  test('FromSections opens, runs onAction (with danger/shortcut content) and closes', async () => {
    const onAction = vi.fn();
    renderUI(
      <Menu.FromSections
        trigger={<button type="button">Actions</button>}
        sections={[
          { items: [{ id: 'edit', label: 'Edit', shortcut: 'E', onAction }] },
          { label: 'More', items: [{ id: 'rm', label: 'Remove', danger: true }] },
        ]}
      />,
    );
    await openByClick('Actions');
    // The shortcut is shown, and is part of the item's accessible name.
    const edit = page.getByRole('menuitem', { name: 'Edit E', exact: true });
    await expect.element(edit).toBeVisible();
    await userEvent.click(edit);
    expect(onAction).toHaveBeenCalledTimes(1);
    await expect.element(menu()).not.toBeInTheDocument();
  });

  test('Overflow opens from its icon button', async () => {
    renderUI(<Menu.Overflow sections={[{ items: [{ id: 'a', label: 'Alpha' }] }]} />);
    await userEvent.click(page.getByRole('button', { name: 'More options' }));
    await expect.element(item('Alpha')).toBeVisible();
  });
});

describe('Menu row sections (layout: row)', () => {
  const radio = (name: string) => page.getByRole('menuitemradio', { name, exact: true });
  function Appearance({ onAction = () => {} }: { onAction?: (id: string) => void }) {
    const on = (id: string) => () => onAction(id);
    return (
      <Menu.FromSections
        trigger={<button type="button">Appearance</button>}
        sections={[
          {
            label: 'Mode',
            layout: 'row',
            defaultValue: 'system',
            items: ['light', 'dark', 'system'].map((id) => ({
              id,
              label: id[0]!.toUpperCase() + id.slice(1),
              onAction: on(id),
            })),
          },
          {
            label: 'Theme',
            defaultValue: 'teal',
            items: [
              { id: 'teal', label: 'Teal', onAction: on('teal') },
              { id: 'rose', label: 'Rose', onAction: on('rose') },
            ],
          },
        ]}
      />
    );
  }

  test('ArrowLeft/Right wrap within the row; ArrowUp/Down move between the row and the list', async () => {
    renderUI(<Appearance />);
    await openByKeyboard('Appearance');
    radio('System').element().focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(radio('Light')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(radio('System')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(radio('Dark')).toHaveFocus();
    // Down leaves the row for the Theme list, Up comes back on the checked mode.
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(radio('Teal')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(radio('Rose')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await expect.element(radio('System')).toHaveFocus();
    // Left/Right inside the list stay put.
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await expect.element(radio('Teal')).toHaveFocus();
  });

  test('picking a row item keeps the menu open; a list item closes it', async () => {
    const onAction = vi.fn();
    renderUI(<Appearance onAction={onAction} />);
    await openByClick('Appearance');
    await userEvent.click(radio('Dark'));
    await expect.element(radio('Dark')).toHaveAttribute('aria-checked', 'true');
    await expect.element(radio('System')).toHaveAttribute('aria-checked', 'false');
    await expect.element(menu()).toBeVisible();
    await userEvent.click(radio('Rose'));
    await expect.element(menu()).not.toBeInTheDocument();
    expect(onAction.mock.calls.map(([id]) => id)).toEqual(['dark', 'rose']);
  });
});

describe('Menu.ContextMenu anchoring', () => {
  function Ctx({
    onOpenChange,
  }: {
    onOpenChange?: React.ComponentProps<typeof Menu.Root>['onOpenChange'];
  }) {
    return (
      <Menu.ContextMenu
        onOpenChange={onOpenChange}
        sections={[
          {
            items: [
              { id: 'copy', label: 'Copy' },
              { id: 'paste', label: 'Paste' },
            ],
          },
        ]}
      >
        <div
          tabIndex={0}
          style={{
            position: 'fixed',
            left: 100,
            top: 100,
            width: 300,
            height: 200,
            background: '#ddd',
          }}
        >
          Right-click me
        </div>
      </Menu.ContextMenu>
    );
  }
  const surface = () => page.getByText('Right-click me');
  const rightClick = (x: number, y: number) =>
    userEvent.click(surface(), { button: 'right', position: { x, y } });

  test('opens at the pointer, and only on contextmenu', async () => {
    renderUI(<Ctx />);
    await userEvent.click(surface());
    await raf();
    await expect.element(menu()).not.toBeInTheDocument();
    await rightClick(50, 60);
    await expect.element(menu()).toBeVisible();
    await settled(box());
    const p = rect(box());
    const s = rect(surface().element());
    // The pointer is 50,60 into the surface. `bottom start` opens down from the point.
    expect(Math.round(p.left)).toBe(Math.round(s.left + 50));
    expect(p.top).toBeGreaterThanOrEqual(s.top + 60 - 1);
    expect(p.top).toBeLessThan(s.top + 60 + 20);
    // The menu itself holds focus (opened without a focus strategy); arrows reach the items.
    expect(menu().element().contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('Copy')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu()).not.toBeInTheDocument();
  });

  test('the popup paints and hit-tests at its own rect (#235)', async () => {
    renderUI(<Ctx />);
    await rightClick(50, 60);
    await expect.element(menu()).toBeVisible();
    await settled(box());
    // A hidden virtual anchor would hide the whole popup (Chrome's initial `position-visibility`
    // is `anchors-visible`): open, but neither painted nor hit-testable.
    const r = rect(item('Copy').element());
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    expect(item('Copy').element().contains(hit)).toBe(true);
  });

  test('the first right-click never paints the popup at the window corner', async () => {
    renderUI(<Ctx />);
    // Sample every frame from the gesture on: an open, painted popup must already be anchored at
    // the pointer, not at 0,0 for a frame while it mounts and anchors (#257 review).
    const frames: Array<{ left: number; top: number }> = [];
    let sampling = true;
    const sample = () => {
      const el = page.getByRole('menu').query()?.closest<HTMLElement>('[popover]');
      if (el?.matches(':popover-open')) {
        const r = rect(el);
        if (r.width > 0) frames.push({ left: r.left, top: r.top });
      }
      if (sampling) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    await rightClick(50, 60);
    await expect.element(menu()).toBeVisible();
    await settled(box());
    await raf();
    sampling = false;
    expect(frames.length).toBeGreaterThan(0);
    const s = rect(surface().element());
    for (const frame of frames) {
      expect(Math.round(frame.left)).toBe(Math.round(s.left + 50));
      expect(frame.top).toBeGreaterThanOrEqual(s.top + 60 - 1);
    }
  });

  test('a second right-click moves the anchor and the menu', async () => {
    renderUI(<Ctx />);
    await rightClick(20, 20);
    await expect.element(menu()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu()).not.toBeInTheDocument();
    await rightClick(60, 90);
    await expect.element(menu()).toBeVisible();
    await settled(box());
    // The pointer is 60 into the surface: far enough from the first click, and close enough to the
    // start edge that the menu fits without flipping, with or without a gutter.
    expect(Math.round(rect(box()).left)).toBe(Math.round(rect(surface().element()).left + 60));
  });

  test('keyboard invocation (ContextMenu key) anchors to the focused target bottom-start', async () => {
    renderUI(<Ctx />);
    const target = surface().element();
    (target as HTMLElement).focus();
    // Chromium reports clientX/Y 0,0 for keyboard-invoked contextmenu events.
    target.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 0, clientY: 0 }),
    );
    await expect.element(menu()).toBeVisible();
    await settled(box());
    const s = rect(target);
    const p = rect(box());
    expect(Math.round(p.left)).toBe(Math.round(s.left));
    expect(p.top).toBeGreaterThanOrEqual(s.bottom - 1);
  });

  test('an outside click closes it', async () => {
    const onOpenChange = vi.fn();
    renderUI(<Ctx onOpenChange={onOpenChange} />);
    await rightClick(20, 20);
    await expect.element(menu()).toBeVisible();
    await settled(box());
    await userEvent.click(document.body, { position: { x: 5, y: 5 } });
    await expect.element(menu()).not.toBeInTheDocument();
    expect(onOpenChange.mock.calls.slice(-1)[0]?.[1].reason).toBe('outside-press');
  });
});

describe('Menu submenus (RAC SubmenuTrigger + NativePopover)', () => {
  function Submenus({ onAction }: { onAction?: (id: string) => void }) {
    return (
      <div style={{ position: 'fixed', left: 40, top: 40 }}>
        <Menu.Root>
          <Menu.Trigger>
            <button type="button">File</button>
          </Menu.Trigger>
          <Menu.Popup aria-label="File">
            <Menu.Item id="new" onAction={() => onAction?.('new')}>
              New
            </Menu.Item>
            <SubmenuTrigger>
              <Menu.Item id="export">Export</Menu.Item>
              <NativePopover>
                <AriaMenu aria-label="Export" onAction={(key) => onAction?.(String(key))}>
                  <Menu.Item id="pdf">PDF</Menu.Item>
                  <Menu.Item id="png">PNG</Menu.Item>
                </AriaMenu>
              </NativePopover>
            </SubmenuTrigger>
          </Menu.Popup>
        </Menu.Root>
      </div>
    );
  }
  const fileMenu = () => page.getByRole('menu', { name: 'File' });
  const exportMenu = () => page.getByRole('menu', { name: 'Export' });

  test('ArrowRight opens the submenu, an item acts and closes the whole tree', async () => {
    const onAction = vi.fn();
    renderUI(<Submenus onAction={onAction} />);
    trigger('File').element().focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(fileMenu()).toBeVisible();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('Export')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(exportMenu()).toBeVisible();
    await expect.element(item('PDF')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledWith('pdf');
    await expect.element(fileMenu()).not.toBeInTheDocument();
    await expect.element(exportMenu()).not.toBeInTheDocument();
  });

  test('ArrowLeft and Escape close the submenu, leaving the parent open', async () => {
    renderUI(<Submenus />);
    trigger('File').element().focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(fileMenu()).toBeVisible();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await expect.element(exportMenu()).toBeVisible();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(exportMenu()).not.toBeInTheDocument();
    await expect.element(fileMenu()).toBeVisible();
    await expect.element(item('Export')).toHaveFocus();
  });

  test('clicking an item in the submenu does not count as an outside press', async () => {
    const onAction = vi.fn();
    renderUI(<Submenus onAction={onAction} />);
    await openByClick('File');
    await userEvent.hover(item('Export'));
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(exportMenu()).toBeVisible();
    await userEvent.click(item('PNG'));
    expect(onAction).toHaveBeenCalledWith('png');
  });
});

describe('Menu inside a modal Dialog (no shim)', () => {
  function InDialog({ onAction }: { onAction?: () => void }) {
    return (
      <Dialog.Root defaultOpen>
        <Dialog.Popup>
          <Dialog.Title>Pick</Dialog.Title>
          <Menu.Root>
            <Menu.Trigger>
              <button type="button">Song</button>
            </Menu.Trigger>
            <Menu.Popup>
              <Menu.Item id="a" onAction={onAction}>
                Alpha
              </Menu.Item>
              <Menu.Item id="b">Beta</Menu.Item>
            </Menu.Popup>
          </Menu.Root>
        </Dialog.Popup>
      </Dialog.Root>
    );
  }
  const dialog = () => page.getByRole('dialog', { name: 'Pick' });

  test('opens inside the dialog, is hit-testable and a trusted click acts', async () => {
    const onAction = vi.fn();
    renderUI(<InDialog onAction={onAction} />);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await openByClick();
    const r = rect(item('Beta').element());
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    expect(item('Beta').element().contains(hit)).toBe(true);
    await userEvent.click(item('Alpha'));
    expect(onAction).toHaveBeenCalledTimes(1);
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
    await expect.element(trigger()).toHaveFocus();
  });

  test('Escape closes the menu first; the dialog stays open', async () => {
    renderUI(<InDialog />);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await openByClick();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });

  test('an outside click on the dialog body closes the menu, not the dialog', async () => {
    renderUI(<InDialog />);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await openByClick();
    await userEvent.click(page.getByRole('heading', { name: 'Pick' }));
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });
});
